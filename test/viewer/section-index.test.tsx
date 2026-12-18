// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { Profiler } from 'react';
import { act, cleanup, render, within } from '@testing-library/react';
import { readEntries, sameEntries, SectionIndex } from '../../src/viewer/components/blazon/section-index';

// A jsdom test cannot show a render loop in a browser, so these check what makes one: the entries are one per id, and an equal
// read changes no state and so commits no render.

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const page = (ids: string[]) => (
  <>
    <SectionIndex />
    {ids.map((id, i) => (
      <section key={i} id={id} data-section={`Part ${i}`}>
        <h2>Part {i}</h2>
      </section>
    ))}
  </>
);

// Five sections, two of them with the id of the first: four distinct ids, the least that shows the index
const IDS = ['section-a', 'section-b', 'section-a', 'section-c', 'section-d'];

describe('SectionIndex with two sections of one id', () => {
  it('lists each id once and does not warn about a repeated key', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = render(<main>{page(IDS)}</main>);
    await act(async () => {});
    const tabs = within(container.querySelector('nav')!).getAllByRole('tab', { hidden: true });
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Part 0', 'Part 1', 'Part 3', 'Part 4']);
    expect(errors.mock.calls.map((call) => String(call[0])).filter((text) => /same key|unique "key"/.test(text))).toEqual([]);
  });

  it('settles, and an equal read afterwards commits only the re-render that was asked for', async () => {
    let commits = 0;
    const tree = () => (
      <main>
        <Profiler id="index" onRender={() => commits++}>
          {page(IDS)}
        </Profiler>
      </main>
    );
    const { rerender } = render(tree());
    // Past the entries being read and the frame that marks the one being read
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    const settled = commits;
    expect(settled).toBeGreaterThan(1);
    rerender(tree());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    // The re-render itself is one commit; the effect that follows it finds the same entries and sets nothing
    expect(commits).toBe(settled + 1);
  });
});

describe('readEntries and sameEntries', () => {
  it('drops a repeated or missing id, and names equal headings by their path', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<section id="x" data-section="Same" data-path="a"></section><section id="y" data-section="Same" data-path="b"></section>' +
      '<section id="x" data-section="Other"></section><section data-section="No id"></section>';
    expect(readEntries(root)).toEqual([
      { id: 'x', label: 'Same · a' },
      { id: 'y', label: 'Same · b' },
    ]);
    expect(readEntries(null)).toEqual([]);
  });

  it('compares entries by value', () => {
    expect(sameEntries([{ id: 'a', label: 'A' }], [{ id: 'a', label: 'A' }])).toBe(true);
    expect(sameEntries([{ id: 'a', label: 'A' }], [{ id: 'a', label: 'B' }])).toBe(false);
    expect(sameEntries([], [{ id: 'a', label: 'A' }])).toBe(false);
  });
});
