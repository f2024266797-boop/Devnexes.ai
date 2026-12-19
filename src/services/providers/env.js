/**
 * Devnexes AI — Provider environment helpers.
 * Reads configuration from Vite's injected import.meta.env in the browser and
 * from process.env when the same service modules are exercised from Node
 * (smoke tests). Keys are never logged.
 */

import { scopedKey } from '../userStorage.js';

export function readEnv(name) {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[name]) {
      return String(import.meta.env[name]).trim();
    }
  } catch { /* import.meta.env not available */ }
  try {
    if (typeof process !== 'undefined' && process.env && process.env[name]) {
      return String(process.env[name]).trim();
    }
  } catch { /* process not available */ }
  return '';
}

export function readLocalStorage(key) {
  try {
    if (typeof localStorage === 'undefined') return '';
    return localStorage.getItem(scopedKey(key)) || '';
  } catch {
    return '';
  }
}

export function writeLocalStorage(key, value) {
  try {
    if (typeof localStorage === 'undefined') return;
    const storageKey = scopedKey(key);
    if (value === null || value === undefined || value === '') localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, String(value));
  } catch { /* storage unavailable / quota */ }
}

/** Reject obvious placeholders copied from .env.example */
export function isRealKey(key) {
  if (!key || typeof key !== 'string') return false;
  const trimmed = key.trim();
  if (trimmed.length < 20) return false;
  if (/(your_|_here|placeholder|example|changeme|xxxx)/i.test(trimmed)) return false;
  return true;
}

/** Mask a secret for status UIs (never returns the full key or a long prefix) */
export function maskKey(key) {
  if (!key) return '';
  const value = String(key);
  if (value.length <= 8) return '••••••••';
  return `••••••••${value.slice(-4)}`;
}

/**
 * Remove reasoning blocks emitted by some models (<think>...</think>).
 * An unfinished reasoning block is hidden until its closing tag arrives.
 */
export function stripThink(text = '') {
  if (!text) return '';
  return String(text)
    .replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '')
    .replace(/<think(?:ing)?>[\s\S]*$/i, '')
    .replace(/^\s+/, '');
}

/**
 * Incremental view over a streaming buffer. Callers push raw deltas and read
 * the clean full text; the UI always renders clean text (never reasoning).
 */
export function createThinkFilter() {
  let raw = '';
  return {
    push(delta) {
      if (delta) raw += delta;
      return stripThink(raw);
    },
    full() {
      return stripThink(raw);
    },
    raw() {
      return raw;
    }
  };
}
