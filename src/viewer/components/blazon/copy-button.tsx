import { useEffect, useRef, useState } from 'react';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { copy } from '@/lib/copy';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const CHECK_MS = 1200;

/** An icon button that copies `value` and shows a check for a moment. The host places it beside, never inside, another button. */
export function CopyButton({ value, label = `Copy ${value}`, className }: { value: string; label?: string; className?: string }) {
  const [isCopied, setIsCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className={className}
            aria-label={label}
            onClick={(event) => {
              // The row that hosts this button copies on click too: one copy per click
              event.stopPropagation();
              copy(value);
              setIsCopied(true);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => setIsCopied(false), CHECK_MS);
            }}
          />
        }
      >
        {isCopied ? <CheckIcon data-testid="copied-icon" /> : <CopyIcon data-testid="copy-icon" />}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
