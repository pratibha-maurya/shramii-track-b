import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { ordersApi } from '../../api/endpoints';
import { ErrorMessage } from '../../components/Feedback';
import { buttonClass, FormField } from '../../components/FormField';
import { useOrderMutation } from '../../hooks/useOrders';
import { createOrderSchema, type CreateOrderInput } from '../../schemas/order';

export function CreateOrderForm() {
  const create = useOrderMutation(ordersApi.create);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateOrderInput>({ resolver: zodResolver(createOrderSchema) });

  const onSubmit = (values: CreateOrderInput) => create.mutate(values, { onSuccess: () => reset() });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6 lg:grid-cols-[2fr_3fr_1fr_auto] lg:items-start">
      <FormField label="Item" placeholder="e.g. Groceries" registration={register('item')} error={errors.item} />
      <FormField label="Delivery address" placeholder="Flat, street, city" registration={register('address')} error={errors.address} />
      <FormField
        label="Amount (₹)"
        type="number"
        min={1}
        step="0.01"
        registration={register('amountRupees', { valueAsNumber: true })}
        error={errors.amountRupees}
      />
      <button type="submit" className={`${buttonClass} sm:mt-7 sm:self-start`} disabled={create.isPending}>
        {create.isPending ? 'Placing…' : 'Place order'}
      </button>
      {create.isError && (
        <div className="sm:col-span-2 lg:col-span-4">
          <ErrorMessage error={create.error} />
        </div>
      )}
    </form>
  );
}
