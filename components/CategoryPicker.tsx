"use client";

import { useEffect, useRef, useState } from "react";
import type { Category } from "@/lib/types";
import {
  buildCategoryTree,
  hasSubcategories,
  matchesQuery,
  sortTreeByUsage,
  totalUsage,
  USAGE_SORT_MIN_EXPENSES,
} from "@/lib/categoryTree";
import SearchInput from "./SearchInput";

interface Props {
  // Already filtered to what's pickable (active, plus the edited expense's own).
  categories: Category[];
  // Flat list in recently-used order — used for the flat (no-subcategory) layout.
  sortedCategories: Category[];
  recentIds: string[];
  value: string;
  onChange: (id: string) => void;
}

// How many items show before a "more" control, and how many each tap adds.
const GROUP_PAGE = 8;
const SUB_PAGE = 8;
const FLAT_PAGE = 10;
// A search box only earns its space once the list is long.
const SEARCH_MIN_CATEGORIES = 10;

const LABEL = "text-[11px] font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2";
// Keeps the amount, date/note and keypad on screen however many categories exist.
// "+ more" only ever grows the content *inside* this box; the box itself
// stays the same height and gets its own scrollbar.
const SCROLL_AREA =
  "max-h-60 overflow-y-auto overscroll-contain rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-950/40 p-2";

function Chip({
  cat,
  selected,
  onClick,
  label,
  hint,
}: {
  cat: Category;
  selected: boolean;
  onClick: () => void;
  label?: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border transition-colors select-none ${
        selected
          ? "border-transparent text-white font-medium"
          : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600"
      }`}
      style={selected ? { backgroundColor: cat.color } : {}}
    >
      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />
      {label ?? cat.name}
      {hint && (
        <span className={`text-xs ${selected ? "text-white/80" : "text-gray-400 dark:text-gray-500"}`}>· {hint}</span>
      )}
    </button>
  );
}

function MoreChip({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-3 py-1.5 rounded-full text-sm border border-dashed border-violet-300 dark:border-violet-700 text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-500/10 transition-colors select-none"
    >
      + {count} more
    </button>
  );
}

// First `limit` items, plus the selected one if it would otherwise be hidden —
// the current choice must always be visible.
function visibleSlice<T>(items: T[], limit: number, isSelected: (item: T) => boolean): T[] {
  const head = items.slice(0, limit);
  const selected = items.slice(limit).find(isSelected);
  return selected ? [...head, selected] : head;
}

function SearchBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="mb-2">
      <SearchInput value={value} onChange={onChange} placeholder="Search categories…" label="Search categories" />
    </div>
  );
}

export default function CategoryPicker({ categories, sortedCategories, recentIds, value, onChange }: Props) {
  const [query, setQuery] = useState("");
  const [flatLimit, setFlatLimit] = useState(FLAT_PAGE);
  const [groupLimit, setGroupLimit] = useState(GROUP_PAGE);
  // Group whose full subcategory list is shown.
  const [allSubsFor, setAllSubsFor] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const subsRef = useRef<HTMLDivElement>(null);

  // After a group is tapped, bring its subcategory chips into view inside the
  // scroll area (only that box scrolls — never the sheet behind it).
  const selectedCat = categories.find((c) => c._id === value);
  const selectedGroupId = selectedCat?.parentId ?? selectedCat?._id ?? null;
  const lastGroupRef = useRef(selectedGroupId);
  useEffect(() => {
    if (lastGroupRef.current === selectedGroupId) return;
    lastGroupRef.current = selectedGroupId;
    const box = scrollRef.current;
    const subsEl = subsRef.current;
    if (!box || !subsEl) return;
    // The box is `relative`, so offsetTop is measured from its top edge.
    const top = subsEl.offsetTop;
    if (top + subsEl.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTo({ top: Math.max(0, top - 8), behavior: "smooth" });
    }
  }, [selectedGroupId]);

  const useUsage = totalUsage(categories) >= USAGE_SORT_MIN_EXPENSES;
  const showSearch = categories.length > SEARCH_MIN_CATEGORIES;
  const q = query.trim();

  // ── Flat list (users without subcategories) ──────────────────────────────
  if (!hasSubcategories(categories)) {
    // Recently used first (as before), then most used, then the rest.
    const ordered = useUsage
      ? [...sortedCategories].sort((a, b) => {
          const ai = recentIds.indexOf(a._id), bi = recentIds.indexOf(b._id);
          if (ai !== -1 || bi !== -1) return (ai === -1 ? Infinity : ai) - (bi === -1 ? Infinity : bi);
          return (b.usageCount ?? 0) - (a.usageCount ?? 0);
        })
      : sortedCategories;
    const matches = q ? ordered.filter((c) => matchesQuery(c.name, q)) : ordered;
    const visible = q ? matches : visibleSlice(matches, flatLimit, (c) => c._id === value);
    const hidden = matches.length - visible.length;

    return (
      <div className="px-5 pb-3">
        <p className={LABEL}>Category</p>
        {showSearch && <SearchBox value={query} onChange={setQuery} />}
        <div className={showSearch ? SCROLL_AREA : undefined}>
          <div className="flex flex-wrap gap-2">
            {visible.map((cat) => (
              <Chip key={cat._id} cat={cat} selected={value === cat._id} onClick={() => onChange(cat._id)} />
            ))}
            {hidden > 0 && (
              <MoreChip count={Math.min(hidden, FLAT_PAGE)} onClick={() => setFlatLimit((n) => n + FLAT_PAGE)} />
            )}
          </div>
          {q && matches.length === 0 && (
            <p className="text-xs text-gray-400 dark:text-gray-500 py-2">No category matches “{q}”.</p>
          )}
        </div>
      </div>
    );
  }

  // ── Groups → subcategories ──────────────────────────────────────────────
  const baseTree = buildCategoryTree(categories);
  const tree = useUsage ? sortTreeByUsage(baseTree) : baseTree;
  const byId = new Map(categories.map((c) => [c._id, c]));
  const groupNameOf = (c: Category) => (c.parentId ? byId.get(c.parentId)?.name : undefined);

  const selectedNode = tree.find(
    (n) => n.group._id === value || n.children.some((c) => c._id === value)
  );
  const recent = recentIds
    .map((id) => byId.get(id))
    .filter((c): c is Category => !!c)
    .slice(0, 6);

  // Search: one flat list of matching groups and subcategories.
  if (q) {
    const matches = tree.flatMap(({ group, children }) => [
      ...(matchesQuery(group.name, q) ? [group] : []),
      ...children.filter((c) => matchesQuery(c.name, q) || matchesQuery(group.name, q)),
    ]);
    return (
      <div className="px-5 pb-3">
        <p className={LABEL}>Category</p>
        <SearchBox value={query} onChange={setQuery} />
        <div className={SCROLL_AREA}>
          {matches.length === 0 ? (
            <p className="text-xs text-gray-400 dark:text-gray-500 py-2">
              No category matches “{q}”. You can add one from the Categories page.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {matches.map((cat) => (
                <Chip
                  key={cat._id}
                  cat={cat}
                  hint={groupNameOf(cat)}
                  selected={value === cat._id}
                  onClick={() => {
                    onChange(cat._id);
                    setQuery("");
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const visibleGroups = visibleSlice(tree, groupLimit, (n) => n === selectedNode);
  const hiddenGroups = tree.length - visibleGroups.length;

  const subs = selectedNode?.children ?? [];
  const visibleSubs =
    selectedNode && allSubsFor === selectedNode.group._id
      ? subs
      : visibleSlice(subs, SUB_PAGE, (c) => c._id === value);
  const hiddenSubs = subs.length - visibleSubs.length;

  return (
    <div className="px-5 pb-3">
      <p className={LABEL}>Category</p>
      <SearchBox value={query} onChange={setQuery} />

      <div ref={scrollRef} className={`${SCROLL_AREA} relative space-y-3`}>
        {recent.length > 0 && (
          <div>
            <p className={LABEL}>Recent</p>
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {recent.map((cat) => (
                <div key={cat._id} className="flex-shrink-0">
                  <Chip cat={cat} selected={value === cat._id} onClick={() => onChange(cat._id)} />
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          {recent.length > 0 && <p className={LABEL}>{useUsage ? "Most used" : "All"}</p>}
          <div className="grid grid-cols-4 gap-1.5">
            {visibleGroups.map(({ group }) => {
              const selected = selectedNode?.group._id === group._id;
              return (
                <button
                  key={group._id}
                  type="button"
                  onClick={() => onChange(group._id)}
                  aria-pressed={selected}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 min-h-[64px] transition-colors select-none ${
                    selected
                      ? "border-transparent"
                      : "border-gray-100 dark:border-gray-800 hover:border-gray-200 dark:hover:border-gray-700"
                  }`}
                  style={selected ? { backgroundColor: `${group.color}26`, boxShadow: `inset 0 0 0 1.5px ${group.color}` } : {}}
                >
                  {group.icon ? (
                    <span className="text-xl leading-none" aria-hidden="true">{group.icon}</span>
                  ) : (
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: group.color }} />
                  )}
                  <span className="text-[11px] leading-tight text-center text-gray-700 dark:text-gray-300 line-clamp-2 break-words">
                    {group.name}
                  </span>
                </button>
              );
            })}
            {hiddenGroups > 0 && (
              <button
                type="button"
                onClick={() => setGroupLimit((n) => n + GROUP_PAGE)}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-violet-300 dark:border-violet-700 px-1 py-2 min-h-[64px] text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-500/10 transition-colors select-none"
              >
                <span className="text-lg leading-none">+{Math.min(hiddenGroups, GROUP_PAGE)}</span>
                <span className="text-[11px] leading-tight">more</span>
              </button>
            )}
          </div>
        </div>

        {selectedNode && subs.length > 0 && (
          <div ref={subsRef}>
            <p className={LABEL}>{selectedNode.group.name}</p>
            <div className="flex flex-wrap gap-2">
              <Chip
                cat={selectedNode.group}
                label="General"
                selected={value === selectedNode.group._id}
                onClick={() => onChange(selectedNode.group._id)}
              />
              {visibleSubs.map((cat) => (
                <Chip key={cat._id} cat={cat} selected={value === cat._id} onClick={() => onChange(cat._id)} />
              ))}
              {hiddenSubs > 0 && (
                <MoreChip count={hiddenSubs} onClick={() => setAllSubsFor(selectedNode.group._id)} />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
