// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { DEFAULT_VIEWER_OPTIONS } from '../../src/core/config/index.js';
import { ContextSwitcher } from '../../src/viewer/components/blazon/context-switcher';
import { useSelectedContexts } from '../../src/viewer/lib/theme/contexts';
import { ViewerOptionsContext } from '../../src/viewer/lib/viewer-options';
import type { BlazonData } from '../../src/types/index.js';

// viewer.hiddenPickers: no control for the modifier, and the reader sees its default whatever was saved before.

const modifiers = [
  { name: 'surface', default: 'app', contexts: ['app', 'landing'] },
  { name: 'locale', default: 'en', contexts: ['en', 'ja'] },
];
const brand = (hiddenPickers: string[]) => ({ tokens: { modifiers }, viewer: { ...DEFAULT_VIEWER_OPTIONS, hiddenPickers } }) as unknown as BlazonData;

const show = (hiddenPickers: string[]) =>
  render(
    <ViewerOptionsContext value={{ ...DEFAULT_VIEWER_OPTIONS, hiddenPickers }}>
      <ContextSwitcher data={brand(hiddenPickers)} selected={{}} onSelect={() => {}} />
    </ViewerOptionsContext>,
  );

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('viewer.hiddenPickers', () => {
  it('leaves out the hidden modifier and keeps the others', () => {
    show(['surface']);
    expect(screen.queryByRole('tablist', { name: 'Surface' })).toBeNull();
    expect(screen.getByRole('tablist', { name: 'Locale' })).toBeTruthy();
  });

  it('draws nothing when every modifier is hidden', () => {
    expect(show(['surface', 'locale']).container.firstChild).toBeNull();
  });

  it('ignores a saved choice for a hidden modifier', () => {
    localStorage.setItem('blazon-contexts', JSON.stringify({ surface: 'landing', locale: 'ja' }));
    const { result } = renderHook(() => useSelectedContexts(brand(['surface'])));
    expect(result.current[0]).toEqual({ locale: 'ja' });
  });
});
