import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ColorChip } from '@/components/blazon/color-badge';
import { TokenName } from '@/components/blazon/token-name';

/**
 * Doc HTML on screen. A color code and a color token's name in it are empty slots (`badgeColorCodes`, `linkTokenPaths`), and
 * each slot is filled here with a ColorChip or a TokenName, because a tooltip is a React component and cannot be written as
 * HTML. The print book uses a plain div.
 */
export function ProseHtml({ html }: { html: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [slots, setSlots] = useState<HTMLElement[]>([]);
  useLayoutEffect(() => {
    const found = [...root.current!.querySelectorAll<HTMLElement>('[data-color-slot], [data-token-slot]')];
    // The slot holds the value as text until its chip takes its place
    for (const slot of found) slot.textContent = '';
    setSlots(found);
  }, [html]);
  return (
    <>
      <div ref={root} data-print-split="" dangerouslySetInnerHTML={{ __html: html }} />
      {slots.map((slot, index) =>
        slot.dataset.tokenSlot !== undefined
          ? createPortal(<TokenName path={slot.dataset.tokenPath!} paint={slot.dataset.tokenPaint!} href={slot.dataset.tokenHref!} />, slot, `${index}-${slot.dataset.tokenPath}`)
          : createPortal(<ColorChip paint={slot.dataset.colorSlot!} />, slot, `${index}-${slot.dataset.colorSlot}`),
      )}
    </>
  );
}
