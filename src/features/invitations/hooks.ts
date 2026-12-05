import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invitationsApi } from './api';
import type { InvitationListParams } from './types';

export const invitationKeys = {
  list: (params: InvitationListParams) => ['invitations', 'list', params] as const,
  settings: () => ['invitations', 'settings'] as const,
};

/** Invitation list, filterable by status and ordered server-side. */
export function useInvitations(params: InvitationListParams) {
  return useQuery({
    queryKey: invitationKeys.list(params),
    queryFn: () => invitationsApi.list(params),
    placeholderData: (previous) => previous,
  });
}

/** One invitation; always read-only UI on mobile. */
export function useInvitation(id: string) {
  return useQuery({
    queryKey: ['invitations', 'detail', id],
    queryFn: () => invitationsApi.get(id),
    enabled: Boolean(id),
  });
}

/** Settings read-only. */
export function useInvitationSettings(enabled = true) {
  return useQuery({
    queryKey: invitationKeys.settings(),
    queryFn: invitationsApi.getSettings,
    enabled,
  });
}

/** `POST /invitations/` — needs `invitations.create_invitation`. */
export function useCreateInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: InvitationCreateInput) => invitationsApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] });
      void queryClient.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

/** `POST /invitations/{id}/resend/` — needs `invitations.resend_invitation`. */
export function useResendInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => invitationsApi.resend(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] });
    },
  });
}

/** `POST /invitations/{id}/cancel/` — needs `invitations.cancel_invitation`. */
export function useCancelInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => invitationsApi.cancel(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] });
    },
  });
}

/** `PATCH /invitations/settings/` — needs `invitations.manage_settings`. */
export function useUpdateInvitationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (hours: number) => invitationsApi.updateSettings(hours),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations', 'settings'] });
      void queryClient.invalidateQueries({ queryKey: ['system', 'settings'] });
    },
  });
}
