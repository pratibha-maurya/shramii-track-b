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
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[2fr_3fr_1fr_auto] sm:items-start">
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
      <button type="submit" className={`${buttonClass} sm:mt-6`} disabled={create.isPending}>
        {create.isPending ? 'Placing…' : 'Place order'}
      </button>
      {create.isError && (
        <div className="sm:col-span-4">
          <ErrorMessage error={create.error} />
        </div>
      )}
    </form>
  );
}
