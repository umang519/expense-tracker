import type { Category } from "@/lib/types";
import { buildCategoryTree } from "@/lib/categoryTree";

// <option>s for a category <select>, subcategories indented under their group.
// Without subcategories this renders the same flat list as before.
export default function CategoryOptions({ categories }: { categories: Category[] }) {
  return (
    <>
      {buildCategoryTree(categories).map(({ group, children }) => [
        <option key={group._id} value={group._id}>
          {group.name}
        </option>,
        ...children.map((c) => (
          <option key={c._id} value={c._id}>
            {"   ↳ "}
            {c.name}
          </option>
        )),
      ])}
    </>
  );
}
