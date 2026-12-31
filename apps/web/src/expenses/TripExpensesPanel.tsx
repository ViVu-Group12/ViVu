import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiFailure } from '../api';
import './expenses.css';

export type TripParticipant = {
  memberId: string;
  role: 'OWNER' | 'EDITOR' | 'VIEWER';
  active: boolean;
  displayName: string;
};

export type ExpenseShare = {
  memberId: string;
  amount: string;
};

export type TripExpense = {
  id: string;
  tripId: string;
  payerMemberId: string;
  amount: string;
  description: string;
  incurredOn: string;
  shares: ExpenseShare[];
};

export type MemberBalance = {
  memberId: string;
  paid: string;
  allocated: string;
  balance: string;
};

type PageResponse<T> = {
  page: number;
  pageSize: number;
  total: number;
  items: T[];
};

type BalancesPageResponse = PageResponse<MemberBalance> & {
  groupNet?: string;
};

function formatVnd(raw: string | bigint): string {
  const value = typeof raw === 'bigint' ? raw : BigInt(raw);
  const abs = value < 0n ? -value : value;
  const formatted = new Intl.NumberFormat('vi-VN').format(abs);
  return `${value < 0n ? '-' : ''}${formatted} VND`;
}

function initialsFor(name: string): string {
  const parts = name
    .replace(/\s*\(inactive\)\s*$/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function TripExpensesPanel({
  tripId,
  role,
  defaultDate,
  variant = 'drawer',
  refreshKey = 0,
  onExpired,
  onClose,
}: {
  tripId: string;
  role: 'OWNER' | 'EDITOR' | 'VIEWER';
  defaultDate: string;
  variant?: 'page' | 'drawer';
  refreshKey?: number;
  onExpired: () => void;
  onClose?: () => void;
}) {
  const isOwner = role === 'OWNER';
  const isPage = variant === 'page';
  const PAGE_SIZE = 20;
  const [budget, setBudget] = useState<string | null>(null);
  const [budgetVersion, setBudgetVersion] = useState(0);
  const [totalSpentServer, setTotalSpentServer] = useState<string | null>(null);
  const [budgetInput, setBudgetInput] = useState('');
  const [participants, setParticipants] = useState<TripParticipant[]>([]);
  const [expenses, setExpenses] = useState<TripExpense[]>([]);
  const [expensePage, setExpensePage] = useState(1);
  const [expenseTotal, setExpenseTotal] = useState(0);
  const [balances, setBalances] = useState<MemberBalance[]>([]);
  const [groupNetServer, setGroupNetServer] = useState<string | null>(null);
  const [balancePage, setBalancePage] = useState(1);
  const [balanceTotal, setBalanceTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const loadGenRef = useRef(0);

  // Expense form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingPreservedIds, setEditingPreservedIds] = useState<string[]>([]);
  const editingIdRef = useRef<string | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [descriptionInput, setDescriptionInput] = useState('');
  const [incurredOnInput, setIncurredOnInput] = useState(defaultDate || '2026-12-01');
  const [payerMemberId, setPayerMemberId] = useState('');
  const [participantIds, setParticipantIds] = useState<string[]>([]);

  const handleFailure = useCallback(
    (err: unknown) => {
      if (err instanceof ApiFailure && err.status === 401) {
        onExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to complete the request.');
    },
    [onExpired],
  );

  const loadAll = useCallback(async () => {
    const gen = ++loadGenRef.current;
    setLoading(true);
    setError('');
    try {
      const [budgetRes, participantsRes, expensesRes, balancesRes] = await Promise.all([
        api<{ id: string; budget: string | null; totalSpent?: string; version: number }>(
          `/v1/trips/${tripId}/budget`,
        ),
        api<{ items: TripParticipant[] }>(`/v1/trips/${tripId}/participants`),
        api<PageResponse<TripExpense>>(
          `/v1/trips/${tripId}/expenses?page=${expensePage}&pageSize=${PAGE_SIZE}`,
        ),
        api<BalancesPageResponse>(
          `/v1/trips/${tripId}/balances?page=${balancePage}&pageSize=${PAGE_SIZE}`,
        ),
      ]);
      if (gen !== loadGenRef.current) return;
      setBudget(budgetRes.budget);
      setBudgetVersion(budgetRes.version);
      setTotalSpentServer(budgetRes.totalSpent ?? null);
      setBudgetInput(budgetRes.budget ?? '');
      setParticipants(participantsRes.items);
      setExpenses(expensesRes.items);
      setExpenseTotal(expensesRes.total);
      setBalances(balancesRes.items);
      setGroupNetServer(balancesRes.groupNet ?? null);
      setBalanceTotal(balancesRes.total);

      if (!editingIdRef.current) {
        const activeMembers = participantsRes.items.filter((m) => m.active);
        setPayerMemberId((prev) =>
          activeMembers.some((m) => m.memberId === prev)
            ? prev
            : (activeMembers[0]?.memberId ?? ''),
        );
        setParticipantIds((prev) => {
          const activeSet = new Set(activeMembers.map((m) => m.memberId));
          const kept = prev.filter((id) => activeSet.has(id));
          return kept.length > 0 ? kept : activeMembers.map((m) => m.memberId);
        });
      }
    } catch (err) {
      if (gen === loadGenRef.current) handleFailure(err);
    } finally {
      if (gen === loadGenRef.current) setLoading(false);
    }
  }, [tripId, expensePage, balancePage, handleFailure]);

  useEffect(() => {
    editingIdRef.current = editingId;
  }, [editingId]);

  useEffect(() => {
    setExpensePage(1);
    setBalancePage(1);
    editingIdRef.current = null;
    setEditingId(null);
    setEditingPreservedIds([]);
  }, [tripId]);

  useEffect(() => {
    if (!editingIdRef.current) {
      setIncurredOnInput(defaultDate || '2026-12-01');
    }
  }, [tripId, defaultDate]);

  useEffect(() => {
    void loadAll();
  }, [loadAll, refreshKey]);

  const memberName = (memberId: string) => {
    const found = participants.find((p) => p.memberId === memberId);
    if (!found) return memberId.slice(0, 8);
    return found.active ? found.displayName : `${found.displayName} (inactive)`;
  };

  const activeParticipants = participants.filter((m) => m.active);
  const preservedSet = new Set(editingPreservedIds);
  const selectableParticipants = editingId
    ? participants.filter((m) => m.active || preservedSet.has(m.memberId))
    : activeParticipants;
  const hasInactiveSelectable = selectableParticipants.some((m) => !m.active);
  const totalSpent =
    totalSpentServer !== null
      ? BigInt(totalSpentServer)
      : balances.reduce((sum, item) => sum + BigInt(item.paid), 0n);
  const groupNetBalance =
    groupNetServer !== null
      ? BigInt(groupNetServer)
      : balances.reduce((sum, item) => sum + BigInt(item.balance), 0n);
  const budgetValue = budget !== null ? BigInt(budget) : null;
  const overBudgetBy =
    budgetValue !== null && totalSpent > budgetValue ? totalSpent - budgetValue : 0n;
  const remaining =
    budgetValue !== null && totalSpent <= budgetValue ? budgetValue - totalSpent : 0n;

  async function persistBudget(nextBudget: string | null) {
    if (!isOwner || busy) return;
    setError('');
    setStatus('');
    setBusy(true);
    try {
      const updated = await api<{ budget: string | null; version: number }>(
        `/v1/trips/${tripId}/budget`,
        {
          method: 'PATCH',
          body: JSON.stringify({ budget: nextBudget, expectedVersion: budgetVersion }),
        },
      );
      setBudget(updated.budget);
      setBudgetVersion(updated.version);
      setBudgetInput(updated.budget ?? '');
      setStatus(updated.budget === null ? 'Trip budget cleared.' : 'Trip budget updated.');
    } catch (err) {
      if (err instanceof ApiFailure && err.status === 409) {
        await loadAll();
        setError(
          err.message ||
            'Trip budget was updated elsewhere. Latest budget loaded — please try again.',
        );
      } else {
        handleFailure(err);
      }
    } finally {
      setBusy(false);
    }
  }

  async function saveBudget(event: FormEvent) {
    event.preventDefault();
    if (!isOwner || busy) return;
    setError('');
    setStatus('');
    const trimmed = budgetInput.trim();
    if (trimmed === '') {
      await persistBudget(null);
      return;
    }
    if (!/^[0-9]+$/.test(trimmed)) {
      setError('Budget must be a non-negative integer VND amount or left empty to clear.');
      return;
    }
    await persistBudget(trimmed);
  }

  function startEdit(expense: TripExpense) {
    const preserved = Array.from(
      new Set([expense.payerMemberId, ...expense.shares.map((s) => s.memberId)]),
    );
    editingIdRef.current = expense.id;
    setEditingId(expense.id);
    setEditingPreservedIds(preserved);
    setAmountInput(expense.amount);
    setDescriptionInput(expense.description);
    setIncurredOnInput(expense.incurredOn);
    setPayerMemberId(expense.payerMemberId);
    setParticipantIds(expense.shares.map((s) => s.memberId));
    setError('');
    setStatus('');
  }

  function resetExpenseForm() {
    editingIdRef.current = null;
    setEditingId(null);
    setEditingPreservedIds([]);
    setAmountInput('');
    setDescriptionInput('');
    setIncurredOnInput(defaultDate || '2026-12-01');
    setPayerMemberId(activeParticipants[0]?.memberId ?? '');
    setParticipantIds(activeParticipants.map((p) => p.memberId));
  }

  function toggleParticipant(memberId: string) {
    setParticipantIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId],
    );
  }

  async function submitExpense(event: FormEvent) {
    event.preventDefault();
    if (!isOwner || busy) return;
    setError('');
    setStatus('');

    const trimmedAmount = amountInput.trim();
    const trimmedDesc = descriptionInput.trim();
    if (!/^[1-9][0-9]*$/.test(trimmedAmount)) {
      setError('Expense amount must be a positive integer VND value.');
      return;
    }
    if (!trimmedDesc) {
      setError('Provide a non-empty expense description.');
      return;
    }
    if (!payerMemberId || participantIds.length === 0) {
      setError('Select a payer and at least one participant.');
      return;
    }

    setBusy(true);
    try {
      const payload = {
        amount: trimmedAmount,
        description: trimmedDesc,
        payerMemberId,
        participantMemberIds: participantIds,
        incurredOn: incurredOnInput,
      };
      if (editingId) {
        await api<TripExpense>(`/v1/trips/${tripId}/expenses/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setStatus('Expense updated.');
      } else {
        await api<TripExpense>(`/v1/trips/${tripId}/expenses`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatus('Expense recorded.');
      }
      resetExpenseForm();
      await loadAll();
    } catch (err) {
      handleFailure(err);
    } finally {
      setBusy(false);
    }
  }

  async function removeExpense(expense: TripExpense) {
    if (!isOwner || busy) return;
    if (!window.confirm(`Delete expense "${expense.description}"?`)) return;
    setError('');
    setStatus('');
    setBusy(true);
    try {
      await api<void>(`/v1/trips/${tripId}/expenses/${expense.id}`, {
        method: 'DELETE',
      });
      if (editingId === expense.id) resetExpenseForm();
      setStatus('Expense deleted.');
      if (expenses.length <= 1 && expensePage > 1) {
        setExpensePage((p) => Math.max(1, p - 1));
      } else {
        await loadAll();
      }
    } catch (err) {
      handleFailure(err);
    } finally {
      setBusy(false);
    }
  }

  const PanelTag = isPage ? 'section' : 'aside';
  const panelClass = isPage ? 'expenses-page-panel' : 'expenses-panel';
  const summaryKpiClass =
    overBudgetBy > 0n
      ? 'expenses-kpi expenses-kpi--over'
      : budgetValue !== null
        ? 'expenses-kpi expenses-kpi--positive'
        : 'expenses-kpi';

  return (
    <PanelTag className={panelClass} aria-label="Trip budget and shared expenses">
      {!isPage && (
        <div className="expenses-header">
          <div>
            <span className="itinerary-eyebrow">TRIP FINANCES (VND)</span>
            <h2>Budget &amp; Shared Expenses</h2>
          </div>
          {onClose && (
            <button type="button" className="expenses-close" onClick={onClose} disabled={busy}>
              Close
            </button>
          )}
        </div>
      )}

      {!isOwner && !isPage && (
        <p className="expenses-readonly-note">
          Only the Trip Owner can manage budgets and expenses.
        </p>
      )}
      {error && (
        <div className="itinerary-banner itinerary-banner--error" role="alert">
          <p>{error}</p>
        </div>
      )}
      {status && (
        <p className="itinerary-notice" role="status">
          {status}
        </p>
      )}

      {loading ? (
        <div className={isPage ? 'expenses-loading-grid' : undefined} role="status">
          <p className="expenses-muted">Loading budget and expenses…</p>
        </div>
      ) : (
        <>
          <section
            className={isPage ? 'expenses-summary expenses-summary--page' : 'expenses-summary'}
            aria-label="Budget summary"
          >
            <div className="expenses-kpi">
              <small>Budget</small>
              <strong>{budgetValue !== null ? formatVnd(budgetValue) : 'Not set'}</strong>
              {isPage && <span>Shared limit · VND</span>}
            </div>
            <div className="expenses-kpi">
              <small>Total spent</small>
              <strong>{formatVnd(totalSpent)}</strong>
              {isPage && (
                <span>
                  {expenseTotal} {expenseTotal === 1 ? 'shared expense' : 'shared expenses'} · VND
                </span>
              )}
            </div>
            <div className={summaryKpiClass}>
              <small>{overBudgetBy > 0n ? 'Budget status' : 'Remaining'}</small>
              {budgetValue === null ? (
                <strong>No limit set</strong>
              ) : overBudgetBy > 0n ? (
                <strong className="expenses-over" role="status">
                  Over budget by {formatVnd(overBudgetBy)}
                </strong>
              ) : (
                <strong>{formatVnd(remaining)}</strong>
              )}
              {isPage && (
                <span>
                  {budgetValue === null
                    ? 'Set a shared trip limit'
                    : overBudgetBy > 0n
                      ? 'Exceeds current trip budget'
                      : 'Available within trip limit'}
                </span>
              )}
            </div>
          </section>

          {isOwner && (
            <form className="expenses-card" onSubmit={(e) => void saveBudget(e)}>
              <label htmlFor="trip-budget-input">Trip budget (VND)</label>
              <div className="expenses-inline-row">
                <input
                  id="trip-budget-input"
                  type="text"
                  inputMode="numeric"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  placeholder="e.g. 5000000"
                  disabled={busy}
                />
                <button
                  type="submit"
                  className="itinerary-primary expenses-btn-primary"
                  disabled={busy}
                >
                  Save budget
                </button>
                {budget !== null && (
                  <button
                    type="button"
                    className="expenses-btn-secondary"
                    onClick={() => void persistBudget(null)}
                    disabled={busy}
                  >
                    Clear budget
                  </button>
                )}
              </div>
            </form>
          )}

          <section className="expenses-card" aria-label="Member balances">
            <div className="expenses-section-head">
              <h3>Member balances</h3>
              <span>Group net: {formatVnd(groupNetBalance)}</span>
            </div>
            {balances.length === 0 ? (
              <p className="expenses-muted">No members found.</p>
            ) : (
              <ul className="expenses-balance-list">
                {balances.map((item) => {
                  const net = BigInt(item.balance);
                  return (
                    <li key={item.memberId} className="expenses-balance-row">
                      <div className={isPage ? 'expenses-member-id' : undefined}>
                        {isPage && (
                          <span className="expenses-avatar" aria-hidden="true">
                            {initialsFor(memberName(item.memberId))}
                          </span>
                        )}
                        <div>
                          <strong>{memberName(item.memberId)}</strong>
                          <small>
                            Paid {formatVnd(item.paid)} · Share {formatVnd(item.allocated)}
                          </small>
                        </div>
                      </div>
                      <span
                        className={
                          net > 0n
                            ? 'expenses-net--pos'
                            : net < 0n
                              ? 'expenses-net--neg'
                              : 'expenses-net--zero'
                        }
                      >
                        {net > 0n ? `+${formatVnd(net)}` : formatVnd(net)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {balanceTotal > PAGE_SIZE && (
              <div className="expenses-inline-row" aria-label="Balances pagination">
                <button
                  type="button"
                  className="expenses-btn-secondary"
                  onClick={() => setBalancePage((p) => Math.max(1, p - 1))}
                  disabled={busy || balancePage <= 1}
                >
                  Previous balances
                </button>
                <span>
                  Page {balancePage} of {Math.ceil(balanceTotal / PAGE_SIZE)}
                </span>
                <button
                  type="button"
                  className="expenses-btn-secondary"
                  onClick={() =>
                    setBalancePage((p) => Math.min(Math.ceil(balanceTotal / PAGE_SIZE), p + 1))
                  }
                  disabled={busy || balancePage >= Math.ceil(balanceTotal / PAGE_SIZE)}
                >
                  Next balances
                </button>
              </div>
            )}
          </section>

          {isOwner && (
            <form className="expenses-card" onSubmit={(e) => void submitExpense(e)}>
              <h3>{editingId ? 'Edit expense' : 'Record shared expense'}</h3>
              <label>
                Description
                <input
                  value={descriptionInput}
                  onChange={(e) => setDescriptionInput(e.target.value)}
                  placeholder="e.g. Seafood dinner"
                  disabled={busy}
                  required
                />
              </label>
              <div className="expenses-grid-2">
                <label>
                  Amount (VND)
                  <input
                    type="text"
                    inputMode="numeric"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="e.g. 100000"
                    disabled={busy}
                    required
                  />
                </label>
                <label>
                  Date
                  <input
                    type="date"
                    value={incurredOnInput}
                    onChange={(e) => setIncurredOnInput(e.target.value)}
                    disabled={busy}
                    required
                  />
                </label>
              </div>
              <label>
                Paid by
                <select
                  value={payerMemberId}
                  onChange={(e) => setPayerMemberId(e.target.value)}
                  disabled={busy}
                >
                  {selectableParticipants.map((m) => (
                    <option key={m.memberId} value={m.memberId}>
                      {m.active ? m.displayName : `${m.displayName} (inactive)`}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="expenses-participants" disabled={busy}>
                <legend>
                  {hasInactiveSelectable
                    ? 'Split equally among members (includes inactive historical members)'
                    : 'Split equally among active members'}
                </legend>
                {selectableParticipants.map((m) => (
                  <label key={m.memberId} className="expenses-check">
                    <input
                      type="checkbox"
                      checked={participantIds.includes(m.memberId)}
                      onChange={() => toggleParticipant(m.memberId)}
                    />
                    <span>{m.active ? m.displayName : `${m.displayName} (inactive)`}</span>
                  </label>
                ))}
              </fieldset>
              <div className="itinerary-form-actions expenses-form-actions">
                <button
                  type="submit"
                  className="itinerary-primary expenses-btn-primary"
                  disabled={busy}
                >
                  {busy ? 'Saving…' : editingId ? 'Save expense' : 'Add expense'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="expenses-btn-secondary"
                    onClick={resetExpenseForm}
                    disabled={busy}
                  >
                    Cancel edit
                  </button>
                )}
              </div>
            </form>
          )}

          <section className="expenses-card" aria-label="Expense history">
            <h3>Expense history ({expenseTotal})</h3>
            {expenses.length === 0 ? (
              <p className="expenses-muted">No expenses recorded yet.</p>
            ) : (
              <ul className="expenses-list">
                {expenses.map((expense) => (
                  <li key={expense.id} className="expenses-item">
                    <div className="expenses-item-top">
                      <div>
                        <strong>{expense.description}</strong>
                        <small>
                          {expense.incurredOn} · Paid by {memberName(expense.payerMemberId)}
                        </small>
                      </div>
                      <strong>{formatVnd(expense.amount)}</strong>
                    </div>
                    <ul className="expenses-shares">
                      {expense.shares.map((share) => (
                        <li key={share.memberId}>
                          {memberName(share.memberId)}: {formatVnd(share.amount)}
                        </li>
                      ))}
                    </ul>
                    {isOwner && (
                      <div className="expenses-item-actions">
                        <button
                          type="button"
                          className="expenses-btn-secondary"
                          aria-label={`Edit ${expense.description}`}
                          onClick={() => startEdit(expense)}
                          disabled={busy}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="expenses-btn-danger"
                          aria-label={`Delete ${expense.description}`}
                          onClick={() => void removeExpense(expense)}
                          disabled={busy}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {expenseTotal > PAGE_SIZE && (
              <div className="expenses-inline-row" aria-label="Expense pagination">
                <button
                  type="button"
                  className="expenses-btn-secondary"
                  onClick={() => setExpensePage((p) => Math.max(1, p - 1))}
                  disabled={busy || expensePage <= 1}
                >
                  Previous expenses
                </button>
                <span>
                  Page {expensePage} of {Math.ceil(expenseTotal / PAGE_SIZE)}
                </span>
                <button
                  type="button"
                  className="expenses-btn-secondary"
                  onClick={() =>
                    setExpensePage((p) => Math.min(Math.ceil(expenseTotal / PAGE_SIZE), p + 1))
                  }
                  disabled={busy || expensePage >= Math.ceil(expenseTotal / PAGE_SIZE)}
                >
                  Next expenses
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </PanelTag>
  );
}
