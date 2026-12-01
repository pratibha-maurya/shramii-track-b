import { useMemo, useState } from 'react';
import type { DishInput } from '../../api/endpoints';
import { VegMark } from '../../components/catalog/Badges';
import { ErrorMessage, errorMessage } from '../../components/Feedback';
import { buttonClass, dangerButtonClass, secondaryButtonClass } from '../../components/FormField';
import { Modal } from '../../components/Modal';
import { useAddDish, useDeleteDish, useUpdateDish } from '../../hooks/useVendor';
import { formatPrice } from '../../lib/format';
import type { MenuItem, RestaurantDetail } from '../../types';
import { DishForm } from './DishForm';

/** 'new' = the add-dish form; a MenuItem = editing that dish. */
type Editing = 'new' | MenuItem | null;

export function MenuManager({ restaurant }: { restaurant: RestaurantDetail }) {
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<MenuItem | null>(null);
  const addDish = useAddDish();
  const updateDish = useUpdateDish();
  const deleteDish = useDeleteDish();

  const sections = useMemo(() => {
    const groups = new Map<string, MenuItem[]>();
    for (const d of restaurant.menu) groups.set(d.section, [...(groups.get(d.section) ?? []), d]);
    return [...groups];
  }, [restaurant.menu]);

  const save = (input: DishInput) => {
    const close = { onSuccess: () => setEditing(null) };
    if (editing === 'new') addDish.mutate(input, close);
    else if (editing) updateDish.mutate({ id: editing.id, changes: input }, close);
  };
  const saving = addDish.isPending || updateDish.isPending;

  return (
    <section className="flex flex-col gap-4" aria-label="Menu">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone-600">
          {restaurant.menu.length} dishes · changes show on your public page straight away.
        </p>
        <button type="button" className={buttonClass} onClick={() => setEditing('new')}>
          + Add dish
        </button>
      </div>

      {sections.map(([section, dishes]) => (
        <div key={section} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
          <h3 className="mb-2 text-lg font-bold">{section}</h3>
          <ul className="divide-y divide-stone-100">
            {dishes.map((dish) => (
              <li key={dish.id} className="flex flex-wrap items-center gap-3 py-3">
                {dish.image ? (
                  <img src={dish.image} alt="" width={56} height={42} className="h-11 w-14 rounded-lg object-cover" />
                ) : (
                  <span className="h-11 w-14 rounded-lg bg-stone-100" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-semibold">
                    <VegMark isVeg={dish.isVeg} />
                    <span className="truncate">{dish.name}</span>
                  </p>
                  <p className="text-sm text-stone-500">{formatPrice(dish.price)}</p>
                </div>
                <AvailabilitySwitch dish={dish} />
                <button type="button" className={secondaryButtonClass} onClick={() => setEditing(dish)} aria-label={`Edit ${dish.name}`}>
                  Edit
                </button>
                <button type="button" className="text-sm font-semibold text-stone-500 hover:text-red-700" onClick={() => setDeleting(dish)} aria-label={`Delete ${dish.name}`}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {restaurant.menu.length === 0 && (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-8 text-center text-sm text-stone-500">No dishes yet. Add your first dish.</p>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'Add a dish' : `Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <DishForm
            dish={editing === 'new' ? undefined : editing}
            pureVeg={restaurant.pureVeg}
            saving={saving}
            error={editing === 'new' ? addDish.error : updateDish.error}
            onSubmit={save}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
      {deleting && (
        <Modal title={`Delete ${deleting.name}?`} role="alertdialog" onClose={() => setDeleting(null)}>
          <div className="flex flex-col gap-4 p-6">
            <h2 className="text-xl font-bold">Delete {deleting.name}?</h2>
            <p className="text-sm text-stone-600">It disappears from your menu and from customers' carts. Past orders keep their copy.</p>
            {deleteDish.isError && <ErrorMessage error={deleteDish.error} />}
            <div className="flex justify-end gap-2">
              <button type="button" className={secondaryButtonClass} onClick={() => setDeleting(null)}>
                Keep it
              </button>
              <button
                type="button"
                className={dangerButtonClass}
                disabled={deleteDish.isPending}
                onClick={() => deleteDish.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
              >
                Delete dish
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

/**
 * "Available / Hidden" switch for one dish. It flips at once (optimistic), then the server's answer
 * replaces it; if the server refuses, it flips back and shows why.
 */
function AvailabilitySwitch({ dish }: { dish: MenuItem }) {
  const update = useUpdateDish();
  const [optimistic, setOptimistic] = useState<boolean>();
  const shown = optimistic ?? dish.isAvailable;

  return (
    <label className="flex items-center gap-2 text-sm font-semibold">
      <input
        type="checkbox"
        role="switch"
        className="h-4 w-4 accent-brand-700"
        checked={shown}
        disabled={update.isPending}
        aria-label={`${dish.name} available`}
        onChange={(e) => {
          setOptimistic(e.target.checked);
          update.mutate({ id: dish.id, changes: { isAvailable: e.target.checked } }, { onSettled: () => setOptimistic(undefined) });
        }}
      />
      <span className={shown ? 'text-brand-700' : 'text-stone-400'}>{shown ? 'Available' : 'Hidden'}</span>
      {update.isError && <span role="alert" className="text-xs text-red-700">{errorMessage(update.error)}</span>}
    </label>
  );
}
