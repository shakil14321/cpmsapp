import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChoiceRow } from '@/components/ui/choice-row';
import { TextArea } from '@/components/ui/text-area';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { errorMessage, errorSummary } from '@/lib/api/errors';
import type { NoteDepartment } from '@/lib/api/types';
import { formatDate, humanize } from '@/lib/utils/format';

import {
  useCreateOrderNote,
  useOrderAssignments,
  useOrderHistory,
  useOrderNotes,
} from '../hooks';

const TABS = [
  { value: 'assignments', label: 'Assignments' },
  { value: 'history', label: 'Status history' },
  { value: 'notes', label: 'Notes' },
] as const;

type Tab = (typeof TABS)[number]['value'];

const NOTE_DEPARTMENTS: { value: NoteDepartment; label: string }[] = [
  { value: 'GENERAL', label: 'General' },
  { value: 'CUTTING', label: 'Cutting' },
  { value: 'OPERATOR', label: 'Operator' },
];

function Pager({
  page,
  count,
  pageSize,
  onChange,
}: {
  page: number;
  count: number;
  pageSize: number;
  onChange: (page: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  if (totalPages <= 1) return null;
  return (
    <View style={styles.pager}>
      <Button
        label="Previous"
        variant="secondary"
        disabled={page <= 1}
        onPress={() => onChange(page - 1)}
        style={styles.pagerButton}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Page {page} of {totalPages}
      </ThemedText>
      <Button
        label="Next"
        variant="secondary"
        disabled={page >= totalPages}
        onPress={() => onChange(page + 1)}
        style={styles.pagerButton}
      />
    </View>
  );
}

function Assignments({ orderId }: { orderId: string }) {
  const [page, setPage] = useState(1);
  const query = useOrderAssignments(orderId, page);
  const rows = query.data?.results ?? [];

  if (query.isPending) {
    return <ThemedText type="small" themeColor="textSecondary">Loading assignments…</ThemedText>;
  }
  if (query.isError) {
    return <ThemedText type="small" style={styles.error}>{errorMessage(query.error)}</ThemedText>;
  }
  if (rows.length === 0) {
    return (
      <ThemedText type="small" themeColor="textSecondary">
        No assignment history yet. Assignments are recorded automatically.
      </ThemedText>
    );
  }

  return (
    <View style={styles.list}>
      {rows.map((entry) => (
        <View key={entry.id} style={styles.entry}>
          <View style={styles.entryHeader}>
            <ThemedText type="smallBold">{humanize(entry.department)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatDate(entry.assigned_at)}
            </ThemedText>
          </View>
          <ThemedText type="small">
            {entry.previous_employee
              ? `${entry.previous_employee.full_name} → `
              : 'Unassigned → '}
            <ThemedText type="smallBold">{entry.new_employee.full_name}</ThemedText>
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            by {entry.assigned_by?.full_name ?? 'system'}
          </ThemedText>
        </View>
      ))}
      <Pager page={page} count={query.data?.count ?? 0} pageSize={10} onChange={setPage} />
    </View>
  );
}

function History({ orderId }: { orderId: string }) {
  const [page, setPage] = useState(1);
  const query = useOrderHistory(orderId, page);
  const rows = query.data?.results ?? [];

  if (query.isPending) {
    return <ThemedText type="small" themeColor="textSecondary">Loading status history…</ThemedText>;
  }
  if (query.isError) {
    return <ThemedText type="small" style={styles.error}>{errorMessage(query.error)}</ThemedText>;
  }
  if (rows.length === 0) {
    return (
      <ThemedText type="small" themeColor="textSecondary">
        No status changes yet. Every real transition is recorded here.
      </ThemedText>
    );
  }

  return (
    <View style={styles.list}>
      {rows.map((entry) => (
        <View key={entry.id} style={styles.entry}>
          <View style={styles.entryHeader}>
            <ThemedText type="smallBold">{humanize(entry.department)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatDate(entry.created_at)}
            </ThemedText>
          </View>
          <ThemedText type="small">
            {humanize(entry.previous_status)} → {humanize(entry.new_status)}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {entry.employee.full_name}
            {entry.note ? ` · ${entry.note}` : ''}
          </ThemedText>
        </View>
      ))}
      <Pager page={page} count={query.data?.count ?? 0} pageSize={10} onChange={setPage} />
    </View>
  );
}

function Notes({ orderId }: { orderId: string }) {
  const { can } = useSession();
  const [page, setPage] = useState(1);
  const [body, setBody] = useState('');
  const [department, setDepartment] = useState<NoteDepartment>('GENERAL');
  const [error, setError] = useState<string | null>(null);
  const query = useOrderNotes(orderId, page);
  const createNote = useCreateOrderNote(orderId);
  const rows = query.data?.results ?? [];

  const submit = () => {
    setError(null);
    if (!body.trim()) {
      setError('Write a note before saving.');
      return;
    }
    createNote.mutate(
      { department, body: body.trim() },
      {
        onSuccess: () => {
          setBody('');
          setPage(1);
          Alert.alert('Note added', 'The note is visible to everyone with access.');
        },
        onError: (caught) => setError(errorSummary(caught)),
      },
    );
  };

  return (
    <View style={styles.list}>
      {can('orders.create_note') ? (
        <View style={styles.composer}>
          <ChoiceRow
            label="Department"
            options={NOTE_DEPARTMENTS}
            value={department}
            onChange={setDepartment}
          />
          <TextArea
            label="Add a note"
            value={body}
            onChangeText={setBody}
            placeholder="Describe a problem, decision or handover detail…"
            maxLength={2000}
          />
          {error ? <ThemedText type="small" style={styles.error}>{error}</ThemedText> : null}
          <Button
            label={createNote.isPending ? 'Saving…' : 'Add note'}
            loading={createNote.isPending}
            onPress={submit}
          />
        </View>
      ) : null}

      {query.isPending ? (
        <ThemedText type="small" themeColor="textSecondary">Loading notes…</ThemedText>
      ) : query.isError ? (
        <ThemedText type="small" style={styles.error}>{errorMessage(query.error)}</ThemedText>
      ) : rows.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          No notes yet. Notes capture problems and context for this order.
        </ThemedText>
      ) : (
        rows.map((note) => (
          <View key={note.id} style={styles.entry}>
            <View style={styles.entryHeader}>
              <ThemedText type="smallBold" numberOfLines={1} style={styles.author}>
                {note.author.full_name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {formatDate(note.created_at)}
              </ThemedText>
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {note.author.employee_code} · {humanize(note.department)}
            </ThemedText>
            <ThemedText type="small">{note.body}</ThemedText>
          </View>
        ))
      )}
      <Pager page={page} count={query.data?.count ?? 0} pageSize={10} onChange={setPage} />
    </View>
  );
}

/**
 * Activity panel: assignment history, status history and notes.
 *
 * Tabs the account cannot read are hidden; the backend still answers each query
 * independently, so hiding is a usability affordance only.
 */
export function OrderActivity({ orderId }: { orderId: string }) {
  const { can } = useSession();
  const available = TABS.filter((tab) => {
    if (tab.value === 'assignments') return can('orders.view_assignments');
    if (tab.value === 'history') return can('orders.view_history');
    return can('orders.view_notes');
  });

  const [tab, setTab] = useState<Tab | null>(null);
  const current = tab && available.some((entry) => entry.value === tab)
    ? tab
    : (available[0]?.value ?? null);

  if (available.length === 0) {
    return (
      <ThemedText type="small" themeColor="textSecondary">
        You do not have permission to view assignment history, status history or
        notes for this order.
      </ThemedText>
    );
  }

  return (
    <View style={styles.container}>
      <ChoiceRow
        options={available}
        value={current}
        onChange={(next) => setTab(next as Tab)}
      />
      {current === 'assignments' ? <Assignments orderId={orderId} /> : null}
      {current === 'history' ? <History orderId={orderId} /> : null}
      {current === 'notes' ? <Notes orderId={orderId} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  list: {
    gap: Spacing.two,
  },
  entry: {
    gap: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128,128,128,0.35)',
    borderRadius: Spacing.two,
    padding: Spacing.three,
  },
  entryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  author: {
    flex: 1,
  },
  composer: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.two,
    backgroundColor: 'rgba(128,128,128,0.08)',
  },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  pagerButton: {
    minWidth: 96,
  },
  error: {
    color: '#DC2626',
  },
});
