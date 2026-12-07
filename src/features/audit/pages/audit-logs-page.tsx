import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { FlatList } from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { useAuditLogs } from '@/features/audit/hooks';
import type { AuditLog } from '@/features/audit/types';
import { formatDate } from '@/lib/utils/format';
import { errorMessage } from '@/lib/api/errors';

const PAGE_SIZE = 20;

function AuditLogRow({ log }: { log: AuditLog }) {
  const actor = log.actor_label ?? (log.actor_id ? '—' : 'system');
  const target = log.target_type && log.target_id ? log.target_type + ' #' + log.target_id : '—';
  const when = formatDate(log.created_at);

  return (
    <Button
      label={log.action}
      accessibilityRole="button"
      accessibilityLabel={`Audit ${log.action} by ${actor}`}
      onPress={() => router.push(`/audit/log/${log.id}` as Href)}
    >
      <ThemedText type="smallBold">{log.action}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">{actor}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">{target}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">{when}</ThemedText>
    </Button>
  );
}

export default function AuditLogsScreen() {
  const [action, setAction] = useState('');
  const [targetType, setTargetType] = useState('');
  const [actor, setActor] = useState('');
  const [requestId, setRequestId] = useState('');

  const params = {
    page: 1,
    page_size: PAGE_SIZE,
    action,
    target_type: targetType,
    actor,
    request_id: requestId,
    ordering: '-created_at',
  };

  const query = useAuditLogs(params);
  const logs = query.data?.results ?? [];

  const onRefresh = async () => {
    await query.refetch();
  };

  return (
    <RequirePermission permissions={['audit_logs.view_logs']}>
      <FlatList
        data={logs}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <AuditLogRow log={item} />}
        onRefresh={onRefresh}
        refreshing={false}
      />
    </RequirePermission>
  );
}
