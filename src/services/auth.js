/**
 * Devnexes AI — Local accounts
 * ------------------------------------------------------------------
 * Multi-user sign-in for this device: accounts are stored in localStorage
 * with a salted PBKDF2-SHA256 password hash (never the password itself).
 * A session record keeps the user signed in across reloads.
 *
 * This is deliberately local-first (the app is BYO-key). For cross-device
 * accounts, swap these functions for the Vercel API in api/auth/*.
 */

import { migrateLegacyData, setActiveUserId } from './userStorage.js';

const ACCOUNTS_KEY = 'devnexes_accounts_v1';
const SESSION_KEY = 'devnexes_session_v1';
const ITERATIONS = 150000;

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage unavailable */ }
}

function randomId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch { /* insecure context */ }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readAccounts() {
  const list = readJson(ACCOUNTS_KEY, []);
  return Array.isArray(list) ? list.filter(account => account && account.id && account.email) : [];
}

async function hashPassword(password, salt) {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('This browser cannot hash passwords securely. Open the app over HTTPS or localhost.');
  }
  const encoder = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', encoder.encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: encoder.encode(String(salt)), iterations: ITERATIONS, hash: 'SHA-256' },
    base,
    256
  );
  return Array.from(new Uint8Array(bits)).map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a = '', b = '') {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function startSession(account) {
  writeJson(SESSION_KEY, { userId: account.id, createdAt: new Date().toISOString() });
  setActiveUserId(account.id);
  migrateLegacyData(account.id);
}

/** Current signed-in user (no password material), or null. */
export function getSession() {
  const session = readJson(SESSION_KEY, null);
  if (!session?.userId) return null;
  const account = readAccounts().find(item => item.id === session.userId);
  if (!account) {
    writeJson(SESSION_KEY, null);
    return null;
  }
  return { id: account.id, name: account.name, email: account.email, createdAt: account.createdAt };
}

export async function register({ name = '', email = '', password = '' } = {}) {
  const cleanName = String(name).trim().slice(0, 60);
  const cleanEmail = String(email).trim().toLowerCase().slice(0, 160);
  if (cleanName.length < 2) throw new Error('Please enter your name.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) throw new Error('Please enter a valid email address.');
  if (String(password).length < 8) throw new Error('Password must be at least 8 characters.');

  const accounts = readAccounts();
  if (accounts.some(account => account.email === cleanEmail)) {
    throw new Error('An account with this email already exists. Sign in instead.');
  }
  const salt = randomId();
  const hash = await hashPassword(password, salt);
  const account = { id: randomId(), name: cleanName, email: cleanEmail, salt, hash, createdAt: new Date().toISOString() };
  writeJson(ACCOUNTS_KEY, [...accounts, account]);
  startSession(account);
  return { id: account.id, name: account.name, email: account.email };
}

export async function login({ email = '', password = '' } = {}) {
  const cleanEmail = String(email).trim().toLowerCase();
  const account = readAccounts().find(item => item.email === cleanEmail);
  if (!account) throw new Error('Email or password is incorrect.');
  const hash = await hashPassword(password, account.salt);
  if (!constantTimeEqual(hash, account.hash)) throw new Error('Email or password is incorrect.');
  startSession(account);
  return { id: account.id, name: account.name, email: account.email };
}

export function logout() {
  writeJson(SESSION_KEY, null);
  setActiveUserId('');
}
