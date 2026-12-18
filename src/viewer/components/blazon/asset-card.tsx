import { ChevronsUpDownIcon, DownloadIcon, EllipsisIcon, MaximizeIcon } from 'lucide-react';
import type { Asset } from '../../../types/index.js';
import { copy, notify } from '@/lib/copy';
import { assetMeta, assetRules, fileSize } from '@/lib/tokens/format';
import { sanitizeSvg, svgToJsx } from '@/lib/markup/sanitize';
import { useEntrance } from '@/components/blazon/page';
import { ratioOf } from '@/components/blazon/asset-figures';
import { ColorText } from '@/components/blazon/color-text';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { ButtonGroup, ButtonGroupSeparator } from '@/components/ui/button-group';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

function downloadSvg(content: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'image/svg+xml' }));
  Object.assign(document.createElement('a'), { href: url, download: filename }).click();
  URL.revokeObjectURL(url);
  notify(`Downloaded ${filename}`);
}

/** Everything that hands SVG markup to the reader goes through the sanitizer first. */
function withSafeSvg(asset: Asset, run: (svg: string) => void): void {
  const svg = sanitizeSvg(asset.svg ?? '');
  if (!svg) return notify(`${asset.name} has no SVG content left after removing unsafe markup`);
  run(svg);
}

/** The ground a preview is drawn on: the one the asset's sidecar says it is made for, so a graphite wordmark is not set on a graphite tile and a bone one on bone. */
const GROUND = { light: 'bg-[var(--blazon-surface-light)]', dark: 'bg-[var(--blazon-surface-dark)]' } as const;

/** A small SVG (an icon, 48px or less) is drawn at twice its size: at its own size it is a speck in the middle of a tile. */
const SMALL = 48;
export const isSmall = (asset: Asset) => asset.format === 'svg' && [asset.width, asset.height].every((side) => Number.parseFloat(String(side)) <= SMALL);

type Copying = { label: string; run: () => void };

/** What the card can copy: markup for an SVG, the file's address for any other format. */
function copyActions(asset: Asset): Copying[] {
  if (!asset.svg) return [{ label: 'Copy URL', run: () => copy(new URL(asset.url, window.location.href).href, `Copied ${asset.name} URL`) }];
  return [
    { label: 'Copy SVG', run: () => withSafeSvg(asset, (svg) => copy(svg, `Copied ${asset.name} SVG`)) },
    { label: 'Copy JSX', run: () => withSafeSvg(asset, (svg) => copy(svgToJsx(svg, asset.name), `Copied ${asset.name} JSX`)) },
  ];
}

/** A raster file is downloaded through its own address, so it is a link; an SVG is downloaded from its sanitized markup. */
function DownloadButton({ asset }: { asset: Asset }) {
  if (asset.svg) {
    return (
      <Button variant="secondary" size="sm" onClick={() => withSafeSvg(asset, (svg) => downloadSvg(svg, `${asset.name}.svg`))}>
        <DownloadIcon data-icon="inline-start" />
        Download
      </Button>
    );
  }
  // A download is a link; a Button would announce it as a button. The slot lets the button group round its ends.
  return (
    <a data-slot="button" className={buttonVariants({ variant: 'secondary', size: 'sm' })} href={asset.url} download>
      <DownloadIcon data-icon="inline-start" />
      Download
    </a>
  );
}

function CopyMenu({ asset }: { asset: Asset }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="secondary" size="icon-sm" aria-label={`Copy ${asset.name}`} />}>
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          {copyActions(asset).map(({ label, run }) => (
            <DropdownMenuItem key={label} onClick={run}>
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One row on every screen: the file's download, and a menu for the ways to copy it. */
function AssetActions({ asset }: { asset: Asset }) {
  return (
    <ButtonGroup>
      <DownloadButton asset={asset} />
      <ButtonGroupSeparator />
      <CopyMenu asset={asset} />
    </ButtonGroup>
  );
}

/** What the sidecar says to do with the asset, as short phrases: `assetRules` ends with the description, which is left to the "Rules" panel. */
const ruleBadges = (asset: Asset) => (asset.meta?.description ? assetRules(asset).slice(0, -1) : assetRules(asset));

/** The description, unless a badge already says the same. */
const rulesProse = (asset: Asset) => (asset.meta?.description && !ruleBadges(asset).includes(asset.meta.description) ? asset.meta.description : undefined);

function RuleBadges({ rules }: { rules: string[] }) {
  if (!rules.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {rules.map((rule) => (
        // A chip wraps inside the card instead of running past it: the badge is one nowrap line of fixed height by default.
        <Badge key={rule} variant="outline" data-asset-rule="" className="h-auto min-h-5 max-w-full min-w-0 shrink rounded-xl text-left whitespace-normal [overflow-wrap:anywhere]">
          <ColorText text={rule} />
        </Badge>
      ))}
    </div>
  );
}

function RulesPanel({ asset }: { asset: Asset }) {
  const description = rulesProse(asset);
  if (!description) return null;
  return (
    <Collapsible className="flex flex-col gap-1">
      <CollapsibleTrigger render={<Button variant="ghost" size="xs" className="w-fit text-muted-foreground" />}>
        Rules
        <ChevronsUpDownIcon data-icon="inline-end" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p data-asset-rule="" className="text-[length:var(--blazon-caption-size,0.8125rem)] text-muted-foreground [overflow-wrap:anywhere]">
          <ColorText text={description} />
        </p>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** The tile an asset is drawn on. SVGs are shown through <img> like raster files, never inlined: an image cannot run script or restyle the page. */
function Preview({ asset, className }: { asset: Asset; className: string }) {
  return (
    <div
      data-ground={asset.meta?.background}
      className={`blazon-swatch relative flex items-center justify-center rounded-lg ${asset.meta?.background ? GROUND[asset.meta.background] : 'bg-muted'} ${className}`}
    >
      <img className={isSmall(asset) ? 'size-12 object-contain' : 'max-h-full max-w-full object-contain'} src={asset.url} alt={asset.name} loading="lazy" />
    </div>
  );
}

function useCardEntrance() {
  const { rise, ok } = useEntrance();
  return { className: rise, ...ok };
}

/** A logo, a background, a picture: the preview, what it is in one line, the rules as badges, and one row of actions. */
export function AssetCard({ asset }: { asset: Asset }) {
  const entrance = useCardEntrance();
  return (
    <Card data-asset={asset.id} {...entrance}>
      <CardContent>
        <Preview asset={asset} className="aspect-[5/4] p-6" />
      </CardContent>
      <CardHeader>
        <CardTitle className="[overflow-wrap:anywhere]">{asset.name}</CardTitle>
        <CardDescription>{assetMeta(asset)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-2">
        <RuleBadges rules={ruleBadges(asset)} />
        <RulesPanel asset={asset} />
      </CardContent>
      <CardFooter>
        <AssetActions asset={asset} />
      </CardFooter>
    </Card>
  );
}

/** A single wide asset (a diagram, a construction sheet) is shown across the row at its own size, with a larger view in a dialog. */
export function WideAssetCard({ asset }: { asset: Asset }) {
  const entrance = useCardEntrance();
  const ratio = ratioOf(asset);
  return (
    <Card data-asset={asset.id} {...entrance} className={`${entrance.className ?? ''} col-span-full`}>
      <CardHeader>
        <CardTitle className="[overflow-wrap:anywhere]">{asset.name}</CardTitle>
        <CardDescription>{assetMeta(asset)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="relative w-full" style={{ maxWidth: Number(asset.width) || undefined }}>
          <AspectRatio ratio={ratio?.value ?? 5 / 4}>
            <Preview asset={asset} className="absolute inset-0 p-3" />
          </AspectRatio>
          <Dialog>
            <DialogTrigger render={<Button variant="secondary" size="icon-sm" className="absolute top-2 right-2" aria-label={`Enlarge ${asset.name}`} />}>
              <MaximizeIcon />
            </DialogTrigger>
            <DialogContent className="sm:max-w-5xl">
              <DialogHeader>
                <DialogTitle>{asset.name}</DialogTitle>
                <DialogDescription>{assetMeta(asset)}</DialogDescription>
              </DialogHeader>
              <Preview asset={asset} className="max-h-[70vh] p-4" />
            </DialogContent>
          </Dialog>
        </div>
        <RuleBadges rules={ruleBadges(asset)} />
        <RulesPanel asset={asset} />
      </CardContent>
      <CardFooter>
        <AssetActions asset={asset} />
      </CardFooter>
    </Card>
  );
}

/** What a file says about itself, as separate facts: format, size, weight and the sidecar's short rules. */
function facts(asset: Asset): string[] {
  const size = asset.width && asset.height ? `${asset.width} × ${asset.height}` : '';
  return [asset.format.toUpperCase(), size, fileSize(asset.bytes), ...ruleBadges(asset)].filter(Boolean);
}

/** The facts every one of the files states, so a set of icons says "SVG, 24 × 24" once and not on each tile. */
export function sharedFacts(assets: Asset[]): string[] {
  const [first, ...rest] = assets.map(facts);
  return (first ?? []).filter((fact) => rest.every((others) => others.includes(fact)));
}

/** An icon: a square preview, its name, what is particular to it, and one menu holding every action. */
export function AssetTile({ asset, shared }: { asset: Asset; shared: string[] }) {
  const entrance = useCardEntrance();
  const own = facts(asset).filter((fact) => !shared.includes(fact));
  return (
    <Card size="sm" data-asset={asset.id} {...entrance}>
      <CardContent>
        <Preview asset={asset} className="aspect-square" />
      </CardContent>
      <CardHeader>
        <CardTitle className="truncate">{asset.name}</CardTitle>
        <CardDescription className="truncate">{own.join(', ') || 'Same as the others'}</CardDescription>
        <CardAction>
          <TileMenu asset={asset} />
        </CardAction>
      </CardHeader>
    </Card>
  );
}

function TileMenu({ asset }: { asset: Asset }) {
  const download = asset.svg ? { label: 'Download', run: () => withSafeSvg(asset, (svg) => downloadSvg(svg, `${asset.name}.svg`)) } : undefined;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${asset.name}`} />}>
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          {download ? (
            <DropdownMenuItem onClick={download.run}>{download.label}</DropdownMenuItem>
          ) : (
            <DropdownMenuItem render={<a href={asset.url} download />}>Download</DropdownMenuItem>
          )}
          {copyActions(asset).map(({ label, run }) => (
            <DropdownMenuItem key={label} onClick={run}>
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
