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

  it('is one labelled group: the modifier name is its visible label and its accessible name', () => {
    render(<ContextSwitcher data={brand(surface)} selected={{}} onSelect={() => {}} />);
    const group = screen.getByRole('group', { name: 'Surface' });
    expect(group.textContent).toContain('Surface');
    expect(within(group).getByRole('tablist', { name: 'Surface' })).toBeTruthy();
  });

  it('describes the group with the modifier description, for a screen reader and for the tooltip', () => {
    render(<ContextSwitcher data={brand(surface)} selected={{}} onSelect={() => {}} />);
    expect(screen.getByRole('group', { name: 'Surface' }).getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(screen.getByRole('group', { name: 'Surface' }).getAttribute('aria-describedby')!)?.textContent).toBe('Where the brand is shown');
  });

  it('says what changes when the resolver gives no description', () => {
    const plain: Modifier = { name: 'section', default: 'light', contexts: ['light', 'navy'] };
    render(<ContextSwitcher data={brand(plain)} selected={{}} onSelect={() => {}} />);
    const hint = document.getElementById(screen.getByRole('group', { name: 'Section' }).getAttribute('aria-describedby')!);
    expect(hint?.textContent).toContain("Shows this book's tokens as resolved for each section context");
    expect(hint?.textContent).toContain('separate theme button');
  });

  it('opens the description as a tooltip on hover', async () => {
    render(<ContextSwitcher data={brand(surface)} selected={{}} onSelect={() => {}} />);
    await userEvent.hover(screen.getByRole('group', { name: 'Surface' }));
    const tip = await screen.findByText('Where the brand is shown', { selector: '[data-slot="tooltip-content"]' });
    expect(tip).toBeTruthy();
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
