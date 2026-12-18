import { useTranslation } from 'react-i18next';
import { Alert, type StyleProp, type ViewStyle } from 'react-native';

import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api/errors';
import type { DepartmentCode } from '@/lib/api/types';

import { enumLabel } from '@/i18n/labels';

import { useUpdateOrderStatus } from '../hooks';
import type { Order } from '../types';
import { departmentStatus } from '../utils';

/**
 * Quick completion control for one department of an order.
 *
 * The department is always sent: administrators (scope ALL) must name it, and
 * employees get it derived server-side from their assignment. The backend
 * re-checks the transition and recalculates the overall status — never here.
 */
export function CompleteButton({
  order,
  department,
  style,
}: {
  order: Order;
  department: DepartmentCode;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const mutation = useUpdateOrderStatus(order.id);
  const status = departmentStatus(order, department);

  if (status === 'COMPLETED') {
    return (
      <Button
        label={enumLabel('production', 'COMPLETED')}
        variant="secondary"
        disabled
        style={style}
      />
    );
  }

  return (
    <Button
      label={
        mutation.isPending
          ? t('orders:details.saving')
          : t('production:complete')
      }
      loading={mutation.isPending}
      disabled={mutation.isPending}
      style={style}
      onPress={() =>
        mutation.mutate(
          { status: 'COMPLETED', department },
          {
            onError: (error) =>
              Alert.alert(
                t('orders:details.mobile.couldNotUpdateStatus'),
                errorMessage(error),
              ),
          },
        )
      }
    />
  );
}
