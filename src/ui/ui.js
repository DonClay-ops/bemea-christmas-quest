// DOM UI helpers: toasts, dialogue (typewriter), modal windows, HUD rendering.
import { audio } from '../core/audio.js';
import { store } from '../core/store.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
export const show = (el) => (typeof el === 'string' ? $(el) : el).classList.remove('hidden');
export const hide = (el) => (typeof el === 'string' ? $(el) : el).classList.add('hidden');

export function toast(msg, ms = 3600) {
  const t = h('div', { class: 'toast' }); t.innerHTML = msg;
  $('#toasts').append(t); setTimeout(() => t.remove(), ms);
}

// ---------------------------------------------------------------- dialogue
let dlg = null;
export function dialogueOpen() { return !!dlg; }
export function say(lines) {
  return new Promise((resolve) => {
    if (!lines?.length) return resolve();
    const box = $('#dialogue'); show(box);
    let i = 0, typing = null, full = '';
    const showLine = () => {
      const L = lines[i];
      $('#dlg-name').textContent = L.name || 'NOVA';
      $('#dlg-role').textContent = L.role || '';
      full = L.text; const el = $('#dlg-text'); el.textContent = '';
      L.onShow?.();
      if (store.settings.reducedMotion) { el.textContent = full; typing = null; return; }
      let c = 0; clearInterval(typing);
      typing = setInterval(() => { c += 2; el.textContent = full.slice(0, c); if (c % 6 === 0) audio.play('talk'); if (c >= full.length) { clearInterval(typing); typing = null; } }, 18);
    };
    const advance = () => {
      if (typing) { clearInterval(typing); typing = null; $('#dlg-text').textContent = full; return; }
      lines[i].onDone?.();
      i++;
      if (i >= lines.length) { close(); resolve(); } else showLine();
    };
    const onKey = (e) => { if (['KeyE', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); advance(); } };
    const onClick = (e) => { e.preventDefault(); advance(); };
    const close = () => { hide(box); removeEventListener('keydown', onKey, true); box.removeEventListener('mousedown', onClick); document.removeEventListener('mousedown', onDocClick); dlg = null; };
    const onDocClick = (e) => { if (document.pointerLockElement) advance(); };
    addEventListener('keydown', onKey, true);
    box.addEventListener('mousedown', onClick);
    setTimeout(() => document.addEventListener('mousedown', onDocClick), 50);
    dlg = { advance, close };
    showLine();
  });
}
export function advanceDialogue() { dlg?.advance(); }

// ---------------------------------------------------------------- modal
let modal = null;
export function modalOpen() { return !!modal; }
export function openModal({ kicker = '', title = '', build, onClose, closable = true, wide = false }) {
  closeModal(true);
  const m = $('#modal'); show(m);
  $('#modal-kicker').textContent = kicker; $('#modal-title').textContent = title;
  const body = $('#modal-body'); body.innerHTML = '';
  const msgEl = $('#modal-msg'); msgEl.textContent = ''; msgEl.className = '';
  $('.modal-box').style.width = wide ? 'min(1040px, 96vw)' : '';
  $('#modal-close').style.display = closable ? '' : 'none';
  const api = {
    body,
    msg(t, type = '') { msgEl.textContent = t; msgEl.className = type; if (type === 'err') audio.play('error'); },
    close: () => closeModal(),
  };
  modal = { onClose, api, opened: performance.now() };
  build?.(body, api);
  setTimeout(() => (body.querySelector('button, select, input, [tabindex="0"]') || $('#modal-close'))?.focus(), 30);
  return api;
}
export function closeModal(silent = false) {
  if (!modal) return;
  const m = modal; modal = null; hide('#modal');
  if (!silent) m.onClose?.();
}
$('#modal-close').addEventListener('click', () => closeModal());
addEventListener('keydown', (e) => { if (e.code === 'Escape' && modal && performance.now() - modal.opened > 400 && $('#modal-close').style.display !== 'none') { e.preventDefault(); closeModal(); } });

// Focus trap for keyboard users inside the modal
addEventListener('keydown', (e) => {
  if (!modal || e.key !== 'Tab') return;
  const f = $$('#modal button, #modal select, #modal input, #modal [tabindex="0"]').filter((x) => x.offsetParent !== null && !x.disabled);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

// ---------------------------------------------------------------- cinematic captions
export function cineStart(onSkip) {
  show('#cine'); $('#cine-caption').textContent = '';
  const btn = $('#cine-skip'); btn.onclick = () => onSkip?.();
}
export function cineCaption(t) { $('#cine-caption').textContent = t; }
export function cineEnd() { hide('#cine'); }
export function flash(dur = 0.6) {
  const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = store.settings.reducedMotion ? 0.3 : 0.85;
  requestAnimationFrame(() => { f.style.transition = `opacity ${dur}s ease`; f.style.opacity = 0; });
  // Fail-safe: some browsers pause CSS transitions (background tab, embedded view) and leave a
  // white haze over the game. Once the fade should be over, clear the overlay outright.
  clearTimeout(flash._t); flash._t = setTimeout(() => { f.style.transition = 'none'; f.style.opacity = 0; }, dur * 1000 + 150);
}
