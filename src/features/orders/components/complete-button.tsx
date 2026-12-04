import { Alert, type StyleProp, type ViewStyle } from 'react-native';

import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api/errors';
import type { DepartmentCode } from '@/lib/api/types';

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
  const mutation = useUpdateOrderStatus(order.id);
  const status = departmentStatus(order, department);

  if (status === 'COMPLETED') {
    return (
      <Button
        label="Completed"
        variant="secondary"
        disabled
        style={style}
      />
    );
  }

  return (
    <Button
      label={mutation.isPending ? 'Saving…' : 'Complete'}
      loading={mutation.isPending}
      disabled={mutation.isPending}
      style={style}
      onPress={() =>
        mutation.mutate(
          { status: 'COMPLETED', department },
          {
            onError: (error) =>
              Alert.alert('Could not update status', errorMessage(error)),
          },
        )
      }
    />
  );
}
