import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TripExpensesPanel } from '../src/expenses/TripExpensesPanel';

const mOwner = '10000000-0000-4000-8000-000000000001';
const mEditor = '20000000-0000-4000-8000-000000000002';
const mViewer = '30000000-0000-4000-8000-000000000003';

const participantsPayload = {
  currentMemberId: mOwner,
  items: [
    { memberId: mOwner, role: 'OWNER', active: true, displayName: 'Lan Owner' },
    { memberId: mEditor, role: 'EDITOR', active: true, displayName: 'Minh Editor' },
    { memberId: mViewer, role: 'VIEWER', active: true, displayName: 'Hoa Viewer' },
  ],
};

describe('TripExpensesPanel (US015 & US016)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('lets Owner set budget, record over-budget expenses, clear budget to null, re-set, and delete', async () => {
    let budget: string | null = '50000';
    let version = 0;
    let totalSpent = '0';
    const budgetPatchBodies: Array<{ budget: string | null; expectedVersion: number }> = [];
    let expensesList: Array<{
      id: string;
      tripId: string;
      payerMemberId: string;
      amount: string;
      description: string;
      incurredOn: string;
      shares: Array<{ memberId: string; amount: string }>;
    }> = [];
    let balancesList = [
      { memberId: mOwner, paid: '0', allocated: '0', balance: '0' },
      { memberId: mEditor, paid: '0', allocated: '0', balance: '0' },
      { memberId: mViewer, paid: '0', allocated: '0', balance: '0' },
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        const method = options.method || 'GET';
        if (url.endsWith('/budget') && method === 'GET') {
          return new Response(JSON.stringify({ id: 't1', budget, totalSpent, version }));
        }
        if (url.endsWith('/budget') && method === 'PATCH') {
          const parsed = JSON.parse(String(options.body));
          budgetPatchBodies.push(parsed);
          budget = parsed.budget;
          version += 1;
          return new Response(JSON.stringify({ id: 't1', budget, version }));
        }
        if (url.endsWith('/participants')) {
          return new Response(JSON.stringify(participantsPayload));
        }
        if (url.includes('/expenses?') && method === 'GET') {
          return new Response(
            JSON.stringify({
              page: 1,
              pageSize: 20,
              total: expensesList.length,
              items: expensesList,
            }),
          );
        }
        if (url.endsWith('/expenses') && method === 'POST') {
          const body = JSON.parse(String(options.body));
          expect(body).not.toHaveProperty('payerMemberId');
          const created = {
            id: 'exp-1',
            tripId: 't1',
            payerMemberId: mOwner,
            amount: body.amount,
            description: body.description,
            incurredOn: body.incurredOn,
            shares: [
              { memberId: mOwner, amount: '33334' },
              { memberId: mEditor, amount: '33333' },
              { memberId: mViewer, amount: '33333' },
            ],
          };
          expensesList = [created];
          totalSpent = '100000';
          balancesList = [
            { memberId: mOwner, paid: '100000', allocated: '33334', balance: '66666' },
            { memberId: mEditor, paid: '0', allocated: '33333', balance: '-33333' },
            { memberId: mViewer, paid: '0', allocated: '33333', balance: '-33333' },
          ];
          return new Response(JSON.stringify(created), { status: 201 });
        }
        if (url.endsWith('/expenses/exp-1') && method === 'DELETE') {
          expensesList = [];
          totalSpent = '0';
          balancesList = balancesList.map((b) => ({
            ...b,
            paid: '0',
            allocated: '0',
            balance: '0',
          }));
          return new Response(null, { status: 204 });
        }
        if (url.includes('/balances?')) {
          return new Response(
            JSON.stringify({
              page: 1,
              pageSize: 20,
              total: balancesList.length,
              groupNet: '0',
              items: balancesList,
            }),
          );
        }
        return new Response('{}', { status: 404 });
      }),
    );

    const confirmSpy = vi.fn(() => true);
    vi.stubGlobal('confirm', confirmSpy);
    Object.defineProperty(window, 'confirm', {
      value: confirmSpy,
      configurable: true,
      writable: true,
    });

    render(
      <TripExpensesPanel
        tripId="t1"
        role="OWNER"
        defaultDate="2026-12-01"
        onExpired={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByLabelText('Trip budget (VND)')).toHaveValue('50000');
    expect(screen.getAllByText('50.000 VND').length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Seafood dinner' },
    });
    fireEvent.change(screen.getByLabelText('Amount (VND)'), {
      target: { value: '100000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add expense' }));

    expect(await screen.findByText('Over budget by 50.000 VND')).toBeInTheDocument();
    expect(screen.getByText('Lan Owner: 33.334 VND')).toBeInTheDocument();
    expect(screen.getByText('Minh Editor: 33.333 VND')).toBeInTheDocument();
    expect(screen.getByText('Covered for others: 66.666 VND')).toBeInTheDocument();
    const contributions = screen.getAllByText('Still to contribute:');
    expect(contributions[0]).toHaveTextContent('Still to contribute: 0 VND');
    expect(contributions[1]).toHaveTextContent('Still to contribute: 33.333 VND');
    expect(contributions[2]).toHaveTextContent('Still to contribute: 33.333 VND');

    // Clear budget back to null via Clear budget button
    fireEvent.click(screen.getByRole('button', { name: 'Clear budget' }));
    expect(await screen.findByText('Trip budget cleared.')).toBeInTheDocument();
    expect(screen.getByText('Not set')).toBeInTheDocument();
    expect(screen.getByText('No limit set')).toBeInTheDocument();
    expect(screen.queryByText(/Over budget/)).not.toBeInTheDocument();
    expect(budgetPatchBodies[0]).toEqual({ budget: null, expectedVersion: 0 });

    // Re-set budget to 80000 -> over budget by 20.000 VND
    fireEvent.change(screen.getByLabelText('Trip budget (VND)'), {
      target: { value: '80000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save budget' }));
    expect(await screen.findByText('Trip budget updated.')).toBeInTheDocument();
    expect(screen.getByText('Over budget by 20.000 VND')).toBeInTheDocument();
    expect(budgetPatchBodies[1]).toEqual({ budget: '80000', expectedVersion: 1 });

    // Cancelled delete leaves expense untouched
    confirmSpy.mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Seafood dinner' }));
    expect(screen.getByText('Seafood dinner')).toBeInTheDocument();

    // Confirmed delete removes expense
    confirmSpy.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Seafood dinner' }));
    expect(await screen.findByText('Expense deleted.')).toBeInTheDocument();
    expect(screen.queryByText(/Over budget/)).not.toBeInTheDocument();
  });

  it('preserves inactive participant when editing historical expenses and supports Cancel edit', async () => {
    const participantsWithInactive = {
      currentMemberId: mOwner,
      items: [
        { memberId: mOwner, role: 'OWNER', active: true, displayName: 'Lan Owner' },
        { memberId: mEditor, role: 'EDITOR', active: true, displayName: 'Minh Editor' },
        { memberId: mViewer, role: 'VIEWER', active: false, displayName: 'Hoa Former' },
      ],
    };
    let current = {
      id: 'exp-hist',
      tripId: 't1',
      payerMemberId: mOwner,
      amount: '60000',
      description: 'Boat ride',
      incurredOn: '2026-12-01',
      shares: [
        { memberId: mOwner, amount: '30000' },
        { memberId: mViewer, amount: '30000' },
      ],
    };
    let lastPatchBody: Record<string, unknown> | null = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        const method = options.method || 'GET';
        if (url.endsWith('/budget')) {
          return new Response(
            JSON.stringify({ id: 't1', budget: '90000', totalSpent: '60000', version: 1 }),
          );
        }
        if (url.endsWith('/participants')) {
          return new Response(JSON.stringify(participantsWithInactive));
        }
        if (url.includes('/expenses?') && method === 'GET') {
          return new Response(
            JSON.stringify({ page: 1, pageSize: 20, total: 1, items: [current] }),
          );
        }
        if (url.endsWith('/expenses/exp-hist') && method === 'PATCH') {
          lastPatchBody = JSON.parse(String(options.body));
          current = { ...current, description: String(lastPatchBody?.description) };
          return new Response(JSON.stringify(current));
        }
        return new Response(
          JSON.stringify({
            page: 1,
            pageSize: 20,
            total: 2,
            groupNet: '0',
            items: [
              { memberId: mOwner, paid: '60000', allocated: '30000', balance: '30000' },
              { memberId: mViewer, paid: '0', allocated: '30000', balance: '-30000' },
            ],
          }),
        );
      }),
    );

    render(
      <TripExpensesPanel
        tripId="t1"
        role="OWNER"
        defaultDate="2026-12-01"
        onExpired={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByText('Boat ride')).toBeInTheDocument();
    // Inactive member is NOT offered for brand-new expenses
    expect(screen.queryByRole('checkbox', { name: 'Hoa Former (inactive)' })).toBeNull();

    // Start editing historical expense: inactive participant is preserved and labeled (inactive)
    fireEvent.click(screen.getByRole('button', { name: 'Edit Boat ride' }));
    expect(screen.getByLabelText('Paid by')).toHaveValue('Lan Owner');
    expect(screen.getByLabelText('Paid by')).toHaveAttribute('readonly');
    expect(screen.getByRole('checkbox', { name: 'Hoa Former (inactive)' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Lan Owner' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Minh Editor' })).not.toBeChecked();

    // Cancel edit returns form to create mode without inactive checkbox
    fireEvent.click(screen.getByRole('button', { name: 'Cancel edit' }));
    expect(screen.getByRole('heading', { name: 'Record shared expense' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Hoa Former (inactive)' })).toBeNull();

    // Re-enter edit and submit typo fix -> preserves inactive participants
    fireEvent.click(screen.getByRole('button', { name: 'Edit Boat ride' }));
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Lantern boat ride' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save expense' }));
    expect(await screen.findByText('Expense updated.')).toBeInTheDocument();
    expect(lastPatchBody).not.toHaveProperty('payerMemberId');
    expect(lastPatchBody).toMatchObject({
      participantMemberIds: [mOwner, mViewer],
      description: 'Lantern boat ride',
    });
  });

  it('shows contributions across paginated balances and paginates expenses', async () => {
    const page1Expense = {
      id: 'exp-1',
      tripId: 't1',
      payerMemberId: mOwner,
      amount: '50000',
      description: 'Coffee stop',
      incurredOn: '2026-12-01',
      shares: [{ memberId: mEditor, amount: '50000' }],
    };
    const page2Expense = {
      id: 'exp-2',
      tripId: 't1',
      payerMemberId: mOwner,
      amount: '50000',
      description: 'Museum tickets',
      incurredOn: '2026-12-01',
      shares: [{ memberId: mEditor, amount: '50000' }],
    };
    let expensesTotal = 21;
    let page2Items = [page2Expense];
    const seenUrls: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        const method = options.method || 'GET';
        seenUrls.push(`${method} ${url}`);
        if (url.endsWith('/budget')) {
          return new Response(
            JSON.stringify({ id: 't1', budget: '90000', totalSpent: '100000', version: 1 }),
          );
        }
        if (url.endsWith('/participants')) {
          return new Response(JSON.stringify(participantsPayload));
        }
        if (url.endsWith('/expenses/exp-2') && method === 'DELETE') {
          expensesTotal = 20;
          page2Items = [];
          return new Response(null, { status: 204 });
        }
        if (url.includes('/expenses?page=2')) {
          return new Response(
            JSON.stringify({ page: 2, pageSize: 20, total: expensesTotal, items: page2Items }),
          );
        }
        if (url.includes('/expenses?page=1')) {
          return new Response(
            JSON.stringify({ page: 1, pageSize: 20, total: expensesTotal, items: [page1Expense] }),
          );
        }
        if (url.includes('/balances?page=2')) {
          return new Response(
            JSON.stringify({
              page: 2,
              pageSize: 20,
              total: 21,
              groupNet: '0',
              items: [{ memberId: mEditor, paid: '0', allocated: '50000', balance: '-50000' }],
            }),
          );
        }
        return new Response(
          JSON.stringify({
            page: 1,
            pageSize: 20,
            total: 21,
            groupNet: '0',
            items: [{ memberId: mOwner, paid: '50000', allocated: '0', balance: '50000' }],
          }),
        );
      }),
    );

    render(
      <TripExpensesPanel
        tripId="t1"
        role="OWNER"
        defaultDate="2026-12-01"
        onExpired={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByText('100.000 VND')).toBeInTheDocument();
    expect(screen.getByText('Over budget by 10.000 VND')).toBeInTheDocument();
    expect(screen.getByText('Covered for others: 50.000 VND')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next balances' }));
    await waitFor(() =>
      expect(screen.getByText('Still to contribute:')).toHaveTextContent('50.000 VND'),
    );
    expect(screen.queryByText(/Covered for others/)).toBeNull();
    expect(seenUrls.some((u) => u.includes('/balances?page=2&pageSize=20'))).toBe(true);

    // Paginate expenses to page 2
    fireEvent.click(screen.getByRole('button', { name: 'Next expenses' }));
    expect(await screen.findByText('Museum tickets')).toBeInTheDocument();
    expect(seenUrls.some((u) => u.includes('/expenses?page=2&pageSize=20'))).toBe(true);

    // Deleting the last item on page 2 steps back to page 1 cleanly
    const confirmSpy = vi.fn(() => true);
    vi.stubGlobal('confirm', confirmSpy);
    Object.defineProperty(window, 'confirm', {
      value: confirmSpy,
      configurable: true,
      writable: true,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Delete Museum tickets' }));
    expect(await screen.findByText('Coffee stop')).toBeInTheDocument();
    expect(screen.getByText('Expense history (20)')).toBeInTheDocument();
  });

  it('reloads latest version on 409 stale budget conflict, shows alerts on validation/API errors, and disables controls while busy', async () => {
    let version = 1;
    let budget: string | null = '50000';
    let resolveSlowSave: ((res: Response) => void) | null = null;
    const sentVersions: number[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        const method = options.method || 'GET';
        if (url.endsWith('/budget') && method === 'GET') {
          return new Response(JSON.stringify({ id: 't1', budget, totalSpent: '0', version }));
        }
        if (url.endsWith('/budget') && method === 'PATCH') {
          const parsed = JSON.parse(String(options.body));
          sentVersions.push(parsed.expectedVersion);
          if (parsed.expectedVersion === 1) {
            // Simulate concurrent update on server before returning 409
            version = 2;
            budget = '75000';
            return new Response(
              JSON.stringify({
                code: 'STALE_TRIP_VERSION',
                message: 'Trip version is stale. Reload the latest budget before saving.',
              }),
              { status: 409 },
            );
          }
          return new Promise<Response>((resolve) => {
            resolveSlowSave = resolve;
          });
        }
        if (url.endsWith('/participants')) return new Response(JSON.stringify(participantsPayload));
        if (url.includes('/expenses?'))
          return new Response(JSON.stringify({ page: 1, pageSize: 20, total: 0, items: [] }));
        if (url.endsWith('/expenses') && method === 'POST') {
          return new Response(JSON.stringify({ message: 'Server failed to save expense.' }), {
            status: 500,
          });
        }
        return new Response(
          JSON.stringify({ page: 1, pageSize: 20, total: 0, groupNet: '0', items: [] }),
        );
      }),
    );

    render(
      <TripExpensesPanel
        tripId="t1"
        role="OWNER"
        defaultDate="2026-12-01"
        onExpired={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(await screen.findByLabelText('Trip budget (VND)')).toHaveValue('50000');

    // Client-side validation error for invalid budget string
    fireEvent.change(screen.getByLabelText('Trip budget (VND)'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save budget' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Budget must be a non-negative integer VND amount or left empty to clear.',
    );

    // Client-side validation error for expense amount
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Lunch' } });
    fireEvent.change(screen.getByLabelText('Amount (VND)'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add expense' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Expense amount must be a positive integer VND value.',
    );

    // API error surfaces in role="alert"
    fireEvent.change(screen.getByLabelText('Amount (VND)'), { target: { value: '15000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add expense' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Server failed to save expense.');

    // 409 stale version refreshes budget & version and alerts user
    fireEvent.change(screen.getByLabelText('Trip budget (VND)'), { target: { value: '90000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save budget' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Trip version is stale');
    expect(screen.getByLabelText('Trip budget (VND)')).toHaveValue('75000');

    // Retry sends refreshed expectedVersion=2 and disables controls while busy
    fireEvent.change(screen.getByLabelText('Trip budget (VND)'), { target: { value: '95000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save budget' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save budget' })).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    expect(sentVersions).toEqual([1, 2]);

    resolveSlowSave!(new Response(JSON.stringify({ id: 't1', budget: '95000', version: 3 })));
    expect(await screen.findByText('Trip budget updated.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save budget' })).toBeEnabled();
  });

  it.each([
    ['OWNER', mOwner, mViewer, true],
    ['EDITOR', mEditor, mOwner, true],
    ['VIEWER', mViewer, mEditor, false],
  ] as const)(
    'US015-AC05..07: %s actions depend on the payer and confirmation',
    async (role, currentMemberId, otherMemberId, canDeleteOther) => {
      const items = [currentMemberId, otherMemberId].map((payerMemberId, index) => ({
        id: 'expense-' + index,
        tripId: 't1',
        payerMemberId,
        amount: '100',
        description: index === 0 ? 'Taxi' : 'Dinner',
        incurredOn: '2026-12-01',
        shares: [{ memberId: payerMemberId, amount: '100' }],
      }));
      const fetchMock = vi.fn(async (input: unknown, options: RequestInit = {}) => {
        const url = String(input);
        if (options.method === 'DELETE') return new Response(null, { status: 204 });
        if (url.endsWith('/budget'))
          return Response.json({ id: 't1', budget: null, totalSpent: '200', version: 0 });
        if (url.endsWith('/participants'))
          return Response.json({ ...participantsPayload, currentMemberId });
        if (url.includes('/expenses?'))
          return Response.json({ page: 1, pageSize: 20, total: items.length, items });
        return Response.json({ page: 1, pageSize: 20, total: 0, groupNet: '0', items: [] });
      });
      vi.stubGlobal('fetch', fetchMock);
      const confirm = vi.fn(() => false);
      vi.stubGlobal('confirm', confirm);
      render(
        <TripExpensesPanel
          tripId="t1"
          role={role}
          defaultDate="2026-12-01"
          onExpired={vi.fn()}
          onClose={vi.fn()}
        />,
      );
      expect(await screen.findByRole('button', { name: 'Edit Taxi' })).toBeEnabled();
      expect(screen.queryByRole('button', { name: 'Edit Dinner' })).not.toBeInTheDocument();
      const own = screen.getByRole('button', { name: 'Delete Taxi' });
      expect(own).toBeEnabled();
      fireEvent.click(own);
      const other = screen.queryByRole('button', { name: 'Delete Dinner' });
      if (canDeleteOther) {
        expect(other).toBeEnabled();
        fireEvent.click(other!);
      } else {
        expect(other).not.toBeInTheDocument();
      }
      expect(confirm).toHaveBeenCalledTimes(canDeleteOther ? 2 : 1);
      expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'DELETE')).toBe(false);
    },
  );

  it('allows Editor expenses without budget access and invokes onExpired on 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.endsWith('/budget'))
          return new Response(
            JSON.stringify({ id: 't1', budget: null, totalSpent: '0', version: 0 }),
          );
        if (url.endsWith('/participants'))
          return new Response(JSON.stringify({ ...participantsPayload, currentMemberId: mEditor }));
        if (url.includes('/expenses?'))
          return new Response(JSON.stringify({ page: 1, pageSize: 20, total: 0, items: [] }));
        return new Response(
          JSON.stringify({ page: 1, pageSize: 20, total: 0, groupNet: '0', items: [] }),
        );
      }),
    );

    const { rerender } = render(
      <TripExpensesPanel
        tripId="t1"
        role="EDITOR"
        defaultDate="2026-12-01"
        onExpired={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(
      await screen.findByText('Only the Trip Owner can manage the budget.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save budget' })).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Add expense' })).toBeEnabled();
    expect(screen.getByLabelText('Paid by')).toHaveValue('Minh Editor');

    const onExpired = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 401 })),
    );
    rerender(
      <TripExpensesPanel
        tripId="t2"
        role="VIEWER"
        defaultDate="2026-12-01"
        onExpired={onExpired}
        onClose={vi.fn()}
      />,
    );
    await waitFor(() => expect(onExpired).toHaveBeenCalled());
  });
});
