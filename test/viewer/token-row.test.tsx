// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CopyButton } from '../../src/viewer/components/blazon/copy-button';
import { TokenRow } from '../../src/viewer/components/blazon/token-row';
import type { TokenItem } from '../../src/types/index.js';

const token = { path: 'color.primary.acme', name: 'acmeBlue', cssVariable: '--color-primary-acme', value: '#123456', description: 'The Acme blue.' } as unknown as TokenItem;

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn(() => Promise.resolve()) } });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('CopyButton', () => {
  it('is a named button that copies its value', () => {
    render(<CopyButton value="var(--acme)" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy var(--acme)' }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('var(--acme)');
  });

  it('shows a check for a moment, then the copy icon again', () => {
    vi.useFakeTimers();
    render(<CopyButton value="var(--acme)" />);
    expect(screen.getByTestId('copy-icon')).toBeTruthy();
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByTestId('copied-icon')).toBeTruthy();
    expect(screen.queryByTestId('copy-icon')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1300);
    });
    expect(screen.getByTestId('copy-icon')).toBeTruthy();
  });

  it('is reached by the keyboard and says what it copies in a tooltip', async () => {
    const user = userEvent.setup();
    render(<CopyButton value="var(--acme)" />);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button'));
    await waitFor(() => expect(document.querySelector('[data-slot="tooltip-content"]')?.textContent).toContain('Copy var(--acme)'));
  });
});

describe('TokenRow', () => {
  it('shows the name, the path and a copy button, and keeps data-token', () => {
    const { container } = render(<TokenRow token={token} demo={<i>demo</i>} />);
    expect(screen.getByText('Acme Blue')).toBeTruthy();
    expect(screen.getByText('color.primary.acme')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy var(--color-primary-acme)' })).toBeTruthy();
    expect(container.querySelector('[data-token="color.primary.acme"]')).not.toBeNull();
    expect(container.querySelector('button button')).toBeNull();
  });

  it('copies the variable once when the row is clicked', () => {
    const { container } = render(<TokenRow token={token} demo={null} />);
    fireEvent.click(container.querySelector('[data-token]')!);
    expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('var(--color-primary-acme)');
  });

  it('copies once when the copy button is clicked', () => {
    render(<TokenRow token={token} demo={null} />);
    fireEvent.click(screen.getByRole('button'));
    expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
  });
});
