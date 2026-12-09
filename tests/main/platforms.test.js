// US-1201 AC-1: platform detection and the three APIs behind one interface. No network: gh and glab answer through a
// stubbed exec, Bitbucket through a stubbed fetch, both from fixtures shaped as each API documents its replies.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { detectPlatform } from '../../src/main/platforms/detect.js';
import { matchPull } from '../../src/main/teamActivity.js';
import { PLATFORM_TIMEOUT_MS, cachedMergedPulls, listComments, listMergedPulls, listPulls, listReleases, listReviews } from '../../src/main/platforms/index.js';

const fixture = (name) => JSON.parse(readFileSync(path.resolve(__dirname, `../fixtures/platforms/${name}.json`), 'utf8'));

/** Answers `<cli> api [--hostname h] <endpoint>` from a fixture; the login-shell PATH probe gets a fixed PATH. */
function cliExec(cli, answers) {
  const calls = [];
  const exec = async (file, args, opts) => {
    if (file !== cli) return '__AIDLC_DASH_PATH__/usr/bin';
    calls.push({ args, opts });
    const endpoint = args.at(-1);
    if (!(endpoint in answers)) throw Object.assign(new Error(`Command failed: ${cli} api ${endpoint}\nHTTP 404`), { code: 1 });
    return JSON.stringify(answers[endpoint]);
  };
  return { exec, calls };
}

/** A fetch that answers https://api.bitbucket.org/2.0/<endpoint> from a fixture. */
function bitbucketFetch(answers) {
  return vi.fn(async (url, init) => {
    const endpoint = String(url).replace('https://api.bitbucket.org/2.0/', '');
    if (!(endpoint in answers)) return { ok: false, status: 404, json: async () => ({}) };
    expect(init.headers.Authorization).toBe(`Basic ${Buffer.from('thomas:secret-pw').toString('base64')}`);
    return { ok: true, status: 200, json: async () => answers[endpoint] };
  });
}
const credentials = async () => ({ username: 'thomas', appPassword: 'secret-pw' });

// The same pull request on every platform, so the common shape can be compared directly.
const FILES = ['src/main/git.js', 'aidlc/spaces/default/intents/intents.json'];

afterEach(() => vi.unstubAllGlobals());

describe('detectPlatform (US-1201 AC-1)', () => {
  it('knows GitHub, GitLab and Bitbucket from https and ssh addresses', () => {
    expect(detectPlatform('https://github.com/tochman/ai-dlc-thadeus.git')).toEqual({
      id: 'github',
      name: 'GitHub',
      host: 'github.com',
      path: 'tochman/ai-dlc-thadeus'
    });
    expect(detectPlatform('git@github.com:tochman/ai-dlc-thadeus.git')).toMatchObject({ id: 'github', path: 'tochman/ai-dlc-thadeus' });
    expect(detectPlatform('https://gitlab.com/team/apps/dash')).toMatchObject({ id: 'gitlab', host: 'gitlab.com', path: 'team/apps/dash' });
    expect(detectPlatform('git@gitlab.com:team/dash.git')).toMatchObject({ id: 'gitlab', path: 'team/dash' });
    expect(detectPlatform('https://thomas@bitbucket.org/team/dash.git')).toEqual({
      id: 'bitbucket',
      name: 'Bitbucket',
      host: 'bitbucket.org',
      path: 'team/dash'
    });
    expect(detectPlatform('git@bitbucket.org:team/dash.git')).toMatchObject({ id: 'bitbucket', path: 'team/dash' });
  });

  it('knows a self-hosted GitLab by "gitlab" in the host name, and nothing else', () => {
    expect(detectPlatform('ssh://git@gitlab.example.com:2222/team/apps/dash.git')).toEqual({
      id: 'gitlab',
      name: 'GitLab',
      host: 'gitlab.example.com',
      path: 'team/apps/dash'
    });
    expect(detectPlatform('https://code.example.com/team/dash.git')).toBeNull();
    expect(detectPlatform('/Users/me/repos/dash.git')).toBeNull();
    expect(detectPlatform('https://github.com/only-owner')).toBeNull();
    expect(detectPlatform('https://github.com/owner/repo;rm -rf')).toBeNull();
    expect(detectPlatform(null)).toBeNull();
  });
});

describe('listPulls, listComments, listReviews (US-1201 AC-1)', () => {
  it('reads GitHub through gh api into the common shape, with the 15 s limit', async () => {
    const { exec, calls } = cliExec('gh', fixture('github'));
    const github = detectPlatform('git@github.com:tochman/ai-dlc-thadeus.git');
    const [pull] = await listPulls(github, { exec });
    expect(pull).toEqual({
      number: 58,
      title: "feat(US-0209): an intent's cost counts every machine",
      branch: 'feat/US-0209',
      author: 'tochman',
      url: 'https://github.com/tochman/ai-dlc-thadeus/pull/58',
      files: FILES
    });
    expect(await listComments(github, 58, { exec })).toEqual([
      {
        author: 'anna',
        body: 'Looks good, one question on the snapshot.',
        time: '2026-11-15T11:00:00Z',
        url: 'https://github.com/tochman/ai-dlc-thadeus/pull/58#issuecomment-1'
      },
      {
        author: 'bo',
        body: 'Why fetch here?',
        time: '2026-11-15T11:30:00Z',
        url: 'https://github.com/tochman/ai-dlc-thadeus/pull/58#discussion_r3',
        thread: { id: 'PRRT_1', path: 'src/main/git.js', line: 14, resolved: false } // US-1203: review threads by GraphQL
      }
    ]);
    const graphql = calls.find((c) => c.args.at(-1) === 'graphql').args;
    expect(graphql).toEqual(expect.arrayContaining(['-f', 'owner=tochman', '-f', 'name=ai-dlc-thadeus', '-F', 'n=58']));
    expect(await listReviews(github, 58, { exec })).toEqual([
      {
        author: 'anna',
        state: 'approved',
        time: '2026-11-15T12:00:00Z',
        body: '',
        url: 'https://github.com/tochman/ai-dlc-thadeus/pull/58#pullrequestreview-2'
      }
    ]);
    expect(calls.every((c) => c.args[0] === 'api' && c.opts.timeout === PLATFORM_TIMEOUT_MS && c.opts.shell === undefined)).toBe(true);
    expect(PLATFORM_TIMEOUT_MS).toBe(15000);
  });

  it('reads GitLab through glab api on its own host into the same shape, leaving system notes out', async () => {
    const { exec, calls } = cliExec('glab', fixture('gitlab'));
    const gitlab = detectPlatform('https://gitlab.example.com/team/apps/dash.git');
    const [pull] = await listPulls(gitlab, { exec });
    expect(pull).toEqual({
      number: 12,
      title: 'US-0209 cost on every machine',
      branch: 'feat/US-0209',
      author: 'tochman',
      url: 'https://gitlab.example.com/team/apps/dash/-/merge_requests/12',
      files: FILES
    });
    expect(await listComments(gitlab, 12, { exec })).toEqual([
      { author: 'anna', body: 'Looks good, one question on the snapshot.', time: '2026-11-15T11:00:00Z', url: null },
      // US-1203: a diff discussion is a thread with its file, line and resolved state
      {
        author: 'bo',
        body: 'Why fetch here?',
        time: '2026-11-15T11:30:00Z',
        url: null,
        thread: { id: 'd2', path: 'src/main/git.js', line: 14, resolved: true }
      }
    ]);
    expect(await listReviews(gitlab, 12, { exec })).toEqual([{ author: 'anna', state: 'approved', time: '2026-11-15T12:00:00Z', body: '', url: null }]);
    expect(calls[0].args.slice(0, 3)).toEqual(['api', '--hostname', 'gitlab.example.com']);
  });

  it('reads Bitbucket through REST with Basic auth into the same shape', async () => {
    const fetch = bitbucketFetch(fixture('bitbucket'));
    const bitbucket = detectPlatform('git@bitbucket.org:team/dash.git');
    const deps = { fetch, credentials };
    const [pull] = await listPulls(bitbucket, deps);
    expect(pull).toEqual({
      number: 7,
      title: 'US-0209 cost on every machine',
      branch: 'feat/US-0209',
      author: 'Thomas Ochman',
      url: 'https://bitbucket.org/team/dash/pull-requests/7',
      files: FILES
    });
    expect(await listComments(bitbucket, 7, deps)).toEqual([
      {
        author: 'Anna',
        body: 'Looks good, one question on the snapshot.',
        time: '2026-11-15T11:00:00+00:00',
        url: 'https://bitbucket.org/team/dash/pull-requests/7/_/diff#comment-1'
      },
      // US-1203: inline comments are a thread under their first comment, with its file and line
      ...[
        ['Bo', 'Why fetch here?', '2026-11-15T11:30:00+00:00', 2],
        ['Thomas Ochman', 'To spare a round trip.', '2026-11-15T11:40:00+00:00', 3]
      ].map(([author, body, time, id]) => ({
        author,
        body,
        time,
        url: `https://bitbucket.org/team/dash/pull-requests/7/_/diff#comment-${id}`,
        thread: { id: 2, path: 'src/main/git.js', line: 14, resolved: false }
      }))
    ]);
    expect(await listReviews(bitbucket, 7, deps)).toEqual([{ author: 'Anna', state: 'approved', time: '2026-11-15T12:00:00+00:00', body: '', url: null }]);
    expect(fetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it('names the platform and what went wrong: a missing CLI, a missing login, a timeout, missing credentials', async () => {
    const github = detectPlatform('https://github.com/tochman/ai-dlc-thadeus');
    const failing = (err) => async (file) => {
      if (file !== 'gh') return '__AIDLC_DASH_PATH__/usr/bin';
      throw err;
    };
    await expect(listPulls(github, { exec: failing(Object.assign(new Error('spawn gh ENOENT'), { code: 'ENOENT' })) })).rejects.toMatchObject({
      name: 'PlatformError',
      code: 'cli-missing',
      platform: 'GitHub'
    });
    await expect(
      listPulls(github, { exec: failing(new Error('Command failed: gh api\nTo get started with GitHub CLI, please run:  gh auth login')) })
    ).rejects.toMatchObject({
      code: 'not-logged-in'
    });
    await expect(listPulls(github, { exec: failing(Object.assign(new Error('Command failed'), { killed: true, signal: 'SIGTERM' })) })).rejects.toMatchObject({
      code: 'timeout',
      platform: 'GitHub'
    });
    const bitbucket = detectPlatform('git@bitbucket.org:team/dash.git');
    await expect(listPulls(bitbucket, { fetch: vi.fn(), credentials: async () => null })).rejects.toMatchObject({
      code: 'no-credentials',
      platform: 'Bitbucket'
    });
    const timeout = vi.fn(async () => {
      throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
    });
    await expect(listPulls(bitbucket, { fetch: timeout, credentials })).rejects.toMatchObject({ code: 'timeout' });
    const denied = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) }));
    await expect(listPulls(bitbucket, { fetch: denied, credentials })).rejects.toMatchObject({ code: 'not-logged-in' });
  });

  it("a missing login names Settings › Tools for GitHub only; GitLab's and Bitbucket's texts do not change (US-0804 FR4.4)", async () => {
    const loggedOut = async (file) => {
      if (file !== 'gh' && file !== 'glab') return '__AIDLC_DASH_PATH__/usr/bin';
      throw new Error(`To get started, please run: ${file} auth login`);
    };
    const message = (platform, deps) => listPulls(platform, deps).catch((err) => `${err.code}: ${err.message}`);
    expect(await message(detectPlatform('https://github.com/tochman/ai-dlc-thadeus'), { exec: loggedOut })).toBe(
      'not-logged-in: GitHub kan inte läsas: du är inte inloggad. Kör gh auth login i shell-fliken, eller logga in från Inställningar › Verktyg.'
    );
    expect(await message(detectPlatform('https://gitlab.com/team/dash.git'), { exec: loggedOut })).toBe(
      'not-logged-in: GitLab kan inte läsas: du är inte inloggad. Kör glab auth login i shell-fliken.'
    );
    const denied = async () => ({ ok: false, status: 401, json: async () => ({}) });
    const credentials = async () => ({ username: 'dana', appPassword: 'x' });
    expect(await message(detectPlatform('git@bitbucket.org:team/dash.git'), { fetch: denied, credentials })).toBe(
      'not-logged-in: Bitbucket nekade användarnamnet eller app-lösenordet. Ändra dem i Inställningar › Verktyg.'
    );
  });

  it('refuses a pull request number that is not a positive whole number before anything runs', async () => {
    const { exec, calls } = cliExec('gh', fixture('github'));
    const github = detectPlatform('https://github.com/tochman/ai-dlc-thadeus');
    await expect(listComments(github, '58;rm', { exec })).rejects.toThrow();
    await expect(listReviews(github, -1, { exec })).rejects.toThrow();
    await expect(listPulls(null, { exec })).rejects.toMatchObject({ code: 'unknown-platform' });
    expect(calls).toHaveLength(0);
  });
});

describe('cachedMergedPulls (US-0430 FR5.2)', () => {
  afterEach(() => vi.useRealTimers());
  const github = detectPlatform('git@github.com:perf/cache.git');
  const answer = (number) => ({
    graphql: {
      data: {
        repository: {
          defaultBranchRef: { name: 'main' },
          pullRequests: {
            nodes: [{ number, title: 't', headRefName: 'b', url: 'u', createdAt: 'c', mergedAt: 'm', baseRefName: 'main', reviews: { totalCount: 0 } }]
          }
        }
      }
    }
  });

  it('asks the platform once a minute per remote, and keeps the last good list on a failure', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-08T10:00:00Z'), toFake: ['Date'] });
    const first = cliExec('gh', answer(1));
    expect((await cachedMergedPulls(github, { exec: first.exec })).map((p) => p.number)).toEqual([1]);
    expect((await cachedMergedPulls(github, { exec: first.exec })).map((p) => p.number)).toEqual([1]);
    expect(first.calls).toHaveLength(1);
    vi.setSystemTime(new Date('2026-12-08T10:01:01Z'));
    const second = cliExec('gh', answer(2));
    expect((await cachedMergedPulls(github, { exec: second.exec })).map((p) => p.number)).toEqual([2]);
    vi.setSystemTime(new Date('2026-12-08T10:02:02Z'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const failing = cliExec('gh', {});
    expect((await cachedMergedPulls(github, { exec: failing.exec })).map((p) => p.number)).toEqual([2]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('throws on a failure when there is no earlier list, and does not ask again within the minute', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-08T11:00:00Z'), toFake: ['Date'] });
    const other = detectPlatform('git@github.com:perf/none.git');
    const failing = cliExec('gh', {});
    await expect(cachedMergedPulls(other, { exec: failing.exec })).rejects.toThrow();
    await expect(cachedMergedPulls(other, { exec: failing.exec })).rejects.toThrow();
    expect(failing.calls).toHaveLength(1);
    vi.setSystemTime(new Date('2026-12-08T11:01:01Z'));
    const ok = cliExec('gh', answer(3));
    expect((await cachedMergedPulls(other, { exec: ok.exec })).map((p) => p.number)).toEqual([3]);
  });
});

describe('listMergedPulls and listReleases (US-1304 FR3.4, FR5.1, FR5.3)', () => {
  it("reads GitHub's merged pull requests into the default branch in one GraphQL call, with the changes asked for", async () => {
    const { exec, calls } = cliExec('gh', {
      graphql: {
        data: {
          repository: {
            defaultBranchRef: { name: 'main' },
            pullRequests: {
              nodes: [
                {
                  number: 58,
                  title: 'feat(US-1509): free flight',
                  headRefName: 'feat/US-1509',
                  url: 'https://github.com/tochman/ai-dlc-thadeus/pull/58',
                  createdAt: '2026-11-14T10:00:00Z',
                  mergedAt: '2026-11-15T12:00:00Z',
                  baseRefName: 'main',
                  reviews: { totalCount: 2 }
                },
                { number: 57, createdAt: '2026-11-13T10:00:00Z', mergedAt: '2026-11-13T12:00:00Z', baseRefName: 'release', reviews: { totalCount: 0 } }
              ]
            }
          }
        }
      }
    });
    const github = detectPlatform('git@github.com:tochman/ai-dlc-thadeus.git');
    expect(await listMergedPulls(github, { exec })).toEqual([
      {
        number: 58,
        title: 'feat(US-1509): free flight',
        branch: 'feat/US-1509',
        url: 'https://github.com/tochman/ai-dlc-thadeus/pull/58',
        createdAt: '2026-11-14T10:00:00Z',
        mergedAt: '2026-11-15T12:00:00Z',
        changes: 2
      }
    ]);
    expect(calls).toHaveLength(1);
    expect(calls[0].args).toEqual(expect.arrayContaining(['-f', 'owner=tochman', '-f', 'name=ai-dlc-thadeus']));
    expect(calls[0].opts.timeout).toBe(PLATFORM_TIMEOUT_MS);
  });

  it("reads GitLab's and Bitbucket's merged pull requests into the default branch, with review rounds unknown", async () => {
    const { exec } = cliExec('glab', {
      'projects/team%2Fdash': { default_branch: 'main' },
      'projects/team%2Fdash/merge_requests?state=merged&target_branch=main&per_page=50': [
        {
          iid: 12,
          title: 'US-12 fix',
          source_branch: 'fix/US-12',
          web_url: 'https://gitlab.com/team/dash/-/merge_requests/12',
          created_at: '2026-11-14T10:00:00Z',
          merged_at: '2026-11-15T12:00:00Z'
        }
      ]
    });
    expect(await listMergedPulls(detectPlatform('https://gitlab.com/team/dash.git'), { exec })).toEqual([
      {
        number: 12,
        title: 'US-12 fix',
        branch: 'fix/US-12',
        url: 'https://gitlab.com/team/dash/-/merge_requests/12',
        createdAt: '2026-11-14T10:00:00Z',
        mergedAt: '2026-11-15T12:00:00Z',
        changes: null
      }
    ]);
    const fetch = bitbucketFetch({
      'repositories/team/dash': { mainbranch: { name: 'main' } },
      'repositories/team/dash/pullrequests?state=MERGED&pagelen=50': {
        values: [
          {
            id: 7,
            title: 'US-7 fix',
            source: { branch: { name: 'fix/US-7' } },
            links: { html: { href: 'https://bitbucket.org/team/dash/pull-requests/7' } },
            created_on: '2026-11-14T10:00:00+00:00',
            updated_on: '2026-11-15T12:00:00+00:00',
            destination: { branch: { name: 'main' } }
          },
          { id: 8, created_on: '2026-11-14T10:00:00+00:00', updated_on: '2026-11-15T12:00:00+00:00', destination: { branch: { name: 'feat/x' } } }
        ]
      }
    });
    expect(await listMergedPulls(detectPlatform('git@bitbucket.org:team/dash.git'), { fetch, credentials })).toEqual([
      {
        number: 7,
        title: 'US-7 fix',
        branch: 'fix/US-7',
        url: 'https://bitbucket.org/team/dash/pull-requests/7',
        createdAt: '2026-11-14T10:00:00+00:00',
        mergedAt: '2026-11-15T12:00:00+00:00',
        changes: null
      }
    ]);
  });

  it('US-1509 FR6.3: a commit naming its story finds its merged pull request and url, from the same one call', async () => {
    const { exec, calls } = cliExec('gh', {
      graphql: {
        data: {
          repository: {
            defaultBranchRef: { name: 'main' },
            pullRequests: {
              nodes: [{ number: 9, title: 'Free flight', headRefName: 'feat/US-1509', url: 'https://github.com/o/r/pull/9', baseRefName: 'main' }]
            }
          }
        }
      }
    });
    const pulls = await listMergedPulls(detectPlatform('git@github.com:o/r.git'), { exec });
    expect(matchPull(pulls, 'feat(US-1509): rebuild the list'.match(/US-\d+/gi))?.url).toBe('https://github.com/o/r/pull/9');
    expect(calls).toHaveLength(1); // NFR4: no extra platform call per reload
  });

  it("reads GitHub's releases with their prerelease mark", async () => {
    const { exec } = cliExec('gh', {
      'repos/tochman/ai-dlc-thadeus/releases?per_page=50': [
        { tag_name: 'v0.3.0', prerelease: false },
        { tag_name: 'v0.2.15', prerelease: true }
      ]
    });
    expect(await listReleases(detectPlatform('https://github.com/tochman/ai-dlc-thadeus'), { exec })).toEqual([
      { tag: 'v0.3.0', prerelease: false },
      { tag: 'v0.2.15', prerelease: true }
    ]);
  });

  it('has no release list for GitLab, Bitbucket or plain git, and asks nothing of them', async () => {
    const { exec, calls } = cliExec('glab', {});
    await expect(listReleases(detectPlatform('https://gitlab.com/team/dash.git'), { exec })).rejects.toMatchObject({
      code: 'unknown-platform',
      platform: 'GitLab'
    });
    const fetch = vi.fn();
    await expect(listReleases(detectPlatform('git@bitbucket.org:team/dash.git'), { fetch, credentials })).rejects.toMatchObject({ code: 'unknown-platform' });
    await expect(listReleases(null, { exec })).rejects.toMatchObject({ code: 'unknown-platform' });
    await expect(listMergedPulls(null, { exec })).rejects.toMatchObject({ code: 'unknown-platform' });
    expect(calls).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
  });
});
