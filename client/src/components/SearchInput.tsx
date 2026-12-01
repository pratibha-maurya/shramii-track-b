import { inputClass } from './FormField';

/** Search box with a magnifier icon. The caller debounces the value before querying. */
export function SearchInput({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative flex-1">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" strokeLinecap="round" />
      </svg>
      <input type="search" aria-label={label} placeholder={placeholder} value={value} maxLength={50} onChange={(e) => onChange(e.target.value)} className={`${inputClass} pl-10`} />
    </div>
  );
}
