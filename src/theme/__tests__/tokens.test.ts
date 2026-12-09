import { describe, expect, it } from '@jest/globals';

import { contrastRatio, flatten } from '@/theme/contrast';
import { Brand, DarkTheme, LightTheme, Neutral, Radius, Space } from '@/theme/tokens';

const THEMES = [LightTheme, DarkTheme];

describe('brand palette', () => {
  it('keeps the supplied logo colours in one place', () => {
    expect(Brand).toEqual({
      navy: '#183447',
      lime: '#D9E923',
      pink: '#F078AC',
    });
    expect(Neutral).toEqual({
      canvas: '#F4F7F8',
      surface: '#FFFFFF',
      surfaceAlt: '#E5EAED',
      textPrimary: '#183447',
      textSecondary: '#52616B',
    });
  });

  it('gives the light and dark themes the same role keys', () => {
    expect(Object.keys(LightTheme.colors).sort()).toEqual(
      Object.keys(DarkTheme.colors).sort(),
    );
    expect(Object.keys(LightTheme.colors.tone).sort()).toEqual(
      Object.keys(DarkTheme.colors.tone).sort(),
    );
  });

  it('maps the legacy flat aliases onto the semantic roles', () => {
    expect(LightTheme.background).toBe(LightTheme.colors.canvas);
    expect(LightTheme.text).toBe(LightTheme.colors.text);
    expect(LightTheme.backgroundElement).toBe(LightTheme.colors.surfaceAlt);
  });
});

describe.each(THEMES)('$scheme theme', (theme) => {
  it('renders primary text at >= 4.5:1 on both surfaces', () => {
    expect(contrastRatio(theme.colors.text, theme.colors.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(theme.colors.text, theme.colors.canvas)).toBeGreaterThanOrEqual(4.5);
  });

  it('renders secondary and tertiary text at >= 4.5:1 on the surface', () => {
    expect(
      contrastRatio(theme.colors.textSecondary, theme.colors.surface),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(theme.colors.textTertiary, theme.colors.surface),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('renders label text on solid controls at >= 4.5:1', () => {
    expect(
      contrastRatio(theme.colors.onPrimary, theme.colors.primary),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(theme.colors.onAccent, theme.colors.accent),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(theme.colors.onDangerSolid, theme.colors.dangerSolid),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('passes 4.5:1 for every status tone on its tinted surface', () => {
    for (const [tone, tokens] of Object.entries(theme.colors.tone)) {
      const tintedOnSurface = flatten(tokens.bg, theme.colors.surface);
      expect({
        tone,
        ratio: contrastRatio(tokens.fg, tintedOnSurface),
      }).toEqual({
        tone,
        ratio: expect.any(Number),
      });
      expect(contrastRatio(tokens.fg, tintedOnSurface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the interactive border at >= 3:1 against the surface', () => {
    expect(
      contrastRatio(theme.colors.borderInteractive, theme.colors.surface),
    ).toBeGreaterThanOrEqual(3);
  });
});

describe('layout scales', () => {
  it('uses a strict 4-pt spacing rhythm', () => {
    for (const value of Object.values(Space)) {
      expect(value % 4).toBe(0);
    }
    expect(Space[4]).toBe(16);
  });

  it('orders the radius scale from tight to pill', () => {
    expect(Radius.sm).toBeLessThan(Radius.md);
    expect(Radius.md).toBeLessThan(Radius.lg);
    expect(Radius.lg).toBeLessThan(Radius.xl);
    expect(Radius.full).toBeGreaterThan(Radius.xl);
  });
});
