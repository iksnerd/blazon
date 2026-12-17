import { Doc } from '@/components/blazon/page';
import { EmptyState } from '@/components/blazon/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { defaultHash } from '@/lib/brand';
import type { BlazonData } from '../../types/index.js';

export function NotFoundPage({ data }: { data: BlazonData }) {
  return (
    <Doc>
      <EmptyState
        title="Not found"
        description="No page has this address. The link may be old, or the page was renamed."
        action={
          <a href={defaultHash(data)} className={buttonVariants()}>
            Go to the first page
          </a>
        }
      >
        {/* The page's one heading: the words under it say what it means. A wipe, not a split into letters: the numerals stay one word for a screen reader */}
        <h1 data-numerals="" data-motion-ok="" className="font-heading text-[clamp(72px,16vw,160px)] leading-none font-[weight:var(--blazon-display-weight,600)] tabular-nums">
          404
        </h1>
      </EmptyState>
    </Doc>
  );
}
