// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { acmeProject } from '../support/acme-reference';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import { useSelectedContexts } from '../../src/viewer/lib/theme/contexts';
import { App } from '../../src/viewer/App';

const renders: string[] = [];
vi.mock('../../src/viewer/pages/tokens', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  SearchPage: ({ query }: { query: string }) => {
    renders.push(`${window.location.hash}|${query}`);
    return <p>search page</p>;
  },
}));

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  localStorage.clear();
});

describe('viewer state that is derived, not synced', () => {
  it('never renders a search page on a page other than the one the search was typed on', async () => {
    const root = acmeProject();
    const data = await compileBlazonData(await loadConfig(root), root);
    document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', data), 'text/html').head.innerHTML;
    window.location.hash = '#tokens/colors';
    render(<App />);
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'brand' } });
    // Typing alone only suggests; Enter opens the results
    expect(renders).toEqual([]);
    fireEvent.keyDown(screen.getByLabelText('Search'), { key: 'Enter' });
    expect(renders.at(-1)).toBe('#tokens/colors|brand');
    renders.length = 0;
    await act(async () => {
      window.location.hash = '#tokens/typography';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(renders).toEqual([]);
    expect((screen.getByLabelText('Search') as HTMLInputElement).value).toBe('');
  });

  it('keeps both of two context choices made before a render', async () => {
    const root = acmeProject();
    const data = await compileBlazonData(await loadConfig(root), root);
    const modifier = data.tokens.modifiers!.find((m) => m.contexts.length > 1)!;
    const [a, b] = modifier.contexts.filter((c) => c !== modifier.default);
    const other = { ...modifier, name: 'other', default: 'x', contexts: ['x', 'y'] };
    const two = { ...data, tokens: { ...data.tokens, modifiers: [...data.tokens.modifiers!, other] } };
    const { result } = renderHook(() => useSelectedContexts(two));
    act(() => {
      result.current[1](modifier.name, (a ?? b)!);
      result.current[1]('other', 'y');
    });
    expect(result.current[0]).toEqual({ [modifier.name]: (a ?? b)!, other: 'y' });
    expect(JSON.parse(localStorage.getItem('blazon-contexts')!)).toEqual(result.current[0]);
  });
});
