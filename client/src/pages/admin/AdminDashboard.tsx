import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ordersApi } from '../../api/endpoints';
import { PageHeader } from '../../components/Brand';
import { ErrorMessage, errorMessage } from '../../components/Feedback';
import type { Order } from '../../types';
import { AdminOrderActions } from './AdminOrderActions';
import { OrdersTab } from './OrdersTab';
import { OverviewTab } from './OverviewTab';
import { PeopleTab } from './PeopleTab';
import { RestaurantsTab } from './RestaurantsTab';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'orders', label: 'Orders' },
  { id: 'people', label: 'People' },
  { id: 'restaurants', label: 'Restaurants' },
] as const;
type Tab = (typeof TABS)[number]['id'];

export default function AdminDashboard() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.some((t) => t.id === params.get('tab')) ? (params.get('tab') as Tab) : 'overview';

  // Agents rarely change, so the list is cached for 5 minutes (staleTime). Blocking one refreshes it.
  const agents = useQuery({ queryKey: ['agents'], queryFn: ordersApi.agents, staleTime: 5 * 60_000 });
  const agentList = agents.data;
  // Stable while the agent list doesn't change, so memoised order rows don't re-render.
  const renderActions = useCallback((order: Order) => <AdminOrderActions order={order} agents={agentList ?? []} />, [agentList]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Admin" title="Shramii admin">
        Orders, customers, restaurant owners, agents and restaurants in one place.
      </PageHeader>
      {/* Without this the "Choose agent" dropdown would just be empty, with no explanation. */}
      {agents.isError && (
        <ErrorMessage
          error={new Error(`Could not load the list of delivery agents (${errorMessage(agents.error)}). You cannot assign orders until this works.`)}
          onRetry={() => void agents.refetch()}
        />
      )}
      <nav aria-label="Admin sections" className="flex gap-1 overflow-x-auto border-b border-stone-200">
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
      {tab === 'overview' && <OverviewTab renderActions={renderActions} />}
      {tab === 'orders' && <OrdersTab renderActions={renderActions} />}
      {tab === 'people' && <PeopleTab />}
      {tab === 'restaurants' && <RestaurantsTab />}
    </div>
  );
}
