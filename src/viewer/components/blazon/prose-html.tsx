import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ColorChip } from '@/components/blazon/color-badge';

/**
 * Doc HTML on screen. A color code in it is an empty slot (`badgeColorCodes`), and each slot is filled here with a
 * ColorChip, because a tooltip is a React component and cannot be written as HTML. The print book uses a plain div.
 */
export function ProseHtml({ html }: { html: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [slots, setSlots] = useState<HTMLElement[]>([]);
  useLayoutEffect(() => {
    const found = [...root.current!.querySelectorAll<HTMLElement>('[data-color-slot]')];
    // The slot holds the value as text until its chip takes its place
    for (const slot of found) slot.textContent = '';
    setSlots(found);
  }, [html]);
  return (
    <>
      <div ref={root} data-print-split="" dangerouslySetInnerHTML={{ __html: html }} />
      {slots.map((slot, index) => createPortal(<ColorChip paint={slot.dataset.colorSlot!} />, slot, `${index}-${slot.dataset.colorSlot}`))}
    </>
  );
}
