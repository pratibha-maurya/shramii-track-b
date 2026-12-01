import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { RatingBadge } from '../../components/catalog/Badges';
import { MenuItemCard } from '../../components/catalog/MenuItemCard';
import { ErrorMessage, Spinner } from '../../components/Feedback';
import { linkClass } from '../../components/FormField';
import { useRestaurant } from '../../hooks/useCatalog';
import { formatClock, formatPrice } from '../../lib/format';
import type { MenuItem, RestaurantDetail } from '../../types';
import { CartBar } from './CartBar';
import { DishDialog } from './DishDialog';

export default function RestaurantPage() {
  const { slug = '' } = useParams();
  const { data, isPending, error, refetch } = useRestaurant(slug);

  return (
    <div className="flex flex-col gap-6 pb-24">
      <Link to="/" className={linkClass}>
        ← All restaurants
      </Link>
      {isPending && <Spinner label="Loading menu…" />}
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <RestaurantHeader restaurant={data} />
          <Menu items={data.menu} restaurantOpen={data.isOpen} />
          <CartBar restaurantId={data.id} />
        </>
      )}
    </div>
  );
}

function RestaurantHeader({ restaurant: r }: { restaurant: RestaurantDetail }) {
  return (
    <header className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
      <div className="relative h-44 sm:h-64">
        <img src={r.image} alt="" width={640} height={480} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-5 text-white sm:p-7">
          <h1 className="text-3xl font-bold sm:text-4xl">{r.name}</h1>
          <p className="text-sm text-white/85 sm:text-base">{r.cuisines.join(' · ')}</p>
        </div>
      </div>
      <div className="flex flex-col gap-4 p-5 sm:p-7">
        <p className="text-sm text-stone-600">{r.description}</p>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <Fact label="Rating">
            {r.ratingCount > 0 ? <RatingBadge rating={r.rating} count={r.ratingCount} /> : 'New, no ratings yet'}
          </Fact>
          <Fact label="Delivery">{r.deliveryMinutes} min</Fact>
          <Fact label="Cost for two">{formatPrice(r.costForTwo)}</Fact>
          <Fact label="Hours">
            {formatClock(r.opensAt)} – {formatClock(r.closesAt)}
          </Fact>
        </dl>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className={`rounded-full px-3 py-1 font-semibold ${r.isOpen ? 'bg-brand-50 text-brand-800' : 'bg-stone-100 text-stone-600'}`}>
            {r.isOpen ? 'Open now' : r.acceptingOrders ? `Closed · opens ${formatClock(r.opensAt)}` : 'Not taking orders right now'}
          </span>
          {r.pureVeg && <span className="rounded-full bg-green-50 px-3 py-1 font-semibold text-green-800">Pure veg</span>}
          <span className="text-stone-500">{r.address}</span>
        </div>
      </div>
    </header>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-semibold uppercase tracking-wide text-stone-400">{label}</dt>
      <dd className="font-semibold text-ink">{children}</dd>
    </div>
  );
}

/** Groups dishes under the restaurant's own section headings, keeping the menu order. */
function groupBySection(items: MenuItem[]): [string, MenuItem[]][] {
  const sections = new Map<string, MenuItem[]>();
  for (const item of items) sections.set(item.section, [...(sections.get(item.section) ?? []), item]);
  return [...sections];
}

const sectionId = (name: string) => `section-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

function Menu({ items, restaurantOpen }: { items: MenuItem[]; restaurantOpen: boolean }) {
  const [vegOnly, setVegOnly] = useState(false);
  const [openDish, setOpenDish] = useState<MenuItem | null>(null);
  const closeDish = useCallback(() => setOpenDish(null), []);
  const sections = useMemo(() => groupBySection(vegOnly ? items.filter((i) => i.isVeg) : items), [items, vegOnly]);
  useScrollToDish();

  return (
    <section aria-labelledby="menu-heading" className="flex flex-col gap-4">
      <div className="-mx-4 sm:sticky sm:top-[61px] sm:z-10 flex flex-col gap-3 border-b border-stone-200 bg-cream px-4 py-3 sm:mx-0 sm:rounded-2xl sm:border sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="menu-heading" className="text-2xl font-bold">
            Menu
          </h2>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="h-4 w-4 accent-green-700" />
            Veg only
          </label>
        </div>
        <nav aria-label="Menu sections" className="-mx-1 flex gap-2 overflow-x-auto px-1">
          {sections.map(([name]) => (
            <a key={name} href={`#${sectionId(name)}`} className="shrink-0 rounded-full border border-stone-300 bg-white px-3 py-1 text-sm font-semibold text-ink hover:border-stone-400">
              {name}
            </a>
          ))}
        </nav>
      </div>

      {sections.length === 0 && <p className="text-sm text-stone-500">No vegetarian dishes on this menu.</p>}
      {sections.map(([name, dishes]) => (
        <div key={name} id={sectionId(name)} className="scroll-mt-40 rounded-2xl border border-stone-200 bg-white px-5 shadow-sm sm:px-6">
          <h3 className="pt-5 text-lg font-bold">
            {name} <span className="text-sm font-normal text-stone-400">({dishes.length})</span>
          </h3>
          <ul className="divide-y divide-stone-100">
            {dishes.map((dish) => (
              <MenuItemCard key={dish.id} item={dish} restaurantOpen={restaurantOpen} onOpen={setOpenDish} />
            ))}
          </ul>
        </div>
      ))}
      {!restaurantOpen && (
        <p className="rounded-2xl bg-stone-100 p-4 text-center text-sm font-semibold text-stone-600">
          This restaurant is closed right now, so ordering is paused. You can still look at the menu.
        </p>
      )}
      {openDish && <DishDialog item={openDish} restaurantOpen={restaurantOpen} onClose={closeDish} />}
    </section>
  );
}

/** Coming from a dish search result (/restaurants/x#dish-123): scroll to that dish and highlight it briefly. */
function useScrollToDish() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash.startsWith('#dish-')) return;
    const el = document.getElementById(hash.slice(1));
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    el.classList.add('bg-amber-50');
    const timer = setTimeout(() => el.classList.remove('bg-amber-50'), 2000);
    return () => clearTimeout(timer);
  }, [hash]);
}
