import type { BlazonData, FontMeta, TokenItem } from '../../types/index.js';
import { typographyClassName } from '../../core/tokens/names.js';
import { cleanFontMeta } from '../../core/font-roles.js';
import { findingsFor } from '@/lib/brand';
import { copy } from '@/lib/copy';
import { firstFamily, humanize, styleLabel } from '@/lib/tokens/format';
import { toPx } from '@/lib/tokens/preview';
import { Doc, PageFooter, PageHeader, Section, useEntrance } from '@/components/blazon/page';
import { cn } from '@/lib/utils';
import { ReviewFlag } from '@/components/blazon/review-flag';
import { ColorText } from '@/components/blazon/color-text';
import { CopyButton } from '@/components/blazon/copy-button';
import { TokenPath } from '@/components/blazon/token-path';
import { usePrintBook } from '@/lib/print-book';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ChevronDownIcon } from 'lucide-react';

// The brand book does not load it. A computer that has it installed still shows it, so the note says which font is used, not that it is a fallback.
const NOT_LOADED = 'Not loaded by this brand book: the specimen uses the first font in its stack that this computer has.';

/** The typeface token a style's fontFamily aliases, when the brand book cannot load it. */
function unloadedFamily(data: BlazonData, token: TokenItem): TokenItem | undefined {
  const raw = token.rawValue as { fontFamily?: unknown } | undefined;
  const alias = typeof raw?.fontFamily === 'string' ? raw.fontFamily.match(/^\{([^{}]+)\}$/)?.[1] : undefined;
  const family = alias ? data.tokens.items.find((t) => t.path === alias) : undefined;
  return family && family.blazon.webFont !== undefined ? family : undefined;
}

const isUrl = (text: string) => /^https?:\/\/\S+$/.test(text);

/** A URL as a link that stays on one line and shows in full on hover; any other text as it is. */
function FactValue({ text }: { text: string }) {
  if (!isUrl(text)) return <span className="min-w-0 [overflow-wrap:anywhere]">{text}</span>;
  return (
    <a href={text} target="_blank" rel="noreferrer" title={text} className="min-w-0 truncate underline underline-offset-2">
      {text}
    </a>
  );
}

function Fact({ label, text }: { label: string; text: string }) {
  return (
    <span className="flex min-w-0 gap-1">
      <span className="shrink-0">{label}:</span>
      <FactValue text={text} />
    </span>
  );
}

/** Where the typeface comes from and its license, as the token states them. */
function FontFacts({ font }: { font: FontMeta }) {
  return (
    <span data-font-facts="" className="flex min-w-0 flex-col gap-0.5 text-[length:var(--blazon-caption-size,0.8125rem)] text-muted-foreground">
      {font.role && <Fact label="Role" text={font.role} />}
      {font.reason && <Fact label="Why" text={font.reason} />}
      {font.fallbackFor && <Fact label="Stands in for" text={font.fallbackFor} />}
      {font.source && <Fact label="Source" text={font.source} />}
      {font.license && <Fact label="License" text={font.license} />}
      {font.licenseUrl && <Fact label="License URL" text={font.licenseUrl} />}
    </span>
  );
}

/** The facts behind a disclosure on screen; the printed book cannot open one, so it prints them. */
function FontFactsDisclosure({ font }: { font: FontMeta }) {
  const isPrintBook = usePrintBook();
  if (isPrintBook) return <FontFacts font={font} />;
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button type="button" variant="ghost" size="xs" className="-ml-2 text-muted-foreground" />}>
        Source and license
        <ChevronDownIcon data-icon="inline-end" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <FontFacts font={font} />
      </CollapsibleContent>
    </Collapsible>
  );
}

/** A typeface or style the brand book cannot load: a badge, with the reason in a tooltip (in the print text, where a tooltip cannot open). */
function NotLoaded({ label, detail }: { label: string; detail: string[] }) {
  const isPrintBook = usePrintBook();
  if (isPrintBook) {
    return (
      <span data-not-loaded="" className="flex flex-col text-[length:var(--blazon-caption-size,0.8125rem)] text-muted-foreground">
        <span>{label}</span>
        {detail.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger render={<Badge data-not-loaded="" variant="outline" tabIndex={0} />}>{label}</TooltipTrigger>
      <TooltipContent className="flex-col items-start">
        {detail.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

const SAMPLE = 'The quick brown fox jumps';
const SAMPLE_MAX_PX = 44;

/** A style's line as one short sentence in the style itself: at its true size on screen, held to what a table row can carry in print. */
function StyleSample({ token }: { token: TokenItem }) {
  const isPrintBook = usePrintBook();
  if (!isPrintBook) {
    return (
      <span className="block [overflow-wrap:anywhere]" style={{ font: String(token.value), letterSpacing: String(token.parts?.letterSpacing ?? 'normal') }}>
        {SAMPLE}
      </span>
    );
  }
  const size = toPx(String(token.parts?.fontSize));
  return (
    <span
      className="block truncate"
      style={{
        font: String(token.value),
        fontSize: size !== undefined ? `${Math.min(size, SAMPLE_MAX_PX)}px` : undefined,
        lineHeight: 1.2,
        letterSpacing: String(token.parts?.letterSpacing ?? 'normal'),
      }}
    >
      {SAMPLE}
    </span>
  );
}

/** The parts of a style's label as badges: family, weight, and size over line height ("Inter", "Semibold", "64/72px"). */
function styleSpec(token: TokenItem): string[] {
  const family = firstFamily(token.parts?.fontFamily);
  const words = styleLabel(token).slice(family.length).trim().split(' ');
  return [family, words.slice(0, -1).join(' '), words.at(-1)!].filter(Boolean);
}

function TypefaceCard({ data, token }: { data: BlazonData; token: TokenItem }) {
  const { rise, lift, ok } = useEntrance();
  const variable = `var(${token.cssVariable})`;
  const font = token.blazon.font ? cleanFontMeta(token.blazon.font) : undefined;
  const hasFacts = font && Object.values(font).some(Boolean);
  const isPrintBook = usePrintBook();
  const family = String(token.value);
  return (
    <Card data-token={token.path} {...ok} className={cn(rise, lift, 'min-w-0')}>
      <CardHeader>
        <CardTitle className={cn(isPrintBook ? 'truncate' : 'text-[length:var(--type-h3)] group-data-[size=sm]/card:text-[length:var(--type-h3)] [overflow-wrap:anywhere]')}>
          {firstFamily(token.value)}
        </CardTitle>
        {token.description && (
          <CardDescription>
            <ColorText text={token.description} />
          </CardDescription>
        )}
        {findingsFor(data, token.path).length > 0 && (
          <CardAction>
            <ReviewFlag />
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {isPrintBook ? (
          <span className="block text-[96px] leading-none" style={{ fontFamily: family }}>
            Aa
          </span>
        ) : (
          <div className="flex flex-wrap items-end gap-x-12 gap-y-6 py-4" style={{ fontFamily: family }}>
            <span className="text-[clamp(9rem,22vw,18rem)] leading-[0.85]">Aa</span>
            <span aria-hidden="true" className="max-w-xl min-w-0 flex-1 basis-64 text-2xl leading-relaxed [overflow-wrap:anywhere]">
              ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
            </span>
          </div>
        )}
        {token.blazon.webFont !== undefined && <NotLoaded label="Not loaded here" detail={[NOT_LOADED, ...(token.blazon.webFont ? [token.blazon.webFont] : [])]} />}
        {hasFacts && <FontFactsDisclosure font={font} />}
      </CardContent>
      <CardFooter className="mt-auto justify-between gap-2">
        <TokenPath path={token.path} className="text-muted-foreground" />
        <CopyButton value={variable} />
      </CardFooter>
    </Card>
  );
}

function StyleRow({ data, token }: { data: BlazonData; token: TokenItem }) {
  const { rise, ok } = useEntrance();
  const className = typographyClassName(token.path);
  const unloaded = unloadedFamily(data, token);
  const isPrintBook = usePrintBook();
  // On screen a rung of the ladder: the specimen across the whole width, its spec and token under it
  const cell = isPrintBook ? undefined : 'p-0';
  return (
    <TableRow
      data-token={token.path}
      {...ok}
      className={cn(rise, 'cursor-pointer', !isPrintBook && 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 py-7')}
      title="Copy class name"
      onClick={() => copy(className)}
    >
      <TableCell className={isPrintBook ? 'overflow-hidden py-3' : 'col-span-2 p-0 whitespace-normal'}>
        <StyleSample token={token} />
      </TableCell>
      <TableCell className={cn('whitespace-normal', cell)}>
        <span className="flex flex-wrap items-center gap-1">
          {styleSpec(token).map((part) => (
            <Badge key={part} variant="secondary">
              {part}
            </Badge>
          ))}
          {unloaded && <NotLoaded label="Not loaded here" detail={[NOT_LOADED]} />}
        </span>
      </TableCell>
      <TableCell className={cell}>
        <span className="flex items-center gap-1">
          <TokenPath path={token.path} className="text-muted-foreground" />
          <CopyButton value={className} label={`Copy ${className}`} />
          {findingsFor(data, token.path).length > 0 && <ReviewFlag />}
        </span>
      </TableCell>
    </TableRow>
  );
}

export function TypographyPage({ data }: { data: BlazonData }) {
  const allFamilies = data.tokens.items.filter((t) => t.type === 'fontFamily');
  // A token that only aliases another typeface (a style's own fontFamily) would repeat its card
  const familyPaths = new Set(allFamilies.map((t) => t.path));
  const families = allFamilies.filter((t) => !t.aliasOf || !familyPaths.has(t.aliasOf));
  const isPrintBook = usePrintBook();
  const authored = data.tokens.items.filter((t) => t.type === 'typography');
  // A ladder reads from the largest step down; the print book keeps the authored order its pages were cut with
  const styles = isPrintBook ? authored : [...authored].sort((a, b) => (toPx(String(b.parts?.fontSize)) ?? 0) - (toPx(String(a.parts?.fontSize)) ?? 0));
  const weights = data.tokens.items.filter((t) => t.type === 'fontWeight');
  const { stagger, rise, ok } = useEntrance();

  return (
    <>
      <PageHeader label="Tokens" title="Typography" intro="Each style is set in itself. Click a style to copy its class name from typography.css." />
      <Doc>
        {families.length > 0 && (
          <Section heading="Typefaces">
            <div className={cn(stagger, 'grid gap-3', isPrintBook ? 'grid-cols-[repeat(auto-fill,minmax(240px,1fr))]' : 'grid-cols-1')}>
              {families.map((token) => (
                <TypefaceCard key={token.path} data={data} token={token} />
              ))}
            </div>
          </Section>
        )}
        {styles.length > 0 && (
          <Section heading="Font scale" wide>
            <Table className={isPrintBook ? 'min-w-160 table-fixed' : 'block'}>
              <TableHeader className={cn(!isPrintBook && 'sr-only')}>
                <TableRow>
                  <TableHead className="w-[40%]">Sample</TableHead>
                  <TableHead>Spec</TableHead>
                  <TableHead className="w-44">Token</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={cn(stagger, !isPrintBook && 'block')}>
                {styles.map((token) => (
                  <StyleRow key={token.path} data={data} token={token} />
                ))}
              </TableBody>
            </Table>
          </Section>
        )}
        {weights.length > 0 && (
          <Section heading="Weights">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Weight</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Token</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={stagger}>
                {weights.map((token) => (
                  <TableRow key={token.path} data-token={token.path} {...ok} className={cn(rise, 'cursor-pointer')} onClick={() => copy(`var(${token.cssVariable})`)}>
                    <TableCell className="text-2xl" style={{ fontWeight: String(token.value) }}>
                      {humanize(token.name)}
                    </TableCell>
                    <TableCell className="font-mono">{String(token.value)}</TableCell>
                    <TableCell>
                      <span className="flex items-center gap-1">
                        <TokenPath path={token.path} className="text-muted-foreground" />
                        <CopyButton value={`var(${token.cssVariable})`} />
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Section>
        )}
      </Doc>
      <PageFooter data={data} title={data.title} trail="Tokens / Typography" />
    </>
  );
}
