/** The Indian veg / non-veg symbol: a square with a dot, green for veg, brown-red for non-veg. */
export function VegMark({ isVeg }: { isVeg: boolean }) {
  const colour = isVeg ? 'border-green-700 text-green-700' : 'border-red-800 text-red-800';
  return (
    <span
      role="img"
      aria-label={isVeg ? 'Veg' : 'Non-veg'}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] ${colour}`}
    >
      <span className="h-2 w-2 rounded-full bg-current" />
    </span>
  );
}

/** Star rating pill. Green for 4+, amber below. */
export function RatingBadge({ rating, count }: { rating: number; count?: number }) {
  const colour = rating >= 4 ? 'bg-brand-700' : 'bg-amber-600';
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-stone-500">
      <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-bold text-white ${colour}`}>
        {rating.toFixed(1)}
        <span aria-hidden="true">★</span>
      </span>
      {count !== undefined && <span>({count >= 1000 ? `${(count / 1000).toFixed(1)}k` : count} ratings)</span>}
    </span>
  );
}
