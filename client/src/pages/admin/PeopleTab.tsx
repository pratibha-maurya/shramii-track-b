import { useState } from 'react';
import { ErrorMessage, Spinner } from '../../components/Feedback';
import { buttonClass, inputClass, secondaryButtonClass } from '../../components/FormField';
import { Pagination } from '../../components/Pagination';
import { SearchInput } from '../../components/SearchInput';
import { useAdminUsers, useSetUserStatus } from '../../hooks/useAdmin';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import type { AdminUserRow, ManagedRole, UserStatus } from '../../types';

/** ordersLabel: [one, many], e.g. "1 order placed" / "4 orders placed". */
const ROLES: { role: ManagedRole; label: string; ordersLabel: [string, string] }[] = [
  { role: 'CUSTOMER', label: 'Customers', ordersLabel: ['order placed', 'orders placed'] },
  { role: 'VENDOR', label: 'Restaurant owners', ordersLabel: ['order received', 'orders received'] },
  { role: 'AGENT', label: 'Delivery agents', ordersLabel: ['delivery', 'deliveries'] },
];

const STATUS_STYLE: Record<UserStatus, string> = {
  ACTIVE: 'bg-brand-50 text-brand-800',
  PENDING: 'bg-amber-50 text-amber-800',
  REJECTED: 'bg-stone-100 text-stone-600',
  BLOCKED: 'bg-red-50 text-red-700',
};

const joined = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Customers, restaurant owners and agents: search, filter by status, approve, block and unblock. */
export function PeopleTab() {
  const [role, setRole] = useState<ManagedRole>('CUSTOMER');
  const [status, setStatus] = useState<UserStatus | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebouncedValue(search.trim(), 300);
  const { data, isPending, error, refetch } = useAdminUsers({ role, status: status || undefined, q: q || undefined, page });
  const setUserStatus = useSetUserStatus();
  const ordersLabel = ROLES.find((r) => r.role === role)?.ordersLabel ?? ['order', 'orders'];

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Kind of account" className="flex flex-wrap gap-2">
        {ROLES.map((r) => (
          <button
            key={r.role}
            type="button"
            aria-pressed={role === r.role}
            onClick={() => {
              setRole(r.role);
              setPage(1);
            }}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${role === r.role ? 'border-brand-700 bg-brand-700 text-white' : 'border-stone-300 bg-white text-ink'}`}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <SearchInput
          label="Search people"
          placeholder="Search name or email"
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
        <select
          aria-label="Filter by account status"
          className={`${inputClass} sm:w-44`}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as UserStatus | '');
            setPage(1);
          }}
        >
          <option value="">Any status</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING">Waiting for approval</option>
          <option value="BLOCKED">Blocked</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {isPending && <Spinner label="Loading people…" />}
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {setUserStatus.isError && <ErrorMessage error={setUserStatus.error} />}
      {data && data.items.length === 0 && <p className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-8 text-center text-sm text-stone-500">Nobody matches.</p>}
      {data && data.items.length > 0 && (
        <ul aria-label="People" className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          {data.items.map((person) => (
            <PersonRow
              key={person.id}
              person={person}
              ordersLabel={ordersLabel}
              busy={setUserStatus.isPending}
              onSetStatus={(next) => setUserStatus.mutate({ id: person.id, status: next })}
            />
          ))}
        </ul>
      )}
      {data && <Pagination page={data.page} limit={data.limit} total={data.total} onChange={setPage} />}
    </div>
  );
}

function PersonRow({ person, ordersLabel, busy, onSetStatus }: { person: AdminUserRow; ordersLabel: [string, string]; busy: boolean; onSetStatus: (status: 'ACTIVE' | 'REJECTED' | 'BLOCKED') => void }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          {person.name}
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[person.status]}`}>{person.status}</span>
        </p>
        <p className="truncate text-sm text-stone-500">{person.email}</p>
        <p className="text-xs text-stone-400">
          {person.orders} {ordersLabel[person.orders === 1 ? 0 : 1]} · joined {joined.format(new Date(person.createdAt))}
        </p>
      </div>
      <div className="flex gap-2">
        {person.status === 'PENDING' && (
          <>
            <button type="button" className={buttonClass} disabled={busy} onClick={() => onSetStatus('ACTIVE')}>
              Approve
            </button>
            <button type="button" className={secondaryButtonClass} disabled={busy} onClick={() => onSetStatus('REJECTED')}>
              Reject
            </button>
          </>
        )}
        {person.status === 'ACTIVE' && (
          <button type="button" className={secondaryButtonClass} disabled={busy} onClick={() => onSetStatus('BLOCKED')} aria-label={`Block ${person.name}`}>
            Block
          </button>
        )}
        {(person.status === 'BLOCKED' || person.status === 'REJECTED') && (
          <button type="button" className={secondaryButtonClass} disabled={busy} onClick={() => onSetStatus('ACTIVE')} aria-label={`${person.status === 'BLOCKED' ? 'Unblock' : 'Approve'} ${person.name}`}>
            {person.status === 'BLOCKED' ? 'Unblock' : 'Approve'}
          </button>
        )}
      </div>
    </li>
  );
}
