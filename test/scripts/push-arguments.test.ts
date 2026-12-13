import { describe, it, expect } from 'vitest';
import { parsePushArguments } from '../../scripts/push.mjs';

// scripts/push.mjs runs the pre-push hook before `git push`, so it must split git's arguments the way git does and refuse the forms whose refs
// it cannot list beforehand. The push itself is tested with real repositories in test/hooks/push-wrapper.test.ts.

describe('parsePushArguments', () => {
  it('splits options, the remote and the refspecs', () => {
    expect(parsePushArguments(['-u', 'origin', 'main', 'v1.0.0'])).toEqual({ options: ['-u'], remote: 'origin', refspecs: ['main', 'v1.0.0'] });
  });

  it('names no remote when there is no positional argument', () => {
    expect(parsePushArguments(['--force-with-lease'])).toEqual({ options: ['--force-with-lease'], remote: undefined, refspecs: [] });
  });

  it('keeps the value of an option that takes one out of the positional arguments', () => {
    const parsed = parsePushArguments(['-o', 'ci.skip', '--repo', 'upstream', 'origin', 'main']);
    expect(parsed.options).toEqual(['-o', 'ci.skip', '--repo', 'upstream']);
    expect(parsed.remote).toBe('origin');
    expect(parsed.refspecs).toEqual(['main']);
  });

  it('takes everything after -- as positional, even a dash', () => {
    expect(parsePushArguments(['--', '-odd', 'main'])).toEqual({ options: [], remote: '-odd', refspecs: ['main'] });
  });

  it.each(['--all', '--mirror', '--tags', '--follow-tags', '--delete', '-d', '--prune', '--branches'])('refuses %s, which sends refs it cannot list', (option) => {
    expect(() => parsePushArguments(['origin', option])).toThrow(/cannot list beforehand/);
  });
});
