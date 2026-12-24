import { api, post } from '../api';

export type CollaboratorRole = 'EDITOR' | 'VIEWER';
export type TripMemberRole = 'OWNER' | CollaboratorRole;
export type TripMemberStatus = 'ACTIVE' | 'INACTIVE';

export type PendingTripInvitation = {
  id: string;
  tripId: string;
  email: string;
  role: CollaboratorRole;
  expiresAt: string;
};

export type CreatedTripInvitation = PendingTripInvitation & {
  code: string;
};

export type TripMemberRecord = {
  id: string;
  tripId: string;
  userId: string;
  role: TripMemberRole;
  status: TripMemberStatus;
  displayName?: string;
  email?: string;
};

export const INVITATION_CODE_PATTERN = /^(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{6}$/;

export function isValidInvitationCode(value: string): boolean {
  return INVITATION_CODE_PATTERN.test(value.trim());
}

export const collaborationApi = {
  listInvitations: (tripId: string) =>
    api<{ items: PendingTripInvitation[] }>(`/v1/trips/${encodeURIComponent(tripId)}/invitations`),

  createInvitation: (tripId: string, body: { email: string; role: CollaboratorRole }) =>
    post<CreatedTripInvitation>(`/v1/trips/${encodeURIComponent(tripId)}/invitations`, body),

  revokeInvitation: (tripId: string, inviteId: string) =>
    api<void>(
      `/v1/trips/${encodeURIComponent(tripId)}/invitations/${encodeURIComponent(inviteId)}`,
      { method: 'DELETE' },
    ),

  acceptInvitation: (code: string) =>
    post<TripMemberRecord>('/v1/invitations/accept', { code: code.trim() }),

  listMembers: (tripId: string) =>
    api<{ items: TripMemberRecord[] }>(`/v1/trips/${encodeURIComponent(tripId)}/members`),

  updateMemberRole: (tripId: string, memberId: string, role: CollaboratorRole) =>
    api<TripMemberRecord>(
      `/v1/trips/${encodeURIComponent(tripId)}/members/${encodeURIComponent(memberId)}`,
      { method: 'PATCH', body: JSON.stringify({ role }) },
    ),

  deactivateMember: (tripId: string, memberId: string) =>
    api<void>(`/v1/trips/${encodeURIComponent(tripId)}/members/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
    }),
};
