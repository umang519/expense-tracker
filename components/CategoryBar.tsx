interface Props {
  categories: { categoryId: string; color: string; total: number }[];
}

/** One total split by category. Decorative: the figures are always listed beside it. */
export default function CategoryBar({ categories }: Props) {
  return (
    <div aria-hidden="true" className="flex h-2 gap-[3px]">
      {categories.map((c) => (
        <span
          key={c.categoryId}
          className="min-w-1 basis-0 rounded-full"
          style={{ flexGrow: c.total, backgroundColor: c.color }}
        />
      ))}
    </div>
  );
}
