#!/usr/bin/env node
/**
 * render.js — HTML poster → PNG still / PNG sequence / MP4
 *
 * Run from YOUR project folder (not the skill folder):
 *
 *   node ~/.agents/skills/video-poster/render.js --still 4.2
 *   node ~/.agents/skills/video-poster/render.js --out out/reel.mp4
 *   node ~/.agents/skills/video-poster/render.js --frames out/frames
 *
 * Options
 *   --html <path>      page to render         (default poster/index.html)
 *   --out  <path>      output file            (default out/poster.mp4)
 *   --still <seconds>  render ONE frame to --out
 *   --frames <dir>     render a PNG sequence
 *   --fps <n>          frames per second      (default 30)
 *   --duration <s>     override page duration (default: page's own)
 *   --width/--height   viewport override      (default: page's own)
 *   --safe             show safe-area guides in the output
 *
 * The page must expose window.renderFrame(t) and window.__ready.
 * Firefox renders each frame; ffmpeg receives PNGs directly through a pipe.
 * Requires Node 22+, Firefox, and ffmpeg. No npm packages are needed.
 */
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { constants } from 'node:fs';
import { access, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CWD = process.cwd();
const argv = process.argv.slice(2);

const flag = (name, fallback) => {
  const i = argv.indexOf(name);
  if (i === -1) return fallback;
  const value = argv[i + 1];
  if (value === undefined || value.startsWith('--')) {
    throw new Error(`${name} needs a value`);
  }
  return value;
};
const has = (name) => argv.includes(name);
const number = (value, label, fallback = null) => {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a number`);
  return n;
};
const positive = (n, label) => {
  if (n <= 0) throw new Error(`${label} must be greater than zero`);
  return n;
};
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function findFirefox() {
  const candidates = [
    process.env.FIREFOX_BIN,
    '/Applications/Firefox.app/Contents/MacOS/firefox',
    '/usr/bin/firefox',
    'firefox',
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      await access(candidate, constants.X_OK);
      return candidate;
    } catch {
      // Try the next standard location.
    }
  }
  throw new Error('Firefox was not found. Set FIREFOX_BIN to its executable path.');
}

async function launchFirefox() {
  const binary = await findFirefox();
  const profile = await mkdtemp(path.join(os.tmpdir(), 'video-poster-firefox-'));
  const child = spawn(binary, [
    '--headless',
    '--new-instance',
    '--no-remote',
    '--profile', profile,
    '--remote-debugging-port', '0',
    '--remote-allow-hosts', '127.0.0.1',
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  let logs = '';
  child.stderr.on('data', (chunk) => {
    logs = (logs + chunk.toString()).slice(-8000);
  });

  let ws;
  let sessionId;
  let nextId = 0;
  const pending = new Map();

  const rejectPending = (error) => {
    for (const item of pending.values()) {
      clearTimeout(item.timer);
      item.reject(error);
    }
    pending.clear();
  };

  const send = (method, params = {}, timeout = 120000) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`${method} timed out`));
    }, timeout);
    pending.set(id, { resolve, reject, timer });
    try {
      ws.send(JSON.stringify({ id, method, params }));
    } catch (error) {
      clearTimeout(timer);
      pending.delete(id);
      reject(error);
    }
  });

  const command = (method, params = {}, timeout) =>
    send(method, { ...params, sessionId }, timeout);

  const close = async () => {
    if (ws?.readyState === WebSocket.OPEN && sessionId) {
      try {
        await command('browser.close', {}, 2000);
      } catch {
        // The socket can close before browser.close returns.
      }
    }
    rejectPending(new Error('Firefox connection closed'));
    try { ws?.close(); } catch {}
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await Promise.race([once(child, 'exit'), delay(3000)]);
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
    await rm(profile, { recursive: true, force: true });
  };

  try {
    const endpoint = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Firefox startup timed out\n${logs}`)), 20000);
      const check = () => {
        const match = logs.match(/WebDriver BiDi listening on (ws:\/\/\S+)/);
        if (!match) return;
        clearTimeout(timer);
        resolve(match[1]);
      };
      child.stderr.on('data', check);
      child.once('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`Firefox exited during startup (${code})\n${logs}`));
      });
    });

    ws = new WebSocket(new URL('/session', endpoint));
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Firefox WebSocket connection timed out')), 10000);
      ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
      ws.addEventListener('error', () => {
        clearTimeout(timer);
        reject(new Error('Could not connect to the Firefox WebSocket'));
      }, { once: true });
    });

    ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      const item = pending.get(message.id);
      if (!item) return;
      pending.delete(message.id);
      clearTimeout(item.timer);
      if (message.type === 'success') item.resolve(message.result);
      else item.reject(new Error(`${message.error}: ${message.message}`));
    });
    ws.addEventListener('error', () => rejectPending(new Error('Firefox WebSocket error')));
    ws.addEventListener('close', () => rejectPending(new Error('Firefox WebSocket closed')));

    const session = await send('session.new', { capabilities: {} });
    sessionId = session.sessionId;
    return { command, close };
  } catch (error) {
    await close();
    throw error;
  }
}

async function main() {
  if (has('--help')) {
    console.log('Usage: node render.js [--html poster/index.html] [--still 4.2 | --frames out/frames | --out out/poster.mp4] [--fps 30] [--duration 6] [--width 1080] [--height 1920] [--safe]');
    return;
  }

  const HTML = path.resolve(CWD, flag('--html', 'poster/index.html'));
  const FPS = positive(number(flag('--fps'), '--fps', 30), '--fps');
  const STILL = number(flag('--still'), '--still');
  const FRAMES = flag('--frames');
  const W_OVERRIDE = number(flag('--width'), '--width');
  const H_OVERRIDE = number(flag('--height'), '--height');
  let DURATION = number(flag('--duration'), '--duration');
  if (STILL !== null && STILL < 0) throw new Error('--still cannot be negative');

  await access(HTML);
  const firefox = await launchFirefox();
  const { command } = firefox;

  const evaluate = async (expression) => {
    const response = await command('script.evaluate', {
      expression,
      target: { context },
      awaitPromise: true,
    });
    if (response.type !== 'success') {
      const detail = response.exceptionDetails?.exception?.description
        ?? response.exceptionDetails?.text
        ?? 'JavaScript evaluation failed';
      throw new Error(detail);
    }
    return response.result.value;
  };

  let context;
  try {
    const created = await command('browsingContext.create', { type: 'tab' });
    context = created.context;
    await command('browsingContext.activate', { context });

    const url = pathToFileURL(HTML);
    url.searchParams.set('render', '1');
    if (has('--safe')) url.searchParams.set('safe', '1');
    else url.searchParams.delete('safe');

    await command('browsingContext.navigate', { context, url: url.href, wait: 'complete' });
    await evaluate('window.__ready');

    const dimensions = JSON.parse(await evaluate(`JSON.stringify((() => {
      const stage = document.getElementById('stage');
      const rect = stage?.getBoundingClientRect();
      return {
        w: Math.round(rect?.width || 1080),
        h: Math.round(rect?.height || 1920),
        d: Number(window.DURATION ?? 6),
      };
    })())`));

    const W = W_OVERRIDE ?? dimensions.w;
    const H = H_OVERRIDE ?? dimensions.h;
    if (!Number.isInteger(W) || !Number.isInteger(H) || W <= 0 || H <= 0) {
      throw new Error('--width and --height must be positive integers');
    }

    await command('browsingContext.setViewport', {
      context,
      viewport: { width: W, height: H },
      devicePixelRatio: 1,
    });
    await evaluate('void document.body.offsetHeight');

    if (DURATION === null) DURATION = dimensions.d;
    positive(DURATION, '--duration');
    const total = Math.max(1, Math.round(DURATION * FPS));

    console.log(`html      ${path.relative(CWD, HTML)}`);
    console.log(`viewport  ${W}x${H} @ ${FPS}fps`);
    console.log(`duration  ${DURATION}s -> ${total} frames`);

    const shoot = async (t) => {
      await evaluate(`(async () => {
        if (typeof window.renderFrame !== 'function') {
          throw new Error('The page must expose window.renderFrame(t)');
        }
        await window.renderFrame(${JSON.stringify(t)});
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await document.fonts.ready;
        void document.body.offsetHeight;
      })()`);
      const image = await command('browsingContext.captureScreenshot', {
        context,
        origin: 'viewport',
        format: { type: 'image/png' },
      });
      return Buffer.from(image.data, 'base64');
    };

    if (STILL !== null) {
      const out = path.resolve(CWD, flag('--out', `out/still-${STILL}s.png`));
      await mkdir(path.dirname(out), { recursive: true });
      await writeFile(out, await shoot(STILL));
      console.log(`\nwrote     ${path.relative(CWD, out)}  (t=${STILL}s)`);
      return;
    }

    if (FRAMES !== undefined) {
      const dir = path.resolve(CWD, FRAMES);
      await mkdir(dir, { recursive: true });
      for (let i = 0; i < total; i++) {
        await writeFile(path.join(dir, `frame${String(i).padStart(5, '0')}.png`), await shoot(i / FPS));
        if (i === 0 || i === total - 1 || (i + 1) % 10 === 0) {
          console.log(`  frame ${i + 1}/${total}`);
        }
      }
      console.log(`\nwrote     ${path.relative(CWD, dir)}/  (${total} PNGs)`);
      return;
    }

    const ffmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    if (ffmpeg.error || ffmpeg.status !== 0) {
      throw new Error('ffmpeg was not found on PATH');
    }

    const out = path.resolve(CWD, flag('--out', 'out/poster.mp4'));
    await mkdir(path.dirname(out), { recursive: true });
    const ff = spawn('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'image2pipe',
      '-framerate', String(FPS),
      '-i', 'pipe:0',
      '-an',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '17',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      out,
    ], { stdio: ['pipe', 'ignore', 'pipe'] });

    let ffError = '';
    ff.stderr.on('data', (chunk) => { ffError = (ffError + chunk.toString()).slice(-16000); });
    ff.stdin.on('error', () => {});
    const done = new Promise((resolve, reject) => {
      ff.on('error', reject);
      ff.on('close', (code) => code === 0
        ? resolve()
        : reject(new Error(`ffmpeg exited ${code}\n${ffError}`)));
    });
    done.catch(() => {});

    for (let i = 0; i < total; i++) {
      const png = await shoot(i / FPS);
      if (!ff.stdin.write(png)) await once(ff.stdin, 'drain');
      if (i === 0 || i === total - 1 || (i + 1) % 10 === 0) {
        console.log(`  frame ${i + 1}/${total}  ${Math.round(((i + 1) / total) * 100)}%`);
      }
    }

    ff.stdin.end();
    await done;
    console.log(`\nwrote     ${path.relative(CWD, out)}`);
  } finally {
    await firefox.close();
  }
}

main().catch((error) => {
  console.error(`\nrender failed: ${error.message}`);
  process.exitCode = 1;
});
