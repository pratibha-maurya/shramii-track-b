import { useState } from 'react';
import { useShareLocation, type ShareState } from '../../hooks/useShareLocation';

const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' });

/** What the agent sees under the switch, for every state of the GPS. */
function describe(state: ShareState): { text: string; tone: 'ok' | 'warn' | 'muted' } {
  switch (state.kind) {
    case 'off':
      return { text: 'Off. The customer sees a simulated route.', tone: 'muted' };
    case 'starting':
      return { text: 'Asking your phone for GPS…', tone: 'muted' };
    case 'sharing':
      return {
        text: state.lastSentAt
          ? `Sharing · last sent ${time.format(state.lastSentAt)}${state.accuracy ? ` · accurate to ${Math.round(state.accuracy)} m` : ''}`
          : 'Sharing',
        tone: 'ok',
      };
    case 'paused':
      return { text: 'Paused while this page is in the background (saves battery).', tone: 'warn' };
    case 'denied':
      return { text: 'Location permission was refused. Allow it in your browser settings to share. The customer sees a simulated route meanwhile.', tone: 'warn' };
    case 'unavailable':
      return { text: state.message, tone: 'warn' };
  }
}

const TONE = { ok: 'text-brand-800', warn: 'text-amber-800', muted: 'text-stone-500' } as const;

/** The agent's "Share my live location" switch for one delivery. GPS stops when switched off or the page closes. */
export function ShareLocationPanel({ orderId }: { orderId: string }) {
  const [enabled, setEnabled] = useState(false);
  const state = useShareLocation(orderId, enabled);
  const { text, tone } = describe(state);

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-stone-200 p-4">
      <label className="flex items-center justify-between gap-3 font-semibold">
        Share my live location
        <input type="checkbox" role="switch" className="h-5 w-9 accent-brand-700" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
      </label>
      <p role="status" className={`text-xs ${TONE[tone]}`}>
        {text}
      </p>
    </div>
  );
}
