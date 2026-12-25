import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';

import { ApiErrorState } from '@/components/feedback/api-error-state';
import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ActiveBadge } from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoiceRow } from '@/components/ui/choice-row';
import { OptionSheet } from '@/components/ui/option-sheet';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import {
  useAddDepartmentMember,
  useDepartment,
  useDepartmentMembers,
  useEmployeeDirectory,
  useEndMembership,
  useSetPrimaryMembership,
  useUpdateDepartment,
} from '@/features/rbac/hooks';
import type { Department, DepartmentMembership } from '@/features/rbac/types';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage, errorSummary } from '@/lib/api/errors';
import { formatDate } from '@/lib/utils/format';

function DetailsCard({
  department,
  canManage,
}: {
  department: Department;
  canManage: boolean;
}) {
  const theme = useTheme();
  const update = useUpdateDepartment(department.id);
  const [name, setName] = useState(department.name);
  const [description, setDescription] = useState(department.description);
  const [isProduction, setIsProduction] = useState(department.is_production);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    name.trim() !== department.name ||
    description.trim() !== department.description ||
    isProduction !== department.is_production;

  const save = () => {
    setError(null);
    if (!name.trim()) {
      setError('Name is required.');
      return;
    }
    update.mutate(
      {
        name: name.trim(),
        description: description.trim(),
        is_production: isProduction,
      },
      {
        onSuccess: () => Alert.alert('Department updated'),
        onError: (caught) => setError(errorSummary(caught)),
      },
    );
  };

  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">Details</ThemedText>
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        editable={canManage}
      />
      <TextArea
        label="Description"
        value={description}
        onChangeText={setDescription}
        editable={canManage}
        maxLength={500}
      />
      <View style={styles.switchRow}>
        <ThemedText type="small">Production</ThemedText>
        <Switch
          value={isProduction}
          onValueChange={setIsProduction}
          disabled={!canManage}
        />
      </View>
      {error ? (
        <ThemedText type="small" style={{ color: theme.colors.tone.danger.fg }}>
          {error}
        </ThemedText>
      ) : null}
      {canManage ? (
        <Button
          label={update.isPending ? 'Saving…' : 'Save'}
          loading={update.isPending}
          disabled={update.isPending || !dirty}
          onPress={save}
        />
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Editing requires departments.manage_departments.
        </ThemedText>
      )}
    </Card>
  );
}

function MembersSection({
  departmentId,
  canManage,
}: {
  departmentId: string;
  canManage: boolean;
}) {
  const { can } = useSession();
  const canViewEmployees = can('employees.view_employee');
  const members = useDepartmentMembers(departmentId, true);
  const directory = useEmployeeDirectory(canManage && canViewEmployees);
  const addMember = useAddDepartmentMember(departmentId);
  const endMembership = useEndMembership(departmentId);
  const setPrimary = useSetPrimaryMembership(departmentId);
  const [showEnded, setShowEnded] = useState<'active' | 'all'>('active');
  const [sheetOpen, setSheetOpen] = useState(false);

  const all = members.data ?? [];
  const active = all.filter((membership) => membership.ended_at === null);
  const visible = showEnded === 'all' ? all : active;
  const activeUserIds = new Set(active.map((membership) => membership.user_id));
  const options = (directory.data ?? [])
    .filter((employee) => !activeUserIds.has(employee.id))
    .map((employee) => ({
      value: employee.id,
      label: employee.full_name,
      description: employee.employee_code,
    }));

  const onAdd = (userId: string) => {
    setSheetOpen(false);
    addMember.mutate(
      { userId, isPrimary: false },
      {
        onError: (error) =>
          Alert.alert('Could not add member', errorSummary(error)),
      },
    );
  };

  const onEnd = (membership: DepartmentMembership) => {
    Alert.alert('Remove member?', `${membership.user_label} leaves this department.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () =>
          endMembership.mutate(membership.id, {
            onError: (error) =>
              Alert.alert('Could not remove member', errorSummary(error)),
          }),
      },
    ]);
  };

  const onSetPrimary = (membership: DepartmentMembership) => {
    setPrimary.mutate(membership.id, {
      onError: (error) =>
        Alert.alert('Could not set primary', errorSummary(error)),
    });
  };

  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">Members</ThemedText>

      {canManage ? (
        <Button
          label="Add member"
          variant="secondary"
          disabled={!canViewEmployees || directory.isPending || addMember.isPending}
          onPress={() => setSheetOpen(true)}
        />
      ) : null}
      {canManage && !canViewEmployees ? (
        <ThemedText type="small" themeColor="textSecondary">
          Adding members requires employees.view_employee.
        </ThemedText>
      ) : null}

      <ChoiceRow
        options={[
          { value: 'active', label: 'Active' },
          { value: 'all', label: 'All' },
        ]}
        value={showEnded}
        onChange={(value) => setShowEnded(value as 'active' | 'all')}
      />

      {members.isPending ? (
        <ActivityIndicator />
      ) : members.isError ? (
        <ApiErrorState
          error={members.error}
          onRetry={() => void members.refetch()}
          hint="Members could not be loaded."
        />
      ) : visible.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {showEnded === 'all' ? 'No members.' : 'No active members.'}
        </ThemedText>
      ) : (
        visible.map((membership) => (
          <Card key={membership.id} style={styles.memberCard}>
            <View style={styles.memberHeader}>
              <ThemedText type="smallBold" numberOfLines={1} style={styles.memberName}>
                {membership.user_label}
              </ThemedText>
              {membership.is_primary ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Primary
                </ThemedText>
              ) : null}
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              Joined {formatDate(membership.created_at)}
              {membership.ended_at ? ` · Ended ${formatDate(membership.ended_at)}` : ''}
            </ThemedText>
            {canManage && membership.ended_at === null ? (
              <View style={styles.memberActions}>
                {!membership.is_primary ? (
                  <Button
                    label="Set primary"
                    variant="secondary"
                    disabled={setPrimary.isPending}
                    onPress={() => onSetPrimary(membership)}
                    style={styles.memberButton}
                  />
                ) : null}
                <Button
                  label="Remove"
                  variant="secondary"
                  disabled={endMembership.isPending}
                  onPress={() => onEnd(membership)}
                  style={styles.memberButton}
                />
              </View>
            ) : null}
          </Card>
        ))
      )}

      <OptionSheet
        key={sheetOpen ? 'open' : 'closed'}
        visible={sheetOpen}
        title="Add member"
        options={options}
        onSelect={onAdd}
        onClose={() => setSheetOpen(false)}
        emptyLabel="No employee to add."
        searchable
      />
    </View>
  );
}

function DepartmentDetail({ departmentId }: { departmentId: string }) {
  const { can } = useSession();
  const canManageDepartment = can('departments.manage_departments');
  const canManageMembers = can('departments.manage_members');
  const query = useDepartment(departmentId);
  const update = useUpdateDepartment(departmentId);

  if (query.isPending) {
    return (
      <>
        <Stack.Screen options={{ title: 'Department' }} />
        <LoadingView label="Loading department…" />
      </>
    );
  }
  if (query.isError || !query.data) {
    return (
      <>
        <Stack.Screen options={{ title: 'Department' }} />
        <StateView
          title="Could not load this department"
          description={
            query.isError ? errorMessage(query.error) : 'The department no longer exists.'
          }
        >
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.retry}
          />
        </StateView>
      </>
    );
  }

  const department = query.data;

  const toggleActive = () => {
    const next = !department.is_active;
    Alert.alert(
      next ? 'Activate department?' : 'Deactivate department?',
      next
        ? `${department.name} becomes available again.`
        : `${department.name} stops granting DEPARTMENT-scope access.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: next ? 'Activate' : 'Deactivate',
          style: next ? 'default' : 'destructive',
          onPress: () =>
            update.mutate(
              { is_active: next },
              {
                onError: (error) =>
                  Alert.alert('Could not change department state', errorSummary(error)),
              },
            ),
        },
      ],
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: department.name }} />

      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.headerTitles}>
            <ThemedText type="smallBold" style={styles.title} numberOfLines={1}>
              {department.name}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {department.code} · {department.is_production ? 'Production' : 'Support'}
            </ThemedText>
          </View>
          <ActiveBadge active={department.is_active} />
        </View>
        {canManageDepartment ? (
          <Button
            label={department.is_active ? 'Deactivate' : 'Activate'}
            variant={department.is_active ? 'danger' : 'primary'}
            loading={update.isPending}
            disabled={update.isPending}
            onPress={toggleActive}
          />
        ) : null}
      </Card>

      <DetailsCard
        key={`${department.id}:${department.name}:${department.description}:${department.is_production}`}
        department={department}
        canManage={canManageDepartment}
      />

      <MembersSection
        departmentId={departmentId}
        canManage={canManageMembers}
      />
    </ScrollView>
  );
}

/** Department detail with editable fields, state toggle and members. */
export default function DepartmentDetailsScreen() {
  const params = useLocalSearchParams();
  const raw = params.id;
  const departmentId = Array.isArray(raw) ? raw[0] : raw;

  return (
    <RequirePermission permissions={['departments.view_departments']}>
      {departmentId ? (
        <DepartmentDetail departmentId={departmentId} />
      ) : (
        <StateView title="Invalid department link" />
      )}
    </RequirePermission>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  section: {
    gap: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headerTitles: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  memberCard: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  memberHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  memberName: {
    flex: 1,
  },
  memberActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  memberButton: {
    flex: 1,
  },
  retry: {
    marginTop: Spacing.two,
    minWidth: 160,
  },
});
