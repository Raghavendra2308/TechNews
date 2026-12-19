import { getCategoryLabel } from "../categoryLabels";

export function CategoryBar({
  categories,
  selected,
  onSelect,
}: {
  categories: string[];
  selected?: string;
  onSelect: (category?: string) => void;
}) {
  return (
    <nav className="category-bar" aria-label="Technology categories">
      <button
        type="button"
        className={!selected ? "active" : ""}
        aria-pressed={!selected}
        onClick={() => onSelect(undefined)}
      >
        All
      </button>
      {categories.map((category) => (
        <button
          type="button"
          key={category}
          className={selected === category ? "active" : ""}
          aria-pressed={selected === category}
          onClick={() => onSelect(category)}
        >
          {getCategoryLabel(category)}
        </button>
      ))}
    </nav>
  );
}
