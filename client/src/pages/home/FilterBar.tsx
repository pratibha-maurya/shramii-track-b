import type { RestaurantSort } from '../../api/endpoints';
import type { FilterParam } from './useHomeFilters';

/** Toggle chips: each one turns a URL parameter on (value) or off. */
const CHIPS: { param: FilterParam; value: string; label: string }[] = [
  { param: 'veg', value: '1', label: 'Pure veg' },
  { param: 'rating', value: '4.5', label: 'Rated 4.5+' },
  { param: 'fast', value: '1', label: 'Under 30 min' },
  { param: 'open', value: '1', label: 'Open now' },
];

const SORT_LABELS: Record<RestaurantSort, string> = {
  relevance: 'Relevance',
  rating: 'Rating: high to low',
  delivery_time: 'Delivery time',
  cost_low: 'Cost: low to high',
  cost_high: 'Cost: high to low',
};

interface Props {
  params: URLSearchParams;
  onChange: (changes: Partial<Record<FilterParam, string | undefined>>) => void;
}

export function FilterBar({ params, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {CHIPS.map((chip) => {
        const active = params.get(chip.param) === chip.value;
        return (
          <button
            key={chip.param}
            type="button"
            aria-pressed={active}
            onClick={() => onChange({ [chip.param]: active ? undefined : chip.value })}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 ${
              active ? 'border-brand-700 bg-brand-700 text-white' : 'border-stone-300 bg-white text-ink hover:border-stone-400'
            }`}
          >
            {chip.label}
          </button>
        );
      })}
      <label className="ml-auto flex items-center gap-2 text-sm text-stone-600">
        <span className="hidden sm:inline">Sort by</span>
        <select
          aria-label="Sort restaurants"
          value={params.get('sort') ?? 'relevance'}
          onChange={(e) => onChange({ sort: e.target.value === 'relevance' ? undefined : e.target.value })}
          className="rounded-full border border-stone-300 bg-white px-3 py-1.5 text-sm font-semibold text-ink outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
        >
          {(Object.keys(SORT_LABELS) as RestaurantSort[]).map((s) => (
            <option key={s} value={s}>
              {SORT_LABELS[s]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
