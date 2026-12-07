// Pushes with the pre-push hook run first: `npm run push -- [git push options] [<remote> [<refspec>...]]` (CONTRIBUTING, "The hooks").
// `git push` opens its connection to the remote before it runs the hook, so a hook that takes minutes leaves that connection idle, and the
// remote can close it before the push is sent. This runs .githooks/pre-push itself, with the line git would send it for each ref and
// before any connection is open, so every step it passes is remembered for the tree (.git/blazon-hook-cache). It then runs `git push`
// with the same arguments, and the real hook finds those steps passed and answers in seconds. The hook stays the gate and
// `--no-verify` the only way past it: this never passes it, and a push it was given `--no-verify` is handed to git as it is. A hook that
// fails stops it before anything is pushed. A plain `git push` works as before.
// It handles a push of named refs (a branch, a tag, `<src>:<dst>`, the current branch when none is named). `--all`, `--mirror`, `--tags`,
// `--follow-tags`, `--delete` and a glob refspec send refs it cannot list beforehand: it refuses them, and `git push` runs the hook as usual.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ZERO = '0'.repeat(40);
const VALUE_OPTIONS = new Set(['-o', '--push-option', '--repo', '--receive-pack', '--exec']);
const UNSUPPORTED_OPTIONS = new Set(['--all', '--branches', '--mirror', '--tags', '--follow-tags', '--delete', '-d', '--prune']);

class Refusal extends Error {}
const refuse = (message) => {
  throw new Refusal(message);
};

/** Runs git and returns what it printed; a failure is `null`. */
function git(args, cwd) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf-8' });
  return result.status === 0 ? result.stdout.trim() : null;
}

/** Splits the arguments of `git push` into its options, the remote (when named) and the refspecs. */
export function parsePushArguments(argv) {
  const options = [];
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (UNSUPPORTED_OPTIONS.has(arg)) refuse(`${arg} sends refs this cannot list beforehand: run git push, which runs the hook as usual`);
    if (arg.startsWith('-') && arg !== '-') {
      options.push(arg);
      if (VALUE_OPTIONS.has(arg) && i + 1 < argv.length) options.push(argv[++i]);
    } else positional.push(arg);
  }
  return { options, remote: positional[0], refspecs: positional.slice(1) };
}

/** The remote `git push` uses when none is named: the branch's push remote, the repository's push default, the branch's remote, else origin. */
function defaultRemote(cwd, branch) {
  const configured = (key) => git(['config', '--get', key], cwd) || null;
  return (branch && configured(`branch.${branch}.pushRemote`)) || configured('remote.pushDefault') || (branch && configured(`branch.${branch}.remote`)) || 'origin';
}

/** One refspec as the hook is told of it: the local ref and sha, and the ref the remote is to update. A deletion has nothing to test: null. */
function resolveRefspec(refspec, cwd) {
  const body = refspec.startsWith('+') ? refspec.slice(1) : refspec;
  const colon = body.indexOf(':');
  const source = colon < 0 ? body : body.slice(0, colon);
  let destination = colon < 0 ? body : body.slice(colon + 1);
  if (source === '') return null;
  if (source.includes('*') || destination.includes('*'))
    refuse(`${refspec} is a glob refspec, which sends refs this cannot list beforehand: run git push, which runs the hook as usual`);
  const sha = git(['rev-parse', '--verify', '--quiet', source], cwd);
  if (!sha) refuse(`${source} is not a commit or a ref of this repository`);
  const named = git(['rev-parse', '--symbolic-full-name', source], cwd);
  const localRef = named || sha;
  if (destination === 'HEAD' && source === 'HEAD') destination = git(['symbolic-ref', '-q', 'HEAD'], cwd) ?? refuse('HEAD is not on a branch: name the branch to push');
  const remoteRef = destination.startsWith('refs/') ? destination : `${named?.startsWith('refs/tags/') ? 'refs/tags/' : 'refs/heads/'}${destination}`;
  return { localRef, sha, remoteRef };
}

/** The sha the remote holds for a ref, else the zero sha: what git sends the hook as the remote's old value. */
function remoteSha(remote, remoteRef, cwd) {
  const listed = git(['ls-remote', remote, remoteRef], cwd);
  if (listed === null) refuse(`could not read ${remoteRef} from ${remote}`);
  for (const line of listed.split('\n')) {
    const [sha, name] = line.split('\t');
    if (name === remoteRef) return sha;
  }
  return ZERO;
}

/**
 * The hook decides how much to run from the remote's old tip, and reads it from this repository: a tip it does not hold is "not an
 * ancestor", which asks for the whole suite. So a tip this repository lacks, or a branch whose remote-tracking ref is behind, is fetched
 * first, and the hook run here and the one `git push` runs see the same repository.
 */
function fetchWhenBehind(remote, remoteRef, tip, cwd) {
  if (tip === ZERO) return;
  const tracking =
    remoteRef.startsWith('refs/heads/') && git(['config', '--get', `remote.${remote}.url`], cwd) ? `refs/remotes/${remote}/${remoteRef.slice('refs/heads/'.length)}` : null;
  const known = git(['cat-file', '-e', `${tip}^{commit}`], cwd) !== null;
  if (known && (!tracking || git(['rev-parse', '--verify', '--quiet', tracking], cwd) === tip)) return;
  const refspec = tracking ? `+${remoteRef}:${tracking}` : remoteRef;
  const fetched = spawnSync('git', ['fetch', '--no-tags', remote, refspec], { cwd, stdio: 'inherit' });
  if (fetched.status !== 0) refuse(`git fetch ${remote} ${refspec} failed`);
}

/** Where git would find pre-push: core.hooksPath (relative to the top of the worktree, as git reads it), else the hooks folder of the repository. */
function hookPath(cwd) {
  const configured = git(['config', '--get', 'core.hooksPath'], cwd);
  const folder = configured ? path.resolve(cwd, configured.replace(/^~(?=\/|$)/, os.homedir())) : git(['rev-parse', '--git-path', 'hooks'], cwd);
  return folder ? path.resolve(cwd, folder, 'pre-push') : null;
}

/** Runs `git push` after the hook has passed; returns the exit status to end with. */
export function push(argv, cwd = process.cwd()) {
  const top = git(['rev-parse', '--show-toplevel'], cwd) ?? refuse('this is not a git repository');
  const { options, remote: named, refspecs } = parsePushArguments(argv);
  const pushGit = (extra) => spawnSync('git', ['push', ...argv, ...extra], { cwd: top, stdio: 'inherit' }).status ?? 1;
  if (options.includes('--no-verify')) return pushGit([]);

  const branchRef = git(['symbolic-ref', '-q', 'HEAD'], top);
  const remote = named ?? defaultRemote(top, branchRef?.replace(/^refs\/heads\//, ''));
  const url = git(['remote', 'get-url', '--push', remote], top) ?? remote;
  const specs = refspecs.length > 0 ? refspecs : [branchRef ? 'HEAD' : refuse('HEAD is not on a branch: name what to push')];
  const lines = [];
  for (const spec of specs) {
    const resolved = resolveRefspec(spec, top);
    if (!resolved) continue;
    const tip = remoteSha(remote, resolved.remoteRef, top);
    fetchWhenBehind(remote, resolved.remoteRef, tip, top);
    lines.push(`${resolved.localRef} ${resolved.sha} ${resolved.remoteRef} ${tip}`);
  }

  const hook = hookPath(top);
  if (lines.length > 0 && hook && fs.existsSync(hook)) {
    const ran = spawnSync(hook, [remote, url], { cwd: top, input: `${lines.join('\n')}\n`, stdio: ['pipe', 'inherit', 'inherit'] });
    if (ran.status !== 0) {
      console.error('push: the pre-push hook failed, so nothing is pushed');
      return ran.status ?? 1;
    }
  }
  return pushGit([]);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url).pathname)) {
  try {
    process.exit(push(process.argv.slice(2)));
  } catch (error) {
    if (error instanceof Refusal) {
      console.error(`push: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}
