import { useState } from 'react';
import { ordersApi } from '../../api/endpoints';
import { errorMessage } from '../../components/Feedback';
import { buttonClass } from '../../components/FormField';
import { useOrderMutation } from '../../hooks/useOrders';
import type { Agent } from '../../types';

export function AssignControl({ orderId, agents }: { orderId: string; agents: Agent[] }) {
  const [agentId, setAgentId] = useState('');
  const assign = useOrderMutation((id: string) => ordersApi.assign(orderId, id));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Choose agent"
        value={agentId}
        onChange={(e) => setAgentId(e.target.value)}
        className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
      >
        <option value="">Choose agent…</option>
        {agents.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
      <button type="button" className={buttonClass} disabled={!agentId || assign.isPending} onClick={() => assign.mutate(agentId)}>
        {assign.isPending ? 'Assigning…' : 'Assign'}
      </button>
      {assign.isError && (
        <span role="alert" className="text-xs font-medium text-red-700">
          {errorMessage(assign.error)}
        </span>
      )}
    </div>
  );
}
