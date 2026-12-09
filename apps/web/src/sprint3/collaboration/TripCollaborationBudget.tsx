import { useMemo, useState } from 'react';
import { ApiFailure } from '../../api';
import { budgetApi, collaborationApi, formatVnd } from '../api';
import {
  fixtureItineraryProposals,
  fixtureTripExpenses,
  fixtureTripMembers,
} from '../fixtures';
import type {
  Expense,
  Invitation,
  InvitationRole,
  ItineraryProposal,
  TripMember,
} from '../types';
import {
  canManageTripFinancesAndMembers,
  computeEqualShares,
  computeTripBalances,
  describeBalanceMeaning,
  parseVndDigits,
  sumExpenseAmounts,
} from './calculations';
import { useI18n } from '../../i18n/useI18n';
import { collabTranslations, t, translateMemberRole, tx } from '../../i18n/sprint3Translations';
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
  currentUserId?: string;
  currentUserRole?: 'OWNER' | 'EDITOR' | 'VIEWER' | 'NON_MEMBER';
  useLiveApi?: boolean;
  initialMembers?: TripMember[];
  initialInvitations?: Invitation[];
  initialExpenses?: Expense[];
  initialProposals?: ItineraryProposal[];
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
  currentUserId,
  currentUserRole,
  useLiveApi = false,
  initialMembers,
  initialInvitations,
  initialExpenses,
  initialProposals,
  initialBudget = trip.budget ?? (useLiveApi ? '' : '5000000'),
  onBack,
  onExpired,
}: Props) {
  const { language } = useI18n();
  const effectiveRole = (currentUserRole ?? trip.role ?? 'VIEWER').toUpperCase();
  const isOwner = canManageTripFinancesAndMembers(effectiveRole);
  const isMember = effectiveRole !== 'NON_MEMBER';

  const [members, setMembers] = useState<TripMember[]>(() =>
    (initialMembers ?? (useLiveApi ? [] : fixtureTripMembers)).map((m) => ({
      ...m,
      tripId: trip.id,
    })),
  );
  const [invitations, setInvitations] = useState<Invitation[]>(() =>
    (initialInvitations ?? (useLiveApi ? [] : defaultInvitations)).map((inv) => ({
      ...inv,
      tripId: trip.id,
    })),
  );
  const [expenses, setExpenses] = useState<Expense[]>(() =>
    (initialExpenses ?? (useLiveApi ? [] : fixtureTripExpenses)).map((exp) => ({
      ...exp,
      tripId: trip.id,
    })),
  );
  const [proposals, setProposals] = useState<ItineraryProposal[]>(() =>
    (initialProposals ?? (useLiveApi ? [] : fixtureItineraryProposals)).map((prop) => ({
      ...prop,
      tripId: trip.id,
    })),
  );
  const [proposalPlace, setProposalPlace] = useState('');
  const [proposalDate, setProposalDate] = useState('');
  const [proposalNote, setProposalNote] = useState('');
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
      setErrorMessage(t(language, collabTranslations.invalidEmailError));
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
      setStatusMessage(
        tx(
          language,
          `Created invitation for ${created.email} as ${translateMemberRole(created.role, language)}.`,
          `Đã tạo lời mời cho ${created.email} với vai trò ${translateMemberRole(created.role, language)}.`,
        ),
      );
    } catch (error) {
      handleError(error, t(language, collabTranslations.createInviteError));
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
      setStatusMessage(t(language, collabTranslations.revokeInviteSuccess));
    } catch (error) {
      handleError(error, t(language, collabTranslations.revokeInviteError));
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleAcceptInvite(event: React.FormEvent) {
    event.preventDefault();
    if (acceptingInvite) return;
    const token = acceptToken.trim();
    if (!token) {
      setErrorMessage(t(language, collabTranslations.missingTokenError));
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
            displayName: tx(language, 'New member', 'Thành viên mới'),
            email: 'invited.member@example.com',
          };
      setMembers((prev) => (prev.some((m) => m.id === joined.id) ? prev : [...prev, joined]));
      setAcceptToken('');
      setStatusMessage(
        tx(
          language,
          `Accepted invitation as ${translateMemberRole(joined.role, language)}.`,
          `Đã chấp nhận lời mời với vai trò ${translateMemberRole(joined.role, language)}.`,
        ),
      );
    } catch (error) {
      handleError(error, t(language, collabTranslations.invalidTokenError));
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
      setStatusMessage(
        tx(
          language,
          `Updated ${memberLabel(memberId)}'s role to ${translateMemberRole(role, language)}.`,
          `Đã cập nhật vai trò của ${memberLabel(memberId)} thành ${translateMemberRole(role, language)}.`,
        ),
      );
    } catch (error) {
      handleError(error, t(language, collabTranslations.changeRoleError));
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
      setStatusMessage(
        tx(
          language,
          `Deactivated member ${memberLabel(memberId)}.`,
          `Đã ngừng hoạt động thành viên ${memberLabel(memberId)}.`,
        ),
      );
    } catch (error) {
      handleError(error, t(language, collabTranslations.deactivateError));
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleSaveBudget(event: React.FormEvent) {
    event.preventDefault();
    if (!isOwner || savingBudget) return;
    const parsed = parseVndDigits(budgetInput, { allowZero: true, language });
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
      setStatusMessage(
        tx(
          language,
          `Updated trip budget to ${formatVnd(updated.budget)}.`,
          `Đã cập nhật ngân sách chuyến đi thành ${formatVnd(updated.budget)}.`,
        ),
      );
    } catch (error) {
      handleError(error, t(language, collabTranslations.updateBudgetError));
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
      setErrorMessage(t(language, collabTranslations.missingDescriptionError));
      return;
    }
    const parsed = parseVndDigits(expAmount, { language });
    if ('error' in parsed) {
      setErrorMessage(parsed.error);
      return;
    }
    const payerId = expPayerId || activeMembers[0]?.id;
    if (!payerId) {
      setErrorMessage(t(language, collabTranslations.missingPayerError));
      return;
    }
    if (expParticipantIds.length === 0) {
      setErrorMessage(t(language, collabTranslations.missingParticipantError));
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
        setStatusMessage(
          tx(
            language,
            `Updated expense "${description}".`,
            `Đã cập nhật khoản chi "${description}".`,
          ),
        );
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
        setStatusMessage(
          tx(
            language,
            `Added expense "${description}" (${formatVnd(parsed.digits)}).`,
            `Đã thêm khoản chi "${description}" (${formatVnd(parsed.digits)}).`,
          ),
        );
      }
      resetExpenseForm();
    } catch (error) {
      handleError(error, t(language, collabTranslations.saveExpenseError));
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
      setStatusMessage(
        tx(
          language,
          `Deleted expense "${expense.description ?? expense.id}".`,
          `Đã xóa khoản chi "${expense.description ?? expense.id}".`,
        ),
      );
    } catch (error) {
      handleError(error, t(language, collabTranslations.deleteExpenseError));
    } finally {
      setBusyActionId(null);
    }
  }

  const currentMember = useMemo(
    () =>
      (currentUserId ? activeMembers.find((m) => m.userId === currentUserId) : undefined) ??
      activeMembers.find((m) => m.role === effectiveRole) ??
      activeMembers[0] ?? {
        id: `mem-${effectiveRole.toLowerCase()}`,
        tripId: trip.id,
        userId: currentUserId ?? 'current-user',
        role: (isOwner ? 'OWNER' : 'VIEWER') as TripMember['role'],
        status: 'ACTIVE' as const,
        displayName: translateMemberRole(effectiveRole, language),
      },
    [activeMembers, currentUserId, effectiveRole, isOwner, language, trip.id],
  );

  function handleProposePlace(event: React.FormEvent) {
    event.preventDefault();
    if (!isMember) return;
    setErrorMessage('');
    setStatusMessage('');
    if (useLiveApi) {
      setErrorMessage(t(language, collabTranslations.proposalLiveApiError));
      return;
    }
    const trimmedPlace = proposalPlace.trim();
    if (!trimmedPlace) {
      setErrorMessage(t(language, collabTranslations.proposalMissingPlace));
      return;
    }
    const next: ItineraryProposal = {
      id: `prop-${Date.now()}`,
      tripId: trip.id,
      placeName: trimmedPlace,
      ...(proposalDate.trim() ? { proposedDate: proposalDate.trim() } : {}),
      ...(proposalNote.trim() ? { note: proposalNote.trim() } : {}),
      proposedByMemberId: currentMember.id,
      approvedByMemberIds: [],
      addedToItinerary: false,
    };
    setProposals((prev) => [next, ...prev]);
    setProposalPlace('');
    setProposalDate('');
    setProposalNote('');
    setStatusMessage(
      tx(
        language,
        `Proposed "${trimmedPlace}" for group review. The shared itinerary remains unchanged until the trip owner adds it.`,
        `Đã gửi đề xuất "${trimmedPlace}" để nhóm duyệt. Lịch trình chung chưa thay đổi cho tới khi chủ chuyến đi thêm vào lịch.`,
      ),
    );
  }

  function handleApproveProposal(proposalId: string) {
    if (!isMember) return;
    setErrorMessage('');
    setStatusMessage('');
    if (useLiveApi) {
      setErrorMessage(t(language, collabTranslations.proposalLiveApiError));
      return;
    }
    setProposals((prev) =>
      prev.map((item) => {
        if (item.id !== proposalId) return item;
        if (item.approvedByMemberIds.includes(currentMember.id)) return item;
        return {
          ...item,
          approvedByMemberIds: [...item.approvedByMemberIds, currentMember.id],
        };
      }),
    );
    setStatusMessage(t(language, collabTranslations.proposalApprovedStatus));
  }

  function handleAddProposalToItinerary(proposalId: string) {
    if (!isOwner) return;
    setErrorMessage('');
    setStatusMessage('');
    if (useLiveApi) {
      setErrorMessage(t(language, collabTranslations.proposalLiveApiError));
      return;
    }
    const target = proposals.find((item) => item.id === proposalId);
    if (!target) return;
    setProposals((prev) =>
      prev.map((item) =>
        item.id === proposalId
          ? {
              ...item,
              addedToItinerary: true,
              addedAt: new Date().toISOString(),
            }
          : item,
      ),
    );
    setStatusMessage(
      tx(
        language,
        `Added "${target.placeName}" to the shared itinerary.`,
        `Đã thêm "${target.placeName}" vào lịch trình chung.`,
      ),
    );
  }

  const parsedPreviewAmount = parseVndDigits(expAmount, { language });
  const previewShares =
    'digits' in parsedPreviewAmount && expParticipantIds.length > 0
      ? computeEqualShares(parsedPreviewAmount.digits, expParticipantIds)
      : [];

  return (
    <main
      className="planner-page collab-page"
      aria-label={t(language, collabTranslations.mainAria)}
    >
      <div className="collab-header">
        <button type="button" className="planner-back" onClick={onBack}>
          {t(language, collabTranslations.backToTrips)}
        </button>
        <div className="collab-title-row">
          <div>
            <h1>
              {trip.title} — {t(language, collabTranslations.titleSuffix)}
            </h1>
            <p className="collab-subtitle">
              {trip.destination ? `${trip.destination} · ` : ''}
              {t(language, collabTranslations.yourCurrentRole)}{' '}
              <strong>{translateMemberRole(effectiveRole, language)}</strong>
            </p>
          </div>
          <span className={`collab-role-badge collab-role-badge--${effectiveRole.toLowerCase()}`}>
            {effectiveRole}
          </span>
        </div>
      </div>

      {!isOwner && (
        <div className="collab-readonly-banner" role="status">
          {t(language, collabTranslations.readOnlyBanner)}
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
        <section
          className="collab-card"
          aria-label={t(language, collabTranslations.membersCardAria)}
        >
          <h2>
            {tx(
              language,
              `Trip Members (${activeMembers.length} active)`,
              `Thành viên chuyến đi (${activeMembers.length} đang hoạt động)`,
            )}
          </h2>
          {members.length === 0 ? (
            <p className="collab-empty">
              {tx(language, 'No members loaded yet.', 'Chưa có thành viên nào được tải.')}
            </p>
          ) : (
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
                      {translateMemberRole(member.role, language)} ·{' '}
                      {member.status === 'ACTIVE'
                        ? t(language, collabTranslations.statusActive)
                        : t(language, collabTranslations.statusInactive)}
                    </small>
                  </div>
                  {isOwner && member.role !== 'OWNER' && member.status === 'ACTIVE' && (
                    <div className="collab-member-actions">
                      <select
                        aria-label={tx(
                          language,
                          `Role for ${memberLabel(member.id)}`,
                          `Vai trò của ${memberLabel(member.id)}`,
                        )}
                        value={member.role}
                        disabled={busyActionId === member.id}
                        onChange={(event) =>
                          void handleChangeMemberRole(
                            member.id,
                            event.target.value as InvitationRole,
                          )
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
                        {t(language, collabTranslations.removeButton)}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {isOwner && (
            <form
              className="collab-form"
              aria-label={t(language, collabTranslations.inviteFormAria)}
              onSubmit={(event) => void handleCreateInvite(event)}
            >
              <h3>{t(language, collabTranslations.inviteFormAria)}</h3>
              <div className="collab-form-row">
                <label>
                  {t(language, collabTranslations.inviteEmailLabel)}
                  <input
                    type="email"
                    value={inviteEmail}
                    placeholder={t(language, collabTranslations.inviteEmailPlaceholder)}
                    disabled={submittingInvite}
                    onChange={(event) => setInviteEmail(event.target.value)}
                  />
                </label>
                <label>
                  {t(language, collabTranslations.roleLabel)}
                  <select
                    value={inviteRole}
                    disabled={submittingInvite}
                    onChange={(event) => setInviteRole(event.target.value as InvitationRole)}
                  >
                    <option value="EDITOR">{t(language, collabTranslations.editorOption)}</option>
                    <option value="VIEWER">{t(language, collabTranslations.viewerOption)}</option>
                  </select>
                </label>
              </div>
              <button type="submit" className="planner-primary" disabled={submittingInvite}>
                {submittingInvite
                  ? t(language, collabTranslations.sendingInvite)
                  : t(language, collabTranslations.sendInvite)}
              </button>
            </form>
          )}

          {invitations.length > 0 && (
            <div className="collab-subsection">
              <h3>
                {tx(
                  language,
                  `Pending invitations (${invitations.length})`,
                  `Lời mời đang chờ (${invitations.length})`,
                )}
              </h3>
              <ul className="collab-invite-list">
                {invitations.map((invite) => (
                  <li key={invite.id}>
                    <span>
                      <strong>{invite.email}</strong> · {translateMemberRole(invite.role, language)}
                    </span>
                    {isOwner && (
                      <button
                        type="button"
                        className="collab-btn-secondary"
                        disabled={busyActionId === invite.id}
                        onClick={() => void handleRevokeInvite(invite.id)}
                      >
                        {t(language, collabTranslations.revokeButton)}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form
            className="collab-form collab-subsection"
            aria-label={t(language, collabTranslations.acceptFormAria)}
            onSubmit={(event) => void handleAcceptInvite(event)}
          >
            <h3>{t(language, collabTranslations.acceptHeading)}</h3>
            <div className="collab-form-inline">
              <input
                aria-label={t(language, collabTranslations.inviteTokenAria)}
                value={acceptToken}
                placeholder={t(language, collabTranslations.inviteTokenPlaceholder)}
                disabled={acceptingInvite}
                onChange={(event) => setAcceptToken(event.target.value)}
              />
              <button type="submit" className="planner-outline" disabled={acceptingInvite}>
                {acceptingInvite
                  ? t(language, collabTranslations.processing)
                  : t(language, collabTranslations.acceptButton)}
              </button>
            </div>
          </form>
        </section>

        {/* RIGHT COLUMN: Budget, Balances & Expenses */}
        <section
          className="collab-card"
          aria-label={t(language, collabTranslations.budgetCardAria)}
        >
          <h2>{t(language, collabTranslations.budgetCardHeading)}</h2>

          <div className="collab-budget-metrics">
            <div className="collab-metric">
              <small>{t(language, collabTranslations.groupBudget)}</small>
              <strong>{budget ? formatVnd(budget) : t(language, collabTranslations.notSet)}</strong>
            </div>
            <div className="collab-metric">
              <small>{t(language, collabTranslations.totalSpent)}</small>
              <strong>{formatVnd(totalSpent)}</strong>
            </div>
            <div className="collab-metric">
              <small>{t(language, collabTranslations.remaining)}</small>
              <strong>
                {budgetRemaining !== null
                  ? BigInt(budgetRemaining) < 0n
                    ? `${t(language, collabTranslations.overByPrefix)} ${formatVnd((-BigInt(budgetRemaining)).toString())}`
                    : formatVnd(budgetRemaining)
                  : '—'}
              </strong>
            </div>
          </div>

          {isOwner && (
            <form
              className="collab-form"
              aria-label={t(language, collabTranslations.updateBudgetFormAria)}
              onSubmit={(event) => void handleSaveBudget(event)}
            >
              <label htmlFor="trip-budget-input">
                {t(language, collabTranslations.updateBudgetLabel)}
              </label>
              <div className="collab-form-inline">
                <input
                  id="trip-budget-input"
                  inputMode="numeric"
                  value={budgetInput}
                  disabled={savingBudget}
                  onChange={(event) => setBudgetInput(event.target.value)}
                />
                <button type="submit" className="planner-primary" disabled={savingBudget}>
                  {savingBudget
                    ? t(language, collabTranslations.saving)
                    : t(language, collabTranslations.saveBudget)}
                </button>
              </div>
            </form>
          )}

          <div className="collab-subsection">
            <h3>{t(language, collabTranslations.balancesHeading)}</h3>
            <div className="collab-table-wrap">
              <table className="collab-balance-table">
                <thead>
                  <tr>
                    <th>{t(language, collabTranslations.colMember)}</th>
                    <th>{t(language, collabTranslations.colPaid)}</th>
                    <th>{t(language, collabTranslations.colShare)}</th>
                    <th>{t(language, collabTranslations.colBalance)}</th>
                    <th>{t(language, collabTranslations.colMeaning)}</th>
                  </tr>
                </thead>
                <tbody>
                  {balances.map((item) => {
                    const meaning = describeBalanceMeaning(item.balance, language);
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
              aria-label={
                editingExpenseId
                  ? t(language, collabTranslations.editExpenseAria)
                  : t(language, collabTranslations.addExpenseAria)
              }
              onSubmit={(event) => void handleSaveExpense(event)}
            >
              <h3>
                {editingExpenseId
                  ? t(language, collabTranslations.editExpenseAria)
                  : t(language, collabTranslations.addExpenseHeading)}
              </h3>
              <div className="collab-form-row">
                <label>
                  {t(language, collabTranslations.expenseDescLabel)}
                  <input
                    value={expDescription}
                    placeholder={t(language, collabTranslations.expenseDescPlaceholder)}
                    disabled={savingExpense}
                    onChange={(event) => setExpDescription(event.target.value)}
                  />
                </label>
                <label>
                  {t(language, collabTranslations.amountVndLabel)}
                  <input
                    inputMode="numeric"
                    value={expAmount}
                    placeholder={t(language, collabTranslations.amountVndPlaceholder)}
                    disabled={savingExpense}
                    onChange={(event) => setExpAmount(event.target.value)}
                  />
                </label>
              </div>

              <div className="collab-form-row">
                <label>
                  {t(language, collabTranslations.payerLabel)}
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
                  {t(language, collabTranslations.dateLabel)}
                  <input
                    type="date"
                    value={expDate}
                    disabled={savingExpense}
                    onChange={(event) => setExpDate(event.target.value)}
                  />
                </label>
              </div>

              <fieldset className="collab-participants">
                <legend>{t(language, collabTranslations.participantsLegend)}</legend>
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
                  {t(language, collabTranslations.estimatedSplitPrefix)}{' '}
                  {previewShares
                    .map((share) => `${memberLabel(share.memberId)}: ${formatVnd(share.amount)}`)
                    .join(' · ')}
                </p>
              )}

              <div className="collab-form-actions">
                <button type="submit" className="planner-primary" disabled={savingExpense}>
                  {savingExpense
                    ? t(language, collabTranslations.saving)
                    : editingExpenseId
                      ? t(language, collabTranslations.updateExpenseButton)
                      : t(language, collabTranslations.addExpenseButton)}
                </button>
                {editingExpenseId && (
                  <button
                    type="button"
                    className="collab-btn-secondary"
                    disabled={savingExpense}
                    onClick={resetExpenseForm}
                  >
                    {t(language, collabTranslations.cancelEdit)}
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="collab-subsection">
            <h3>
              {tx(
                language,
                `Expense History (${expenses.length})`,
                `Lịch sử chi tiêu (${expenses.length})`,
              )}
            </h3>
            {expenses.length === 0 ? (
              <p className="collab-empty">{t(language, collabTranslations.noExpenses)}</p>
            ) : (
              <ul className="collab-expense-list">
                {expenses.map((expense) => (
                  <li key={expense.id} className="collab-expense-item">
                    <div className="collab-expense-top">
                      <div>
                        <strong>
                          {expense.description || t(language, collabTranslations.untitledExpense)}
                        </strong>
                        <small>
                          {t(language, collabTranslations.paidByPrefix)}{' '}
                          {memberLabel(expense.payerMemberId)}
                          {expense.incurredOn ? ` · ${expense.incurredOn}` : ''}
                        </small>
                      </div>
                      <strong className="collab-expense-amount">{formatVnd(expense.amount)}</strong>
                    </div>
                    <p className="collab-expense-shares">
                      {t(language, collabTranslations.sharesPrefix)}{' '}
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
                          {t(language, collabTranslations.editButton)}
                        </button>
                        <button
                          type="button"
                          className="collab-btn-danger"
                          disabled={busyActionId === expense.id}
                          onClick={() => void handleDeleteExpense(expense)}
                        >
                          {t(language, collabTranslations.deleteButton)}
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

      <section
        className="collab-card"
        style={{ marginTop: '20px' }}
        aria-label={tx(language, 'Group itinerary proposals', 'Đề xuất lịch trình nhóm')}
      >
        <h2>
          {tx(
            language,
            `Group Itinerary Proposals (${proposals.length})`,
            `Đề xuất lịch trình nhóm (${proposals.length})`,
          )}
        </h2>
        <p className="collab-subtitle">
          {tx(
            language,
            'Any trip member can propose a place and approve proposals (1 approval per member). Approvals alone leave the shared schedule untouched until the trip owner chooses Add to itinerary.',
            'Thành viên chuyến đi có thể đề xuất địa điểm và duyệt đề xuất (tối đa 1 lượt duyệt mỗi thành viên). Lượt duyệt không tự sửa lịch trình cho tới khi chủ chuyến đi chọn Thêm vào lịch.',
          )}
        </p>

        {isMember && (
          <form
            className="collab-form"
            aria-label={tx(language, 'Propose a place', 'Đề xuất địa điểm')}
            onSubmit={handleProposePlace}
          >
            <div className="collab-form-row">
              <label>
                {tx(language, 'Proposed place *', 'Địa điểm đề xuất *')}
                <input
                  value={proposalPlace}
                  placeholder={tx(language, 'e.g. Ba Na Hills', 'VD: Bà Nà Hills')}
                  onChange={(event) => setProposalPlace(event.target.value)}
                />
              </label>
              <label>
                {tx(language, 'Optional date', 'Ngày dự kiến (tùy chọn)')}
                <input
                  type="date"
                  value={proposalDate}
                  onChange={(event) => setProposalDate(event.target.value)}
                />
              </label>
            </div>
            <label>
              {tx(language, 'Note (optional)', 'Ghi chú (tùy chọn)')}
              <input
                value={proposalNote}
                placeholder={tx(
                  language,
                  'Suggested time or reason',
                  'Gợi ý khung giờ hoặc lý do nên đi',
                )}
                onChange={(event) => setProposalNote(event.target.value)}
              />
            </label>
            <button type="submit" className="collab-btn-primary">
              {tx(language, 'Submit proposal', 'Gửi đề xuất')}
            </button>
          </form>
        )}

        <ul className="collab-expense-list" style={{ marginTop: '14px' }}>
          {proposals.length === 0 ? (
            <li className="collab-empty">
              {tx(language, 'No itinerary proposals yet.', 'Chưa có đề xuất lịch trình nào.')}
            </li>
          ) : (
            proposals.map((item) => {
              const hasApproved = item.approvedByMemberIds.includes(currentMember.id);
              const approverNames = item.approvedByMemberIds.map((id) => memberLabel(id));
              return (
                <li key={item.id} className="collab-expense-item">
                  <div className="collab-expense-top">
                    <div>
                      <strong>{item.placeName}</strong>
                      <small>
                        {tx(language, 'Proposed by:', 'Đề xuất bởi:')}{' '}
                        {memberLabel(item.proposedByMemberId)}
                        {item.proposedDate ? ` · ${item.proposedDate}` : ''}
                      </small>
                    </div>
                    <span className="collab-role-badge">
                      {item.addedToItinerary
                        ? tx(language, 'Added to itinerary', 'Đã thêm vào lịch')
                        : tx(language, 'Pending owner action', 'Chờ chủ nhóm thêm')}
                    </span>
                  </div>
                  {item.note && <p className="collab-expense-shares">{item.note}</p>}
                  <p className="collab-expense-shares">
                    {tx(language, 'Approved by', 'Đã duyệt bởi')} ({approverNames.length}):{' '}
                    {approverNames.length > 0
                      ? approverNames.join(', ')
                      : tx(language, 'No approvals yet', 'Chưa có lượt duyệt')}
                  </p>
                  <div className="collab-expense-actions">
                    {isMember && (
                      <button
                        type="button"
                        className="collab-btn-secondary"
                        disabled={hasApproved || item.addedToItinerary}
                        onClick={() => handleApproveProposal(item.id)}
                      >
                        {hasApproved
                          ? tx(language, 'Approved', 'Đã duyệt')
                          : tx(language, 'Approve', 'Duyệt')}
                      </button>
                    )}
                    {isOwner && !item.addedToItinerary && (
                      <button
                        type="button"
                        className="collab-btn-primary"
                        onClick={() => handleAddProposalToItinerary(item.id)}
                      >
                        {tx(language, 'Add to itinerary', 'Thêm vào lịch')}
                      </button>
                    )}
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </section>
    </main>
  );
}
