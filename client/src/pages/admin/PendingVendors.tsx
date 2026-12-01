import { ErrorMessage } from '../../components/Feedback';
import { buttonClass, secondaryButtonClass } from '../../components/FormField';
import { useAdminUsers, useSetUserStatus } from '../../hooks/useAdmin';

const joined = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

/** Restaurant owners who signed up and are waiting for an admin. Hidden when nobody is waiting. */
export function PendingVendors() {
  const { data, error, refetch } = useAdminUsers({ role: 'VENDOR', status: 'PENDING', page: 1 });
  const setStatus = useSetUserStatus();
  if (error) return <ErrorMessage error={error} onRetry={() => void refetch()} />;
  if (!data?.items.length) return null;

  return (
    <section aria-labelledby="pending-heading" className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
      <h2 id="pending-heading" className="font-bold text-amber-900">
        Restaurant owners waiting for approval ({data.total})
      </h2>
      <ul className="flex flex-col gap-2">
        {data.items.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 text-sm shadow-sm">
            <span>
              <span className="font-semibold">{v.name}</span> · {v.email}
              <span className="block text-xs text-stone-500">Signed up {joined.format(new Date(v.createdAt))}</span>
            </span>
            <span className="flex gap-2">
              <button type="button" className={buttonClass} disabled={setStatus.isPending} onClick={() => setStatus.mutate({ id: v.id, status: 'ACTIVE' })}>
                Approve
              </button>
              <button type="button" className={secondaryButtonClass} disabled={setStatus.isPending} onClick={() => setStatus.mutate({ id: v.id, status: 'REJECTED' })}>
                Reject
              </button>
            </span>
          </li>
        ))}
      </ul>
      {setStatus.isError && <ErrorMessage error={setStatus.error} />}
    </section>
  );
}
