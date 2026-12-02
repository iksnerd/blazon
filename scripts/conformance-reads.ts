// Turns what the host's own tests recorded (CONFORMANCE_READS, see test/plugins/support/spec.ts) into a `reads-v1` file: one entry for each
// corpus file a test read, a path relative to the corpus and whether every test that read it passed.
//
//   CONFORMANCE_READS=reads.json npx vitest run test/plugins/host && npx tsx scripts/conformance-reads.ts reads.json
//
// A file no test read is not in it, so a report made from it shows that file as not run and never as a pass.
import fs from 'node:fs';

/**
 * The reads-v1 document for the lines the tests wrote. A line is a file, the test that read it, the attempt of that test and whether the
 * attempt passed. A retried test counts by its last attempt, and a file passes only if every test that read it did.
 */
export function merge(lines: string): { format: 'reads-v1'; reads: { file: string; passed: boolean }[]; not_applicable?: { file: string; reason: string }[] } {
  const seen = new Map<string, Map<string, { attempt: number; passed: boolean }>>();
  const notApplicable = new Map<string, string>();
  for (const line of lines.split('\n').filter(Boolean)) {
    const parsed = JSON.parse(line) as { file?: unknown; test?: unknown; attempt?: unknown; passed?: unknown; not_applicable?: unknown };
    // A file the profile's roles cannot take (RFC 0002 section 14, step 5): written by notApplicable in spec.ts, with its reason
    if ('not_applicable' in parsed) {
      if (typeof parsed.file !== 'string' || typeof parsed.not_applicable !== 'string' || parsed.not_applicable.trim() === '' || Object.keys(parsed).length !== 2)
        throw new Error(`not a line the tests write: ${line}`);
      notApplicable.set(parsed.file, parsed.not_applicable);
      continue;
    }
    const { file, test, attempt, passed } = parsed;
    if (typeof file !== 'string' || typeof test !== 'string' || !Number.isInteger(attempt) || (attempt as number) < 0 || typeof passed !== 'boolean')
      throw new Error(`not a line the tests write: ${line}`);
    const tests = seen.get(file) ?? new Map<string, { attempt: number; passed: boolean }>();
    const before = tests.get(test);
    if (!before || (attempt as number) > before.attempt) tests.set(test, { attempt: attempt as number, passed });
    else if (attempt === before.attempt) tests.set(test, { attempt: before.attempt, passed: before.passed && passed });
    seen.set(file, tests);
  }
  const byFile = (x: { file: string }, y: { file: string }) => (x.file < y.file ? -1 : x.file > y.file ? 1 : 0);
  const reads = [...seen].map(([file, tests]) => ({ file, passed: [...tests.values()].every((result) => result.passed) }));
  for (const file of notApplicable.keys())
    if (seen.has(file)) throw new Error(`${file} is both read and not applicable: a test that runs a case must not also say the profile cannot take it`);
  const skipped = [...notApplicable].map(([file, reason]) => ({ file, reason })).sort(byFile);
  return { format: 'reads-v1', reads: reads.sort(byFile), ...(skipped.length > 0 && { not_applicable: skipped }) };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const out = process.argv[2];
  if (!out) {
    console.error('usage: tsx scripts/conformance-reads.ts <the CONFORMANCE_READS file>');
    process.exit(2);
  }
  const lines = fs.existsSync(`${out}.lines`) ? fs.readFileSync(`${out}.lines`, 'utf-8') : '';
  const reads = merge(lines);
  if (reads.reads.length === 0) {
    console.error(`no corpus file was read: run the tests with CONFORMANCE_READS=${out} first`);
    process.exit(1);
  }
  fs.writeFileSync(out, `${JSON.stringify(reads, null, 1)}\n`);
  fs.rmSync(`${out}.lines`);
  const failed = reads.reads.filter((r) => !r.passed).length;
  console.log(`${out}: ${reads.reads.length} files read, ${failed} failing, ${reads.not_applicable?.length ?? 0} not applicable`);
}
