import { useState } from 'react';
import { DownloadIcon, CopyIcon } from 'lucide-react';
import type { Asset, BlazonData } from '../../../types/index.js';
import { clearSpaceLayout } from '@/components/blazon/logo-drawing';
import { GUTTER } from '@/components/blazon/page';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { copy, notify } from '@/lib/copy';
import { sanitizeSvg } from '@/lib/markup/sanitize';
import { logoSurfaces } from '@/lib/overview';
import { usePrintBook } from '@/lib/print-book';
import { cn } from '@/lib/utils';

/** The asset behind a logo the book shows, for its clear space and its markup: by the configured variant's id, else by its address. */
function assetOf(data: BlazonData, src: string): Asset | undefined {
  const id = src === data.logo?.onLight ? data.logo.onLightAsset : src === data.logo?.onDark ? data.logo.onDarkAsset : undefined;
  return data.assets.logos.find((a) => (id ? a.id === id : a.url === src));
}

/** The SVG text of the logo: the asset's markup, else what an SVG data URI holds. Undefined for any other file. */
function svgOf(src: string, asset: Asset | undefined): string | undefined {
  if (asset?.svg) return asset.svg;
  const found = src.match(/^data:image\/svg\+xml(;base64)?,(.*)$/s);
  if (!found) return undefined;
  try {
    return found[1] ? new TextDecoder().decode(Uint8Array.from(atob(found[2]!), (c) => c.charCodeAt(0))) : decodeURIComponent(found[2]!);
  } catch {
    return undefined;
  }
}

function download(svg: string, name: string): void {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
  notify(`Downloaded ${name}`);
}

/** The logo at size, on a surface of the brand the reader picks, with its clear space and its file. Screen only. */
export function LogoStage({ data }: { data: BlazonData }) {
  const print = usePrintBook();
  const [role, setRole] = useState<string>();
  const [isSpaced, setIsSpaced] = useState(false);
  const surfaces = logoSurfaces(data);
  const surface = surfaces.find((s) => s.role === role) ?? surfaces[0];
  if (print || !surface) return null;

  const asset = assetOf(data, surface.src);
  const svg = svgOf(surface.src, asset);
  const safe = svg === undefined ? '' : sanitizeSvg(svg);
  const name = `${asset?.name ?? 'logo'}.${asset?.format ?? (svg ? 'svg' : 'png')}`;
  const space = asset?.meta?.clearSpace ? clearSpaceLayout(asset) : undefined;
  const isBanded = isSpaced && space !== undefined;
  const image = <img src={surface.src} alt={data.title} className="block h-auto w-full" />;

  return (
    <section data-logo-stage="" aria-label="Logo" className={cn(GUTTER, 'pt-8')}>
      <Card className="gap-0 py-0">
        <CardContent className="px-0">
          <AspectRatio
            ratio={16 / 7}
            data-surface={surface.role}
            className="grid min-h-56 place-items-center p-6 transition-colors"
            style={{ background: surface.paint, color: surface.ink }}
          >
            {isBanded ? (
              <div
                data-clear-band=""
                className="w-1/2 rounded-sm outline-1 outline-current outline-dashed"
                style={{
                  padding: `${((space.space / space.total) * 50).toFixed(3)}%`,
                  background: 'repeating-linear-gradient(45deg, color-mix(in srgb, currentColor 18%, transparent) 0 4px, transparent 4px 9px)',
                }}
              >
                <div style={{ background: surface.paint }}>{image}</div>
              </div>
            ) : (
              <div className="grid h-full w-1/2 place-items-center">
                <img src={surface.src} alt={data.title} className="max-h-full w-full object-contain" />
              </div>
            )}
          </AspectRatio>
        </CardContent>
        <CardFooter className="flex-wrap justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {surfaces.length > 1 && (
              <ToggleGroup aria-label="Surface" variant="outline" size="sm" value={[surface.role]} onValueChange={(value) => value[0] && setRole(String(value[0]))}>
                {surfaces.map((s) => (
                  <ToggleGroupItem key={s.role} value={s.role} className="max-md:h-10">
                    {s.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
            {space && (
              <Toggle variant="outline" size="sm" pressed={isSpaced} onPressedChange={setIsSpaced} className="max-md:h-10">
                Clear space
              </Toggle>
            )}
          </div>
          <div className="flex gap-2">
            {safe && (
              <Button variant="outline" size="sm" className="max-md:h-10" onClick={() => copy(safe, 'Copied the logo SVG')}>
                <CopyIcon data-icon="inline-start" />
                Copy SVG
              </Button>
            )}
            {safe ? (
              <Button size="sm" className="max-md:h-10" onClick={() => download(safe, name)}>
                <DownloadIcon data-icon="inline-start" />
                Download
              </Button>
            ) : (
              <a className={buttonVariants({ size: 'sm' })} href={surface.src} download={name}>
                <DownloadIcon data-icon="inline-start" />
                Download
              </a>
            )}
          </div>
        </CardFooter>
      </Card>
    </section>
  );
}
