interface Props {
  name: string;
  quantity: number;
  onChange: (quantity: number) => void;
  disabled?: boolean;
  max?: number;
}

/** "− 2 +" control. Going below 1 removes the dish (quantity 0). */
export function QuantityStepper({ name, quantity, onChange, disabled, max = 20 }: Props) {
  const button = 'flex h-9 w-9 items-center justify-center text-lg font-bold text-brand-700 disabled:opacity-40';
  return (
    <div className="inline-flex items-center rounded-xl border border-brand-600 bg-white shadow-sm">
      <button type="button" className={button} disabled={disabled} aria-label={`Remove one ${name}`} onClick={() => onChange(quantity - 1)}>
        −
      </button>
      <span className="min-w-6 text-center text-sm font-bold text-brand-800" aria-live="polite" aria-label={`${quantity} in cart`}>
        {quantity}
      </span>
      <button type="button" className={button} disabled={disabled || quantity >= max} aria-label={`Add one more ${name}`} onClick={() => onChange(quantity + 1)}>
        +
      </button>
    </div>
  );
}
