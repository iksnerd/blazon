import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { BlazonError, UsageError } from '../../src/cli/errors';
import { folderFirstHint } from '../../src/cli/folder-first';
import { tempDir } from '../support/project';

// folderFirstHint, called directly: a read command failed, and one of its leading arguments is a brand folder typed first.

let brand: string; // has a blazon.json
let tokensOnly: string; // has only a tokens folder
let stray: string; // a folder that is not a brand
beforeAll(() => {
  const root = tempDir('blazon-hint-');
  brand = path.join(root, 'acme');
  tokensOnly = path.join(root, 'acme-tokens');
  stray = path.join(root, 'stuff');
  fs.mkdirSync(brand);
  fs.writeFileSync(path.join(brand, 'blazon.json'), '{}');
  fs.mkdirSync(path.join(tokensOnly, 'tokens'), { recursive: true });
  fs.mkdirSync(stray);
});

const noToken = (message: string) => new UsageError(message, undefined, 'unknown-token');

describe('folderFirstHint', () => {
  it('says the folder goes last, for a group that names a brand folder', () => {
    const hint = folderFirstHint(['list'], ['group', 'dir'], [brand, undefined], new Set(), noToken(`nothing at "${brand}"`));
    expect(hint).toContain(`"${brand}" was read as the group (a token path), not a folder; the folder goes last:`);
    expect(hint).toContain(`blazon list <group> ${brand}`);
    expect(hint).toContain(`blazon list --cwd ${brand}`);
  });

  it('keeps the other words typed, in the same order, in both suggestions', () => {
    const hint = folderFirstHint(['can'], ['fg', 'bg', 'dir'], [brand, 'surface.canvas', undefined], new Set(['fg', 'bg']), noToken(`unknown token "${brand}"`))!;
    expect(hint).toContain(`blazon can surface.canvas ${brand}`);
    expect(hint).toContain(`blazon can surface.canvas --cwd ${brand}`);
  });

  it('asks for the missing word when the command needs it', () => {
    const hint = folderFirstHint(['get'], ['path', 'dir'], [brand, undefined], new Set(['path']), noToken(`unknown token "${brand}"`))!;
    expect(hint).toContain('was read as the path, not a folder');
    expect(hint).toContain(`blazon get <path> --cwd ${brand}`);
  });

  it('quotes a folder name the shell would split', () => {
    const spaced = path.join(path.dirname(brand), 'my brand');
    fs.mkdirSync(spaced);
    fs.writeFileSync(path.join(spaced, 'blazon.json'), '{}');
    const hint = folderFirstHint(['list'], ['group', 'dir'], [spaced, undefined], new Set(), new UsageError('no folder', undefined, 'no-folder'))!;
    expect(hint).toContain(`'${spaced}'`);
  });

  it('also takes a folder that has only a tokens folder', () => {
    expect(folderFirstHint(['list'], ['group', 'dir'], [tokensOnly, undefined], new Set(), new UsageError('x', undefined, 'no-tokens-folder'))).toContain('was read as the group');
  });

  it('stays quiet for a folder that is not a brand', () => {
    expect(folderFirstHint(['list'], ['group', 'dir'], [stray, undefined], new Set(), new UsageError('x', undefined, 'no-folder'))).toBeUndefined();
  });

  it('stays quiet for a word that is no folder at all', () => {
    expect(folderFirstHint(['list'], ['group', 'dir'], ['text', undefined], new Set(), new UsageError('x', undefined, 'no-folder'))).toBeUndefined();
  });

  it('never reads the dir argument itself as the folder typed first', () => {
    expect(folderFirstHint(['list'], ['group', 'dir'], [undefined, brand], new Set(), new UsageError('x', undefined, 'no-folder'))).toBeUndefined();
  });

  it('stays quiet for an error code a folder typed first does not end in', () => {
    expect(folderFirstHint(['list'], ['group', 'dir'], [brand, undefined], new Set(), new UsageError('x', undefined, 'invalid-option-value'))).toBeUndefined();
  });

  it("stays quiet for an error that is not blazon's", () => {
    expect(folderFirstHint(['list'], ['group', 'dir'], [brand, undefined], new Set(), new Error('boom'))).toBeUndefined();
    expect(folderFirstHint(['list'], ['group', 'dir'], [brand, undefined], new Set(), 'text')).toBeUndefined();
  });

  it('for an unknown token, only blames the folder when the message is about that argument', () => {
    expect(folderFirstHint(['get'], ['path', 'dir'], [brand, undefined], new Set(), noToken('unknown token "color.nothing"'))).toBeUndefined();
    expect(folderFirstHint(['get'], ['path', 'dir'], [brand, undefined], new Set(), new BlazonError(`unknown token "${brand}"`, undefined, 'unknown-token'))).toBeDefined();
  });
});
