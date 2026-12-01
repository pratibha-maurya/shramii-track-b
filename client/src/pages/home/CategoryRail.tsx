import type { FoodCategory } from '../../types';

interface Props {
  categories: FoodCategory[];
  selected?: string;
  onSelect: (slug: string | undefined) => void;
}

/** Round category pictures; clicking one filters the restaurants, clicking it again clears the filter. */
export function CategoryRail({ categories, selected, onSelect }: Props) {
  return (
    <div role="group" aria-label="Food categories" className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      {categories.map((c) => {
        const active = c.slug === selected;
        return (
          <button
            key={c.slug}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(active ? undefined : c.slug)}
            className="group flex w-20 shrink-0 snap-start flex-col items-center gap-2 rounded-2xl p-1 text-center focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 sm:w-24"
          >
            <span
              className={`block h-16 w-16 overflow-hidden rounded-full ring-2 ring-offset-2 ring-offset-cream transition sm:h-20 sm:w-20 ${
                active ? 'ring-brand-600' : 'ring-transparent group-hover:ring-stone-300'
              }`}
            >
              <img src={c.image} alt="" width={80} height={80} loading="lazy" className="h-full w-full object-cover" />
            </span>
            <span className={`text-xs font-semibold sm:text-sm ${active ? 'text-brand-800' : 'text-stone-700'}`}>{c.name}</span>
          </button>
        );
      })}
    </div>
  );
}
