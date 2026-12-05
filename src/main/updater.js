// Updating the app from a GitHub release (EPIC-04 US-0407, US-0413). The repository is public, so the release is
// read from GitHub's REST API and downloaded from its own URLs with Node's fetch, no token (US-0413 FR1, FR2).
// When that fails, the person's own `gh` CLI is tried once (fixed arguments, execFile without a shell; FR5).
// Only this repository's (APP_REPO, US-0027) release assets are fetched, checked before download (NFR3). Nothing downloaded runs
// except through the platform's installer step. A check never blocks the app (NFR5).
// ponytail: Node's fetch ignores the system proxy; behind one the gh fallback carries the update (Electron net.fetch if it matters).
import { createHash } from 'node:crypto';
import { constants, createReadStream, promises as fsp } from 'node:fs';
import path from 'node:path';
import { defaultExec, runFixed } from './exec.js';
import { UPDATE_DEFAULTS } from './settings.js';
import { toolPath } from './tools.js';
import { APP_REPO } from '../shared/appName.js';
import { t } from '../shared/i18n.js';

export const REPO = APP_REPO;
const DAY_MS = 24 * 60 * 60 * 1000;
const VIEW_TIMEOUT_MS = 20000;
const DOWNLOAD_TIMEOUT_MS = 30 * 60 * 1000;
const INSTALL_TIMEOUT_MS = 10 * 60 * 1000; // pkexec and the admin prompt wait for the person
const NOTES_MAX = 20000;
const VERSION = /^\d+\.\d+\.\d+$/;
const TAG = /^v\d+\.\d+\.\d+$/;
const SUMS = 'SHA256SUMS.txt';
// What .github/workflows/release.yml publishes (electron-builder.yml artifact names).
const ASSETS = {
  darwin: /^THADEUS-\d+\.\d+\.\d+-universal\.dmg$/,
  'linux-x64': /^thadeus_\d+\.\d+\.\d+_amd64\.deb$/
};
const VIEW_ARGS = ['release', 'view', '--repo', REPO, '--json', 'tagName,body,isDraft,isPrerelease,assets'];
const API_LATEST = `https://api.github.com/repos/${REPO}/releases/latest`;
const APP_NAME = 'THADEUS.app';

/** -1, 0 or 1 for two x.y.z versions. */
export function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  return 0;
}

/** The asset for this machine: the universal .dmg on macOS, the amd64 .deb on Linux x64, else null. */
export function pickAsset(platform, arch, assets) {
  const pattern = ASSETS[platform === 'darwin' ? 'darwin' : `${platform}-${arch}`];
  return (pattern && (assets ?? []).find((a) => typeof a?.name === 'string' && pattern.test(a.name))) || null;
}

/** Throws unless the asset is this repository's own release download for `tag`, with a known name (NFR3). */
export function assertOwnAsset(asset, tag) {
  const name = asset?.name;
  const known = typeof name === 'string' && (name === SUMS || Object.values(ASSETS).some((p) => p.test(name)));
  const url = `https://github.com/${REPO}/releases/download/${tag}/${name}`;
  if (!TAG.test(String(tag)) || !known || asset.url !== url) {
    throw new Error(t('update.notOwnAsset', { name: String(name), repo: REPO }));
  }
  return asset;
}

/** Pure: what a `gh release view --json` answer means for this version. */
export function releaseStatus(release, current, skipVersion, { platform, arch } = {}) {
  if (!release || typeof release.tagName !== 'string') return { status: 'unavailable', reason: t('update.badAnswer') };
  if (release.isDraft || release.isPrerelease) return { status: 'none' };
  const version = release.tagName.replace(/^v/, '');
  if (!VERSION.test(version) || !VERSION.test(current)) return { status: 'none' };
  if (compareVersions(version, current) <= 0 || version === skipVersion) return { status: 'none' };
  const asset = pickAsset(platform, arch, release.assets);
  return {
    status: 'available',
    version,
    tag: release.tagName,
    notes: typeof release.body === 'string' ? release.body.slice(0, NOTES_MAX) : '',
    asset: asset ? { name: asset.name, size: asset.size } : null
  };
}

/** US-0413 FR1.1: the REST answer of `releases/latest` in the shape `gh release view --json` gives; null when it is not one. */
export function fromApi(json) {
  if (!json || typeof json.tag_name !== 'string') return null;
  return {
    tagName: json.tag_name,
    body: json.body,
    isDraft: json.draft === true,
    isPrerelease: json.prerelease === true,
    assets: (Array.isArray(json.assets) ? json.assets : []).map((a) => ({ name: a?.name, size: a?.size, url: a?.browser_download_url }))
  };
}

/** US-0413 FR4, FR4.1: the reason for a failed fetch or file write, or null when the error is not one of those. */
function netReason(err) {
  const status = err?.status;
  if (status === 403 || status === 429) return t('update.tryLater');
  if (Number.isInteger(status)) return t('update.httpStatus', { status });
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return t('update.timedOut');
  if (err?.code === 'ENOSPC') return t('update.diskFull');
  if (err?.message === 'fetch failed') return t('update.offline'); // DNS (ENOTFOUND), refused or reset (ECONN*)
  return null;
}

/** One sentence for why the check could not run (NFR5). */
export function unavailableReason(err) {
  const net = netReason(err);
  if (net) return net;
  const msg = String(err?.message ?? err);
  if (err?.code === 'ENOENT') return t('update.ghMissing');
  if (/auth login|not logged|authenticat/i.test(msg)) return t('update.ghLoggedOut');
  if (/rate limit/i.test(msg)) return t('update.rateLimited');
  if (err?.killed || /could not resolve|ENOTFOUND|ECONN|network|timed? ?out|connect/i.test(msg)) return t('update.offline');
  if (/not found|HTTP 404/i.test(msg)) return t('update.noAccess', { repo: REPO });
  return t('update.checkFailed', { error: msg.split('\n')[0] });
}

/** `<sha256>  <name>` lines (sha256sum's format; a `*` or a folder before the name is tolerated) -> hash or null. */
export function checksumFor(sumsText, name) {
  for (const line of String(sumsText).split('\n')) {
    const m = /^([a-f0-9]{64})\s+\*?(.+?)\s*$/i.exec(line.trim());
    if (m && path.basename(m[2]) === name) return m[1].toLowerCase();
  }
  return null;
}

function defaultHashFile(file) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    createReadStream(file)
      .on('error', reject)
      .on('data', (chunk) => hash.update(chunk))
      .on('end', () => resolve(hash.digest('hex')));
  });
}

/** The .app bundle the running executable lives in (…/THADEUS.app/Contents/MacOS/THADEUS). */
export function appBundle(exe) {
  const i = String(exe).indexOf('.app/Contents/');
  if (i === -1) throw new Error(t('update.notABundle'));
  return exe.slice(0, i + 4);
}

const firstLine = (err) =>
  err?.killed
    ? t('errors.timeout')
    : String(err?.message ?? err)
        .trim()
        .split('\n')[0];

/**
 * Why a command failed (US-0034 FR2): execFile's message is "Command failed: <cmd>\n<stderr>", so the reason is the last
 * line the command printed; with no output, its exit code.
 */
function reasonOf(err) {
  if (err?.killed) return t('errors.timeout');
  const all = String(err?.message ?? err)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  // US-0084 FR1.4: dpkg ends a failure with "Errors were encountered while processing:" and the file; the reason is above it.
  const trailer = all.findIndex((l) => /^Errors were encountered while processing/.test(l));
  const lines = trailer > 0 ? all.slice(0, trailer) : all;
  if (lines.length > 1) return lines.at(-1);
  if (/^Command failed/.test(lines[0] ?? '') && typeof err?.code === 'number') return t('update.exitCode', { code: err.code });
  return lines[0] ?? '';
}

// pkexec cannot show a password dialog (US-0034 FR3): not setuid root, no polkit agent, not installed, or exit 127
// ("authorization could not be obtained"). Exit 126 is the person closing the dialog: that is not asked again.
const pkexecCannotAsk = (err) => err?.code === 'ENOENT' || err?.code === 127 || /must be setuid root|No authentication agent/i.test(String(err?.message ?? ''));
// sudo 1.9 and sudo-rs (Ubuntu 25.10 and later) wording for a wrong password.
const WRONG_PASSWORD = /incorrect password|Sorry, try again|no password was provided|Authentication failed|incorrect authentication/i;
// US-0084 root cause: setuid does not work for this process (no_new_privs, or a nosuid mount). pkexec then says "must be
// setuid root" and sudo stops before it reads the password, so no password can help.
const NO_PRIVILEGES = /no new privileges|effective uid is not 0|setuid bit set/i;
const CANCELLED = 126; // pkexec: the person closed the system's password window

/**
 * The updater with its dependencies injected (tests pass fakes; index/ipc use the default instance below).
 * `send(state)` reports download progress to the window.
 */
export function createUpdater({
  exec = defaultExec,
  fetch = globalThis.fetch,
  fs = fsp,
  hashFile = defaultHashFile,
  app,
  getSettings,
  setSettings,
  platform = process.platform,
  arch = process.arch,
  now = Date.now,
  send = () => {},
  pollMs = 500
}) {
  const state = { last: null, release: null, file: null, dir: null };
  let inflight = null;
  // The gh path chosen in Settings wins over the bare name on PATH (US-0410 FR4.2).
  const gh = (args, timeout) => runFixed(toolPath('gh'), args, { timeout, exec });

  /** US-0413 FR1, NFR3: a 2xx answer for `url` within `timeout`, else an error carrying the HTTP status. No token is sent. */
  async function fetchOk(url, timeout, headers) {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeout) });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    return res;
  }

  /** US-0413 FR5: the public step first, then the gh step once. When gh is missing too, the public reason is kept. */
  async function withFallback(what, publicStep, ghStep) {
    try {
      return await publicStep();
    } catch (err) {
      console.warn(`${what} via GitHubs API misslyckades, försöker med gh:`, firstLine(err));
      try {
        return await ghStep();
      } catch (ghErr) {
        throw ghErr?.code === 'ENOENT' ? err : ghErr;
      }
    }
  }

  async function publicRelease() {
    const res = await fetchOk(API_LATEST, VIEW_TIMEOUT_MS, { Accept: 'application/vnd.github+json' });
    const release = fromApi(await res.json());
    if (!release) throw new Error(t('update.badAnswer'));
    return release;
  }

  async function runCheck(force) {
    const settings = await getSettings();
    const updates = settings.updates ?? {};
    if (!force && Number.isFinite(updates.lastCheckMs) && now() - updates.lastCheckMs < DAY_MS) return state.last ?? { status: 'none' };
    let release;
    try {
      release = await withFallback('Uppdateringskontrollen', publicRelease, async () => JSON.parse(await gh(VIEW_ARGS, VIEW_TIMEOUT_MS)));
    } catch (err) {
      console.warn('Uppdateringskontrollen misslyckades:', firstLine(err));
      return { status: 'unavailable', reason: unavailableReason(err) }; // not recorded, so it is tried again later
    }
    await setSettings({ updates: { ...updates, lastCheckMs: now() } }).catch((err) => console.error('Kunde inte spara uppdateringskontrollen:', err));
    const result = releaseStatus(release, app.getVersion(), updates.skipVersion, { platform, arch });
    state.last = result;
    state.release = result.status === 'available' ? release : null;
    return result;
  }

  /** At most once a day unless forced (the menu); never throws. */
  function check({ force = false } = {}) {
    inflight ??= runCheck(force === true)
      .catch((err) => ({ status: 'unavailable', reason: unavailableReason(err) }))
      .finally(() => {
        inflight = null;
      });
    return inflight;
  }

  async function skip(version) {
    if (typeof version !== 'string' || !VERSION.test(version)) throw new Error(t('errors.invalidValue', { what: 'version', value: String(version) }));
    const settings = await getSettings();
    await setSettings({ updates: { ...settings.updates, skipVersion: version } });
    state.last = { status: 'none' };
    state.release = null;
  }

  async function verify(file, sumsFile, name) {
    const expected = checksumFor(await fs.readFile(sumsFile, 'utf8'), name);
    if (!expected) throw new Error(t('update.checksumMissing', { name }));
    if ((await hashFile(file)) !== expected) throw new Error(t('update.checksumMismatch', { name }));
  }

  /** US-0413 FR2, FR2.1, FR4: streams `url` into `file`, reporting bytes against `total`; a failure removes the partial file. */
  async function fetchTo(url, file, total) {
    const res = await fetchOk(url, DOWNLOAD_TIMEOUT_MS);
    const handle = await fs.open(file, 'w');
    let received = 0;
    try {
      for await (const chunk of res.body) {
        await handle.write(chunk);
        received += chunk.length;
        if (total) send({ status: 'downloading', received, total });
      }
      await handle.close();
    } catch (err) {
      await handle.close().catch(() => {});
      await fs.rm(file, { force: true }).catch((e) => console.error('Kunde inte ta bort den halvhämtade filen:', e));
      throw err;
    }
  }

  async function ghDownload(tag, asset, sums, dir, file) {
    const timer = setInterval(() => {
      fs.stat(file).then(
        (s) => send({ status: 'downloading', received: s.size, total: asset.size }),
        () => send({ status: 'downloading', received: 0, total: asset.size })
      );
    }, pollMs);
    try {
      const patterns = [asset.name, ...(sums ? [SUMS] : [])].flatMap((p) => ['--pattern', p]);
      await gh(['release', 'download', tag, '--repo', REPO, ...patterns, '--dir', dir, '--clobber'], DOWNLOAD_TIMEOUT_MS);
    } finally {
      clearInterval(timer);
    }
  }

  /** Downloads this machine's asset of the offered release; a failure comes back as {status: 'error'}. */
  async function download() {
    const release = state.release;
    const asset = release && pickAsset(platform, arch, release.assets);
    if (!asset) return { status: 'error', error: t('update.noPackage') };
    try {
      // Refusals come first and never fall back (US-0413 FR5.1).
      assertOwnAsset(asset, release.tagName);
      const sums = (release.assets ?? []).find((a) => a?.name === SUMS) ?? null;
      if (sums) assertOwnAsset(sums, release.tagName);
      const dir = path.join(app.getPath('userData'), 'updates', release.tagName);
      await fs.mkdir(dir, { recursive: true });
      const file = path.join(dir, asset.name);
      await withFallback(
        'Hämtningen',
        async () => {
          await fetchTo(asset.url, file, asset.size);
          if (sums) await fetchTo(sums.url, path.join(dir, SUMS));
        },
        () => ghDownload(release.tagName, asset, sums, dir, file)
      );
      if (sums) {
        try {
          await verify(file, path.join(dir, SUMS), asset.name);
        } catch (err) {
          await fs.rm(file, { force: true }).catch((e) => console.error('Kunde inte ta bort paketet:', e));
          throw err;
        }
      }
      Object.assign(state, { file, dir });
      return { status: 'downloaded', file, verified: !!sums };
    } catch (err) {
      console.error('Nedladdningen av uppdateringen misslyckades:', firstLine(err));
      return { status: 'error', error: t('update.downloadFailed', { error: netReason(err) ?? firstLine(err) }) };
    }
  }

  /** Runs one install step; a failure names the step and the reason the command printed (US-0034 FR2), with the original on `cause`. */
  async function step(name, file, args, { timeout = INSTALL_TIMEOUT_MS, input } = {}) {
    try {
      return await runFixed(file, args, { timeout, exec, input });
    } catch (err) {
      throw new Error(t('update.stepFailed', { step: name, error: reasonOf(err) }), { cause: err });
    }
  }

  /**
   * Installs the .deb (US-0034). pkexec by full path first; when it cannot ask for the password (not setuid root, no
   * authentication agent, not installed), returns `needs-password` so the notice asks itself, and the next call installs
   * with `sudo -S`, the password on stdin only. Returns null once installed; throws on any other failure.
   */
  /** US-0084: true when the kernel says this process may not gain privileges (NoNewPrivs: 1); unknown counts as false. */
  async function noNewPrivs() {
    const status = await fs.readFile('/proc/self/status', 'utf8').catch(() => '');
    return /^NoNewPrivs:\s*1\s*$/m.test(status);
  }

  async function installLinux(file, password) {
    const manual = `sudo apt install ${file}`;
    if (password == null) {
      try {
        await step('pkexec dpkg', '/usr/bin/pkexec', ['/usr/bin/dpkg', '-i', file]);
        return null;
      } catch (err) {
        if (err.cause?.code === CANCELLED) return { status: 'cancelled', file, manual };
        if (pkexecCannotAsk(err.cause)) {
          if (/must be setuid root/i.test(String(err.cause?.message ?? '')) && (await noNewPrivs())) throw new Error(t('update.noPrivileges'));
          return { status: 'needs-password', file };
        }
        throw err;
      }
    }
    try {
      await step('sudo dpkg', '/usr/bin/sudo', ['-S', '-k', '-p', '', '/usr/bin/dpkg', '-i', file], { input: `${password}\n` });
      return null;
    } catch (err) {
      const said = String(err.cause?.message ?? '');
      if (NO_PRIVILEGES.test(said)) throw new Error(t('update.noPrivileges'));
      if (WRONG_PASSWORD.test(said)) return { status: 'needs-password', wrong: true, file };
      // NFR1.1: a command that echoes its input must not carry the password into the message, the log or the notice.
      throw password ? new Error(err.message.split(password).join('•••')) : err;
    }
  }

  async function installMac(file) {
    const bundle = appBundle(app.getPath('exe'));
    const mnt = path.join(state.dir, 'mnt');
    await fs.mkdir(mnt, { recursive: true });
    await step('hdiutil attach', 'hdiutil', ['attach', '-nobrowse', '-readonly', '-mountpoint', mnt, file]);
    try {
      const src = path.join(mnt, APP_NAME);
      await fs.access(src);
      const writable = await fs.access(path.dirname(bundle), constants.W_OK).then(
        () => true,
        () => false
      );
      if (writable) {
        await step('ditto', 'ditto', [src, bundle]);
        await step('xattr', 'xattr', ['-dr', 'com.apple.quarantine', bundle]);
      } else {
        // The paths travel as argv, never inside the script text, so nothing in them is ever run.
        const script = [
          'on run argv',
          'do shell script "/usr/bin/ditto " & quoted form of item 1 of argv & " " & quoted form of item 2 of argv & " && /usr/bin/xattr -dr com.apple.quarantine " & quoted form of item 2 of argv with administrator privileges',
          'end run'
        ].flatMap((line) => ['-e', line]);
        await step('osascript', 'osascript', [...script, src, bundle]);
      }
    } finally {
      await runFixed('hdiutil', ['detach', mnt], { timeout: 60000, exec }).catch((err) => console.error('hdiutil detach misslyckades:', firstLine(err)));
    }
  }

  /**
   * Installs the downloaded package. Any failed step leaves the running version as it is and returns
   * {status: 'error', error, file}, so the notice can offer to show the file instead.
   */
  async function install({ password } = {}) {
    const file = state.file;
    if (!file) return { status: 'error', error: t('update.notDownloaded'), file: null };
    try {
      if (!app.isPackaged) throw new Error(t('update.notPackaged'));
      if (platform === 'darwin') await installMac(file);
      else if (platform === 'linux') {
        const asks = await installLinux(file, password);
        if (asks) return asks;
      } else throw new Error(t('update.noPackage'));
    } catch (err) {
      console.error('Installationen av uppdateringen misslyckades:', err.message);
      // US-0034 FR3: on Linux the notice also shows the command to install it by hand.
      return platform === 'linux' && app.isPackaged
        ? { status: 'error', error: err.message, file, manual: `sudo apt install ${file}` }
        : { status: 'error', error: err.message, file };
    }
    const settings = await getSettings().catch(() => ({}));
    const cleanup = settings.updates?.deleteAfterInstall ?? UPDATE_DEFAULTS.deleteAfterInstall;
    if (!cleanup) return { status: 'installed', kept: file };
    try {
      await fs.rm(state.dir, { recursive: true, force: true });
      return { status: 'installed', kept: null };
    } catch (err) {
      console.error('Kunde inte ta bort det hämtade paketet:', err.message);
      return { status: 'installed', kept: file };
    }
  }

  function relaunch() {
    app.relaunch();
    app.quit();
  }

  /** The downloaded file to show in Finder or the file manager, or null. */
  const downloadedFile = () => state.file;

  return { check, skip, download, install, relaunch, downloadedFile };
}
