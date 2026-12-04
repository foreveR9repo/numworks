// SPDX-License-Identifier: GPL-3.0-or-later
import { Dfu } from './lib/dfu.js';
import { readInfo, scanApps } from './lib/calc.js';
import { loadTools, inspectNwa } from './lib/link.js';
import { planInstall, writeInstall } from './lib/install.js';
import { getEadk } from './lib/eadk.js';

const { root, releases } = window.SHOP;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

// ---- language (French / English)
const L = {
  en: {
    connect: 'Connect your NumWorks', back: 'Back to ForeveR9', install: 'install', download: 'download', details: 'details',
    released: 'released', updated: 'updated', installedTag: '✓ installed', notifs: 'No releases yet.',
    notifNew: 'New release', notifUpdate: 'Update',
    welcome: 'Welcome to the ForeveR9 NumWorks Shop!',
    intro: 'Apps for your NumWorks graphing calculator, installed from your computer over USB. No account, no extra software.',
    how: 'How to install:',
    s1: '<b>Use Chrome or Edge</b> on a computer.',
    s2: '<b>Plug in</b> your calculator (USB cable) and unlock it.',
    s3: '<b>Click Install</b> on an app, then pick “NumWorks” in the window. Only the first time: after that it connects by itself.',
    multi: '<b>Several apps?</b> Tick them, then click “Install selection”.',
    own: '<b>Your own .nwa file?</b> Drop it anywhere on this page.',
    note: 'Official Epsilon 16 or later. N0100 is not supported. Installed apps are kept.',
    calcBar: 'Calculator', ownBtn: 'Install my own .nwa file…',
    cartCount: '{n} selected · {size}', cartInstall: 'Install selection', cartClear: 'Clear',
    drop: 'Drop your .nwa file(s) here to install them', free: 'Free space: {free}',
    'st.off': 'Not connected. Plug in and unlock your calculator, then click “Connect”.',
    'st.reading': 'Reading the calculator…',
    'st.ok': 'Connected: {model}, Epsilon {version}',
    'st.verified': '✔ Done! {names} is on your calculator ({model}, Epsilon {version}). Look in its apps menu.',
    'st.unplugged': 'Calculator unplugged.',
    'st.prep': 'Preparing {names}…',
    'st.tools': 'First time only: downloading NumWorks’ linking file (a few seconds)…',
    'st.install': 'Installing {names}… {pct}%. Do not unplug.',
    'st.done': '{names} installed. The calculator is restarting…',
    'st.waiting': 'Waiting for the calculator to restart…',
    'st.dup': '{names} seems to be installed already. Add another copy?',
    'er.nodev': 'No calculator selected. Plug it in, unlock it, and try again.',
    'er.nousb': 'This browser can’t use USB. Open this page in Chrome or Edge on a computer.',
    'er.busy': 'The calculator is being used by another tab or program (my.numworks.com, another copy of the shop…). Close it, then try again. On Linux, USB permissions (udev) may be missing.',
    'er.unplug': 'The calculator was unplugged or went to sleep. Plug it back in, unlock it, and try again.',
    'er.security': 'The browser blocked USB access. Check the site permissions (padlock icon); the page must be on https or localhost.',
    'er.update': 'Update your calculator on my.numworks.com first.',
    'er.n0100': 'The N0100 can’t install apps: it has no storage for them.',
    'er.tooOld': 'This calculator’s software is too old or unofficial. Install official Epsilon from my.numworks.com/devices/upgrade, then connect again.',
    'er.unofficial': 'This calculator runs unofficial software ({reason}). Reinstall NumWorks’ official Epsilon, then connect again.',
    'er.full': '{name} doesn’t fit: it’s {over} too big for the space left. Remove an app on my.numworks.com/apps, then try again.',
    'er.pastArea': '{name} would start past the app area. Install the biggest app on its own.',
    'er.verify': 'The write check failed (address {address}). Unplug, plug back in and try again.',
    'er.link': '{name} could not be prepared ({msg}). The file may be damaged or need a .bin data file.',
    'er.net': 'Could not download {file}. Check your internet connection.',
    'er.eadk': 'Could not get NumWorks’ EADK file (internet needed once). Check your connection and try again.',
    'er.tools': 'Installer files are missing (assets/vendor). Re-download the shop.',
    'er.needdata': '{name} needs an extra .bin file: drop both files together.',
    'er.notNwa': 'Only .nwa files can be installed (and .bin for their data).',
    'er.raw': 'Error: {msg}',
  },
  fr: {
    connect: 'Connecter ta NumWorks', back: 'Retour à ForeveR9', install: 'installer', download: 'télécharger', details: 'détails',
    released: 'publié', updated: 'mis à jour', installedTag: '✓ installée', notifs: 'Aucune sortie pour le moment.',
    notifNew: 'Nouveauté', notifUpdate: 'Mise à jour',
    welcome: 'Bienvenue sur le NumWorks Shop de ForeveR9 !',
    intro: 'Des apps pour ta calculatrice NumWorks, installées depuis ton ordinateur en USB. Sans compte, sans logiciel à installer.',
    how: 'Comment installer :',
    s1: '<b>Utilise Chrome ou Edge</b> sur un ordinateur.',
    s2: '<b>Branche</b> ta calculatrice (câble USB) et déverrouille-la.',
    s3: '<b>Clique sur Installer</b> sur une app, puis choisis « NumWorks » dans la fenêtre. Seulement la première fois : ensuite, la connexion est automatique.',
    multi: '<b>Plusieurs apps ?</b> Coche-les, puis clique sur « Installer la sélection ».',
    own: '<b>Ton propre fichier .nwa ?</b> Dépose-le n’importe où sur cette page.',
    note: 'Epsilon officiel 16 ou plus récent. La N0100 n’est pas supportée. Les apps déjà installées sont conservées.',
    calcBar: 'Calculatrice', ownBtn: 'Installer mon fichier .nwa…',
    cartCount: '{n} sélectionnée(s) · {size}', cartInstall: 'Installer la sélection', cartClear: 'Vider',
    drop: 'Dépose ton ou tes fichiers .nwa ici pour les installer', free: 'Espace libre : {free}',
    'st.off': 'Non connectée. Branche et déverrouille ta calculatrice, puis clique sur « Connecter ».',
    'st.reading': 'Lecture de la calculatrice…',
    'st.ok': 'Connectée : {model}, Epsilon {version}',
    'st.verified': '✔ Terminé ! {names} est sur ta calculatrice ({model}, Epsilon {version}). Cherche-la dans le menu des apps.',
    'st.unplugged': 'Calculatrice débranchée.',
    'st.prep': 'Préparation de {names}…',
    'st.tools': 'Seulement la première fois : téléchargement du fichier de liaison NumWorks (quelques secondes)…',
    'st.install': 'Installation de {names}… {pct} %. Ne débranche pas.',
    'st.done': '{names} installé. La calculatrice redémarre…',
    'st.waiting': 'En attente du redémarrage de la calculatrice…',
    'st.dup': '{names} semble déjà installé. Ajouter une autre copie ?',
    'er.nodev': 'Aucune calculatrice choisie. Branche-la, déverrouille-la et réessaie.',
    'er.nousb': 'Ce navigateur ne gère pas l’USB. Ouvre cette page dans Chrome ou Edge sur un ordinateur.',
    'er.busy': 'La calculatrice est utilisée par un autre onglet ou programme (my.numworks.com, une autre copie du shop…). Ferme-le puis réessaie. Sous Linux, il peut manquer les droits USB (udev).',
    'er.unplug': 'La calculatrice a été débranchée ou s’est mise en veille. Rebranche-la, déverrouille-la et réessaie.',
    'er.security': 'Le navigateur a bloqué l’accès USB. Vérifie les autorisations du site (icône de cadenas) ; la page doit être en https ou sur localhost.',
    'er.update': 'Mets d’abord ta calculatrice à jour sur my.numworks.com.',
    'er.n0100': 'La N0100 ne peut pas installer d’apps : elle n’a pas de stockage pour cela.',
    'er.tooOld': 'Le logiciel de cette calculatrice est trop ancien ou non officiel. Installe l’Epsilon officiel sur my.numworks.com/devices/upgrade, puis reconnecte-la.',
    'er.unofficial': 'Cette calculatrice utilise un logiciel non officiel ({reason}). Réinstalle l’Epsilon officiel de NumWorks, puis reconnecte-la.',
    'er.full': '{name} ne rentre pas : il dépasse de {over} l’espace restant. Supprime une app sur my.numworks.com/apps, puis réessaie.',
    'er.pastArea': '{name} commencerait après la zone des apps. Installe la plus grosse app seule.',
    'er.verify': 'La vérification de l’écriture a échoué (adresse {address}). Débranche, rebranche et réessaie.',
    'er.link': '{name} n’a pas pu être préparé ({msg}). Le fichier est peut-être abîmé ou demande un fichier de données .bin.',
    'er.net': 'Impossible de télécharger {file}. Vérifie ta connexion internet.',
    'er.eadk': 'Impossible de récupérer le fichier EADK de NumWorks (internet nécessaire une fois). Vérifie ta connexion et réessaie.',
    'er.tools': 'Les fichiers de l’installeur sont absents (assets/vendor). Retélécharge le shop.',
    'er.needdata': '{name} a besoin d’un fichier .bin en plus : dépose les deux fichiers ensemble.',
    'er.notNwa': 'Seuls les fichiers .nwa peuvent être installés (et .bin pour leurs données).',
    'er.raw': 'Erreur : {msg}',
  },
};
let lang = store.get('f9-lang') || ((navigator.language || '').toLowerCase().startsWith('fr') ? 'fr' : 'en');
const t = (k, p = {}) => (L[lang][k] ?? L.en[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => p[n] ?? '');

// ---- dates
const ago = (s0) => {
  const s = Math.max(0, Date.now() / 1000 - s0);
  const units = lang === 'fr'
    ? [[86400, 'jour', 'jours'], [3600, 'heure', 'heures'], [60, 'minute', 'minutes']]
    : [[86400, 'day', 'days'], [3600, 'hour', 'hours'], [60, 'minute', 'minutes']];
  for (const [n, one, many] of units) {
    const v = Math.floor(s / n);
    if (v) return lang === 'fr' ? `il y a ${v} ${v > 1 ? many : one}` : `${v} ${v > 1 ? many : one} ago`;
  }
  return lang === 'fr' ? 'à l’instant' : 'just now';
};

// ---- release notifications
const seen = +store.get('f9-seen') || 0;
const unread = releases.filter((r) => r.date > seen).length;
$('#badge').textContent = unread;
$('#badge').hidden = !unread;
function renderNotifs() {
  $('#notifs').replaceChildren();
  for (const r of releases) {
    const a = document.createElement('a');
    a.href = `${root}pages/${r.slug}.html`;
    a.textContent = `${r.event === 'update' ? t('notifUpdate') : t('notifNew')}: ${r.title} (${ago(r.date)})`;
    if (r.date > seen) a.className = 'unread';
    $('#notifs').append(a);
  }
  if (!releases.length) $('#notifs').textContent = t('notifs');
}
$('#bell').addEventListener('click', () => {
  $('#notifs').hidden = !$('#notifs').hidden;
  $('#badge').hidden = true;
  if (releases.length) store.set('f9-seen', releases[0].date);
});

// ---- categories and search (list page)
function filter() {
  if (!$('#heading')) return;
  const cat = decodeURIComponent(location.hash.slice(1)) || 'All';
  const q = $('#search').value.trim().toLowerCase();
  let n = 0;
  $$('.post').forEach((p) => {
    p.hidden = (cat !== 'All' && p.dataset.cat !== cat) || !p.dataset.title.includes(q);
    if (!p.hidden) p.querySelector('.rank').textContent = ++n;
  });
  $('#empty').hidden = n > 0;
  $('#heading').textContent = cat === 'All' ? (lang === 'fr' ? 'Toutes les apps' : 'All apps') : cat;
  $$('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.cat === cat));
}
addEventListener('hashchange', filter);
$('#search').addEventListener('input', filter);
$('#search').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !$('#heading')) location.href = `${root}index.html?q=${encodeURIComponent(e.target.value)}`;
});
$('#search').value = new URLSearchParams(location.search).get('q') || '';

// ---- download counter (only counts when served by build.py)
function count(slug) {
  if (!slug) return;
  fetch(`/api/download/${slug}`, { method: 'POST', headers: { 'X-Shop': '1' }, keepalive: true })
    .then((r) => {
      if (r.ok) $$(`[data-count="${slug}"]`).forEach((e) => { e.textContent = +e.textContent + 1; });
    }).catch(() => {});
}
$$('.dl').forEach((a) => a.addEventListener('click', () => count(a.dataset.slug)));

// ---- status box
let state = { key: 'st.off', kind: 'off', p: {} };
function say(key, kind = 'off', p = {}) {
  state = { key, kind, p };
  $('#status').textContent = t(key, p);
  $('#status').dataset.kind = kind;
}
const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

// what went wrong -> a sentence the person can act on
function explain(e) {
  const m = String(e?.message || e);
  if (e?.name === 'NotFoundError') return ['er.nodev', 'off'];
  if (e?.name === 'SecurityError') return ['er.security', 'err'];
  if (e?.name === 'NetworkError' || e?.name === 'InvalidStateError') {
    return [/disconnect|no device|lost/i.test(m) ? 'er.unplug' : 'er.busy', 'err', {}];
  }
  const code = e?.code || '', P = e?.params || {};
  if (code === 'er.nousb') return ['er.nousb', 'err'];
  if (code === 'calc.updateFirst' || code === 'calc.pickMismatch') return ['er.update', 'err'];
  if (code === 'calc.n0100') return ['er.n0100', 'err'];
  if (code === 'calc.tooOld' || code === 'calc.noKernel' || code === 'calc.noUserland' || code === 'calc.unknownUserland' || code === 'calc.unknownModel') return ['er.tooOld', 'err'];
  if (code.startsWith('calc.unofficial.')) return ['er.unofficial', 'err', { reason: code.split('.').pop() }];
  if (code === 'install.tooBig' || code === 'install.tooBigKeep' || code === 'install.noRoom') return ['er.full', 'err', { name: P.name || '', over: kb(P.over || 0) }];
  if (code === 'install.pastArea') return ['er.pastArea', 'err', { name: P.name || '' }];
  if (code === 'install.verify') return ['er.verify', 'err', { address: P.address }];
  if (code === 'link.failed') return ['er.link', 'err', { name: e.appName || '', msg: P.msg || '' }];
  if (code === 'link.load' || code === 'link.notLoaded') return ['er.tools', 'err'];
  if (code === 'net.http') return ['er.net', 'err', { file: P.file }];
  if (code === 'eadk.fetch') return ['er.eadk', 'err'];
  if (code === 'dfu.noInterface' || code === 'dfu.noLayout') return ['er.busy', 'err'];
  if (code === 'needData') return ['er.needdata', 'err', { name: P.name }];
  if (code === 'notNwa') return ['er.notNwa', 'err'];
  return ['er.raw', 'err', { msg: m }];
}

// ---- calculator over USB
let calc = null, busy = false, lastInstalled = null, connecting = null;
const isNum = (d) => d.vendorId === 0x0483;

function showApps() {
  const free = calc.info.appsEnd - calc.scan.freeStart;
  $('#installed').replaceChildren(...calc.scan.apps.map((a) => {
    const li = document.createElement('li');
    li.textContent = a.name;
    const s = document.createElement('small');
    s.textContent = ' ' + kb(a.size);
    li.append(s);
    return li;
  }));
  $('#space').textContent = t('free', { free: kb(free) });
  $('#space').hidden = false;
  markInstalled();
}

function markInstalled() {
  const names = new Set((calc?.scan.apps || []).map((a) => a.name.toLowerCase()));
  $$('.post').forEach((p) => {
    const b = p.querySelector('.install');
    p.classList.toggle('has', names.has(b.dataset.name.toLowerCase()));
  });
}

function forget() {
  calc = null;
  $('#installed').replaceChildren();
  $('#space').hidden = true;
  markInstalled();
}

async function open(device) {
  const dfu = new Dfu(device);
  try {
    say('st.reading', 'busy');
    await dfu.open();
    const info = await readInfo(dfu);
    if (info.limited) throw Object.assign(new Error('outdated'), { code: 'calc.updateFirst' });
    const scan = await scanApps(dfu, info);
    calc = { device, dfu, info, scan };
  } catch (e) {
    await dfu.close().catch(() => {});
    throw e;
  }
  showApps();
  const names = lastInstalled && lastInstalled.every((n) => calc.scan.apps.some((a) => a.name.toLowerCase() === n.toLowerCase()))
    ? lastInstalled.join(', ') : null;
  lastInstalled = null;
  const p = { model: calc.info.model, version: calc.info.version, names };
  say(names ? 'st.verified' : 'st.ok', 'ok', p);
  return calc;
}

// the USB prompt needs a click; a calculator already allowed once is found again without any
async function connect({ prompt = true } = {}) {
  if (calc) return calc;
  if (connecting) return connecting;
  connecting = (async () => {
    if (!navigator.usb) throw Object.assign(new Error('no WebUSB'), { code: 'er.nousb' });
    let device = (await navigator.usb.getDevices()).find(isNum);
    if (!device) {
      if (!prompt) return null;
      device = await navigator.usb.requestDevice({ filters: [{ vendorId: 0x0483 }] });
    }
    return open(device);
  })();
  try { return await connecting; } finally { connecting = null; }
}

async function autoConnect() {
  if (busy || calc || !navigator.usb) return;
  busy = true;
  try { await connect({ prompt: false }); }
  catch (e) { const [k, kind, p] = explain(e); say(k, kind, p); }
  finally { busy = false; }
}

// after an install the calculator restarts and shows up again: wait for it, so the list proves it worked
async function waitForReturn() {
  say('st.waiting', 'busy');
  for (let i = 0; i < 20 && !calc; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    if (busy) continue;
    busy = true;
    try { if (await connect({ prompt: false })) break; } catch { /* still restarting */ } finally { busy = false; }
  }
  if (!calc && state.key === 'st.waiting') say('st.off', 'off');
}

navigator.usb?.addEventListener('connect', (e) => { if (isNum(e.device)) setTimeout(autoConnect, 600); });
navigator.usb?.addEventListener('disconnect', (e) => {
  if (calc?.device !== e.device) return;
  forget();
  if (!busy) say('st.unplugged', 'off');
});

async function bytes(url) {
  const r = await fetch(url);
  if (!r.ok) throw Object.assign(new Error(`${url}: ${r.status}`), { code: 'net.http', params: { file: url } });
  return new Uint8Array(await r.arrayBuffer());
}

async function job(work) {
  if (busy) return;
  busy = true;
  document.body.classList.add('busy');
  try {
    await work();
  } catch (e) {
    console.error(e);
    const [k, kind, p] = explain(e);
    say(k, kind, p);
  } finally {
    busy = false;
    document.body.classList.remove('busy');
    $('#progress').hidden = true;
  }
}

// items: [{ name?, slug?, nwa: url | Uint8Array, extra?: url | Uint8Array }]
async function installApps(items) {
  const { dfu, info, scan } = await connect();  // first, while the click still allows the USB prompt
  const label = () => items.map((i) => i.name || i.file).join(', ');
  say('st.prep', 'busy', { names: label() });
  await loadTools(`${root}assets/vendor/`, () => getEadk(`${root}assets/vendor/`));
  say('st.prep', 'busy', { names: label() });
  const apps = [];
  for (const i of items) {
    const nwa = i.nwa instanceof Uint8Array ? i.nwa : await bytes(i.nwa);
    const data = !i.extra ? undefined : i.extra instanceof Uint8Array ? i.extra : await bytes(i.extra);
    if (!i.name) {  // a dropped file: its real name comes from a trial link
      const mem = { flashStart: scan.freeStart, flashLength: info.appsEnd - scan.freeStart, ramStart: info.appsRamStart,
        ramLength: info.appsRamEnd - info.appsRamStart, trampoline: info.trampoline };
      const r = await inspectNwa(nwa, mem, data);
      if (r.needsData) throw Object.assign(new Error('needs data'), { code: 'needData', params: { name: i.file } });
      i.name = r.name || i.file.replace(/\.nwa$/i, '');
    }
    apps.push({ name: i.name, nwa, data, slug: i.slug });
  }
  const dups = apps.filter((a) => scan.apps.some((x) => x.name.toLowerCase() === a.name.toLowerCase()));
  if (dups.length && !confirm(t('st.dup', { names: dups.map((a) => a.name).join(', ') }))) { say('st.ok', 'ok', { model: info.model, version: info.version }); return; }
  apps.sort((a, b) => a.nwa.length - b.nwa.length);  // the biggest last: only the last one may be placed too far
  let plan;
  try { plan = await planInstall(info, scan, apps, { keep: true }); }
  catch (e) { if (e.code === 'link.failed') e.appName = label(); throw e; }
  const names = apps.map((a) => a.name).join(', ');
  $('#progress').hidden = false;
  $('#progress').value = 0;
  say('st.install', 'busy', { names, pct: 0 });
  await writeInstall(dfu, info, plan, (p) => {
    $('#progress').value = p;
    say('st.install', 'busy', { names, pct: Math.round(p * 100) });
  });
  apps.forEach((a) => count(a.slug));
  lastInstalled = apps.map((a) => a.name);
  await dfu.leave(info.appsStart).catch(() => {});
  await dfu.close().catch(() => {});
  forget();
  say('st.done', 'ok', { names });
  $$('.pick:checked').forEach((c) => { c.checked = false; });
  updateCart();
  setTimeout(() => waitForReturn(), 0);
}

$('#connect').addEventListener('click', () => job(connect));

$$('.install').forEach((button) => button.addEventListener('click', () => job(() => {
  const { slug, name, nwa, extra } = button.dataset;
  return installApps([{ slug, name, nwa, extra }]);
})));

// ---- several apps at once
function updateCart() {
  const picked = $$('.pick:checked').map((c) => c.closest('.post').querySelector('.install'));
  const size = picked.reduce((n, b) => n + (+b.dataset.size || 0), 0);
  $('#cart').hidden = !picked.length;
  $('#cartCount').textContent = t('cartCount', { n: picked.length, size: kb(size) });
  document.body.classList.toggle('cart', picked.length > 0);
}
$$('.pick').forEach((c) => c.addEventListener('change', updateCart));
$('#cartClear').addEventListener('click', () => { $$('.pick:checked').forEach((c) => { c.checked = false; }); updateCart(); });
$('#cartInstall').addEventListener('click', () => job(() => installApps(
  $$('.pick:checked').map((c) => c.closest('.post').querySelector('.install').dataset)
    .map(({ slug, name, nwa, extra }) => ({ slug, name, nwa, extra })))));

// ---- your own .nwa files: drop them on the page, or pick them
async function installFiles(files) {
  const stem = (f) => f.name.replace(/\.[^.]+$/, '').toLowerCase();
  const nwas = files.filter((f) => /\.nwa$/i.test(f.name));
  if (!nwas.length) throw Object.assign(new Error('not nwa'), { code: 'notNwa' });
  const datas = files.filter((f) => /\.(bin|dat)$/i.test(f.name));
  const items = [];
  for (const f of nwas) {
    const d = datas.find((x) => stem(x) === stem(f));
    items.push({ file: f.name, nwa: new Uint8Array(await f.arrayBuffer()), extra: d ? new Uint8Array(await d.arrayBuffer()) : undefined });
  }
  return installApps(items);
}
$('#own').addEventListener('click', () => $('#ownInput').click());
$('#ownInput').addEventListener('change', (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  if (files.length) job(() => installFiles(files));
});
let depth = 0;
const hasFiles = (e) => e.dataTransfer?.types?.includes('Files');
addEventListener('dragenter', (e) => { if (hasFiles(e)) { depth++; $('#drop').hidden = false; } });
addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; $('#drop').hidden = true; } });
addEventListener('drop', (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  depth = 0;
  $('#drop').hidden = true;
  const files = [...e.dataTransfer.files];
  job(() => installFiles(files));
});

// ---- language switch and first render
function render() {
  document.documentElement.lang = lang;
  $$('[data-i18n]').forEach((e) => { e.innerHTML = t(e.dataset.i18n); });
  $$('.tag').forEach((e) => { e.textContent = t('installedTag'); });
  $$('time[data-t]').forEach((e) => { e.textContent = ago(+e.dataset.t); });
  $('#lang').textContent = lang === 'fr' ? 'EN' : 'FR';
  $('#search').placeholder = lang === 'fr' ? 'rechercher' : 'search';
  renderNotifs();
  filter();
  updateCart();
  say(state.key, state.kind, state.p);
  if (calc) showApps();
}
$('#lang').addEventListener('click', () => { lang = lang === 'fr' ? 'en' : 'fr'; store.set('f9-lang', lang); render(); });
render();
autoConnect();
