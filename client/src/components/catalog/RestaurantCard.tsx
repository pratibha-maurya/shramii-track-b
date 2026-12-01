import { memo } from 'react';
import { Link } from 'react-router-dom';
import { formatClock, formatPrice } from '../../lib/format';
import type { RestaurantSummary } from '../../types';
import { RatingBadge } from './Badges';

/** Memoised: "Show more" appends cards, and the ones already on screen should not re-render. */
export const RestaurantCard = memo(function RestaurantCard({ restaurant: r }: { restaurant: RestaurantSummary }) {
  return (
    <Link
      to={`/restaurants/${r.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
        <img
          src={r.image}
          alt=""
          width={640}
          height={480}
          loading="lazy"
          decoding="async"
          className={`h-full w-full object-cover transition duration-300 group-hover:scale-105 ${r.isOpen ? '' : 'grayscale'}`}
        />
        {r.pureVeg && (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-green-800 shadow-sm">
            Pure veg
          </span>
        )}
        {!r.isOpen && (
          <span className="absolute inset-x-0 bottom-0 bg-ink/80 px-3 py-2 text-xs font-semibold text-white">
            Closed now · opens {formatClock(r.opensAt)}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-bold leading-tight text-ink">{r.name}</h3>
          {r.ratingCount > 0 ? <RatingBadge rating={r.rating} /> : <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-xs font-bold text-stone-600">New</span>}
        </div>
        <p className="truncate text-sm text-stone-600">{r.cuisines.join(', ')}</p>
        <p className="mt-auto flex flex-wrap items-center gap-x-2 text-sm text-stone-500">
          <span className="font-semibold text-ink">{r.deliveryMinutes} min</span>
          <span aria-hidden="true">·</span>
          <span>{formatPrice(r.costForTwo)} for two</span>
          <span aria-hidden="true">·</span>
          <span>{r.area}</span>
        </p>
      </div>
    </Link>
  );
});
