import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { targetsApi } from './api';
import type { TargetInput, TargetListParams } from './types';

export const targetKeys = {
  all: ['targets'] as const,
  list: (params: TargetListParams) => ['targets', 'list', params] as const,
  detail: (id: string) => ['targets', 'detail', id] as const,
};

/** Target list, filtered and ordered server-side. */
export function useTargets(params: TargetListParams) {
  return useQuery({
    queryKey: targetKeys.list(params),
    queryFn: () => targetsApi.list(params),
    // Keep the current page visible while the next one loads (no flash).
    placeholderData: (previous) => previous,
  });
}

/** One target; `id` is undefined only while the route resolves. */
export function useTarget(id: string | undefined) {
  return useQuery({
    queryKey: targetKeys.detail(id ?? ''),
    queryFn: () => targetsApi.get(id as string),
    enabled: Boolean(id),
  });
}

/** `POST /targets/` — needs `targets.manage_targets`. */
export function useCreateTarget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TargetInput) => targetsApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: targetKeys.all });
    },
  });
}

/** `PATCH /targets/{id}/` — only `target_count` survives once credits exist. */
export function useUpdateTarget(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<TargetInput>) => targetsApi.update(id, input),
    onSuccess: (target) => {
      queryClient.setQueryData(targetKeys.detail(id), target);
      void queryClient.invalidateQueries({ queryKey: targetKeys.all });
    },
  });
}
