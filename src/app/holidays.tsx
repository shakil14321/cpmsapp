import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { enumLabel } from '@/i18n/labels';
import { errorMessage } from '@/lib/api/errors';
import { formatDate } from '@/lib/utils/format';

function HolidayCalendar() {
  const { t } = useTranslation();
  const theme = useTheme();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const query = useHolidays({ year, page: 1, page_size: 200 });
  const settings = useTargetSettings();

  const holidays = query.data?.results ?? [];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <ThemedText type="smallBold">{t('targets:holidays.weeklyOffDay')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {settings.data
            ? t('targets:holidays.weeklyOffDayNote', { day: settings.data.weekly_off_day_name })
            : t('common:actions.loading')}
        </ThemedText>
      </Card>

      <View style={styles.yearRow}>
        <Button
          label={String(year - 1)}
          variant="secondary"
          size="sm"
          onPress={() => setYear((value) => value - 1)}
        />
        <ThemedText type="smallBold">{t('targets:holidays.yearTitle', { year })}</ThemedText>
        <Button
          label={String(year + 1)}
          variant="secondary"
          size="sm"
          onPress={() => setYear((value) => value + 1)}
        />
      </View>

      {query.isPending ? (
        <LoadingView label={t('targets:holidays.loading')} />
      ) : query.isError ? (
        <StateView
          title={t('targets:holidays.errorTitle')}
          description={errorMessage(query.error)}
        >
          <Button
            label={t('common:actions.retry')}
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.action}
          />
        </StateView>
      ) : holidays.length === 0 ? (
        <StateView
          title={t('targets:holidays.emptyTitle')}
          description={t('targets:holidays.emptyDescription')}
        />
      ) : (
        holidays.map((holiday) => (
          <Card key={holiday.id} style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowText}>
                <ThemedText type="smallBold">{holiday.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {formatDate(holiday.date)} · {enumLabel('holidayType', holiday.holiday_type)}
                </ThemedText>
                {holiday.description ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {holiday.description}
                  </ThemedText>
                ) : null}
              </View>
              <Badge
                label={holiday.is_cancelled ? t('targets:holidays.cancelled') : t('targets:holidays.active')}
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
        {t('targets:holidays.note')}
      </ThemedText>
    </ScrollView>
  );
}

/** Read-only holiday calendar for every account holding the view permission. */
export default function HolidaysScreen() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t('targets:holidays.title') }} />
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
