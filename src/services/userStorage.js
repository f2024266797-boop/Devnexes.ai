/**
 * Devnexes AI — Per-user storage
 * ------------------------------------------------------------------
 * Every account gets its own localStorage namespace:
 *   devnexes_u_<userId>__<key>
 * The active user id is set right before the app reloads after sign-in,
 * so providers, chats, memory and settings all read the right section.
 * Theme and sidebar width stay device-wide.
 */

const ACTIVE_USER_KEY = 'devnexes_active_user_v1';
const MIGRATION_FLAG = 'devnexes_legacy_migrated_v1';

export function getActiveUserId() {
  try {
    return localStorage.getItem(ACTIVE_USER_KEY) || '';
  } catch {
    return '';
  }
}

export function setActiveUserId(id = '') {
  try {
    if (id) localStorage.setItem(ACTIVE_USER_KEY, id);
    else localStorage.removeItem(ACTIVE_USER_KEY);
  } catch { /* storage unavailable */ }
}

/** Namespaced key for the active user (plain key when signed out). */
export function scopedKey(base = '') {
  const id = getActiveUserId();
  return id ? `devnexes_u_${id}__${base}` : base;
}

export function readScoped(base, fallback = null) {
  try {
    const raw = localStorage.getItem(scopedKey(base));
    return raw === null ? fallback : raw;
  } catch {
    return fallback;
  }
}

export function writeScoped(base, value) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(scopedKey(base));
    else localStorage.setItem(scopedKey(base), String(value));
  } catch { /* quota / disabled */ }
}

export function removeScoped(base) {
  try {
    localStorage.removeItem(scopedKey(base));
  } catch { /* ignore */ }
}

// Data that existed before accounts were introduced. It is adopted by the
// first account only, so later users never inherit someone else's keys.
const LEGACY_KEYS = [
  'devnexes_conversations',
  'devnexes_active_id',
  'devnexes_selected_model',
  'devnexes_memory_v1',
  'answerLength',
  'devnexes_groq_key_1',
  'devnexes_groq_key_2',
  'devnexes_groq_key_3',
  'devnexes_gemini_key_1',
  'devnexes_gemini_key_2',
  'devnexes_gemini_key_3',
  'devnexes_tavily_key'
];

export function migrateLegacyData(userId) {
  if (!userId) return;
  try {
    if (localStorage.getItem(MIGRATION_FLAG)) return;
    for (const base of LEGACY_KEYS) {
      const legacy = localStorage.getItem(base);
      if (legacy === null || legacy === '') continue;
      const target = `devnexes_u_${userId}__${base}`;
      if (localStorage.getItem(target) === null) localStorage.setItem(target, legacy);
    }
    localStorage.setItem(MIGRATION_FLAG, userId);
  } catch { /* ignore */ }
}
