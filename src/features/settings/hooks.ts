import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { emailConfigApi, systemSettingsApi } from './api';
import type {
  EmailConfigurationUpdate,
  SystemSettingsUpdate,
} from './types';

export function useSystemSettings(enabled = true) {
  return useQuery({
    queryKey: ['system', 'settings'],
    queryFn: systemSettingsApi.get,
    enabled,
  });
}

export function useUpdateSystemSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SystemSettingsUpdate) => systemSettingsApi.update(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['system', 'settings'] });
      void queryClient.invalidateQueries({ queryKey: ['invitations', 'settings'] });
      void queryClient.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

export function useEmailConfiguration(enabled = true) {
  return useQuery({
    queryKey: ['system', 'email'],
    queryFn: emailConfigApi.get,
    enabled,
  });
}

export function useUpdateEmailConfiguration() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: EmailConfigurationUpdate) => emailConfigApi.update(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['system', 'email'] });
      void queryClient.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

export function useTestEmail() {
  return useMutation({
    mutationFn: (email?: string) => emailConfigApi.test(email),
  });
}
