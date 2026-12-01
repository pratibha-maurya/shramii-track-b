import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateOrderForm } from '../pages/customer/CreateOrderForm';
import { mockFetch, sentBody } from '../test/mockFetch';
import { customer, renderWithProviders } from '../test/utils';

describe('CreateOrderForm', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows an error for every empty field and sends nothing', async () => {
    const fetchMock = mockFetch({});
    renderWithProviders(<CreateOrderForm />, { user: customer });

    await userEvent.click(screen.getByRole('button', { name: 'Place order' }));

    expect(await screen.findByText('Describe the item')).toBeInTheDocument();
    expect(screen.getByText('Enter the full address')).toBeInTheDocument();
    expect(screen.getByText('Enter an amount')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects an item longer than the server allows, before sending anything', async () => {
    const fetchMock = mockFetch({});
    renderWithProviders(<CreateOrderForm />, { user: customer });

    // paste() instead of type(): typing 101 characters one by one is slow.
    await userEvent.click(screen.getByLabelText('Item'));
    await userEvent.paste('x'.repeat(101));
    await userEvent.click(screen.getByRole('button', { name: 'Place order' }));

    expect(await screen.findByText('Use 100 characters or fewer')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the order to the server and clears the form after success', async () => {
    const fetchMock = mockFetch({ 'POST /api/orders': { status: 201, body: { id: 'o1' } } });
    renderWithProviders(<CreateOrderForm />, { user: customer });

    await userEvent.type(screen.getByLabelText('Item'), 'Medicines');
    await userEvent.type(screen.getByLabelText('Delivery address'), '4 Hill Road, Mumbai');
    await userEvent.type(screen.getByLabelText('Amount (₹)'), '149');
    await userEvent.click(screen.getByRole('button', { name: 'Place order' }));

    // Wait until the form is empty again: that only happens after the server said OK.
    await vi.waitFor(() => expect(screen.getByLabelText('Item')).toHaveValue(''));
    expect(sentBody(fetchMock, 0)).toEqual({ item: 'Medicines', address: '4 Hill Road, Mumbai', amountRupees: 149 });
  });

  it("shows the server's error message if the order could not be created", async () => {
    mockFetch({ 'POST /api/orders': { status: 500, body: { message: 'Something went wrong' } } });
    renderWithProviders(<CreateOrderForm />, { user: customer });

    await userEvent.type(screen.getByLabelText('Item'), 'Medicines');
    await userEvent.type(screen.getByLabelText('Delivery address'), '4 Hill Road, Mumbai');
    await userEvent.type(screen.getByLabelText('Amount (₹)'), '149');
    await userEvent.click(screen.getByRole('button', { name: 'Place order' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
  });
});
