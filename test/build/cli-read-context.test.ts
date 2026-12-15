import { beforeAll, describe, expect, it } from 'vitest';
import { blazon } from '../support/blazon-src';
import { combinationsProject } from '../support/combinations-project';
import { surfaceProject } from '../support/surface-project';

// `can`, `get`, `list` and `contrast` with --context <modifier>=<name>: any context of any resolver modifier, one at a time.

let root: string;
beforeAll(() => {
  root = surfaceProject();
});

const json = (...args: string[]) => JSON.parse(blazon(...args, '--json').stdout);

describe('--context', () => {
  it('can judges a pair in a context of another modifier, and the answer differs from the default tokens', () => {
    const plain = blazon('can', 'color.ink', 'color.paper', root, '--json');
    expect(plain.status, plain.stderr).toBe(0);
    expect(JSON.parse(plain.stdout)).toMatchObject({ allowed: true });
    const landing = blazon('can', 'color.ink', 'color.paper', root, '--context', 'surface=landing', '--json');
    expect(landing.status, landing.stderr).toBe(1);
    const answer = JSON.parse(landing.stdout);
    expect(answer).toMatchObject({ allowed: false, context: 'surface=landing' });
    expect(answer.theme).toBeUndefined();
  }, 120_000);

  it('get reads a token as the context resolves it, and names the default value', () => {
    const { token } = json('get', 'color.paper', root, '--context', 'surface=landing');
    expect(token).toMatchObject({ value: '#1a1a1a', defaultValue: '#ffffff', context: 'surface=landing' });
    expect(token.theme).toBeUndefined();
  }, 120_000);

  it('list resolves the values and names every context of the brand', () => {
    const list = json('list', 'color', root, '--context', 'surface=landing');
    expect(list.context).toBe('surface=landing');
    expect(list.contexts).toEqual(['theme=light', 'theme=dark', 'surface=app', 'surface=landing']);
    expect(list.tokens.find((t: { path: string }) => t.path === 'color.paper')).toMatchObject({ value: '#1a1a1a', defaultValue: '#ffffff' });
  }, 120_000);

  it('contrast measures in the context', () => {
    const plain = json('contrast', 'color.ink', 'color.paper', root);
    const landing = json('contrast', 'color.ink', 'color.paper', root, '--context', 'surface=landing');
    expect(landing.context).toBe('surface=landing');
    expect(landing.ratio).toBeLessThan(plain.ratio);
  }, 120_000);

  it('--theme dark and --context theme=dark give identical output, for every command', () => {
    const asked = (flag: string[]) => [
      blazon('can', 'color.ink', 'color.paper', root, ...flag, '--json').stdout,
      blazon('get', 'color.paper', root, ...flag, '--json').stdout,
      blazon('list', root, ...flag, '--json').stdout,
      blazon('contrast', 'color.ink', 'color.paper', root, ...flag, '--json').stdout,
    ];
    const viaTheme = asked(['--theme', 'dark']);
    expect(viaTheme.every((out) => out.length > 0)).toBe(true);
    expect(asked(['--context', 'theme=dark'])).toEqual(viaTheme);
    expect(JSON.parse(viaTheme[0]!)).toMatchObject({ theme: 'dark', context: 'theme=dark' });
  }, 120_000);
});

describe('--context refusals', () => {
  const refused = (args: string[], message: string | RegExp) => {
    const ran = blazon('can', 'color.ink', 'color.paper', root, ...args);
    expect(ran.status, ran.stderr).toBe(2);
    expect(ran.stderr).toMatch(message);
  };

  it('refuses --theme with --context', () => {
    refused(['--theme', 'dark', '--context', 'surface=landing'], /--theme and --context/);
  }, 120_000);

  it('refuses a combination the brand does not declare', () => {
    refused(['--context', 'surface=landing', '--context', 'theme=dark'], /no combination "surface=landing,theme=dark".*This brand declares none/);
  }, 120_000);

  it('refuses two values for one modifier', () => {
    refused(['--context', 'theme=dark', '--context', 'theme=light'], /names modifier "theme" more than once/);
  }, 120_000);

  it('refuses an unknown modifier and lists the valid pairs', () => {
    refused(['--context', 'locale=ja'], /no resolver "locale" modifier.*"theme=light", "theme=dark", "surface=app", "surface=landing"/);
  }, 120_000);

  it('refuses an unknown context of a known modifier and lists the valid pairs', () => {
    refused(['--context', 'surface=kiosk'], /no context "surface=kiosk".*"surface=app", "surface=landing"/);
  }, 120_000);

  it('refuses a value that is not modifier=name', () => {
    for (const bad of ['landing', 'surface=', '=landing', '=']) refused(['--context', bad], /--context takes modifier=name/);
  }, 120_000);

  it('refuses the same way on get, list and contrast', () => {
    for (const args of [['get', 'color.paper'], ['list'], ['contrast', 'color.ink', 'color.paper']]) {
      const ran = blazon(...args, root, '--context', 'surface=kiosk');
      expect(ran.status, args.join(' ')).toBe(2);
      expect(ran.stderr).toContain('"surface=app", "surface=landing"');
    }
  }, 120_000);
});

describe('--context repeated, one per modifier', () => {
  const combos = combinationsProject();
  const both = ['--context', 'theme=dark', '--context', 'product=mobile'];
  const cta = (token: { value: string; context: string }) => [token.value, token.context];

  it('get resolves the declared combination, not the mobile block alone', () => {
    expect(cta(json('get', 'color.cta', combos, ...both).token)).toEqual(['#66aaff', 'theme=dark,product=mobile']);
    expect(cta(json('get', 'color.cta', combos, '--context', 'product=mobile').token)[0]).toBe('#0055ff');
  }, 120_000);

  it('the order of the flags does not matter', () => {
    expect(json('get', 'color.cta', combos, '--context', 'product=mobile', '--context', 'theme=dark').token.value).toBe('#66aaff');
  }, 120_000);

  it('can, list and contrast take the combination too', () => {
    expect(json('can', 'color.ink', 'color.paper', combos, ...both)).toMatchObject({ allowed: true, context: 'theme=dark,product=mobile' });
    const list = json('list', 'color', combos, ...both);
    expect(list.context).toBe('theme=dark,product=mobile');
    expect(list.tokens.find((t: { path: string }) => t.path === 'color.cta')).toMatchObject({ value: '#66aaff' });
    expect(json('contrast', 'color.ink', 'color.paper', combos, ...both).context).toBe('theme=dark,product=mobile');
  }, 120_000);

  it('refuses a combination the brand did not declare, and says which it has', () => {
    const ran = blazon('get', 'color.cta', combinationsProject({}), ...both);
    expect(ran.status).toBe(2);
    expect(ran.stderr).toMatch(/no combination "theme=dark,product=mobile".*This brand declares none/);
    const other = blazon('get', 'color.cta', combos, '--context', 'theme=dark', '--context', 'product=kiosk');
    expect(other.status).toBe(2);
    expect(other.stderr).toContain('no context "product=kiosk"');
  }, 120_000);
});
