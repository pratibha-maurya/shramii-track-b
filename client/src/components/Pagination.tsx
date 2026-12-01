import { secondaryButtonClass } from './FormField';

interface Props {
  page: number;
  limit: number;
  total: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, limit, total, onChange }: Props) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages === 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-2 text-sm sm:justify-end">
      <button type="button" className={secondaryButtonClass} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span className="px-2 text-stone-600">
        Page <span className="font-semibold text-ink">{page}</span> of {pages}
      </span>
      <button type="button" className={secondaryButtonClass} disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </nav>
  );
}
