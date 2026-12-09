// US-1201 AC-1: one interface over the three platforms: listPulls, listComments, listReviews (US-1304: listMergedPulls,
// listReleases). GitHub is read through
// `gh api` and GitLab through `glab api`, each with the person's own login; Bitbucket through REST with the username and
// app password the caller passes in (`credentials`). Every call has a 15 s limit, and every failure becomes a
// PlatformError that names the platform and what the person can do, so the rest of the app keeps working.
import { runFixed } from '../exec.js';
import { toolPath } from '../tools.js';
import { t } from '../../shared/i18n.js';
import * as github from './github.js';
import * as gitlab from './gitlab.js';
import * as bitbucket from './bitbucket.js';

export const PLATFORM_TIMEOUT_MS = 15000;
const MODULES = { github, gitlab, bitbucket };
const CLI = { github: 'gh', gitlab: 'glab' };
// A refused login's own text. GitHub's names Settings › Tools (US-0804 FR4.4). Bitbucket has no CLI to log in with: it
// is about the saved app password.
const LOGIN_TEXT = { github: 'not-logged-in-github', bitbucket: 'bad-credentials' };
const BITBUCKET_API = 'https://api.bitbucket.org/2.0/';

/** A failure with a code the views can act on: cli-missing, not-logged-in, no-credentials, timeout, failed, unknown-platform. */
export class PlatformError extends Error {
  constructor(code, platform, cause) {
    const key = code === 'not-logged-in' ? (LOGIN_TEXT[platform?.id] ?? code) : code;
    super(t(`team.errors.${key}`, { platform: platform?.name ?? '–', cli: CLI[platform?.id] ?? '', error: cause?.message ?? '' }));
    this.name = 'PlatformError';
    this.code = code;
    this.platform = platform?.name ?? null;
  }
}

function codeOf(err) {
  if (err.code === 'ENOENT') return 'cli-missing';
  if (err.code === 'no-credentials') return 'no-credentials';
  if (err.killed || err.name === 'TimeoutError' || err.name === 'AbortError') return 'timeout';
  if (err.status === 401 || err.status === 403 || /auth login|not logged in|unauthorized|HTTP 401/i.test(err.message)) return 'not-logged-in';
  return 'failed';
}

/** Bitbucket's REST API with Basic auth; the credentials are read once per call of the interface and never logged. */
function bitbucketApi({ fetch = globalThis.fetch, credentials }) {
  let auth = null;
  return async (endpoint) => {
    auth ??= Promise.resolve(credentials?.()).then((c) => {
      if (!c) throw Object.assign(new Error('no credentials'), { code: 'no-credentials' });
      return `Basic ${Buffer.from(`${c.username}:${c.appPassword}`).toString('base64')}`;
    });
    const res = await fetch(`${BITBUCKET_API}${endpoint}`, {
      headers: { Authorization: await auth, Accept: 'application/json' },
      signal: AbortSignal.timeout(PLATFORM_TIMEOUT_MS)
    });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    return res.json();
  };
}

/** `api(endpoint, args)` for one platform: parsed JSON from its CLI (with `args` as its flags, US-1203) or its REST API. */
function client(platform, deps) {
  if (platform.id === 'bitbucket') return bitbucketApi(deps);
  const host = platform.id === 'gitlab' ? ['--hostname', platform.host] : [];
  return async (endpoint, args = []) =>
    JSON.parse(await runFixed(toolPath(CLI[platform.id]), ['api', ...host, ...args, endpoint], { timeout: PLATFORM_TIMEOUT_MS, exec: deps.exec }));
}

async function run(platform, deps, fn) {
  if (!MODULES[platform?.id]) throw new PlatformError('unknown-platform', platform);
  try {
    return await fn(MODULES[platform.id], client(platform, deps));
  } catch (err) {
    throw new PlatformError(codeOf(err), platform, err);
  }
}

function checkNumber(number) {
  if (!Number.isInteger(number) || number <= 0) throw new Error(t('errors.invalidValue', { what: 'pull request', value: String(number) }));
}

/**
 * US-1201 AC-1: the open pull requests (GitLab: merge requests) of the remote.
 * @param {{id: string, name: string, host: string, path: string}} platform from detectPlatform
 * @param {{exec?: Function, fetch?: Function, credentials?: () => Promise<{username: string, appPassword: string}|null>}} deps
 * @returns {Promise<Array<{number: number, title: string, branch: string|null, author: string|null, url: string|null, files: string[]}>>}
 */
export async function listPulls(platform, deps = {}) {
  return run(platform, deps, (m, api) => m.pulls(api, platform));
}

/**
 * US-1201 AC-1: one pull request's comments as {author, body, time, url}; US-1203: a review-thread comment also has
 * `thread: {id, path, line, resolved}` (`resolved` null where the platform cannot resolve that thread).
 */
export async function listComments(platform, number, deps = {}) {
  checkNumber(number);
  return run(platform, deps, (m, api) => m.comments(api, platform, number));
}

/** US-1201 AC-1: one pull request's reviews as {author, state: 'approved'|'changes'|'commented', time, body, url}. */
export async function listReviews(platform, number, deps = {}) {
  checkNumber(number);
  return run(platform, deps, (m, api) => m.reviews(api, platform, number));
}

/**
 * US-1304 FR5.1, FR5.3: the merged pull requests into the default branch as {number, createdAt, mergedAt, changes|null};
 * US-1509 FR6.3: also {title, branch, url}, the fields matchPull reads.
 */
export async function listMergedPulls(platform, deps = {}) {
  return run(platform, deps, (m, api) => m.merged(api, platform));
}

/**
 * US-0430 FR5.2 (Step 1: one `gh api` per Free flight reload): listMergedPulls asked at most once a minute per remote.
 * A failed ask keeps the last good list (logged); with none yet, it throws as listMergedPulls does, and that failure
 * is given again until the minute is up. ponytail: entries are never dropped, one small list per remote opened.
 */
const MERGED_TTL_MS = 60 * 1000;
const MERGED = new Map();
export async function cachedMergedPulls(platform, deps = {}) {
  const key = `${platform?.id}:${platform?.host}/${platform?.path}`;
  const hit = MERGED.get(key);
  if (hit && Date.now() - hit.at < MERGED_TTL_MS) {
    if (hit.error) throw hit.error;
    return hit.list;
  }
  try {
    const list = await listMergedPulls(platform, deps);
    MERGED.set(key, { at: Date.now(), list });
    return list;
  } catch (err) {
    if (!hit?.list) {
      MERGED.set(key, { at: Date.now(), error: err });
      throw err;
    }
    console.warn(`[platform] merged pull requests: ${err.message}; the list from ${new Date(hit.at).toISOString()} is kept`);
    MERGED.set(key, { at: Date.now(), list: hit.list }); // not asked again for a minute
    return hit.list;
  }
}

/** US-1304 FR3.4: the releases as {tag, prerelease}; GitHub only, the other platforms are `unknown-platform`. */
export async function listReleases(platform, deps = {}) {
  if (!MODULES[platform?.id]?.releases) throw new PlatformError('unknown-platform', platform);
  return run(platform, deps, (m, api) => m.releases(api, platform));
}
