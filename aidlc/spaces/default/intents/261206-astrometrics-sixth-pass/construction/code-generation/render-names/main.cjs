// US-0427 visual check: renders the name card at four tilts and saves one PNG each beside this folder.
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const TILTS = [
  ['facing', { yaw: 0, pitch: 0 }],
  ['yaw25-pitch25', { yaw: 25, pitch: 25 }],
  ['yaw-25-pitch10', { yaw: -25, pitch: 10 }],
  ['yaw0-pitch25', { yaw: 0, pitch: 25 }]
];

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 560, height: 420, show: false, useContentSize: true, webPreferences: { offscreen: true } });
  for (const [name, tilt] of TILTS) {
    await win.loadFile(path.join(__dirname, 'index.html'), { query: { t: JSON.stringify(tilt) } });
    for (let i = 0; i < 50 && win.webContents.getTitle() !== 'done'; i++) await new Promise((r) => setTimeout(r, 100));
    if (win.webContents.getTitle() !== 'done') console.error(`${name}: page did not finish`);
    await new Promise((r) => setTimeout(r, 300)); // let the first paint land
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(__dirname, '..', `name-${name}.png`), img.toPNG());
    console.log(`wrote name-${name}.png`);
  }
  app.quit();
});
