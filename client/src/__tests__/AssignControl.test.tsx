import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AssignControl } from '../pages/admin/AssignControl';
import { mockFetch, sentBody } from '../test/mockFetch';
import { admin, renderWithProviders } from '../test/utils';

const agents = [
  { id: 'agent-1', name: 'Ravi Agent', email: 'agent@shramii.test' },
  { id: 'agent-2', name: 'Meena Agent', email: 'agent2@shramii.test' },
];

describe('AssignControl (admin assigns an order)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps Assign disabled until an agent is chosen, then sends the chosen agent', async () => {
    const fetchMock = mockFetch({ 'PATCH /api/orders/o1/assign': { body: { id: 'o1', status: 'ASSIGNED' } } });
    renderWithProviders(<AssignControl orderId="o1" agents={agents} />, { user: admin });

    expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled();

    await userEvent.selectOptions(screen.getByLabelText('Choose agent'), 'Meena Agent');
    await userEvent.click(screen.getByRole('button', { name: 'Assign' }));

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(sentBody(fetchMock, 0)).toEqual({ agentId: 'agent-2' });
  });

  it("shows the server's error, for example when the order is no longer PAID", async () => {
    mockFetch({ 'PATCH /api/orders/o1/assign': { status: 409, body: { message: 'Cannot move an order from ASSIGNED to ASSIGNED' } } });
    renderWithProviders(<AssignControl orderId="o1" agents={agents} />, { user: admin });

    await userEvent.selectOptions(screen.getByLabelText('Choose agent'), 'Ravi Agent');
    await userEvent.click(screen.getByRole('button', { name: 'Assign' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot move an order from ASSIGNED to ASSIGNED');
  });
});
