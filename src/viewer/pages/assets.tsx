import type { Asset, AssetRules, BlazonData } from '../../types/index.js';
import { copy, notify } from '@/lib/copy';
import { assetMeta, assetRules, rulesLine } from '@/lib/tokens/format';
import { sanitizeSvg, svgToJsx } from '@/lib/markup/sanitize';
import { GUTTER, PageFooter, PageHeader } from '@/components/blazon/page';
import { Button, buttonVariants } from '@/components/ui/button';
import { CategoryLabel } from '@/components/blazon/category-label';
import type { CategoryKind } from '@/lib/brand';
import { ColorText } from '@/components/blazon/color-text';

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

/** The actions under a card: quiet until pointed at, so a page of cards is not a page of underlined links. The first sits flush with the text above it. */
const ACTION = 'h-7 px-2 text-[13px] font-normal text-muted-foreground first:-ml-2 hover:text-foreground pointer-coarse:h-11';

/** The ground a preview is drawn on: the one the asset's sidecar says it is made for, so a graphite wordmark is not set on a graphite tile and a bone one on bone. */
const GROUND = { light: 'bg-[var(--blazon-surface-light)]', dark: 'bg-[var(--blazon-surface-dark)]' } as const;

/** A small SVG (an icon, 48px or less) is drawn at twice its size: at its own size it is a speck in the middle of a tile. */
const SMALL = 48;
const isSmall = (asset: Asset) => asset.format === 'svg' && [asset.width, asset.height].every((side) => Number.parseFloat(String(side)) <= SMALL);

function AssetCard({ asset }: { asset: Asset }) {
  return (
    <figure data-motion-ok="" className="blazon-rise flex flex-col gap-2">
      {/* SVGs are shown through <img> like raster files, never inlined: an image cannot run script or restyle the page */}
      <div
        data-ground={asset.meta?.background}
        className={`blazon-swatch flex aspect-[5/4] items-center justify-center rounded-lg p-6 ${asset.meta?.background ? GROUND[asset.meta.background] : 'bg-muted'}`}
      >
        <img className={isSmall(asset) ? 'size-12 object-contain' : 'max-h-full max-w-full object-contain'} src={asset.url} alt={asset.name} loading="lazy" />
      </div>
      <figcaption className="flex flex-col text-sm">
        {asset.name}
        <span className="text-[13px] text-muted-foreground [overflow-wrap:anywhere]">{assetMeta(asset)}</span>
        {assetRules(asset).map((rule) => (
          <span key={rule} data-asset-rule="" className="text-[13px] text-muted-foreground [overflow-wrap:anywhere]">
            <ColorText text={rule} />
          </span>
        ))}
      </figcaption>
      <div className="flex flex-wrap gap-x-1">
        {asset.svg ? (
          <>
            <Button variant="ghost" size="sm" className={ACTION} onClick={() => withSafeSvg(asset, (svg) => copy(svg, `Copied ${asset.name} SVG`))}>
              Copy SVG
            </Button>
            <Button variant="ghost" size="sm" className={ACTION} onClick={() => withSafeSvg(asset, (svg) => copy(svgToJsx(svg, asset.name), `Copied ${asset.name} JSX`))}>
              Copy JSX
            </Button>
            <Button variant="ghost" size="sm" className={ACTION} onClick={() => withSafeSvg(asset, (svg) => downloadSvg(svg, `${asset.name}.svg`))}>
              Download
            </Button>
          </>
        ) : (
          <>
            {/* A download is a link; a Button would announce it as a button */}
            <a className={buttonVariants({ variant: 'ghost', size: 'sm', className: ACTION })} href={asset.url} download>
              Download
            </a>
            <Button variant="ghost" size="sm" className={ACTION} onClick={() => copy(new URL(asset.url, window.location.href).href, `Copied ${asset.name} URL`)}>
              Copy URL
            </Button>
          </>
        )}
      </div>
    </figure>
  );
}

export function AssetsPage({
  data,
  assets,
  title,
  description,
  rules,
  kind,
}: {
  data: BlazonData;
  assets: Asset[];
  title: string;
  description?: string;
  rules?: AssetRules;
  kind?: CategoryKind;
}) {
  const count = `${assets.length} ${assets.length === 1 ? 'file' : 'files'}.`;
  const required = rulesLine(rules);
  return (
    <>
      <PageHeader label="Assets" title={title} intro={description ? `${description} ${count}` : count}>
        {kind && (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <CategoryLabel kind={kind} />
            {kind === 'experiment'
              ? "Explorations, not the brand's identity. They are left out of the press kit, the logo kit and the deck."
              : "Kept for comparison or supplied by someone else, not the brand's live assets. The deck leaves them out."}
          </p>
        )}
        {/* What blazon check holds each file in this category to, so whoever adds one knows */}
        {required && (
          <p data-asset-rules="" className="mt-2 max-w-[40em] text-sm text-muted-foreground">
            {required}
          </p>
        )}
      </PageHeader>
      <div className={`${GUTTER} blazon-stagger grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-6 py-10`}>
        {assets.map((asset) => (
          <AssetCard key={asset.filePath} asset={asset} />
        ))}
      </div>
      <PageFooter data={data} title={data.title} trail={`Assets / ${title}`} />
    </>
  );
}
