// SPDX-License-Identifier: GPL-3.0-or-later
// eadk.o is NumWorks' file ("All rights reserved"): it is never shipped with the shop. The browser takes it, once,
// from NumWorks' public npm package `nwlink` (the same extraction build.py setup does) and keeps it in its cache.
// Order: assets/vendor/eadk.o if present (local copy) -> browser cache -> download from a CDN.
import { InstallerError } from './errors.js';

const SOURCES = [
  'https://cdn.jsdelivr.net/npm/nwlink@latest/dist/index.js',
  'https://unpkg.com/nwlink@latest/dist/index.js',
];
const CACHE = 'f9-eadk-v1', KEY = 'eadk.o';
const isElf = (b) => b && b.length > 1000 && b[0] === 127 && b[1] === 69 && b[2] === 76 && b[3] === 70;

// the bytes of eadk.o inside nwlink's bundle: exports={type:"Buffer",data:[127,69,76,70,...]}
export function extractEadk(js) {
  const tag = 'exports={type:"Buffer",data:[';
  const i = js.indexOf(tag + '127,69,76,70,');
  if (i < 0) return null;
  const s = i + tag.length;
  const e = js.indexOf(']', s);
  if (e < 0) return null;
  const out = Uint8Array.from(js.slice(s, e).split(','), Number);
  return isElf(out) ? out : null;
}

async function cacheOpen() { try { return await caches.open(CACHE); } catch { return null; } }

export async function getEadk(base = 'assets/vendor/') {
  try {
    const r = await fetch(base + 'eadk.o');
    if (r.ok) { const b = new Uint8Array(await r.arrayBuffer()); if (isElf(b)) return b; }
  } catch { /* no local copy */ }
  const cache = await cacheOpen();
  try {
    const hit = await cache?.match(KEY);
    if (hit) { const b = new Uint8Array(await hit.arrayBuffer()); if (isElf(b)) return b; }
  } catch { /* cache unreadable */ }
  let last = null;
  for (const url of SOURCES) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(url + ': ' + r.status);
      const b = extractEadk(await r.text());
      if (!b) throw new Error('eadk.o not found in ' + url);
      try { await cache?.put(KEY, new Response(b)); } catch { /* quota or private mode */ }
      return b;
    } catch (e) { last = e; }
  }
  throw new InstallerError('eadk.fetch', { msg: last?.message }, 'Could not get eadk.o: ' + (last?.message || ''));
}
