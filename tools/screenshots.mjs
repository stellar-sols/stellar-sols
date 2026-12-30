// Takes 1200 by 630 screenshots with an installed Chrome, over its own debugging protocol.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

function findChrome() {
  const names = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];
  const found = names.find(name => name && spawnSync(name, ['--version'], { stdio: 'ignore' }).status === 0);
  if (!found) throw new Error('Chrome is needed for the preview images. Install it or set CHROME_PATH.');
  return found;
}

export async function takeScreenshots(shots) {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'cards-'));
  const chrome = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars',
    ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const closed = new Promise(resolve => chrome.once('exit', resolve));
  let socket;
  try {
    const port = await new Promise((resolve, reject) => {
      let log = '';
      const timer = setTimeout(() => reject(new Error('Chrome did not start in 30 seconds.')), 30000);
      chrome.stderr.on('data', data => {
        log += data;
        const match = log.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
      chrome.once('error', reject);
      chrome.once('exit', () => reject(new Error(`Chrome closed early. ${log.slice(-300)}`)));
    });
    const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error('Could not connect to Chrome.')); });

    let id = 0;
    const waiting = new Map();
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      const task = waiting.get(message.id);
      if (!task) return;
      waiting.delete(message.id);
      if (message.error) task.reject(new Error(message.error.message)); else task.resolve(message.result);
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      waiting.set(++id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
    const check = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;

    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
    for (const { url, file } of shots) {
      await send('Page.navigate', { url });
      const limit = Date.now() + 20000;
      let state;
      do {
        await new Promise(resolve => setTimeout(resolve, 100));
        state = await check(`location.href === ${JSON.stringify(url)} ? document.documentElement.dataset.card : ''`);
      } while (!state && Date.now() < limit);
      if (state !== 'ready') throw new Error(`The preview image for ${path.basename(file)} failed: ${state || 'it took longer than 20 seconds'}`);
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      await fs.writeFile(file, Buffer.from(data, 'base64'));
    }
  } finally {
    socket?.close();
    chrome.kill();
    await closed;
    await fs.rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
