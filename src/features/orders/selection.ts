/**
 * Multi-order selection state (pure, framework-free) — mobile port of the web
 * implementation.
 *
 * - `ids`      — an explicit set of order ids, surviving pagination.
 * - `matching` — every order matching the active filters minus exclusions, so
 *                "select all matching" stores only exclusions.
 *
 * Each state carries the filter signature it was created for: changing search
 * or filters produces a fresh selection instead of applying stale ids.
 */
import type { OrderListParams } from './types';

export type SelectionMode = 'ids' | 'matching';

export interface SelectionState {
  readonly mode: SelectionMode;
  readonly filtersKey: string;
  readonly ids: ReadonlySet<string>;
  readonly excluded: ReadonlySet<string>;
}

export type PageSelection = 'none' | 'some' | 'all';

const NO_IDS: ReadonlySet<string> = new Set<string>();

/** Pagination and ordering are excluded: they do not change which orders match. */
export function selectionFiltersKey(filters: OrderListParams): string {
  return JSON.stringify([
    filters.search?.trim() ?? '',
    filters.overall_status ?? '',
    filters.cutting_status ?? '',
    filters.operator_status ?? '',
  ]);
}

export function createSelection(filtersKey: string): SelectionState {
  return { mode: 'ids', filtersKey, ids: NO_IDS, excluded: NO_IDS };
}

export function withFilters(
  state: SelectionState,
  filtersKey: string,
): SelectionState {
  return state.filtersKey === filtersKey ? state : createSelection(filtersKey);
}

export function isOrderSelected(state: SelectionState, orderId: string): boolean {
  return state.mode === 'matching'
    ? !state.excluded.has(orderId)
    : state.ids.has(orderId);
}

export function toggleOrder(state: SelectionState, orderId: string): SelectionState {
  if (state.mode === 'matching') {
    const excluded = new Set(state.excluded);
    if (excluded.has(orderId)) excluded.delete(orderId);
    else excluded.add(orderId);
    return { ...state, excluded };
  }
  const ids = new Set(state.ids);
  if (ids.has(orderId)) ids.delete(orderId);
  else ids.add(orderId);
  return { ...state, ids };
}

export function setOrdersSelected(
  state: SelectionState,
  orderIds: Iterable<string>,
  selected: boolean,
): SelectionState {
  const affected = Array.from(new Set(orderIds));
  if (affected.length === 0) return state;

  if (state.mode === 'matching') {
    const excluded = new Set(state.excluded);
    for (const id of affected) {
      if (selected) excluded.delete(id);
      else excluded.add(id);
    }
    return { ...state, excluded };
  }

  const ids = new Set(state.ids);
  for (const id of affected) {
    if (selected) ids.add(id);
    else ids.delete(id);
  }
  return { ...state, ids };
}

/** Select everything matching the filters; previous exclusions are dropped. */
export function selectAllMatching(state: SelectionState): SelectionState {
  return {
    mode: 'matching',
    filtersKey: state.filtersKey,
    ids: NO_IDS,
    excluded: NO_IDS,
  };
}

export function clearSelection(state: SelectionState): SelectionState {
  return createSelection(state.filtersKey);
}

export function pageSelectionState(
  state: SelectionState,
  pageOrderIds: readonly string[],
): PageSelection {
  if (pageOrderIds.length === 0) return 'none';
  let selected = 0;
  for (const id of pageOrderIds) {
    if (isOrderSelected(state, id)) selected += 1;
  }
  if (selected === 0) return 'none';
  return selected === pageOrderIds.length ? 'all' : 'some';
}

export function selectedCount(
  state: SelectionState,
  matchingTotal: number,
): number {
  if (state.mode === 'matching') {
    return Math.max(0, matchingTotal - state.excluded.size);
  }
  return state.ids.size;
}
