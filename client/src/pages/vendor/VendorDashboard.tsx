import { Link, useSearchParams } from 'react-router-dom';
import { RatingBadge } from '../../components/catalog/Badges';
import { PageHeader } from '../../components/Brand';
import { ErrorMessage, Spinner } from '../../components/Feedback';
import { linkClass } from '../../components/FormField';
import { OptimisticSwitch } from '../../components/OptimisticSwitch';
import { useCreateRestaurant, useRestaurantLive, useUpdateRestaurant, useVendorProfile } from '../../hooks/useVendor';
import type { RestaurantDetail } from '../../types';
import { MenuManager } from './MenuManager';
import { OrdersBoard } from './OrdersBoard';
import { RestaurantForm } from './RestaurantForm';

const TABS = [
  { id: 'orders', label: 'Orders' },
  { id: 'menu', label: 'Menu' },
  { id: 'restaurant', label: 'Restaurant details' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** Restaurant owner's home: approval status → set-up form → orders / menu / details. */
export default function VendorDashboard() {
  const { data: profile, isPending, error, refetch } = useVendorProfile();

  if (isPending) return <Spinner label="Loading your restaurant…" />;
  if (error) return <ErrorMessage error={error} onRetry={() => void refetch()} />;
  if (profile.status === 'PENDING') {
    return <Notice title="Waiting for approval" text="An admin checks every new restaurant owner. You can set up your restaurant as soon as you're approved." />;
  }
  if (profile.status !== 'ACTIVE') {
    return <Notice title="Account not approved" text="Your restaurant owner account was not approved. Contact support if you think this is a mistake." />;
  }
  if (!profile.restaurant) return <SetUpRestaurant />;
  return <Dashboard restaurant={profile.restaurant} />;
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-3 rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-sm">
      <span aria-hidden="true" className="text-4xl">⏳</span>
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-sm text-stone-600">{text}</p>
    </div>
  );
}

function SetUpRestaurant() {
  const create = useCreateRestaurant();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Restaurant owner" title="Set up your restaurant">
        These details appear on your public page. You can change them later.
      </PageHeader>
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <RestaurantForm submitLabel="Create restaurant" saving={create.isPending} error={create.error} onSubmit={(input) => create.mutate(input)} />
      </div>
    </div>
  );
}

function Dashboard({ restaurant }: { restaurant: RestaurantDetail }) {
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.some((t) => t.id === params.get('tab')) ? (params.get('tab') as Tab) : 'orders';
  const newOrders = useRestaurantLive(true);
  const update = useUpdateRestaurant();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader eyebrow="Your restaurant" title={restaurant.name}>
          {restaurant.cuisines.join(' · ')} · {restaurant.area}
        </PageHeader>
        <div className="flex flex-wrap items-center gap-3">
          {restaurant.ratingCount > 0 ? <RatingBadge rating={restaurant.rating} count={restaurant.ratingCount} /> : <span className="text-sm text-stone-500">New</span>}
          <Link to={`/restaurants/${restaurant.slug}`} className={linkClass}>
            View public page →
          </Link>
        </div>
      </header>

      {!restaurant.listed && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
          An admin has hidden your restaurant from the site, so customers can't see it or order. Contact support.
        </p>
      )}
      {/* The one switch owners use most: pause or resume orders (e.g. a busy evening, or a power cut). */}
      <OptimisticSwitch
        checked={restaurant.acceptingOrders}
        label="Taking orders"
        className="h-5 w-9"
        labelClassName="flex flex-row-reverse flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
        onToggle={(acceptingOrders, done) => update.mutate({ acceptingOrders }, { onSettled: done })}
      >
        {(taking) => (
          <span>
            <span className="block font-semibold">{taking ? 'Taking orders' : 'Orders paused'}</span>
            <span className="text-sm text-stone-500">
              {!taking ? 'Customers can see your menu but cannot order.' : restaurant.isOpen ? 'Customers can order now.' : 'Outside your opening hours right now.'}
            </span>
          </span>
        )}
      </OptimisticSwitch>

      <nav aria-label="Restaurant sections" className="flex gap-1 overflow-x-auto border-b border-stone-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => setParams({ tab: t.id })}
            className={`shrink-0 border-b-2 px-4 py-2 text-sm font-semibold ${tab === t.id ? 'border-brand-700 text-brand-800' : 'border-transparent text-stone-500 hover:text-ink'}`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'orders' && <OrdersBoard newOrders={newOrders} />}
      {tab === 'menu' && <MenuManager restaurant={restaurant} />}
      {tab === 'restaurant' && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <RestaurantForm restaurant={restaurant} submitLabel="Save changes" saving={update.isPending} error={update.error} onSubmit={(input) => update.mutate(input)} />
          {update.isSuccess && <p className="mt-3 text-sm font-semibold text-brand-700">Saved.</p>}
        </div>
      )}
    </div>
  );
}
