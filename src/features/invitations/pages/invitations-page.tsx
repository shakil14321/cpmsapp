import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { FlatList } from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { OptionSheet } from '@/components/ui/option-sheet';
import { useInvitations, useCreateInvitation, useResendInvitation, useCancelInvitation } from '@/features/invitations/hooks';
import type { Invitation } from '@/features/invitations/types';
import { INVITATION_STATUSES, InvitationStatus } from '@/features/invitations/types';
import { errorMessage } from '@/lib/api/errors';
import { formatDate } from '@/lib/utils/format';

const PAGE_SIZE = 20;

function InvitationRow({ invitation }: { invitation: Invitation }) {
  const status: InvitationStatus = invitation.status;
  const statusLabel = INVITATION_STATUSES.find(function(s) { return s.value === status; })?.label ?? status;

  return (
    <Button
      label={invitation.email}
      accessibilityRole="button"
      accessibilityLabel={`Invitation ${invitation.email} — ${statusLabel}`}
      onPress={() => router.push(`/invitation/detail/${invitation.id}` as Href)}
    >
      <ThemedText type="smallBold">{invitation.email}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {invitation.full_name} · {invitation.employee_code}
      </ThemedText>
      <ThemedText type="small" themeColor={statusLabel === "Pending" ? "textSecondary" : "text"}>
        {statusLabel}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        expires {formatDate(invitation.expires_at)}
      </ThemedText>
    </Button>
  );
}

export default function InvitationsScreen() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<InvitationStatus | undefined>(undefined);

  const params = {
    page: 1,
    page_size: PAGE_SIZE,
    search,
    status,
    ordering: '-created_at',
  };

  const query = useInvitations(params);
  const invitations = query.data?.results ?? [];

  const onRefresh = async () => {
    await query.refetch();
  };

  return (
    <RequirePermission permissions={['invitations.view_invitation']}>
      <FlatList
        data={invitations}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <InvitationRow invitation={item} />}
        onRefresh={onRefresh}
        refreshing={false}
      />
    </RequirePermission>
  );
}
