export const INVITATION_STATUSES = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
] as const;

export type InvitationStatus = (typeof INVITATION_STATUSES)[number]["value"];

export interface InvitationRole {
  id: string;
  code: string;
  name: string;
}

/** Mirrors `apps.accounts.serializers.InvitationSerializer` (read-only). */
export interface Invitation {
  id: string;
  email: string;
  full_name: string;
  employee_code: string;
  user: string | null;
  roles: InvitationRole[];
  status: InvitationStatus;
  expires_at: string;
  accepted_at: string | null;
  cancelled_at: string | null;
  last_sent_at: string | null;
  send_count: number;
  created_by_label: string;
  created_at: string;
}

/** Input for `POST /invitations/` — create a new invitation. */
export interface InvitationCreateInput {
  email: string;
  full_name?: string;
  employee_code?: string;
  roles?: string[];
}

/** Query params for `GET /invitations/`. */
export interface InvitationListParams {
  page?: number;
  page_size?: number;
  search?: string;
  status?: InvitationStatus;
  ordering?: string;
}

/** `GET/PATCH /invitations/settings/` — business-level invitation policy. */
export interface InvitationSettings {
  invitation_expiry_hours: number;
  max_invitation_expiry_hours: number;
}
