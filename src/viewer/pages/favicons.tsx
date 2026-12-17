import type { BlazonData } from '../../types/index.js';
import { faviconUrl, type Favicons } from '@/lib/favicons';
import { Doc, Note, PageFooter, PageHeader, Section } from '@/components/blazon/page';
import { DocCode } from '@/components/blazon/doc-code';
import { ScrollX } from '@/components/blazon/scroll-x';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

/** What each of the plugin's views shows, as the brand deck's Favicons part says it. */
const VIEW_NOTES: Record<string, string> = {
  tabs: 'The favicon in a light and a dark browser tab, with the 16 px and 32 px icons enlarged and drawn pixelated.',
  masks: 'The 1024 px master under the iOS and Android masks. Dashed circles: the maskable safe zone (80%) and the Android adaptive safe zone (66 dp).',
  sizes: 'The master at the iOS app-icon sizes, 180 px down to 29 px.',
};

const COLOR_LABELS = [
  ['ground', 'Ground'],
  ['ink', 'Ink'],
  ['favicon', 'Favicon'],
  ['themeColor', 'Theme color'],
] as const;

/** A swatch is filled only with a plain hex color: the value comes from a file of the site, and is still printed as written. */
const HEX = /^#[0-9a-f]{3,8}$/i;

const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;

/** A view's note; for the masks, with how far the symbol reaches into the Android layer, as measured on the drawn pixels. */
function noteFor(view: { id: string }, favicons: Favicons): string | undefined {
  const note = VIEW_NOTES[view.id];
  const { adaptive } = favicons;
  if (view.id !== 'masks' || !note || adaptive?.symbolReach === undefined || adaptive.safeRadius === undefined) return note;
  return `${note} The symbol reaches ${percent(adaptive.symbolReach)} of the Android layer's width from its centre; the adaptive safe zone is ${percent(adaptive.safeRadius)}.`;
}

/**
 * The Favicons page: what the blazon.favicons plugin drew from the brand's symbol. One block per view, the table of the
 * files and the head snippet with the colors the set is drawn in, as the brand deck shows them. The images and the data
 * are the plugin's copy in the built site (favicons/), read at runtime.
 */
export function FaviconsPage({ data, favicons, print = false }: { data: BlazonData; favicons: Favicons; print?: boolean }) {
  const files = favicons.files ?? [];
  // The print book is paged and measured, and its splitter reads the bare table, so it keeps the plain markup; the screen gets the stock components.
  const printFilesTable = (
    <table data-favicons-files="" className="w-full text-left text-sm">
      <thead>
        <tr className="border-b">
          <th className="py-2 pr-4 font-semibold">File</th>
          <th className="py-2 pr-4 font-semibold">Size</th>
          <th className="py-2 font-semibold">Use</th>
        </tr>
      </thead>
      <tbody>
        {files.map((row) => (
          <tr key={row.file} className="border-b last:border-b-0">
            <td className="py-2 pr-4 font-mono text-[13px]">{row.file}</td>
            <td className="py-2 pr-4 text-muted-foreground">{row.size}</td>
            <td className="py-2 text-muted-foreground">{row.use}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  const screenFiles = (
    <>
      <Table data-favicons-files="" className="hidden table-fixed sm:table">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[30%]">File</TableHead>
            <TableHead className="w-[32%]">Size</TableHead>
            <TableHead>Use</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {files.map((row) => (
            <TableRow key={row.file}>
              <TableCell className="font-mono text-[13px] [overflow-wrap:anywhere] whitespace-normal">{row.file}</TableCell>
              <TableCell>
                <Badge variant="secondary" className="max-w-full">
                  {row.size}
                </Badge>
              </TableCell>
              <TableCell className="whitespace-normal text-muted-foreground">{row.use}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ItemGroup className="gap-2 sm:hidden">
        {files.map((row) => (
          <Item key={row.file} variant="outline" size="sm">
            <ItemContent>
              <ItemTitle className="font-mono text-[13px]">{row.file}</ItemTitle>
              <ItemDescription>{row.use}</ItemDescription>
            </ItemContent>
            <Badge variant="secondary">{row.size}</Badge>
          </Item>
        ))}
      </ItemGroup>
    </>
  );
  const colors = COLOR_LABELS.flatMap(([key, label]) => (favicons.colors?.[key] ? [{ key, label, value: favicons.colors[key]! }] : []));
  return (
    <>
      <PageHeader
        label="Assets"
        title="Favicons"
        intro={`The favicon and app-icon set drawn from ${favicons.symbol ? `the symbol ${favicons.symbol}` : 'the brand symbol'}, and how it looks in a browser tab, under each platform's mask and at each iOS size.`}
      />
      <Doc>
        {(favicons.views ?? []).map((view) => (
          <Section key={view.id} heading={view.title} wide>
            {print ? (
              <div className="flex flex-col gap-4">
                {noteFor(view, favicons) && <Note>{noteFor(view, favicons)}</Note>}
                <figure data-favicons-view={view.id} className="overflow-hidden rounded-lg border">
                  <img src={faviconUrl(view.file)} width={view.width} height={view.height} alt={view.title} loading="lazy" className="h-auto w-full" />
                </figure>
              </div>
            ) : (
              <Card data-favicons-view={view.id}>
                {noteFor(view, favicons) && (
                  <CardContent>
                    <CardDescription className="text-[13px]">{noteFor(view, favicons)}</CardDescription>
                  </CardContent>
                )}
                <CardContent>
                  {/* The picture carries its captions, so it keeps a size they can be read at and scrolls instead of shrinking */}
                  <ScrollX label={`${view.title}, scrolls sideways`}>
                    <img src={faviconUrl(view.file)} width={view.width} height={view.height} alt={view.title} loading="lazy" className="h-auto w-full min-w-[960px] rounded-lg" />
                  </ScrollX>
                </CardContent>
                <CardFooter className="sm:hidden">
                  <CardDescription className="text-xs">Scroll sideways to see the whole picture.</CardDescription>
                </CardFooter>
              </Card>
            )}
          </Section>
        ))}
        {files.length > 0 && (
          <Section heading="Files" wide>
            {print ? printFilesTable : screenFiles}
          </Section>
        )}
        {favicons.head && (
          <Section heading="Head snippet" wide>
            <div className="flex flex-col gap-4">
              <DocCode code={favicons.head} language="html" />
              {colors.length > 0 &&
                (print ? (
                  <ul data-favicons-colors="" className="flex flex-wrap gap-x-8 gap-y-3">
                    {colors.map(({ key, label, value }) => (
                      <li key={key} className="flex items-center gap-3 text-sm">
                        <span aria-hidden="true" className="size-7 rounded-md border" style={HEX.test(value) ? { background: value } : undefined} />
                        <span className="flex flex-col">
                          <span className="font-semibold">{label}</span>
                          <span className="font-mono text-[13px] text-muted-foreground">{value}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <ItemGroup data-favicons-colors="" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {colors.map(({ key, label, value }) => (
                      <Item key={key} variant="outline" size="sm">
                        <ItemMedia>
                          <span aria-hidden="true" className="size-8 rounded-md border" style={HEX.test(value) ? { background: value } : undefined} />
                        </ItemMedia>
                        <ItemContent>
                          <ItemTitle>{label}</ItemTitle>
                          <ItemDescription className="font-mono text-[13px]">{value}</ItemDescription>
                        </ItemContent>
                      </Item>
                    ))}
                  </ItemGroup>
                ))}
            </div>
          </Section>
        )}
      </Doc>
      <PageFooter data={data} title={data.title} trail="Assets / Favicons" />
    </>
  );
}
