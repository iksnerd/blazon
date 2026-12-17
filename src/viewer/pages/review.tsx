import { useState, type ComponentProps, type ReactNode } from 'react';
import type { Finding, BlazonData, Review } from '../../types/index.js';
import { Doc, PageFooter, PageHeader, Section } from '@/components/blazon/page';
import { EmptyState } from '@/components/blazon/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item';
import { tokenHref } from '@/lib/tokens/token-links';
import { TokenPath } from '@/components/blazon/token-path';
import { assetCategories, categoryKind, type CategoryKind } from '@/lib/brand';
import { ColorText } from '@/components/blazon/color-text';

/** A finding's path, linked to its token page (opened at the token) when it names a token. */
function FindingPath({ data, path }: { data: BlazonData; path: string }) {
  const token = data.tokens.items.find((t) => t.path === path);
  const code = <TokenPath path={path} />;
  return token ? (
    <a href={tokenHref(token)} className="text-foreground underline underline-offset-2">
      {code}
    </a>
  ) : (
    code
  );
}

/** One row of every list on this page: what it is about, what is said of it, and a badge and a note at the right. */
function FindingRow({
  path,
  badge,
  note,
  children,
  ...attributes
}: { path: ReactNode; badge: ReactNode; note?: string; children: ReactNode } & Omit<ComponentProps<typeof Item>, 'children'>) {
  return (
    <Item variant="outline" size="sm" role="listitem" {...attributes}>
      <ItemContent>
        <ItemTitle className="line-clamp-none [overflow-wrap:anywhere]">{path}</ItemTitle>
        <ItemDescription className="line-clamp-none text-[13px]">{children}</ItemDescription>
      </ItemContent>
      <ItemActions>
        {badge}
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </ItemActions>
    </Item>
  );
}

function Findings({ data, findings }: { data: BlazonData; findings: Finding[] }) {
  return (
    <ItemGroup className="gap-2">
      {findings.map((finding, index) => (
        <FindingRow
          key={index}
          path={<FindingPath data={data} path={finding.path} />}
          badge={<Badge variant={finding.severity === 'error' ? 'destructive' : 'secondary'}>{finding.severity === 'error' ? 'Error' : 'Warning'}</Badge>}
          note={finding.context ? `${finding.code}, only in ${finding.context}` : finding.code}
        >
          <ColorText text={finding.message} />
        </FindingRow>
      ))}
    </ItemGroup>
  );
}

interface Approved {
  path: string;
  review: Review;
  /** `approval-stale`: the value changed after the person confirmed it */
  stale: boolean;
}

/** Tokens, token groups and assets that say `review: ok`, the changed ones first. */
function approvedItems(data: BlazonData): Approved[] {
  const stale = new Set(data.findings.filter((f) => f.code === 'approval-stale').map((f) => f.path));
  const reviews: [string, Review | undefined][] = [
    ...data.tokens.items.map((t): [string, Review | undefined] => [t.path, t.blazon.review]),
    ...data.tokens.groupMeta.map((g): [string, Review | undefined] => [g.path, g.blazon.review]),
    ...assetCategories(data).flatMap((c) => c.assets.map((a): [string, Review | undefined] => [a.id, a.meta?.review])),
  ];
  return reviews
    .flatMap(([path, review]) => (review?.status === 'ok' ? [{ path, review, stale: stale.has(path) }] : []))
    .sort((a, b) => Number(b.stale) - Number(a.stale) || a.path.localeCompare(b.path));
}

/** Who confirmed the value and when, as far as the review says. */
function approvedBy({ by, at }: Review): string {
  if (by && at) return `Approved by ${by} on ${at}`;
  if (by) return `Approved by ${by}`;
  if (at) return `Approved on ${at}`;
  return 'Approved, with no name or date recorded';
}

/** A long list shows its first rows and folds the rest. */
const APPROVED_VISIBLE = 8;

function ApprovedList({ data, items }: { data: BlazonData; items: Approved[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const rows = (list: Approved[]) =>
    list.map(({ path, review, stale }) => (
      <FindingRow
        key={path}
        path={<FindingPath data={data} path={path} />}
        badge={<Badge variant={stale ? 'destructive' : 'outline'}>{stale ? 'Changed' : 'Approved'}</Badge>}
        note={stale ? 'changed since' : review.value ? 'value recorded' : 'no value recorded'}
      >
        {approvedBy(review)}
        {review.note ? `. ${review.note}` : ''}
      </FindingRow>
    ));
  if (items.length <= APPROVED_VISIBLE) return <ItemGroup className="gap-2">{rows(items)}</ItemGroup>;
  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <ItemGroup className="gap-2">{rows(items.slice(0, APPROVED_VISIBLE))}</ItemGroup>
      <CollapsibleContent>
        <ItemGroup className="mt-2 gap-2">{rows(items.slice(APPROVED_VISIBLE))}</ItemGroup>
      </CollapsibleContent>
      <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="mt-2" />}>
        {isOpen ? 'Show fewer' : `Show ${items.length - APPROVED_VISIBLE} more`}
      </CollapsibleTrigger>
    </Collapsible>
  );
}

/** The asset categories of one kind (explorations, or material kept for comparison) and how many files each holds: visible, and not findings. */
function CategoryList({ data, kind }: { data: BlazonData; kind: CategoryKind }) {
  const categories = assetCategories(data).filter((c) => categoryKind(c) === kind);
  return (
    <ItemGroup className="gap-2">
      {categories.map((c) => (
        <FindingRow
          key={c.category}
          {...{ [kind === 'experiment' ? 'data-experiment-category' : 'data-reference-category']: c.category }}
          path={
            <a href={`#assets/${c.category}`} className="text-foreground underline underline-offset-2">
              <TokenPath path={c.category} />
            </a>
          }
          badge={
            <Badge variant="outline">
              {c.assets.length} {c.assets.length === 1 ? 'file' : 'files'}
            </Badge>
          }
        >
          {c.description ?? (kind === 'experiment' ? "Explorations, not the brand's identity." : 'Kept for comparison or supplied by someone else.')}
        </FindingRow>
      ))}
    </ItemGroup>
  );
}

export function ReviewPage({ data }: { data: BlazonData }) {
  const errors = data.findings.filter((f) => f.severity === 'error');
  const warnings = data.findings.filter((f) => f.severity === 'warning');
  const approved = approvedItems(data);
  const hasExperiments = assetCategories(data).some((c) => categoryKind(c) === 'experiment');
  const hasReference = assetCategories(data).some((c) => categoryKind(c) === 'reference');
  const hasFindings = data.findings.some((f) => f.severity !== 'info');
  // With nothing at all to list, the empty state says it, so the header does not say it twice
  const intro = hasFindings
    ? 'What blazon check found in these tokens. Errors stop blazon build; warnings mark open questions.'
    : approved.length > 0
      ? 'blazon check found nothing to review.'
      : undefined;

  return (
    <>
      <PageHeader label="Quality" title="Review" intro={intro} />
      <Doc>
        {!hasFindings && approved.length === 0 && <EmptyState title="Nothing to review" description="blazon check found nothing to review." />}
        {errors.length > 0 && (
          <Section heading="Errors" count={errors.length}>
            <Findings data={data} findings={errors} />
          </Section>
        )}
        {warnings.length > 0 && (
          <Section heading="Warnings" count={warnings.length}>
            <Findings data={data} findings={warnings} />
          </Section>
        )}
        {approved.length > 0 && (
          <Section heading="Approved" count={approved.length}>
            <ApprovedList data={data} items={approved} />
          </Section>
        )}
        {hasExperiments && (
          <Section heading="Experiments">
            <p className="mb-2 text-sm text-muted-foreground">Explorations, not the brand's identity. Their review status does not gate the book, so they raise no warnings.</p>
            <CategoryList data={data} kind="experiment" />
          </Section>
        )}
        {hasReference && (
          <Section heading="Reference">
            <p className="mb-2 text-sm text-muted-foreground">
              Kept for comparison or supplied by someone else, not the brand's live assets. Their review status does not gate the book, so they raise no warnings.
            </p>
            <CategoryList data={data} kind="reference" />
          </Section>
        )}
      </Doc>
      <PageFooter data={data} title={data.title} trail="Quality / Review" />
    </>
  );
}
