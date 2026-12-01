import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ErrorMessage } from '../../components/Feedback';
import { buttonClass, FormField, secondaryButtonClass } from '../../components/FormField';
import { useCreateAddress } from '../../hooks/useCart';
import { addressFormSchema, type AddressFormValues } from '../../schemas/address';
import type { Address, LatLng } from '../../types';
import { AddressMapPicker } from './AddressMapPicker';

/** Where the pin starts: the middle of Patna, where we deliver. */
export const PATNA_CENTRE: LatLng = { lat: 25.6093, lng: 85.1376 };

interface Props {
  onSaved: (address: Address) => void;
  onCancel?: () => void;
}

/** New delivery address: name, street and landmark (validated with Zod) plus a pin on the map. */
export function AddressForm({ onSaved, onCancel }: Props) {
  const [location, setLocation] = useState<LatLng>(PATNA_CENTRE);
  const create = useCreateAddress();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AddressFormValues>({ resolver: zodResolver(addressFormSchema), defaultValues: { label: 'Home', line1: '', landmark: '' } });

  const onSubmit = (values: AddressFormValues) =>
    create.mutate({ ...values, landmark: values.landmark || undefined, location }, { onSuccess: onSaved });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4" aria-label="New address">
      <FormField label="Save as" placeholder="Home, Work…" registration={register('label')} error={errors.label} />
      <FormField label="Flat / house and street" placeholder="Flat 4B, Sunrise Apartments, Boring Road" registration={register('line1')} error={errors.line1} />
      <FormField label="Landmark (optional)" placeholder="Near the post office" registration={register('landmark')} error={errors.landmark} />
      <AddressMapPicker value={location} onChange={setLocation} />
      {create.isError && <ErrorMessage error={create.error} />}
      <div className="flex gap-2">
        <button type="submit" className={buttonClass} disabled={create.isPending}>
          {create.isPending ? 'Saving…' : 'Save address'}
        </button>
        {onCancel && (
          <button type="button" className={secondaryButtonClass} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
