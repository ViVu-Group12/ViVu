import { useMemo, useState } from 'react';
import { ApiFailure } from '../../api';
import { budgetApi, collaborationApi, formatVnd } from '../api';
import { fixtureTripExpenses, fixtureTripMembers } from '../fixtures';
import type { Expense, Invitation, InvitationRole, TripMember } from '../types';
import {
  canManageTripFinancesAndMembers,
  computeEqualShares,
  computeTripBalances,
  describeBalanceMeaning,
  formatMemberRole,
  parseVndDigits,
  sumExpenseAmounts,
} from './calculations';
import './trip-collab.css';

export type CollabTripSummary = {
  id: string;
  title: string;
  destination?: string;
  role?: string;
  budget?: string;
};

type Props = {
  trip: CollabTripSummary;
  currentUserRole?: 'OWNER' | 'EDITOR' | 'VIEWER' | 'NON_MEMBER';
  useLiveApi?: boolean;
  initialMembers?: TripMember[];
  initialInvitations?: Invitation[];
  initialExpenses?: Expense[];
  initialBudget?: string;
  onBack: () => void;
  onExpired?: () => void;
};

const defaultInvitations: Invitation[] = [
  {
    id: 'inv-1',
    tripId: 'trip-1',
    email: 'lan.anh@example.com',
    role: 'EDITOR',
    expiresAt: '2026-12-20T12:00:00Z',
  },
];

export function TripCollaborationBudget({
  trip,
  currentUserRole,
  useLiveApi = false,
  initialMembers = fixtureTripMembers,
  initialInvitations = defaultInvitations,
  initialExpenses = fixtureTripExpenses,
  initialBudget = trip.budget ?? '5000000',
  onBack,
  onExpired,
}: Props) {
  const effectiveRole = (currentUserRole ?? trip.role ?? 'VIEWER').toUpperCase();
  const isOwner = canManageTripFinancesAndMembers(effectiveRole);

  const [members, setMembers] = useState<TripMember[]>(() =>
    initialMembers.map((m) => ({ ...m, tripId: trip.id })),
  );
  const [invitations, setInvitations] = useState<Invitation[]>(() =>
    initialInvitations.map((inv) => ({ ...inv, tripId: trip.id })),
  );
  const [expenses, setExpenses] = useState<Expense[]>(() =>
    initialExpenses.map((exp) => ({ ...exp, tripId: trip.id })),
  );
  const [budget, setBudget] = useState<string>(initialBudget);

  // Status / error banners
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<InvitationRole>('EDITOR');
  const [submittingInvite, setSubmittingInvite] = useState(false);

  // Accept invite form state
  const [acceptToken, setAcceptToken] = useState('');
  const [acceptingInvite, setAcceptingInvite] = useState(false);

  // Budget form state
  const [budgetInput, setBudgetInput] = useState(initialBudget);
  const [savingBudget, setSavingBudget] = useState(false);

  // Expense form state
  const activeMembers = useMemo(
    () => members.filter((member) => member.status === 'ACTIVE'),
    [members],
  );
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expDescription, setExpDescription] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState('2026-12-10');
  const [expPayerId, setExpPayerId] = useState<string>(() => activeMembers[0]?.id ?? '');
  const [expParticipantIds, setExpParticipantIds] = useState<string[]>(() =>
    activeMembers.map((m) => m.id),
  );
  const [savingExpense, setSavingExpense] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const balances = useMemo(() => computeTripBalances(members, expenses), [members, expenses]);
  const totalSpent = useMemo(() => sumExpenseAmounts(expenses), [expenses]);
  const budgetRemaining = useMemo(() => {
    if (!budget) return null;
    return (BigInt(budget) - BigInt(totalSpent)).toString();
  }, [budget, totalSpent]);

  function memberLabel(memberId: string): string {
    const found = memberById.get(memberId);
    return found?.displayName || found?.email || memberId;
  }

  function handleError(error: unknown, fallback: string) {
    if (error instanceof ApiFailure && error.status === 401) {
      onExpired?.();
      return;
    }
    setErrorMessage(error instanceof Error ? error.message : fallback);
  }

  async function handleCreateInvite(event: React.FormEvent) {
    event.preventDefault();
    if (!isOwner || submittingInvite) return;
    const email = inviteEmail.trim();
    if (!email || !email.includes('@')) {
      setErrorMessage('Vui lòng nhập địa chỉ email hợp lệ để gửi lời mời.');
      return;
    }
    setSubmittingInvite(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const created = useLiveApi
        ? await collaborationApi.createInvitation(trip.id, { email, role: inviteRole })
        : {
            id: `inv-${Date.now()}`,
            tripId: trip.id,
            email,
            role: inviteRole,
            expiresAt: '2026-12-25T12:00:00Z',
          };
      setInvitations((prev) => [created, ...prev]);
      setInviteEmail('');
      setStatusMessage(`Đã tạo lời mời cho ${created.email} với vai trò ${created.role}.`);
    } catch (error) {
      handleError(error, 'Không thể tạo lời mời. Vui lòng thử lại.');
    } finally {
      setSubmittingInvite(false);
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    if (!isOwner || busyActionId) return;
    setBusyActionId(inviteId);
    setErrorMessage('');
    setStatusMessage('');
    try {
      if (useLiveApi) await collaborationApi.revokeInvitation(trip.id, inviteId);
      setInvitations((prev) => prev.filter((item) => item.id !== inviteId));
      setStatusMessage('Đã thu hồi lời mời.');
    } catch (error) {
      handleError(error, 'Không thể thu hồi lời mời.');
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleAcceptInvite(event: React.FormEvent) {
    event.preventDefault();
    if (acceptingInvite) return;
    const token = acceptToken.trim();
    if (!token) {
      setErrorMessage('Vui lòng nhập mã lời mời để tham gia chuyến đi.');
      return;
    }
    setAcceptingInvite(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const joined = useLiveApi
        ? await collaborationApi.acceptInvitation({ token })
        : {
            id: `mem-${Date.now()}`,
            tripId: trip.id,
            userId: `user-joined-${Date.now()}`,
            role: 'EDITOR' as const,
            status: 'ACTIVE' as const,
            displayName: 'Thành viên mới',
            email: 'invited.member@example.com',
          };
      setMembers((prev) => (prev.some((m) => m.id === joined.id) ? prev : [...prev, joined]));
      setAcceptToken('');
      setStatusMessage(`Đã chấp nhận lời mời với vai trò ${formatMemberRole(joined.role)}.`);
    } catch (error) {
      handleError(error, 'Mã lời mời không hợp lệ hoặc đã hết hạn.');
    } finally {
      setAcceptingInvite(false);
    }
  }

  async function handleChangeMemberRole(memberId: string, role: InvitationRole) {
    if (!isOwner || busyActionId) return;
    setBusyActionId(memberId);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const updated = useLiveApi
        ? await collaborationApi.updateMemberRole(trip.id, memberId, { role })
        : { ...memberById.get(memberId)!, role };
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role: updated.role } : m)));
      setStatusMessage(`Đã cập nhật vai trò của ${memberLabel(memberId)} thành ${role}.`);
    } catch (error) {
      handleError(error, 'Không thể đổi vai trò thành viên.');
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleDeactivateMember(memberId: string) {
    if (!isOwner || busyActionId) return;
    setBusyActionId(memberId);
    setErrorMessage('');
    setStatusMessage('');
    try {
      if (useLiveApi) await collaborationApi.deactivateMember(trip.id, memberId);
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, status: 'INACTIVE' } : m)));
      setExpParticipantIds((prev) => prev.filter((id) => id !== memberId));
      setStatusMessage(`Đã ngừng hoạt động thành viên ${memberLabel(memberId)}.`);
    } catch (error) {
      handleError(error, 'Không thể gỡ thành viên.');
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleSaveBudget(event: React.FormEvent) {
    event.preventDefault();
    if (!isOwner || savingBudget) return;
    const parsed = parseVndDigits(budgetInput, { allowZero: true });
    if ('error' in parsed) {
      setErrorMessage(parsed.error);
      return;
    }
    setSavingBudget(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const updated = useLiveApi
        ? await budgetApi.updateBudget(trip.id, { budget: parsed.digits })
        : { budget: parsed.digits };
      setBudget(updated.budget);
      setBudgetInput(updated.budget);
      setStatusMessage(`Đã cập nhật ngân sách chuyến đi thành ${formatVnd(updated.budget)}.`);
    } catch (error) {
      handleError(error, 'Không thể cập nhật ngân sách.');
    } finally {
      setSavingBudget(false);
    }
  }

  function toggleParticipant(memberId: string) {
    setExpParticipantIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId],
    );
  }

  function resetExpenseForm() {
    setEditingExpenseId(null);
    setExpDescription('');
    setExpAmount('');
    setExpDate('2026-12-10');
    setExpPayerId(activeMembers[0]?.id ?? '');
    setExpParticipantIds(activeMembers.map((m) => m.id));
  }

  function startEditExpense(expense: Expense) {
    setEditingExpenseId(expense.id);
    setExpDescription(expense.description ?? '');
    setExpAmount(expense.amount);
    setExpDate(expense.incurredOn ?? '2026-12-10');
    setExpPayerId(expense.payerMemberId);
    setExpParticipantIds(expense.shares.map((s) => s.memberId));
    setErrorMessage('');
  }

  async function handleSaveExpense(event: React.FormEvent) {
    event.preventDefault();
    if (!isOwner || savingExpense) return;
    const description = expDescription.trim();
    if (!description) {
      setErrorMessage('Vui lòng nhập mô tả khoản chi.');
      return;
    }
    const parsed = parseVndDigits(expAmount);
    if ('error' in parsed) {
      setErrorMessage(parsed.error);
      return;
    }
    const payerId = expPayerId || activeMembers[0]?.id;
    if (!payerId) {
      setErrorMessage('Cần chọn người chi trả.');
      return;
    }
    if (expParticipantIds.length === 0) {
      setErrorMessage('Cần chọn ít nhất 1 thành viên tham gia chia chi phí.');
      return;
    }
    setSavingExpense(true);
    setErrorMessage('');
    setStatusMessage('');
    const payload = {
      amount: parsed.digits,
      description,
      payerMemberId: payerId,
      participantMemberIds: expParticipantIds,
      incurredOn: expDate,
    };
    try {
      if (editingExpenseId) {
        const updated = useLiveApi
          ? await budgetApi.updateExpense(trip.id, editingExpenseId, payload)
          : {
              id: editingExpenseId,
              tripId: trip.id,
              payerMemberId: payerId,
              amount: parsed.digits,
              description,
              incurredOn: expDate,
              shares: computeEqualShares(parsed.digits, expParticipantIds),
            };
        setExpenses((prev) => prev.map((item) => (item.id === editingExpenseId ? updated : item)));
        setStatusMessage(`Đã cập nhật khoản chi "${description}".`);
      } else {
        const created = useLiveApi
          ? await budgetApi.createExpense(trip.id, payload)
          : {
              id: `exp-${Date.now()}`,
              tripId: trip.id,
              payerMemberId: payerId,
              amount: parsed.digits,
              description,
              incurredOn: expDate,
              shares: computeEqualShares(parsed.digits, expParticipantIds),
            };
        setExpenses((prev) => [created, ...prev]);
        setStatusMessage(`Đã thêm khoản chi "${description}" (${formatVnd(parsed.digits)}).`);
      }
      resetExpenseForm();
    } catch (error) {
      handleError(error, 'Không thể lưu khoản chi. Dữ liệu bạn nhập vẫn được giữ lại.');
    } finally {
      setSavingExpense(false);
    }
  }

  async function handleDeleteExpense(expense: Expense) {
    if (!isOwner || busyActionId) return;
    setBusyActionId(expense.id);
    setErrorMessage('');
    setStatusMessage('');
    try {
      if (useLiveApi) await budgetApi.deleteExpense(trip.id, expense.id);
      setExpenses((prev) => prev.filter((item) => item.id !== expense.id));
      if (editingExpenseId === expense.id) resetExpenseForm();
      setStatusMessage(`Đã xóa khoản chi "${expense.description ?? expense.id}".`);
    } catch (error) {
      handleError(error, 'Không thể xóa khoản chi.');
    } finally {
      setBusyActionId(null);
    }
  }

  const parsedPreviewAmount = parseVndDigits(expAmount);
  const previewShares =
    'digits' in parsedPreviewAmount && expParticipantIds.length > 0
      ? computeEqualShares(parsedPreviewAmount.digits, expParticipantIds)
      : [];

  return (
    <main
      className="planner-page collab-page"
      aria-label="Quản lý thành viên và chi tiêu chuyến đi"
    >
      <div className="collab-header">
        <button type="button" className="planner-back" onClick={onBack}>
          ← Quay lại My Trips
        </button>
        <div className="collab-title-row">
          <div>
            <h1>{trip.title} — Thành viên &amp; Chi tiêu VND</h1>
            <p className="collab-subtitle">
              {trip.destination ? `${trip.destination} · ` : ''}
              Vai trò hiện tại của bạn: <strong>{formatMemberRole(effectiveRole)}</strong>
            </p>
          </div>
          <span className={`collab-role-badge collab-role-badge--${effectiveRole.toLowerCase()}`}>
            {effectiveRole}
          </span>
        </div>
      </div>

      {!isOwner && (
        <div className="collab-readonly-banner" role="status">
          Bạn đang xem ở chế độ chỉ đọc phần quản trị nhóm &amp; tài chính. Chỉ{' '}
          <strong>Chủ chuyến đi (Owner)</strong> mới có thể mời thành viên, thay đổi vai trò, chỉnh
          ngân sách hoặc thêm/sửa/xóa chi tiêu.
        </div>
      )}

      {statusMessage && (
        <p className="collab-status" role="status">
          {statusMessage}
        </p>
      )}
      {errorMessage && (
        <p className="collab-error" role="alert">
          {errorMessage}
        </p>
      )}

      <div className="collab-grid">
        {/* LEFT COLUMN: Members & Invitations */}
        <section className="collab-card" aria-label="Thành viên và lời mời">
          <h2>Thành viên chuyến đi ({activeMembers.length} đang hoạt động)</h2>
          <ul className="collab-member-list">
            {members.map((member) => (
              <li
                key={member.id}
                className={`collab-member-item ${member.status === 'INACTIVE' ? 'is-inactive' : ''}`}
              >
                <div>
                  <strong>{memberLabel(member.id)}</strong>
                  <small>
                    {member.email ? `${member.email} · ` : ''}
                    {formatMemberRole(member.role)} ·{' '}
                    {member.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã ngừng hoạt động'}
                  </small>
                </div>
                {isOwner && member.role !== 'OWNER' && member.status === 'ACTIVE' && (
                  <div className="collab-member-actions">
                    <select
                      aria-label={`Vai trò của ${memberLabel(member.id)}`}
                      value={member.role}
                      disabled={busyActionId === member.id}
                      onChange={(event) =>
                        void handleChangeMemberRole(member.id, event.target.value as InvitationRole)
                      }
                    >
                      <option value="EDITOR">Editor</option>
                      <option value="VIEWER">Viewer</option>
                    </select>
                    <button
                      type="button"
                      className="collab-btn-danger"
                      disabled={busyActionId === member.id}
                      onClick={() => void handleDeactivateMember(member.id)}
                    >
                      Gỡ
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>

          {isOwner && (
            <form
              className="collab-form"
              aria-label="Mời thành viên mới"
              onSubmit={(event) => void handleCreateInvite(event)}
            >
              <h3>Mời thành viên mới</h3>
              <div className="collab-form-row">
                <label>
                  Email người được mời
                  <input
                    type="email"
                    value={inviteEmail}
                    placeholder="ban.dong.hanh@example.com"
                    disabled={submittingInvite}
                    onChange={(event) => setInviteEmail(event.target.value)}
                  />
                </label>
                <label>
                  Vai trò
                  <select
                    value={inviteRole}
                    disabled={submittingInvite}
                    onChange={(event) => setInviteRole(event.target.value as InvitationRole)}
                  >
                    <option value="EDITOR">Editor (chỉnh lịch trình)</option>
                    <option value="VIEWER">Viewer (chỉ xem)</option>
                  </select>
                </label>
              </div>
              <button type="submit" className="planner-primary" disabled={submittingInvite}>
                {submittingInvite ? 'Đang gửi lời mời…' : 'Gửi lời mời'}
              </button>
            </form>
          )}

          {invitations.length > 0 && (
            <div className="collab-subsection">
              <h3>Lời mời đang chờ ({invitations.length})</h3>
              <ul className="collab-invite-list">
                {invitations.map((invite) => (
                  <li key={invite.id}>
                    <span>
                      <strong>{invite.email}</strong> · {invite.role}
                    </span>
                    {isOwner && (
                      <button
                        type="button"
                        className="collab-btn-secondary"
                        disabled={busyActionId === invite.id}
                        onClick={() => void handleRevokeInvite(invite.id)}
                      >
                        Thu hồi
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form
            className="collab-form collab-subsection"
            aria-label="Chấp nhận lời mời"
            onSubmit={(event) => void handleAcceptInvite(event)}
          >
            <h3>Chấp nhận lời mời bằng mã</h3>
            <div className="collab-form-inline">
              <input
                aria-label="Mã lời mời"
                value={acceptToken}
                placeholder="Dán mã lời mời (token)..."
                disabled={acceptingInvite}
                onChange={(event) => setAcceptToken(event.target.value)}
              />
              <button type="submit" className="planner-outline" disabled={acceptingInvite}>
                {acceptingInvite ? 'Đang xử lý…' : 'Chấp nhận lời mời'}
              </button>
            </div>
          </form>
        </section>

        {/* RIGHT COLUMN: Budget, Balances & Expenses */}
        <section className="collab-card" aria-label="Ngân sách và chi tiêu VND">
          <h2>Ngân sách &amp; Số dư VND</h2>

          <div className="collab-budget-metrics">
            <div className="collab-metric">
              <small>Ngân sách nhóm</small>
              <strong>{budget ? formatVnd(budget) : 'Chưa đặt'}</strong>
            </div>
            <div className="collab-metric">
              <small>Tổng đã chi</small>
              <strong>{formatVnd(totalSpent)}</strong>
            </div>
            <div className="collab-metric">
              <small>Còn lại</small>
              <strong>
                {budgetRemaining !== null
                  ? BigInt(budgetRemaining) < 0n
                    ? `Vượt ${formatVnd((-BigInt(budgetRemaining)).toString())}`
                    : formatVnd(budgetRemaining)
                  : '—'}
              </strong>
            </div>
          </div>

          {isOwner && (
            <form
              className="collab-form"
              aria-label="Cập nhật ngân sách VND"
              onSubmit={(event) => void handleSaveBudget(event)}
            >
              <label htmlFor="trip-budget-input">Cập nhật ngân sách (VND nguyên)</label>
              <div className="collab-form-inline">
                <input
                  id="trip-budget-input"
                  inputMode="numeric"
                  value={budgetInput}
                  disabled={savingBudget}
                  onChange={(event) => setBudgetInput(event.target.value)}
                />
                <button type="submit" className="planner-primary" disabled={savingBudget}>
                  {savingBudget ? 'Đang lưu…' : 'Lưu ngân sách'}
                </button>
              </div>
            </form>
          )}

          <div className="collab-subsection">
            <h3>Bảng số dư chính xác theo thành viên</h3>
            <div className="collab-table-wrap">
              <table className="collab-balance-table">
                <thead>
                  <tr>
                    <th>Thành viên</th>
                    <th>Đã trả</th>
                    <th>Phần chia</th>
                    <th>Số dư</th>
                    <th>Ý nghĩa</th>
                  </tr>
                </thead>
                <tbody>
                  {balances.map((item) => {
                    const meaning = describeBalanceMeaning(item.balance);
                    return (
                      <tr key={item.memberId}>
                        <td>{memberLabel(item.memberId)}</td>
                        <td>{formatVnd(item.paid)}</td>
                        <td>{formatVnd(item.allocated)}</td>
                        <td className={`collab-balance--${meaning.tone}`}>
                          {formatVnd(item.balance)}
                        </td>
                        <td>{meaning.label}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {isOwner && (
            <form
              className="collab-form collab-subsection"
              aria-label={editingExpenseId ? 'Chỉnh sửa khoản chi' : 'Thêm khoản chi mới'}
              onSubmit={(event) => void handleSaveExpense(event)}
            >
              <h3>
                {editingExpenseId ? 'Chỉnh sửa khoản chi' : 'Thêm khoản chi mới (chia đều VND)'}
              </h3>
              <div className="collab-form-row">
                <label>
                  Mô tả khoản chi
                  <input
                    value={expDescription}
                    placeholder="VD: Bữa tối hải sản, vé cáp treo..."
                    disabled={savingExpense}
                    onChange={(event) => setExpDescription(event.target.value)}
                  />
                </label>
                <label>
                  Số tiền (VND)
                  <input
                    inputMode="numeric"
                    value={expAmount}
                    placeholder="VD: 900000"
                    disabled={savingExpense}
                    onChange={(event) => setExpAmount(event.target.value)}
                  />
                </label>
              </div>

              <div className="collab-form-row">
                <label>
                  Người chi trả
                  <select
                    value={expPayerId}
                    disabled={savingExpense}
                    onChange={(event) => setExpPayerId(event.target.value)}
                  >
                    {activeMembers.map((member) => (
                      <option key={member.id} value={member.id}>
                        {memberLabel(member.id)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Ngày chi
                  <input
                    type="date"
                    value={expDate}
                    disabled={savingExpense}
                    onChange={(event) => setExpDate(event.target.value)}
                  />
                </label>
              </div>

              <fieldset className="collab-participants">
                <legend>Thành viên chia chi phí</legend>
                <div className="collab-checkbox-row">
                  {activeMembers.map((member) => (
                    <label key={member.id} className="collab-checkbox-label">
                      <input
                        type="checkbox"
                        checked={expParticipantIds.includes(member.id)}
                        disabled={savingExpense}
                        onChange={() => toggleParticipant(member.id)}
                      />
                      <span>{memberLabel(member.id)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {previewShares.length > 0 && (
                <p className="collab-share-preview">
                  Chia đều dự kiến:{' '}
                  {previewShares
                    .map((share) => `${memberLabel(share.memberId)}: ${formatVnd(share.amount)}`)
                    .join(' · ')}
                </p>
              )}

              <div className="collab-form-actions">
                <button type="submit" className="planner-primary" disabled={savingExpense}>
                  {savingExpense
                    ? 'Đang lưu…'
                    : editingExpenseId
                      ? 'Cập nhật khoản chi'
                      : 'Thêm khoản chi'}
                </button>
                {editingExpenseId && (
                  <button
                    type="button"
                    className="collab-btn-secondary"
                    disabled={savingExpense}
                    onClick={resetExpenseForm}
                  >
                    Hủy sửa
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="collab-subsection">
            <h3>Lịch sử chi tiêu ({expenses.length})</h3>
            {expenses.length === 0 ? (
              <p className="collab-empty">Chưa có khoản chi nào trong chuyến đi này.</p>
            ) : (
              <ul className="collab-expense-list">
                {expenses.map((expense) => (
                  <li key={expense.id} className="collab-expense-item">
                    <div className="collab-expense-top">
                      <div>
                        <strong>{expense.description || 'Khoản chi không tên'}</strong>
                        <small>
                          Người trả: {memberLabel(expense.payerMemberId)}
                          {expense.incurredOn ? ` · ${expense.incurredOn}` : ''}
                        </small>
                      </div>
                      <strong className="collab-expense-amount">{formatVnd(expense.amount)}</strong>
                    </div>
                    <p className="collab-expense-shares">
                      Phần chia:{' '}
                      {expense.shares
                        .map((s) => `${memberLabel(s.memberId)} (${formatVnd(s.amount)})`)
                        .join(', ')}
                    </p>
                    {isOwner && (
                      <div className="collab-expense-actions">
                        <button
                          type="button"
                          className="collab-btn-secondary"
                          onClick={() => startEditExpense(expense)}
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          className="collab-btn-danger"
                          disabled={busyActionId === expense.id}
                          onClick={() => void handleDeleteExpense(expense)}
                        >
                          Xóa
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
