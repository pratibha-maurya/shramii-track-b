import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { DishInput } from '../../api/endpoints';
import { ErrorMessage } from '../../components/Feedback';
import { buttonClass, FormField, inputClass, secondaryButtonClass } from '../../components/FormField';
import { useAllCategories } from '../../hooks/useVendor';
import { dishFormSchema, type DishFormValues } from '../../schemas/restaurant';
import type { MenuItem } from '../../types';
import { PhotoPicker } from './PhotoPicker';

interface Props {
  dish?: MenuItem;
  pureVeg: boolean;
  saving: boolean;
  error: unknown;
  onSubmit: (input: DishInput) => void;
  onCancel: () => void;
}

const toFormValues = (d: MenuItem | undefined, pureVeg: boolean): DishFormValues => ({
  name: d?.name ?? '',
  description: d?.description ?? '',
  section: d?.section ?? '',
  category: d?.category ?? '',
  priceRupees: d ? d.price / 100 : Number.NaN, // NaN = empty number box
  isVeg: d?.isVeg ?? pureVeg,
  isBestseller: d?.isBestseller ?? false,
  isAvailable: d?.isAvailable ?? true,
  image: d?.image ?? '',
});

/** Add or edit a dish. A pure-veg restaurant can only have veg dishes, so there is no veg checkbox there. */
export function DishForm({ dish, pureVeg, saving, error, onSubmit, onCancel }: Props) {
  const { data: categories } = useAllCategories();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DishFormValues>({ resolver: zodResolver(dishFormSchema), defaultValues: toFormValues(dish, pureVeg) });

  // A pure-veg restaurant's dishes are always veg (the server enforces this too).
  const submit = (values: DishFormValues) => onSubmit({ ...values, isVeg: pureVeg || values.isVeg, image: values.image || null });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4 p-6" aria-label={dish ? `Edit ${dish.name}` : 'New dish'}>
      <h2 className="text-xl font-bold">{dish ? `Edit ${dish.name}` : 'Add a dish'}</h2>
      <FormField label="Dish name" registration={register('name')} error={errors.name} />
      <FormField label="Description (optional)" registration={register('description')} error={errors.description} />
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Menu section" placeholder="Starters" registration={register('section')} error={errors.section} />
        <FormField label="Price (₹)" type="number" step="0.01" min={1} registration={register('priceRupees', { valueAsNumber: true })} error={errors.priceRupees} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="dish-category" className="text-sm font-semibold text-ink">
          Food category
        </label>
        <select id="dish-category" className={inputClass} {...register('category')}>
          <option value="">Choose…</option>
          {categories?.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        {errors.category && <p className="text-xs font-medium text-red-600">{errors.category.message}</p>}
      </div>
      <div className="flex flex-wrap gap-4 text-sm font-semibold">
        {pureVeg ? (
          <span className="text-green-800">Veg (pure-veg restaurant)</span>
        ) : (
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-green-700" {...register('isVeg')} /> Veg
          </label>
        )}
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-brand-700" {...register('isBestseller')} /> Bestseller
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-brand-700" {...register('isAvailable')} /> Available now
        </label>
      </div>
      <PhotoPicker legend="Photo" registration={register('image')} allowNone />
      {error !== null && <ErrorMessage error={error} />}
      <div className="flex gap-2">
        <button type="submit" className={buttonClass} disabled={saving}>
          {saving ? 'Saving…' : dish ? 'Save changes' : 'Add dish'}
        </button>
        <button type="button" className={secondaryButtonClass} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
