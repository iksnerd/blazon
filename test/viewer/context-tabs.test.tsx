// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { surfaceProject } from '../support/surface-project';
import { ContextSwitcher } from '../../src/viewer/components/blazon/context-switcher';
import type { BlazonData } from '../../src/types/index.js';

// A modifier with 2 to 4 contexts is a row of tabs, one with more is a select, and the resolver's description of the modifier is the group's tooltip.

type Modifier = { name: string; default: string; contexts: string[]; description?: string };
const brand = (...modifiers: Modifier[]) => ({ tokens: { modifiers } }) as unknown as BlazonData;
const surface: Modifier = { name: 'surface', default: 'app', contexts: ['app', 'landing'], description: 'Where the brand is shown' };

afterEach(cleanup);

describe('the context switcher', () => {
  it('shows a 2-context modifier as tabs named for the modifier, the default marked in words', () => {
    render(<ContextSwitcher data={brand(surface)} selected={{}} onSelect={() => {}} />);
    const group = screen.getByRole('tablist', { name: 'Surface' });
    const tabs = within(group).getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['App (default)', 'Landing']);
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('selects the chosen context, and choosing a tab reports the modifier and the context', async () => {
    const onSelect = vi.fn();
    render(<ContextSwitcher data={brand(surface)} selected={{ surface: 'landing' }} onSelect={onSelect} />);
    expect(screen.getByRole('tab', { name: 'Landing' }).getAttribute('aria-selected')).toBe('true');
    await userEvent.click(screen.getByRole('tab', { name: /App/ }));
    expect(onSelect).toHaveBeenCalledWith('surface', 'app');
  });

  it('moves between the tabs with the arrow keys', async () => {
    const onSelect = vi.fn();
    render(<ContextSwitcher data={brand(surface)} selected={{}} onSelect={onSelect} />);
    screen.getByRole('tab', { name: /App/ }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Landing' }));
  });

  it('carries the modifier description as the tooltip of the group', () => {
    render(<ContextSwitcher data={brand(surface)} selected={{}} onSelect={() => {}} />);
    expect(screen.getByRole('tablist', { name: 'Surface' }).closest('[title]')?.getAttribute('title')).toBe('Where the brand is shown');
  });

  it('keeps tabs for 4 contexts and a select for 5 or more', () => {
    const four: Modifier = { name: 'density', default: 'a', contexts: ['a', 'b', 'c', 'd'] };
    const five: Modifier = { name: 'locale', default: 'en', contexts: ['en', 'ja', 'de', 'fr', 'es'] };
    render(<ContextSwitcher data={brand(four, five)} selected={{}} onSelect={() => {}} />);
    expect(within(screen.getByRole('tablist', { name: 'Density' })).getAllByRole('tab')).toHaveLength(4);
    expect(screen.getByRole('combobox', { name: 'Locale' })).toBeTruthy();
    expect(screen.queryByRole('tablist', { name: 'Locale' })).toBeNull();
  });

  it('leaves out the modifier another control drives', () => {
    render(<ContextSwitcher data={brand(surface, { name: 'theme', default: 'light', contexts: ['light', 'dark'] })} selected={{}} onSelect={() => {}} exclude="theme" />);
    expect(screen.queryByRole('tablist', { name: 'Theme' })).toBeNull();
  });
});

describe('the resolver description of a modifier', () => {
  it('reaches the brand data, so the tooltip has it', async () => {
    const root = surfaceProject();
    const file = path.join(root, 'blazon.resolver.json');
    const resolver = JSON.parse(fs.readFileSync(file, 'utf-8'));
    resolver.modifiers.surface.description = 'Where the brand is shown';
    fs.writeFileSync(file, JSON.stringify(resolver));
    const data = await compileBlazonData(await loadConfig(root), root);
    expect(data.tokens.modifiers?.find((m) => m.name === 'surface')?.description).toBe('Where the brand is shown');
    expect(data.tokens.modifiers?.find((m) => m.name === 'theme')).not.toHaveProperty('description');
  });
});
