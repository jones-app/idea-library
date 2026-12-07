/**
 * Opening a local tool on a phone on the same Wi-Fi: the computer's network
 * addresses, a code that lets another device write (kept between runs), and a
 * QR code for the terminal. Used by `npm run review:phone`.
 */

import { randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname } from 'node:path';
import { toQR } from 'toqr';

/** This computer's IPv4 addresses on its networks. */
export function lanAddresses() {
  return Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
}

/** Whether the request comes from this computer, judged by the connection. */
export function isLocal(req) {
  const a = req.socket.remoteAddress ?? '';
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}

/**
 * The code other devices need to write: 8 easy-to-type characters (about 40
 * bits), kept in `path` so it survives restarts. `renew` replaces it.
 */
export function phoneCode(path, { renew = false } = {}) {
  if (!renew && existsSync(path)) {
    const saved = readFileSync(path, 'utf8').trim();
    if (/^[a-z2-9]{8}$/.test(saved)) return saved;
  }
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
  const code = Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join('');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, code + '\n', { mode: 0o600 });
  return code;
}

/**
 * A QR code drawn with half blocks, two modules per character. The colours are set explicitly (black on
 * white, with a quiet zone) so it scans in light and dark terminals alike.
 */
export function terminalQR(text) {
  const modules = toQR(text);
  const size = Math.sqrt(modules.length) | 0;
  const QUIET = 2;
  const dark = (x, y) => x >= 0 && y >= 0 && x < size && y < size && modules[y * size + x] === 1;
  const lines = [];
  for (let y = -QUIET; y < size + QUIET; y += 2) {
    let line = '  ';
    for (let x = -QUIET; x < size + QUIET; x++) {
      // ▀ shows the top module in the foreground colour and the bottom one in the background colour.
      line += `\x1b[${dark(x, y) ? 30 : 97};${dark(x, y + 1) ? 40 : 107}m▀`;
    }
    lines.push(line + '\x1b[0m');
  }
  return lines.join('\n');
}
