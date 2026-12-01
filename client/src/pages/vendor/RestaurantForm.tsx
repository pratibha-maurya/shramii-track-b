import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { RestaurantInput } from '../../api/endpoints';
import { ErrorMessage } from '../../components/Feedback';
import { buttonClass, FormField } from '../../components/FormField';
import { LocationPicker, PATNA_CENTRE } from '../../components/LocationPicker';
import { restaurantFormSchema, splitCuisines, type RestaurantFormValues } from '../../schemas/restaurant';
import type { LatLng, RestaurantDetail } from '../../types';
import { PhotoPicker } from './PhotoPicker';

interface Props {
  /** Editing an existing restaurant; leave out to set up a new one. */
  restaurant?: RestaurantDetail;
  submitLabel: string;
  saving: boolean;
  error: unknown;
  onSubmit: (input: RestaurantInput) => void;
}

const toFormValues = (r?: RestaurantDetail): RestaurantFormValues => ({
  name: r?.name ?? '',
  description: r?.description ?? '',
  cuisines: r?.cuisines.join(', ') ?? '',
  image: r?.image ?? '',
  area: r?.area ?? '',
  address: r?.address ?? '',
  costForTwoRupees: r ? r.costForTwo / 100 : 400,
  deliveryMinutes: r?.deliveryMinutes ?? 30,
  pureVeg: r?.pureVeg ?? false,
  opensAt: r?.opensAt ?? '10:00',
  closesAt: r?.closesAt ?? '22:00',
  acceptingOrders: r?.acceptingOrders ?? true,
});

/** Restaurant details (used for setting up and for editing). Validated with Zod before anything is sent. */
export function RestaurantForm({ restaurant, submitLabel, saving, error, onSubmit }: Props) {
  const [location, setLocation] = useState<LatLng>(restaurant?.location ?? PATNA_CENTRE);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RestaurantFormValues>({ resolver: zodResolver(restaurantFormSchema), defaultValues: toFormValues(restaurant) });

  const submit = (values: RestaurantFormValues) => onSubmit({ ...values, cuisines: splitCuisines(values.cuisines), location });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-5" aria-label="Restaurant details">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Restaurant name" registration={register('name')} error={errors.name} />
        <FormField label="Cuisines (comma-separated)" placeholder="Biryani, Mughlai" registration={register('cuisines')} error={errors.cuisines} />
      </div>
      <FormField label="Short description" registration={register('description')} error={errors.description} />
      <PhotoPicker legend="Cover photo" registration={register('image')} error={errors.image} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Area" placeholder="Boring Road" registration={register('area')} error={errors.area} />
        <FormField label="Full address" registration={register('address')} error={errors.address} />
      </div>
      <LocationPicker label="Restaurant location (pickup point for agents)" value={location} onChange={setLocation} />
      <div className="grid gap-4 sm:grid-cols-4">
        <FormField label="Cost for two (₹)" type="number" min={50} registration={register('costForTwoRupees', { valueAsNumber: true })} error={errors.costForTwoRupees} />
        <FormField label="Delivery time (min)" type="number" min={10} registration={register('deliveryMinutes', { valueAsNumber: true })} error={errors.deliveryMinutes} />
        <FormField label="Opens at" type="time" registration={register('opensAt')} error={errors.opensAt} />
        <FormField label="Closes at" type="time" registration={register('closesAt')} error={errors.closesAt} />
      </div>
      <div className="flex flex-wrap gap-5 text-sm font-semibold">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-green-700" {...register('pureVeg')} /> Pure veg restaurant
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-brand-700" {...register('acceptingOrders')} /> Taking orders
        </label>
      </div>
      {error !== null && <ErrorMessage error={error} />}
      <button type="submit" className={`${buttonClass} self-start`} disabled={saving}>
        {saving ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
