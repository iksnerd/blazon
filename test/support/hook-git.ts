import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from './spawn';

// What the throwaway repositories of hook-commit.ts and hook-push.ts share.

// The hook of the repository being committed may be running these tests with its own BLAZON_HOOK_TEST_ARGS: the throwaway repos get the defaults
const {
  BLAZON_HOOK_TEST_ARGS: _outer,
  BLAZON_HOOK_NO_LOCK: _noLock,
  BLAZON_HOOK_LOCK_WAIT_SECONDS: _wait,
  BLAZON_HOOK_LOCK_POLL_SECONDS: _poll,
  BLAZON_HOOK_LOCK_NOTICE_SECONDS: _notice,
  BLAZON_HOOK_TEST_SLOTS: _slots,
  ...inherited
} = process.env;
/** The environment a throwaway repo's hook runs in: this process's, without the knobs of the hook being run. */
export const hookEnv = inherited;
export const git = (cwd: string, args: string[], env: Record<string, string> = {}) =>
  spawnSync('git', args, {
    cwd,
    encoding: 'utf-8',
    env: { ...inherited, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', ...env },
  });
export const write = (dir: string, files: Record<string, string>) => {
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
};
