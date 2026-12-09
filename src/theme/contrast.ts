/**
 * Small colour helpers used by the token contrast tests.
 *
 * Kept dependency-free and platform-free so it can run in Jest, in the app, or
 * from a plain Node script if a palette needs auditing.
 */

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const HEX_PATTERN = /^#([0-9a-f]{3,8})$/i;
const RGB_PATTERN =
  /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i;

function clampByte(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)));
}

/** Parse `#rgb`, `#rrggbb`, `#rrggbbaa` and `rgb()/rgba()` strings. */
export function parseColor(input: string): Rgba {
  const value = input.trim();

  const hex = HEX_PATTERN.exec(value);
  if (hex) {
    let body = hex[1]!;
    if (body.length === 3 || body.length === 4) {
      body = body
        .split('')
        .map((char) => char + char)
        .join('');
    }
    if (body.length !== 6 && body.length !== 8) {
      throw new Error(`Unsupported hex colour: ${input}`);
    }
    const r = parseInt(body.slice(0, 2), 16);
    const g = parseInt(body.slice(2, 4), 16);
    const b = parseInt(body.slice(4, 6), 16);
    const a = body.length === 8 ? parseInt(body.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }

  const rgb = RGB_PATTERN.exec(value);
  if (rgb) {
    return {
      r: clampByte(Number(rgb[1])),
      g: clampByte(Number(rgb[2])),
      b: clampByte(Number(rgb[3])),
      a: rgb[4] === undefined ? 1 : Math.min(1, Math.max(0, Number(rgb[4]))),
    };
  }

  throw new Error(`Unsupported colour: ${input}`);
}

/** Alpha-composite `foreground` over an opaque `background` and return a hex. */
export function flatten(foreground: string, background: string): string {
  const fg = parseColor(foreground);
  const bg = parseColor(background);
  if (bg.a < 1) {
    throw new Error('flatten() expects an opaque background');
  }
  const r = clampByte(fg.r * fg.a + bg.r * (1 - fg.a));
  const g = clampByte(fg.g * fg.a + bg.g * (1 - fg.a));
  const b = clampByte(fg.b * fg.a + bg.b * (1 - fg.a));
  return `#${[r, g, b]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`;
}

function channelLuminance(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.03928
    ? srgb / 12.92
    : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

/** WCAG 2.x relative luminance of an opaque colour. */
export function relativeLuminance(color: string): number {
  const { r, g, b, a } = parseColor(color);
  if (a < 1) {
    throw new Error('relativeLuminance() expects an opaque colour');
  }
  return (
    0.2126 * channelLuminance(r) +
    0.7152 * channelLuminance(g) +
    0.0722 * channelLuminance(b)
  );
}

/**
 * WCAG contrast ratio between two colours. Translucent inputs are flattened
 * over the other colour so tinted surfaces can be measured directly.
 */
export function contrastRatio(foreground: string, background: string): number {
  const fg = parseColor(foreground);
  const bg = parseColor(background);
  const solidBackground = bg.a < 1 ? flatten(background, '#FFFFFF') : background;
  const solidForeground = fg.a < 1 ? flatten(foreground, solidBackground) : foreground;

  const lighter = Math.max(
    relativeLuminance(solidForeground),
    relativeLuminance(solidBackground),
  );
  const darker = Math.min(
    relativeLuminance(solidForeground),
    relativeLuminance(solidBackground),
  );

  return (lighter + 0.05) / (darker + 0.05);
}
