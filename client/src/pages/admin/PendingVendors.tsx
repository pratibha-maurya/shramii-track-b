import { ErrorMessage } from '../../components/Feedback';
import { buttonClass, secondaryButtonClass } from '../../components/FormField';
import { usePendingVendors, useSetVendorStatus } from '../../hooks/useVendor';

const joined = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

/** Restaurant owners who signed up and are waiting for an admin. Hidden when nobody is waiting. */
export function PendingVendors() {
  const { data, error, refetch } = usePendingVendors();
  const setStatus = useSetVendorStatus();
  if (error) return <ErrorMessage error={error} onRetry={() => void refetch()} />;
  if (!data?.length) return null;

  return (
    <section aria-labelledby="pending-heading" className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
      <h2 id="pending-heading" className="font-bold text-amber-900">
        Restaurant owners waiting for approval ({data.length})
      </h2>
      <ul className="flex flex-col gap-2">
        {data.map((v) => (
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
