import type { FieldError, UseFormRegisterReturn } from 'react-hook-form';
import { Spinner } from '../../components/Feedback';
import { usePhotoLibrary } from '../../hooks/useVendor';

interface Props {
  legend: string;
  registration: UseFormRegisterReturn;
  error?: FieldError;
  /** Offer a "No photo" choice (value ''). */
  allowNone?: boolean;
}

/** Grid of the bundled photos. Each one is a real radio button, so it works with keyboard and screen readers. */
export function PhotoPicker({ legend, registration, error, allowNone = false }: Props) {
  const { data: photos, isPending } = usePhotoLibrary();
  const tile = 'relative block cursor-pointer overflow-hidden rounded-xl ring-2 ring-transparent has-[:checked]:ring-brand-600 has-[:focus-visible]:ring-brand-300';

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold text-ink">{legend}</legend>
      {isPending ? (
        <Spinner label="Loading photos…" />
      ) : (
        <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto p-1 sm:grid-cols-6">
          {allowNone && (
            <label className={`${tile} flex aspect-[4/3] items-center justify-center bg-stone-100 text-xs font-semibold text-stone-600`}>
              <input type="radio" value="" className="sr-only" {...registration} />
              No photo
            </label>
          )}
          {photos?.map((p) => (
            <label key={p.path} className={tile} title={p.label}>
              <input type="radio" value={p.path} className="sr-only" aria-label={p.label} {...registration} />
              <img src={p.path} alt="" width={96} height={72} loading="lazy" className="aspect-[4/3] w-full object-cover" />
            </label>
          ))}
        </div>
      )}
      {error && <p className="text-xs font-medium text-red-600">{error.message}</p>}
    </fieldset>
  );
}
