import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TripExpensesPanel } from '../src/expenses/TripExpensesPanel';

const mOwner = '10000000-0000-4000-8000-000000000001';
const mEditor = '20000000-0000-4000-8000-000000000002';
const mViewer = '30000000-0000-4000-8000-000000000003';

const participantsPayload = {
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

  it('lets Owner set budget, record over-budget expenses with exact equal shares, edit, and delete', async () => {
    let budget: string | null = '50000';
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
          return new Response(JSON.stringify({ id: 't1', budget, version: 0 }));
        }
        if (url.endsWith('/budget') && method === 'PATCH') {
          budget = JSON.parse(String(options.body)).budget;
          return new Response(JSON.stringify({ id: 't1', budget, version: 1 }));
        }
        if (url.endsWith('/participants')) {
          return new Response(JSON.stringify(participantsPayload));
        }
        if (url.includes('/expenses?') && method === 'GET') {
          return new Response(
            JSON.stringify({
              page: 1,
              pageSize: 100,
              total: expensesList.length,
              items: expensesList,
            }),
          );
        }
        if (url.endsWith('/expenses') && method === 'POST') {
          const body = JSON.parse(String(options.body));
          const created = {
            id: 'exp-1',
            tripId: 't1',
            payerMemberId: body.payerMemberId,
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
          balancesList = [
            { memberId: mOwner, paid: '100000', allocated: '33334', balance: '66666' },
            { memberId: mEditor, paid: '0', allocated: '33333', balance: '-33333' },
            { memberId: mViewer, paid: '0', allocated: '33333', balance: '-33333' },
          ];
          return new Response(JSON.stringify(created), { status: 201 });
        }
        if (url.endsWith('/expenses/exp-1') && method === 'DELETE') {
          expensesList = [];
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
              pageSize: 100,
              total: balancesList.length,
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
    expect(screen.getByText('Group net: 0 VND')).toBeInTheDocument();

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

  it('supports editing expenses, server totalSpent across pages, and pagination controls', async () => {
    const page1Expense = {
      id: 'exp-1',
      tripId: 't1',
      payerMemberId: mOwner,
      amount: '40000',
      description: 'Coffee stop',
      incurredOn: '2026-12-01',
      shares: [
        { memberId: mOwner, amount: '20000' },
        { memberId: mEditor, amount: '20000' },
      ],
    };
    const page2Expense = {
      id: 'exp-2',
      tripId: 't1',
      payerMemberId: mOwner,
      amount: '60000',
      description: 'Museum tickets',
      incurredOn: '2026-12-01',
      shares: [
        { memberId: mOwner, amount: '30000' },
        { memberId: mEditor, amount: '30000' },
      ],
    };
    let current = { ...page1Expense };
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
        if (url.includes('/expenses?page=2')) {
          return new Response(
            JSON.stringify({ page: 2, pageSize: 20, total: 21, items: [page2Expense] }),
          );
        }
        if (url.includes('/expenses?page=1')) {
          return new Response(
            JSON.stringify({ page: 1, pageSize: 20, total: 21, items: [current] }),
          );
        }
        if (url.endsWith('/expenses/exp-1') && method === 'PATCH') {
          const body = JSON.parse(String(options.body));
          current = { ...current, description: body.description, amount: body.amount };
          return new Response(JSON.stringify(current));
        }
        return new Response(
          JSON.stringify({
            page: 1,
            pageSize: 20,
            total: 1,
            items: [{ memberId: mOwner, paid: '40000', allocated: '20000', balance: '20000' }],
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

    // totalSpent comes from server (100.000 VND) even when balances page only shows 40.000 VND
    expect(await screen.findByText('100.000 VND')).toBeInTheDocument();
    expect(screen.getByText('Over budget by 10.000 VND')).toBeInTheDocument();
    expect(screen.getByText('Expense history (21)')).toBeInTheDocument();

    // Edit expense flow
    fireEvent.click(screen.getByRole('button', { name: 'Edit Coffee stop' }));
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Specialty coffee' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save expense' }));
    expect(await screen.findByText('Expense updated.')).toBeInTheDocument();
    expect(screen.getByText('Specialty coffee')).toBeInTheDocument();

    // Next expenses page
    fireEvent.click(screen.getByRole('button', { name: 'Next expenses' }));
    expect(await screen.findByText('Museum tickets')).toBeInTheDocument();
    expect(seenUrls.some((u) => u.includes('/expenses?page=2&pageSize=20'))).toBe(true);
  });

  it('keeps Editor and Viewer read-only and invokes onExpired on 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.endsWith('/budget'))
          return new Response(JSON.stringify({ id: 't1', budget: null, version: 0 }));
        if (url.endsWith('/participants')) return new Response(JSON.stringify(participantsPayload));
        if (url.includes('/expenses?'))
          return new Response(JSON.stringify({ page: 1, pageSize: 100, total: 0, items: [] }));
        return new Response(JSON.stringify({ page: 1, pageSize: 100, total: 0, items: [] }));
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
      await screen.findByText('Only the Trip Owner can manage budgets and expenses.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save budget' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add expense' })).not.toBeInTheDocument();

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
