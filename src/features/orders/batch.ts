/**
 * Multi-image order drafts (pure, framework-free) — mobile port of
 * `pms/frontend/src/features/orders/batch.ts`.
 *
 * One order owns exactly one original card image, so uploading several images
 * in "separate" mode means creating several orders. The order number entered in
 * the form is the base: the first image uses it as-is and later images get a
 * numeric suffix (`ORD-1`, `ORD-1-2`, …), each staying within the backend's
 * 64-character limit and passing its order-number pattern.
 */

/** Mirrors the backend's order-number contract (`apps/orders/serializers.py`). */
export const ORDER_NUMBER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 _-]*$/;
export const ORDER_NUMBER_MAX_LENGTH = 64;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Upper bound on one submission (`MAX_COMBINED_IMAGES` on the backend). */
export const MAX_ORDER_IMAGES = 20;

/**
 * Order number for the image at `index` (0-based) of a batch.
 *
 * The first image keeps the user's number unchanged; a suffix is only added
 * when it is actually needed, so a single image behaves exactly as before.
 */
export function draftOrderNumber(base: string, index: number): string {
  const trimmed = base.trim();
  if (!trimmed) return '';
  if (index <= 0) return trimmed;

  const suffix = `-${index + 1}`;
  const room = ORDER_NUMBER_MAX_LENGTH - suffix.length;
  return `${trimmed.slice(0, room).trimEnd()}${suffix}`;
}

/**
 * Validate the order numbers of one batch, keyed by draft index.
 *
 * Duplicates are flagged on every row involved rather than on the second one
 * only, because either row may be the one the user wants to change. The backend
 * remains the authority on numbers already used by existing orders.
 */
export function validateBatchOrderNumbers(
  numbers: readonly string[],
): Record<number, string> {
  const issues: Record<number, string> = {};
  const seen = new Map<string, number[]>();

  numbers.forEach((raw, index) => {
    const value = raw.trim();
    if (!value) {
      issues[index] = 'Order number is required.';
      return;
    }
    if (value.length > ORDER_NUMBER_MAX_LENGTH) {
      issues[index] = `Order number must be at most ${ORDER_NUMBER_MAX_LENGTH} characters.`;
      return;
    }
    if (!ORDER_NUMBER_PATTERN.test(value)) {
      issues[index] =
        'Use letters, digits, spaces, hyphens or underscores, starting with a letter or digit.';
      return;
    }
    const group = seen.get(value);
    if (group) group.push(index);
    else seen.set(value, [index]);
  });

  for (const indexes of seen.values()) {
    if (indexes.length < 2) continue;
    for (const index of indexes) {
      issues[index] = 'This order number is used more than once in this batch.';
    }
  }

  return issues;
}

function extensionOf(value: string): string {
  const match = /\.([A-Za-z0-9]+)$/.exec(value);
  return match?.[1]?.toLowerCase() ?? '';
}

function mimeForExtension(extension: string): string | null {
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg';
  if (extension === 'png') return 'image/png';
  if (extension === 'webp') return 'image/webp';
  return null;
}

/**
 * Human-readable reason a picked asset cannot be used as an order card.
 *
 * The MIME type is preferred; when the picker cannot determine one the filename
 * extension is used instead. An unknown type is allowed through — the backend
 * validates the bytes and is the authority.
 */
export function imageAssetError(asset: {
  mimeType?: string | null;
  fileName?: string | null;
  uri?: string | null;
  fileSize?: number | null;
}): string | null {
  const mime =
    asset.mimeType ?? mimeForExtension(extensionOf(asset.fileName ?? asset.uri ?? ''));
  if (mime && !ACCEPTED_IMAGE_TYPES.includes(mime)) {
    return 'Choose a JPG, PNG or WebP image.';
  }
  if (typeof asset.fileSize === 'number' && asset.fileSize > MAX_IMAGE_BYTES) {
    return 'The image must be 10 MB or smaller.';
  }
  return null;
}
