import { get, patch, post, pruneParams } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';

import type {
  Invitation,
  InvitationCreateInput,
  InvitationListParams,
  InvitationSettings,
} from './types';

/** Invitation endpoints. Every endpoint is gated server-side by its own
 * permission: listing needs `invitations.view_invitation`, create needs
 * `invitations.create_invitation`, etc.
 */
export const invitationsApi = {
  list: (params: InvitationListParams = {}) =>
    get<Paginated<Invitation>>('/invitations/', pruneParams({ ...params })),

  get: (id: string) => get<Invitation>(`/invitations/${id}/`),

  create: (input: InvitationCreateInput) =>
    post<Invitation>('/invitations/', input),

  resend: (id: string) => post<Invitation>(`/invitations/${id}/resend/`),

  cancel: (id: string) => post<Invitation>(`/invitations/${id}/cancel/`),

  /** `invitations.manage_settings` — business-level lifetime, not system policy. */
  getSettings: () => get<InvitationSettings>('/invitations/settings/'),

  updateSettings: (invitationExpiryHours: number) =>
    patch<InvitationSettings>('/invitations/settings/', {
      invitation_expiry_hours: invitationExpiryHours,
    }),
};
