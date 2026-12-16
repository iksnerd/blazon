import { Doc, PageHeader } from '@/components/blazon/page';
import { EmptyState } from '@/components/blazon/empty-state';

export function NotFoundPage() {
  return (
    <>
      <PageHeader label="Not found" title="Nothing here" />
      <Doc>
        <EmptyState title="This page does not exist" description="Pick a page from the index.">
          {/* A wipe, not a split into letters: the numerals stay one word for a screen reader */}
          <p data-numerals="" data-motion-ok="" className="font-heading text-[clamp(72px,16vw,160px)] leading-none font-[weight:var(--blazon-display-weight,600)] tabular-nums">
            404
          </p>
        </EmptyState>
      </Doc>
    </>
  );
}
