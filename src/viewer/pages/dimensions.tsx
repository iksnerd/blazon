import type { BlazonData, TokenItem } from '../../types/index.js';
import { copy } from '@/lib/copy';
import { byParent } from '@/lib/tokens/group';
import { humanize } from '@/lib/tokens/format';
import { previewKind } from '@/lib/tokens/preview';
import { Doc, PageFooter, PageHeader, Section, useEntrance } from '@/components/blazon/page';
import { cn } from '@/lib/utils';
import { Preview } from '@/components/blazon/previews';
import { TokenRow } from '@/components/blazon/token-row';
import { ColorText } from '@/components/blazon/color-text';
import { CopyButton } from '@/components/blazon/copy-button';
import { ScaleTable, SiblingTable, blocksOf, headingOf } from '@/components/blazon/token-tables';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const hasFrame = (tokens: TokenItem[]) => tokens.some((t) => t.name === 'width') && tokens.some((t) => t.name === 'height');
const isScale = (tokens: TokenItem[]) => tokens.length >= 3 && tokens.every((t) => previewKind(t) === 'bar');

function RadiusCard({ token }: { token: TokenItem }) {
  const { rise, lift, ok } = useEntrance();
  const variable = `var(${token.cssVariable})`;
  return (
    <Card size="sm" data-token={token.path} {...ok} className={cn(rise, lift, 'cursor-pointer')} title={`Copy ${variable}`} onClick={() => copy(variable)}>
      <CardContent>
        <Preview token={token} kind="radius" />
      </CardContent>
      <CardHeader>
        <CardTitle>
          {humanize(token.name)} {String(token.value)}
        </CardTitle>
        {token.description && (
          <CardDescription className="text-[13px] [overflow-wrap:anywhere]">
            <ColorText text={token.description} />
          </CardDescription>
        )}
        <CardAction>
          <CopyButton value={variable} />
        </CardAction>
      </CardHeader>
    </Card>
  );
}

export function DimensionsPage({ data }: { data: BlazonData }) {
  const tokens = data.tokens.items.filter((t) => t.type === 'dimension' && !t.path.startsWith('font.'));
  const { stagger } = useEntrance();

  return (
    <>
      <PageHeader label="Tokens" title="Dimensions" intro="Each value is drawn as what it measures. Click one to copy its CSS variable." />
      <Doc>
        {blocksOf(byParent(tokens), hasFrame).map((block) => {
          if (block.kind === 'siblings') {
            return (
              <Section key={block.parent} heading={headingOf(block.parent)} path={block.parent} wide>
                <SiblingTable label={headingOf(block.parent)} groups={block.groups} names={block.names} />
              </Section>
            );
          }
          const { parent, tokens: group } = block;
          const isRadius = group.every((t) => previewKind(t) === 'radius');
          return (
            <Section key={parent} heading={headingOf(parent)} path={parent} stagger={!isRadius && !isScale(group)} wide={isScale(group)}>
              {isRadius ? (
                // Radii read best side by side, the way the deck lays out its container sizes
                <div className={cn(stagger, 'grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-4')}>
                  {group.map((token) => (
                    <RadiusCard key={token.path} token={token} />
                  ))}
                </div>
              ) : isScale(group) ? (
                <ScaleTable tokens={group} />
              ) : (
                group.map((token) => <TokenRow key={token.path} token={token} enter demo={<Preview token={token} kind={previewKind(token) ?? 'bar'} />} />)
              )}
            </Section>
          );
        })}
      </Doc>
      <PageFooter data={data} title={data.title} trail="Tokens / Dimensions" />
    </>
  );
}
