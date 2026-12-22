import type { ReactNode } from 'react';
import { ArchiveIcon, FileCheckIcon, FlaskConicalIcon } from 'lucide-react';
import type { Asset, AssetRules, BlazonData } from '../../types/index.js';
import { rulesLine } from '@/lib/tokens/format';
import { GUTTER, PageFooter, PageHeader, useEntrance } from '@/components/blazon/page';
import { AssetCard, AssetTile, WideAssetCard, isSmall, sharedFacts } from '@/components/blazon/asset-card';
import { WIDE, ratioOf } from '@/components/blazon/asset-figures';
import { Badge } from '@/components/ui/badge';
import { CategoryLabel } from '@/components/blazon/category-label';
import type { CategoryKind } from '@/lib/brand';
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item';

/** One or two files fill the row instead of sitting in a narrow cell, and so does a sheet or diagram: wider than the figures' limit and big enough to need the room (a wordmark is wide too, and is a card). */
const FEW = 2;
const SHEET_PX = 600;
const isWide = (asset: Asset, count: number) => count <= FEW || ((ratioOf(asset)?.value ?? 0) > WIDE && Number(asset.width) >= SHEET_PX);

/** A set of icons is a dense grid of square tiles; the facts all of them share are stated once above it. */
function IconGrid({ assets }: { assets: Asset[] }) {
  const { stagger } = useEntrance();
  const shared = sharedFacts(assets);
  return (
    <>
      {shared.length > 0 && (
        <div data-asset-shared="" className="flex flex-wrap items-center gap-1">
          <span className="text-[length:var(--blazon-caption-size,0.8125rem)] text-muted-foreground">Every file:</span>
          {shared.map((fact) => (
            <Badge key={fact} variant="outline">
              {fact}
            </Badge>
          ))}
        </div>
      )}
      <div className={`${stagger ?? ''} grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(140px,1fr))] sm:gap-4`}>
        {assets.map((asset) => (
          <AssetTile key={asset.filePath} asset={asset} shared={shared} />
        ))}
      </div>
    </>
  );
}

/**
 * One grid, one rule. The ordinary cards fill it first, in file order, and the wide ones take a full row each after them: a wide card
 * between two ordinary ones left the card before it alone in its row. One ordinary card left over is wide too, because it would sit
 * at half width beside nothing.
 */
function CardGrid({ assets }: { assets: Asset[] }) {
  const { stagger } = useEntrance();
  const wide = assets.filter((asset) => isWide(asset, assets.length));
  const ordinary = assets.filter((asset) => !wide.includes(asset));
  const [alone] = ordinary.length === 1 ? ordinary : [];
  return (
    <div className={`${stagger ?? ''} grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] sm:gap-6`}>
      {ordinary
        .filter((asset) => asset !== alone)
        .map((asset) => (
          <AssetCard key={asset.filePath} asset={asset} />
        ))}
      {assets
        .filter((asset) => wide.includes(asset) || asset === alone)
        .map((asset) => (
          <WideAssetCard key={asset.filePath} asset={asset} />
        ))}
    </div>
  );
}

export function AssetsPage({
  data,
  assets,
  title,
  description,
  rules,
  kind,
  stage,
}: {
  data: BlazonData;
  assets: Asset[];
  title: string;
  description?: string;
  rules?: AssetRules;
  kind?: CategoryKind;
  /** What stands between the header and the files: the logo at size, on the logos page */
  stage?: ReactNode;
}) {
  const count = `${assets.length} ${assets.length === 1 ? 'file' : 'files'}.`;
  const required = rulesLine(rules);
  return (
    <>
      <PageHeader label="Assets" title={title} intro={description ? `${description} ${count}` : count}>
        {(kind || required) && (
          <div className="mt-2 flex max-w-[40em] flex-col gap-2">
            {kind && (
              <Item variant="outline" size="xs">
                <ItemMedia variant="icon">{kind === 'experiment' ? <FlaskConicalIcon /> : <ArchiveIcon />}</ItemMedia>
                <ItemContent>
                  <ItemTitle>
                    <CategoryLabel kind={kind} />
                  </ItemTitle>
                  <ItemDescription>
                    {kind === 'experiment'
                      ? "Explorations, not the brand's identity. They are left out of the press kit, the logo kit and the deck."
                      : "Kept for comparison or supplied by someone else, not the brand's live assets. The deck leaves them out."}
                  </ItemDescription>
                </ItemContent>
              </Item>
            )}
            {/* What blazon check holds each file in this category to, so whoever adds one knows */}
            {required && (
              <Item variant="muted" size="xs">
                <ItemMedia variant="icon">
                  <FileCheckIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemDescription data-asset-rules="">{required}</ItemDescription>
                </ItemContent>
              </Item>
            )}
          </div>
        )}
      </PageHeader>
      {stage}
      <div className={`${GUTTER} flex flex-col gap-4 py-10`}>{assets.every(isSmall) ? <IconGrid assets={assets} /> : <CardGrid assets={assets} />}</div>
      <PageFooter data={data} title={data.title} trail={`Assets / ${title}`} />
    </>
  );
}
