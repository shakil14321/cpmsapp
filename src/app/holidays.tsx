import { Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ThemedText } from '@/components/themed-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useHolidays, useTargetSettings } from '@/features/targets/hooks';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api/errors';
import { formatDate, humanize } from '@/lib/utils/format';

function HolidayCalendar() {
  const theme = useTheme();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const query = useHolidays({ year, page: 1, page_size: 200 });
  const settings = useTargetSettings();

  const holidays = query.data?.results ?? [];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <ThemedText type="smallBold">Weekly off-day</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {settings.data
            ? `${settings.data.weekly_off_day_name} — excluded from every weekly target`
            : 'Loading…'}
        </ThemedText>
      </Card>

      <View style={styles.yearRow}>
        <Button
          label={String(year - 1)}
          variant="secondary"
          size="sm"
          onPress={() => setYear((value) => value - 1)}
        />
        <ThemedText type="smallBold">{year} holidays</ThemedText>
        <Button
          label={String(year + 1)}
          variant="secondary"
          size="sm"
          onPress={() => setYear((value) => value + 1)}
        />
      </View>

      {query.isPending ? (
        <LoadingView label="Loading holidays…" />
      ) : query.isError ? (
        <StateView
          title="Could not load the holiday calendar"
          description={errorMessage(query.error)}
        >
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.action}
          />
        </StateView>
      ) : holidays.length === 0 ? (
        <StateView
          title="No holidays for this year"
          description="Holidays added by an administrator will appear here."
        />
      ) : (
        holidays.map((holiday) => (
          <Card key={holiday.id} style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowText}>
                <ThemedText type="smallBold">{holiday.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {formatDate(holiday.date)} · {humanize(holiday.holiday_type)}
                </ThemedText>
                {holiday.description ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {holiday.description}
                  </ThemedText>
                ) : null}
              </View>
              <Badge
                label={holiday.is_cancelled ? 'Cancelled' : 'Active'}
                tone={holiday.is_cancelled ? 'neutral' : 'success'}
              />
            </View>
          </Card>
        ))
      )}

      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={[styles.note, { color: theme.colors.textTertiary }]}
      >
        A holiday reduces the eligible working days of the week it falls in. A
        holiday declared mid-week only affects days that have not elapsed yet.
      </ThemedText>
    </ScrollView>
  );
}

/** Read-only holiday calendar for every account holding the view permission. */
export default function HolidaysScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Holiday calendar' }} />
      <RequirePermission permissions={['holidays.view_holidays']}>
        <HolidayCalendar />
      </RequirePermission>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.three,
    gap: Spacing.two,
    paddingBottom: Spacing.six,
  },
  card: {
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  note: {
    marginTop: Spacing.two,
  },
  action: {
    marginTop: Spacing.two,
    minWidth: 160,
  },
});
