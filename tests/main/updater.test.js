import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ app: { getPath: () => '/unused' } }));
const { assertOwnAsset, checksumFor, createUpdater, pickAsset, releaseStatus } = await import('../../src/main/updater.js');
const { setToolPaths } = await import('../../src/main/tools.js');
const { t } = await import('../../src/shared/i18n.js');

const API = 'https://api.github.com/repos/tochman/ai-dlc-thadeus/releases/latest';
const apiAsset = (tag, name, size = 100) => ({
  name,
  size,
  browser_download_url: `https://github.com/tochman/ai-dlc-thadeus/releases/download/${tag}/${name}`
});
// Shaped like GET https://api.github.com/repos/tochman/ai-dlc-thadeus/releases/latest (US-0413, 2026-11-15).
const apiRelease = (tag, extra = {}) => ({
  tag_name: tag,
  body: '## What changed\n- **Updates** from GitHub',
  draft: false,
  prerelease: false,
  assets: [apiAsset(tag, `THADEUS-${tag.slice(1)}-universal.dmg`), apiAsset(tag, `thadeus_${tag.slice(1)}_amd64.deb`)],
  ...extra
});
const offline = () => Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
const json = (data, status = 200) => ({ ok: status < 300, status, json: async () => data });
/** A 200 answer whose body streams `chunks`; an Error among them makes the stream fail there. */
const bytes = (...chunks) => ({
  ok: true,
  status: 200,
  body: new ReadableStream({
    start(c) {
      for (const x of chunks) {
        if (x instanceof Error) return c.error(x);
        c.enqueue(new TextEncoder().encode(x));
      }
      c.close();
    }
  })
});

/** A fake fetch that records calls; `routes[url]` is an answer, an Error or a function; any other URL fails as offline. */
function fakeFetch(routes = {}) {
  const calls = [];
  const fetch = vi.fn(async (url, opts) => {
    calls.push([url, opts]);
    const r = typeof routes[url] === 'function' ? routes[url]() : routes[url];
    if (r === undefined) throw offline();
    if (r instanceof Error) throw r;
    return r;
  });
  return { fetch, calls };
}

const asset = (tag, name, size = 100) => ({ name, size, url: `https://github.com/tochman/ai-dlc-thadeus/releases/download/${tag}/${name}` });
// Shaped like `gh release view --repo tochman/ai-dlc-thadeus --json tagName,body,isDraft,isPrerelease,assets` (2026-11-14).
const release = (tag, extra = {}) => ({
  tagName: tag,
  body: '## What changed\n- **Updates** from GitHub',
  isDraft: false,
  isPrerelease: false,
  assets: [asset(tag, `THADEUS-${tag.slice(1)}-universal.dmg`), asset(tag, `thadeus_${tag.slice(1)}_amd64.deb`)],
  ...extra
});
const SHA = 'a'.repeat(64);

/** A fake gh/hdiutil/… that records calls; `answers[file]` is a string, an Error, or a function of args. */
function fakeExec(answers = {}) {
  const calls = [];
  const exec = vi.fn(async (file, args) => {
    if (args[0] === '-l') return '__AIDLC_DASH_PATH__/usr/bin';
    calls.push([file, ...args]);
    const a = typeof answers[file] === 'function' ? answers[file](args) : (answers[file] ?? '');
    if (a instanceof Error) throw a;
    return a;
  });
  return { exec, calls };
}

/** An in-memory fs with just what the updater uses. */
function fakeFs(files = {}, writeError = null) {
  return {
    files,
    open: vi.fn(async (p) => {
      files[p] = '';
      return {
        write: async (chunk) => {
          if (writeError) throw writeError;
          files[p] += Buffer.from(chunk).toString();
        },
        close: async () => {}
      };
    }),
    mkdir: vi.fn(async () => {}),
    stat: vi.fn(async (p) => ({ size: files[p]?.length ?? 0 })),
    readFile: vi.fn(async (p) => {
      if (!(p in files)) throw Object.assign(new Error(`ENOENT ${p}`), { code: 'ENOENT' });
      return files[p];
    }),
    rm: vi.fn(async (p) => {
      for (const k of Object.keys(files)) if (k === p || k.startsWith(`${p}/`)) delete files[k];
    }),
    access: vi.fn(async () => {})
  };
}

// Without `routes` every fetch fails as offline, so the older tests run the gh fallback (US-0413 FR5).
function setup({ answers, files, routes, writeError, settings = {}, platform = 'darwin', arch = 'arm64', hash = SHA, packaged = true } = {}) {
  const { exec, calls } = fakeExec(answers);
  const { fetch, calls: fetches } = fakeFetch(routes);
  const fs = fakeFs(files, writeError);
  const sent = [];
  let saved = { ...settings };
  const app = {
    getVersion: () => '0.2.3',
    getPath: (k) => (k === 'userData' ? '/ud' : '/Applications/THADEUS.app/Contents/MacOS/THADEUS'),
    isPackaged: packaged,
    relaunch: vi.fn(),
    quit: vi.fn()
  };
  const updater = createUpdater({
    exec,
    fetch,
    fs,
    send: (s) => sent.push(s),
    hashFile: async () => hash,
    app,
    getSettings: async () => saved,
    setSettings: async (partial) => (saved = { ...saved, ...partial }),
    platform,
    arch,
    now: () => 1_000_000_000_000,
    pollMs: 5
  });
  return { updater, calls, exec, fetches, fs, app, sent, saved: () => saved };
}

describe('update check (EPIC-04 US-0407)', () => {
  it('a newer stable tag is available; a draft, a pre-release, a skipped version and an equal one are not', () => {
    const opts = { platform: 'darwin', arch: 'arm64' };
    expect(releaseStatus(release('v0.2.4'), '0.2.3', undefined, opts)).toMatchObject({
      status: 'available',
      version: '0.2.4',
      asset: { name: 'THADEUS-0.2.4-universal.dmg' }
    });
    expect(releaseStatus(release('v0.2.4', { isDraft: true }), '0.2.3', undefined, opts).status).toBe('none');
    expect(releaseStatus(release('v0.2.4', { isPrerelease: true }), '0.2.3', undefined, opts).status).toBe('none');
    expect(releaseStatus(release('v0.2.4'), '0.2.3', '0.2.4', opts).status).toBe('none');
    expect(releaseStatus(release('v0.2.3'), '0.2.3', undefined, opts).status).toBe('none');
    expect(releaseStatus(release('v0.10.0'), '0.9.9', undefined, opts).status).toBe('available'); // semver, not string order
  });

  it('runs gh release view for this repository at most once a day unless forced, and saves the check time', async () => {
    const { updater, calls, saved } = setup({ answers: { gh: JSON.stringify(release('v0.2.4')) } });
    expect((await updater.check()).status).toBe('available');
    expect(calls[0]).toEqual(['gh', 'release', 'view', '--repo', 'tochman/ai-dlc-thadeus', '--json', 'tagName,body,isDraft,isPrerelease,assets']);
    expect(saved().updates.lastCheckMs).toBe(1_000_000_000_000);
    expect((await updater.check()).status).toBe('available'); // within the day: the last answer, no new call
    expect(calls).toHaveLength(1);
    await updater.check({ force: true });
    expect(calls).toHaveLength(2);
  });

  it('runs the gh path chosen in Settings, for the check and the download (US-0410 FR4.2)', async () => {
    const GH = '/opt/homebrew/bin/gh';
    setToolPaths({ gh: GH });
    try {
      const { updater, calls } = setup({ answers: { [GH]: JSON.stringify(release('v0.2.4')) } });
      expect((await updater.check()).status).toBe('available');
      expect(calls[0][0]).toBe(GH);
      await updater.download();
      expect(calls.some(([file, ...args]) => file === GH && args[0] === 'release' && args[1] === 'download')).toBe(true);
      expect(calls.some(([file]) => file === 'gh')).toBe(false);
    } finally {
      setToolPaths({});
    }
  });

  it('a missing, logged-out or offline gh gives unavailable in one sentence and never throws (NFR5)', async () => {
    const cases = [
      [Object.assign(new Error('spawn gh ENOENT'), { code: 'ENOENT' }), /.+/], // the public reason, see US-0413 FR5
      [new Error('To get started with GitHub CLI, please run:  gh auth login'), /gh auth login.*Inställningar › Verktyg/], // US-0804 FR4.4
      [new Error('error connecting to api.github.com'), /.+/],
      [new Error('API rate limit exceeded'), /.+/]
    ];
    for (const [err, pattern] of cases) {
      const { updater, saved } = setup({ answers: { gh: err } });
      const res = await updater.check({ force: true });
      expect(res.status).toBe('unavailable');
      expect(res.reason).toMatch(pattern);
      expect(res.reason.split(/[.!?]\s/).length).toBe(1); // one sentence
      expect(saved().updates?.lastCheckMs).toBeUndefined(); // tried again later
    }
    const garbled = setup({ answers: { gh: 'not json' } });
    expect((await garbled.updater.check({ force: true })).status).toBe('unavailable');
  });

  it('picks the .dmg on darwin and the .deb on linux/x64, and nothing on linux/arm64', () => {
    const { assets } = release('v0.2.4');
    expect(pickAsset('darwin', 'x64', assets).name).toBe('THADEUS-0.2.4-universal.dmg');
    expect(pickAsset('darwin', 'arm64', assets).name).toBe('THADEUS-0.2.4-universal.dmg');
    expect(pickAsset('linux', 'x64', assets).name).toBe('thadeus_0.2.4_amd64.deb');
    expect(pickAsset('linux', 'arm64', assets)).toBeNull();
    expect(pickAsset('win32', 'x64', assets)).toBeNull();
  });

  it('assertOwnAsset refuses another repository, another tag and an unknown name (NFR3)', () => {
    const own = asset('v0.2.4', 'THADEUS-0.2.4-universal.dmg');
    expect(assertOwnAsset(own, 'v0.2.4')).toBe(own);
    expect(() => assertOwnAsset({ ...own, url: own.url.replace('tochman/ai-dlc-thadeus', 'evil/aidlc-dash') }, 'v0.2.4')).toThrow(/tochman\/ai-dlc-thadeus/);
    expect(() => assertOwnAsset(own, 'v0.2.5')).toThrow();
    expect(() => assertOwnAsset(asset('v0.2.4', 'install.sh'), 'v0.2.4')).toThrow();
    expect(() => assertOwnAsset({ ...own, url: `http://github.com/tochman/ai-dlc-thadeus/releases/download/v0.2.4/${own.name}` }, 'v0.2.4')).toThrow();
  });
});

describe('download and install', () => {
  const TAG = 'v0.2.4';
  const DMG = 'THADEUS-0.2.4-universal.dmg';
  const DIR = `/ud/updates/${TAG}`;
  const withSums = release(TAG, { assets: [...release(TAG).assets, asset(TAG, 'SHA256SUMS.txt')] });

  it('a checksum mismatch stops before install and removes the file', async () => {
    const files = { [`${DIR}/SHA256SUMS.txt`]: `${'b'.repeat(64)}  ${DMG}\n`, [`${DIR}/${DMG}`]: 'dmg-bytes' };
    const { updater, calls, fs } = setup({ answers: { gh: JSON.stringify(withSums) }, files });
    await updater.check({ force: true });
    const res = await updater.download();
    expect(res.status).toBe('error');
    expect(res.error).toMatch(/SHA256|kontrollsumma|checksum/i);
    expect(calls.find((c) => c[0] === 'gh' && c[1] === 'release' && c[2] === 'download')).toEqual([
      'gh',
      'release',
      'download',
      TAG,
      '--repo',
      'tochman/ai-dlc-thadeus',
      '--pattern',
      DMG,
      '--pattern',
      'SHA256SUMS.txt',
      '--dir',
      DIR,
      '--clobber'
    ]);
    expect(fs.files[`${DIR}/${DMG}`]).toBeUndefined();
    expect((await updater.install()).status).toBe('error'); // nothing downloaded: nothing installed
    expect(calls.some((c) => c[0] === 'hdiutil' || c[0] === 'ditto')).toBe(false);
  });

  it('verifies a matching checksum, installs on macOS with hdiutil, ditto and xattr, and cleans up', async () => {
    const files = { [`${DIR}/SHA256SUMS.txt`]: `${SHA}  ${DMG}\n`, [`${DIR}/${DMG}`]: 'dmg-bytes' };
    const { updater, calls, fs, app } = setup({ answers: { gh: JSON.stringify(withSums) }, files });
    await updater.check({ force: true });
    expect(await updater.download()).toEqual({ status: 'downloaded', file: `${DIR}/${DMG}`, verified: true });
    expect(await updater.install()).toEqual({ status: 'installed', kept: null });
    const programs = calls.map((c) => c[0]);
    expect(programs).toEqual(['gh', 'gh', 'hdiutil', 'ditto', 'xattr', 'hdiutil']);
    expect(calls[3]).toEqual(['ditto', `${DIR}/mnt/THADEUS.app`, '/Applications/THADEUS.app']);
    expect(fs.rm).toHaveBeenCalledWith(DIR, { recursive: true, force: true });
    updater.relaunch();
    expect(app.relaunch).toHaveBeenCalled();
    expect(app.quit).toHaveBeenCalled();
  });

  it('keeps the file when cleanup is off, and a failed install step leaves the old version with the file to show', async () => {
    const files = { [`${DIR}/${DMG}`]: 'dmg-bytes' };
    const kept = setup({ answers: { gh: JSON.stringify(release(TAG)) }, files: { ...files }, settings: { updates: { deleteAfterInstall: false } } });
    await kept.updater.check({ force: true });
    expect((await kept.updater.download()).verified).toBe(false); // no SHA256SUMS.txt published
    expect(await kept.updater.install()).toEqual({ status: 'installed', kept: `${DIR}/${DMG}` });

    const failing = setup({ answers: { gh: JSON.stringify(release(TAG)), ditto: new Error('ditto: Permission denied') }, files: { ...files } });
    await failing.updater.check({ force: true });
    await failing.updater.download();
    const res = await failing.updater.install();
    expect(res).toMatchObject({ status: 'error', file: `${DIR}/${DMG}` });
    expect(res.error).toMatch(/ditto/);
    expect(failing.calls.at(-1)[0]).toBe('hdiutil'); // the image is detached even after a failure
    expect(failing.app.relaunch).not.toHaveBeenCalled();
  });

  it('installs the .deb through /usr/bin/pkexec and /usr/bin/dpkg on Linux, and refuses to replace an unpackaged dev run', async () => {
    const DEB = 'thadeus_0.2.4_amd64.deb';
    const linux = setup({ answers: { gh: JSON.stringify(release(TAG)) }, files: { [`${DIR}/${DEB}`]: 'deb' }, platform: 'linux', arch: 'x64' });
    await linux.updater.check({ force: true });
    await linux.updater.download();
    expect((await linux.updater.install()).status).toBe('installed');
    // US-0034 FR1: by full path, so a non-setuid pkexec earlier in the login PATH is never the one run.
    expect(linux.calls.at(-1)).toEqual(['/usr/bin/pkexec', '/usr/bin/dpkg', '-i', `${DIR}/${DEB}`]);

    const dev = setup({ answers: { gh: JSON.stringify(release(TAG)) }, files: { [`${DIR}/${DMG}`]: 'dmg' }, packaged: false });
    await dev.updater.check({ force: true });
    await dev.updater.download();
    expect((await dev.updater.install()).status).toBe('error');
  });

  it('saves a skipped version, which the next check then offers no more', async () => {
    const { updater, saved } = setup({ answers: { gh: JSON.stringify(release(TAG)) } });
    await updater.skip('0.2.4');
    expect(saved().updates.skipVersion).toBe('0.2.4');
    expect((await updater.check({ force: true })).status).toBe('none');
    await expect(updater.skip('0.2.4; rm -rf /')).rejects.toThrow();
    expect(checksumFor(`${SHA} *dist/${DMG}\n`, DMG)).toBe(SHA);
  });
});

describe('Linux install when pkexec cannot ask (EPIC-00 US-0034)', () => {
  const TAG = 'v0.2.4';
  const DEB = 'thadeus_0.2.4_amd64.deb';
  const FILE = `/ud/updates/${TAG}/${DEB}`;
  const PASSWORD = 'hunter2';
  // Shaped like Node's execFile error: "Command failed: <cmd>\n<stderr>", the exit code on `code`.
  const failed = (cmd, stderr, code) => Object.assign(new Error(`Command failed: ${cmd}\n${stderr}`), { code });
  const PKEXEC_CMD = `/usr/bin/pkexec /usr/bin/dpkg -i ${FILE}`;

  async function linux(answers) {
    const s = setup({ answers: { gh: JSON.stringify(release(TAG)), ...answers }, files: { [FILE]: 'deb' }, platform: 'linux', arch: 'x64' });
    await s.updater.check({ force: true });
    await s.updater.download();
    return s;
  }

  it('shows the reason the command printed, not the "Command failed" line', async () => {
    const { updater } = await linux({ '/usr/bin/pkexec': failed(PKEXEC_CMD, 'dpkg: error: dpkg frontend lock is locked by another process', 2) });
    const res = await updater.install();
    expect(res.status).toBe('error');
    expect(res.error).toMatch(/dpkg frontend lock is locked/);
    expect(res.error).not.toMatch(/Command failed/);
    expect(res.manual).toBe(`sudo apt install ${FILE}`);
  });

  it('a pkexec without setuid root asks for the password instead of failing', async () => {
    const { updater } = await linux({ '/usr/bin/pkexec': failed(PKEXEC_CMD, 'pkexec must be setuid root', 127) });
    expect(await updater.install()).toEqual({ status: 'needs-password', file: FILE });
  });

  it('no authentication agent, or no pkexec at all, also asks for the password', async () => {
    const agent = await linux({ '/usr/bin/pkexec': failed(PKEXEC_CMD, 'Error executing command as another user: No authentication agent found.', 127) });
    expect((await agent.updater.install()).status).toBe('needs-password');
    const missing = await linux({ '/usr/bin/pkexec': Object.assign(new Error('spawn /usr/bin/pkexec ENOENT'), { code: 'ENOENT' }) });
    expect((await missing.updater.install()).status).toBe('needs-password');
  });

  it("closing pkexec's own dialog does not ask again, and shows the command to run", async () => {
    const { updater } = await linux({ '/usr/bin/pkexec': failed(PKEXEC_CMD, 'Error executing command as another user: Not authorized', 126) });
    const res = await updater.install();
    expect(res.status).toBe('cancelled'); // US-0084 FR1.3: cancelled, not an error and never installed
    expect(res.manual).toBe(`sudo apt install ${FILE}`);
  });

  it('installs with sudo -S, the password on stdin only, never in the args or the result', async () => {
    const { updater, calls, exec } = await linux({});
    const res = await updater.install({ password: PASSWORD });
    expect(res.status).toBe('installed');
    expect(calls.at(-1)).toEqual(['/usr/bin/sudo', '-S', '-k', '-p', '', '/usr/bin/dpkg', '-i', FILE]);
    expect(exec.mock.calls.at(-1)[2].input).toBe(`${PASSWORD}\n`);
    expect(JSON.stringify(calls)).not.toContain(PASSWORD);
    expect(JSON.stringify(res)).not.toContain(PASSWORD);
  });

  it('a wrong password asks again; another sudo failure is an error with the command to run', async () => {
    const wrong = await linux({
      '/usr/bin/sudo': failed('/usr/bin/sudo -S -k -p  /usr/bin/dpkg -i x', 'Sorry, try again.\nsudo: 1 incorrect password attempt', 1)
    });
    expect(await wrong.updater.install({ password: 'nope' })).toEqual({ status: 'needs-password', wrong: true, file: FILE });

    const other = await linux({ '/usr/bin/sudo': failed('/usr/bin/sudo …', 'dpkg: error: cannot access archive', 2) });
    const res = await other.updater.install({ password: PASSWORD });
    expect(res).toMatchObject({ status: 'error', manual: `sudo apt install ${FILE}` });
    expect(res.error).toMatch(/cannot access archive/);
    expect(res.error).not.toContain(PASSWORD);
  });

  it('a failed step with no output names its exit code', async () => {
    const { updater } = await linux({ '/usr/bin/pkexec': failed(PKEXEC_CMD, '', 4) });
    expect((await updater.install()).error).toBe(t('update.stepFailed', { step: 'pkexec dpkg', error: t('update.exitCode', { code: 4 }) }));
  });
});

describe('Linux install after the password (EPIC-00 US-0084)', () => {
  const TAG = 'v0.2.4';
  const DEB = 'thadeus_0.2.4_amd64.deb';
  const FILE = `/ud/updates/${TAG}/${DEB}`;
  const PASSWORD = 'Corr3ct-H0rse!';
  const SUDO_CMD = `/usr/bin/sudo -S -k -p  /usr/bin/dpkg -i ${FILE}`;
  const PKEXEC_CMD = `/usr/bin/pkexec /usr/bin/dpkg -i ${FILE}`;
  const failed = (cmd, stderr, code) => Object.assign(new Error(`Command failed: ${cmd}\n${stderr}`), { code });
  // What sudo 1.9 prints, before it reads any password, when the process may not gain privileges through setuid.
  const NNP =
    'sudo: The "no new privileges" flag is set, which prevents sudo from running as root.\nsudo: If sudo is running in a container, you may need to adjust the container configuration to disable the flag.';
  const PROC_STATUS = (nnp) => `Name:\tthadeus\nUid:\t1000\t1000\t1000\t1000\nNoNewPrivs:\t${nnp}\nSeccomp:\t0\n`;

  async function linux(answers, files = {}) {
    const s = setup({ answers: { gh: JSON.stringify(release(TAG)), ...answers }, files: { [FILE]: 'deb', ...files }, platform: 'linux', arch: 'x64' });
    await s.updater.check({ force: true });
    await s.updater.download();
    return s;
  }

  it('A1: drives sudo with the exact argv and the password plus a newline on stdin; exit 0 with stderr chatter is installed', async () => {
    const { updater, calls, exec } = await linux({ '/usr/bin/sudo': 'Selecting previously unselected package thadeus.\nSetting up thadeus (0.2.4) ...\n' });
    expect(await updater.install({ password: PASSWORD })).toEqual({ status: 'installed', kept: null });
    expect(calls.at(-1)).toEqual(['/usr/bin/sudo', '-S', '-k', '-p', '', '/usr/bin/dpkg', '-i', FILE]);
    expect(exec.mock.calls.at(-1)[2].input).toBe(`${PASSWORD}\n`);
  });

  it('A1 root cause: a sudo that cannot become root says why in one line, with the command to run, never "wrong password"', async () => {
    const { updater } = await linux({ '/usr/bin/sudo': failed(SUDO_CMD, NNP, 1) });
    const res = await updater.install({ password: PASSWORD });
    expect(res).toMatchObject({ status: 'error', manual: `sudo apt install ${FILE}` });
    expect(res.error).toBe(t('update.noPrivileges'));
    expect(res.error).not.toMatch(/container/);
  });

  it('A1 root cause: pkexec "must be setuid root" while the process has no_new_privs installs nothing and asks for no password', async () => {
    const { updater, calls } = await linux(
      { '/usr/bin/pkexec': failed(PKEXEC_CMD, 'pkexec must be setuid root', 127) },
      { '/proc/self/status': PROC_STATUS(1) }
    );
    const res = await updater.install();
    expect(res).toMatchObject({ status: 'error', error: t('update.noPrivileges'), manual: `sudo apt install ${FILE}` });
    expect(calls.some((c) => c[0] === '/usr/bin/sudo')).toBe(false);
  });

  it('pkexec "must be setuid root" without no_new_privs still asks for the password (a pkexec that lost its setuid bit)', async () => {
    const { updater } = await linux({ '/usr/bin/pkexec': failed(PKEXEC_CMD, 'pkexec must be setuid root', 127) }, { '/proc/self/status': PROC_STATUS(0) });
    expect(await updater.install()).toEqual({ status: 'needs-password', file: FILE });
  });

  it("A2: a dpkg failure shows dpkg's reason, not the trailing 'Errors were encountered' list with the file name", async () => {
    const stderr = [
      `dpkg: error processing archive ${FILE} (--install):`,
      ' trying to overwrite /usr/bin/thadeus, which is also in package other 1.0',
      'Errors were encountered while processing:',
      ` ${FILE}`
    ].join('\n');
    const { updater } = await linux({ '/usr/bin/sudo': failed(SUDO_CMD, stderr, 1) });
    const res = await updater.install({ password: PASSWORD });
    expect(res).toMatchObject({ status: 'error', manual: `sudo apt install ${FILE}` });
    expect(res.error).toMatch(/trying to overwrite \/usr\/bin\/thadeus/);
    expect(res.error.split('\n')).toHaveLength(1);
  });

  it("A2: sudo-rs's wrong-password wording also asks again", async () => {
    const { updater } = await linux({
      '/usr/bin/sudo': failed(SUDO_CMD, 'sudo-rs: Authentication failed, try again.\nsudo-rs: Maximum 3 incorrect authentication attempts', 1)
    });
    expect(await updater.install({ password: 'nope' })).toEqual({ status: 'needs-password', wrong: true, file: FILE });
  });

  it("A2: closing pkexec's window (exit 126) is cancelled, never installed, with the command to run", async () => {
    const { updater, app } = await linux({ '/usr/bin/pkexec': failed(PKEXEC_CMD, 'Error executing command as another user: Not authorized', 126) });
    expect(await updater.install()).toEqual({ status: 'cancelled', file: FILE, manual: `sudo apt install ${FILE}` });
    expect(app.relaunch).not.toHaveBeenCalled();
  });

  it('A3 NFR1.1: the password is in no console call, error, argv or returned object, even when a command echoes it', async () => {
    const spies = ['log', 'info', 'warn', 'error', 'debug'].map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    try {
      const echoing = await linux({ '/usr/bin/sudo': failed(SUDO_CMD, `pam: unexpected input "${PASSWORD}"`, 1) });
      const res = await echoing.updater.install({ password: PASSWORD });
      expect(res.status).toBe('error');
      const wrong = await linux({ '/usr/bin/sudo': failed(SUDO_CMD, 'Sorry, try again.\nsudo: 1 incorrect password attempt', 1) });
      const resWrong = await wrong.updater.install({ password: PASSWORD });
      const ok = await linux({});
      const resOk = await ok.updater.install({ password: PASSWORD });
      for (const r of [res, resWrong, resOk]) expect(JSON.stringify(r)).not.toContain(PASSWORD);
      for (const s of [echoing, wrong, ok]) {
        expect(JSON.stringify(s.calls)).not.toContain(PASSWORD);
        // Only stdin carries it.
        expect(s.exec.mock.calls.filter((c) => JSON.stringify(c).includes(PASSWORD)).map((c) => c[2].input)).toEqual([`${PASSWORD}\n`]);
      }
      for (const spy of spies) expect(JSON.stringify(spy.mock.calls.map((args) => args.map(String)))).not.toContain(PASSWORD);
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });
});

describe('update from the public release without gh (EPIC-04 US-0413)', () => {
  const TAG = 'v0.2.4';
  const DMG = 'THADEUS-0.2.4-universal.dmg';
  const DIR = `/ud/updates/${TAG}`;
  const DMG_URL = `https://github.com/tochman/ai-dlc-thadeus/releases/download/${TAG}/${DMG}`;
  const SUMS_URL = `https://github.com/tochman/ai-dlc-thadeus/releases/download/${TAG}/SHA256SUMS.txt`;
  const withSums = apiRelease(TAG, { assets: [apiAsset(TAG, DMG, 9), apiAsset(TAG, 'SHA256SUMS.txt', 92)] });
  const ghMissing = () => Object.assign(new Error('spawn gh ENOENT'), { code: 'ENOENT' });

  it('checks releases/latest on api.github.com with no token and no gh; a draft or prerelease offers nothing (FR1, FR1.1)', async () => {
    const { updater, calls, fetches } = setup({ routes: { [API]: json(apiRelease(TAG)) } });
    expect(await updater.check()).toMatchObject({ status: 'available', version: '0.2.4', tag: TAG, asset: { name: DMG, size: 100 } });
    expect(fetches[0][0]).toBe(API);
    expect(fetches[0][1].headers).toEqual({ Accept: 'application/vnd.github+json' }); // no Authorization header
    expect(fetches[0][1].signal).toBeInstanceOf(AbortSignal); // NFR3
    expect(calls).toHaveLength(0);
    for (const extra of [{ draft: true }, { prerelease: true }]) {
      const s = setup({ routes: { [API]: json(apiRelease(TAG, extra)) } });
      expect((await s.updater.check({ force: true })).status).toBe('none');
    }
  });

  it('asks the API at most once a day unless forced (FR1.2)', async () => {
    const { updater, fetches, saved } = setup({ routes: { [API]: () => json(apiRelease(TAG)) } });
    await updater.check();
    await updater.check();
    expect(fetches).toHaveLength(1);
    expect(saved().updates.lastCheckMs).toBe(1_000_000_000_000);
    await updater.check({ force: true });
    expect(fetches).toHaveLength(2);
  });

  it('streams the asset and SHA256SUMS.txt from browser_download_url, reports progress and verifies (FR2, FR2.1, FR3)', async () => {
    const { updater, calls, fetches, fs, sent } = setup({
      routes: { [API]: json(withSums), [DMG_URL]: bytes('dmg-', 'bytes'), [SUMS_URL]: bytes(`${SHA}  ${DMG}\n`) }
    });
    await updater.check({ force: true });
    expect(await updater.download()).toEqual({ status: 'downloaded', file: `${DIR}/${DMG}`, verified: true });
    expect(fetches.map((f) => f[0])).toEqual([API, DMG_URL, SUMS_URL]);
    expect(fs.files[`${DIR}/${DMG}`]).toBe('dmg-bytes');
    expect(sent.at(-1)).toEqual({ status: 'downloading', received: 9, total: 9 });
    expect(calls).toHaveLength(0);
  });

  it('refuses an asset from another repository without any fetch or gh call (FR2.2, FR5.1)', async () => {
    const evil = apiRelease(TAG, { assets: [{ ...apiAsset(TAG, DMG), browser_download_url: DMG_URL.replace('tochman/', 'evil/') }] });
    const { updater, calls, fetches } = setup({ routes: { [API]: json(evil) }, answers: { gh: '' } });
    await updater.check({ force: true });
    const res = await updater.download();
    expect(res.status).toBe('error');
    expect(res.error).toMatch(/tochman\/ai-dlc-thadeus/);
    expect(fetches).toHaveLength(1);
    expect(calls).toHaveLength(0);
  });

  it('a checksum mismatch deletes the file and does not fall back to gh (FR3, FR5.1)', async () => {
    const { updater, calls, fs } = setup({
      routes: { [API]: json(withSums), [DMG_URL]: bytes('dmg-bytes'), [SUMS_URL]: bytes(`${'b'.repeat(64)}  ${DMG}\n`) },
      answers: { gh: '' }
    });
    await updater.check({ force: true });
    const res = await updater.download();
    expect(res.error).toContain(t('update.checksumMismatch', { name: DMG }));
    expect(fs.files[`${DIR}/${DMG}`]).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  it('a failing download says why and removes the partial file (FR4)', async () => {
    const cases = [
      [{ [DMG_URL]: json({}, 500) }, null, t('update.httpStatus', { status: 500 })],
      [{ [DMG_URL]: bytes('dmg-') }, Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' }), t('update.diskFull')],
      [{ [DMG_URL]: bytes('dmg-', new DOMException('The operation timed out.', 'TimeoutError')) }, null, t('update.timedOut')]
    ];
    for (const [routes, writeError, reason] of cases) {
      const { updater, fs } = setup({ routes: { [API]: json(withSums), ...routes }, writeError, answers: { gh: ghMissing() } });
      await updater.check({ force: true });
      const res = await updater.download();
      expect(res.status).toBe('error');
      expect(res.error).toContain(reason);
      expect(fs.files[`${DIR}/${DMG}`]).toBeUndefined();
    }
  });

  it('a 403 or 429 check says try again later and is not recorded as the day’s check (FR4.1)', async () => {
    for (const status of [403, 429]) {
      const { updater, saved } = setup({ routes: { [API]: json({ message: 'API rate limit exceeded' }, status) }, answers: { gh: ghMissing() } });
      expect(await updater.check()).toEqual({ status: 'unavailable', reason: t('update.tryLater') });
      expect(saved().updates?.lastCheckMs).toBeUndefined();
    }
  });

  it('falls back to gh once when the public step fails, and shows the public reason when gh is missing too (FR5)', async () => {
    const files = { [`${DIR}/${DMG}`]: 'dmg-bytes' };
    const { updater, calls, fetches } = setup({ answers: { gh: JSON.stringify(release(TAG)) }, files });
    expect((await updater.check({ force: true })).status).toBe('available');
    expect(calls[0].slice(0, 3)).toEqual(['gh', 'release', 'view']);
    expect(await updater.download()).toEqual({ status: 'downloaded', file: `${DIR}/${DMG}`, verified: false });
    expect(fetches.map((f) => f[0])).toEqual([API, DMG_URL]);
    expect(calls.filter((c) => c[0] === 'gh').map((c) => c[2])).toEqual(['view', 'download']);

    const none = setup({ answers: { gh: ghMissing() } });
    expect(await none.updater.check({ force: true })).toEqual({ status: 'unavailable', reason: t('update.offline') });
  });
});
