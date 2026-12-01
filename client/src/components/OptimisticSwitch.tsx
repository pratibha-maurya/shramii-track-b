import { useState, type ReactNode } from 'react';

interface Props {
  /** The value saved on the server. */
  checked: boolean;
  /** Accessible name, e.g. "Dum Darbar shown on the site". */
  label: string;
  /** Visible text next to the switch; a function gets the value being shown (so text can flip with it). */
  children?: ReactNode | ((shown: boolean) => ReactNode);
  /** Save the new value; call `done` when the server has answered (success or failure). */
  onToggle: (next: boolean, done: () => void) => void;
  /** Size classes for the switch itself. */
  className?: string;
  /** Layout of the label that wraps the switch and its text. */
  labelClassName?: string;
}

/**
 * On/off switch that flips the moment it is clicked (optimistic), instead of waiting for the server.
 * While the change is on its way it shows the new value; afterwards it shows the server's value again,
 * so a refused change flips back by itself.
 */
export function OptimisticSwitch({ checked, label, children, onToggle, className = 'h-4 w-4', labelClassName = 'flex items-center gap-2 text-sm font-semibold' }: Props) {
  const [pending, setPending] = useState<boolean>();
  const shown = pending ?? checked;
  return (
    <label className={labelClassName}>
      <input
        type="checkbox"
        role="switch"
        className={`${className} accent-brand-700`}
        aria-label={label}
        checked={shown}
        disabled={pending !== undefined}
        onChange={(e) => {
          setPending(e.target.checked);
          onToggle(e.target.checked, () => setPending(undefined));
        }}
      />
      {typeof children === 'function' ? children(shown) : children}
    </label>
  );
}
