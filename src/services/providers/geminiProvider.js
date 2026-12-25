/**
 * Devnexes AI — Google Gemini provider
 * ------------------------------------------------------------------
 * Three-key failover client for the Gemini Generative Language API.
 * Used for code & canvas generation, multimodal vision/OCR and as the
 * secondary planning/synthesis provider alongside Groq.
 *
 * Failover rules mirror the Groq provider:
 *   - 401/403/API_KEY_INVALID -> key marked invalid, next key tried
 *   - 429 / RESOURCE_EXHAUSTED -> cooldown + next key
 *   - 404 / model unsupported -> walk model chain (default -> 2.5-flash -> flash-latest)
 */

import {
  providerFetch, readEnv, readLocalStorage, writeLocalStorage, isRealKey, maskKey, stripThink
} from './env.js';

const SLOT_COUNT = 3;
const COOLDOWN_MS = 60_000;
const HTTP_TIMEOUT_MS = 120_000;

export const DEFAULT_GEMINI_MODEL = readEnv('VITE_GEMINI_MODEL') || readEnv('GEMINI_MODEL') || 'gemini-2.5-flash';

export const GEMINI_MODEL_CHAIN = Array.from(new Set([
  DEFAULT_GEMINI_MODEL,
  'gemini-2.5-flash',
  'gemini-flash-latest'
]));

export function formatGeminiModelName(id = '') {
  const known = {
    'gemini-3-flash-preview': 'Gemini 3 Flash (Preview)',
    'gemini-2.5-flash': 'Gemini 2.5 Flash',
    'gemini-flash-latest': 'Gemini Flash (Latest)',
    'gemini-2.5-pro': 'Gemini 2.5 Pro'
  };
  if (known[id]) return known[id];
  return String(id)
    .replace(/^models\//, '')
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

// ── Multi-key state ───────────────────────────────────────────────
const cooldowns = [0, 0, 0];
const invalidReasons = ['', '', ''];
let activeIndex = 0;

function envGeminiKey(idx) {
  return (
    readEnv(`VITE_GEMINI_API_KEY_${idx + 1}`) ||
    readEnv(`GEMINI_API_KEY_${idx + 1}`) ||
    (idx === 0 ? (readEnv('VITE_GEMINI_API_KEY') || readEnv('GEMINI_API_KEY')) : '')
  );
}

export function getGeminiApiKeys() {
  return Array.from({ length: SLOT_COUNT }, (_, idx) => {
    const stored = readLocalStorage(`devnexes_gemini_key_${idx + 1}`).trim();
    if (isRealKey(stored)) return stored;
    const envKey = envGeminiKey(idx);
    return isRealKey(envKey) ? envKey : '';
  });
}

export function saveGeminiApiKeys(keys = []) {
  keys.forEach((key, idx) => {
    if (idx >= SLOT_COUNT) return;
    const value = typeof key === 'string' ? key.trim() : '';
    writeLocalStorage(`devnexes_gemini_key_${idx + 1}`, isRealKey(value) ? value : '');
  });
}

export function hasGeminiApiKey() {
  return getGeminiApiKeys().some(Boolean);
}

export function getGeminiKeysStatus() {
  const keys = getGeminiApiKeys();
  const now = Date.now();
  return keys.map((key, idx) => ({
    slot: idx + 1,
    provider: 'gemini',
    configured: Boolean(key),
    isActive: idx === activeIndex && Boolean(key),
    inCooldown: cooldowns[idx] > now,
    cooldownRemainingMs: Math.max(0, cooldowns[idx] - now),
    invalid: Boolean(invalidReasons[idx]),
    invalidReason: invalidReasons[idx] || '',
    maskedKey: key ? maskKey(key) : ''
  }));
}

export function markGeminiKeyCooldown(index, errorBody = '') {
  if (index < 0 || index >= SLOT_COUNT) return;
  let duration = COOLDOWN_MS;
  const match = String(errorBody).match(/retry(?:Delay|[-_ ]after)?["':\s]+(\d+(?:\.\d+)?)\s*s/i);
  if (match) duration = Math.min(Math.max(parseFloat(match[1]) * 1000 + 1000, 3000), 180_000);
  cooldowns[index] = Date.now() + duration;
}

export function markGeminiKeyInvalid(index, reason = 'Unauthorized') {
  if (index < 0 || index >= SLOT_COUNT) return;
  invalidReasons[index] = reason;
  cooldowns[index] = Date.now() + 30 * 60 * 1000;
}

export function getAvailableGeminiKey() {
  const keys = getGeminiApiKeys();
  const now = Date.now();
  if (keys[activeIndex] && !invalidReasons[activeIndex] && cooldowns[activeIndex] <= now) {
    return { key: keys[activeIndex], index: activeIndex };
  }
  for (let offset = 1; offset <= SLOT_COUNT; offset++) {
    const idx = (activeIndex + offset) % SLOT_COUNT;
    if (keys[idx] && !invalidReasons[idx] && cooldowns[idx] <= now) {
      activeIndex = idx;
      return { key: keys[idx], index: idx };
    }
  }
  // Every configured key is cooling down: pick the healthy one closest to recovery.
  // Rejected keys (401/403) are never retried automatically.
  let best = -1;
  let earliest = Infinity;
  keys.forEach((key, idx) => {
    if (key && !invalidReasons[idx] && cooldowns[idx] < earliest) { earliest = cooldowns[idx]; best = idx; }
  });
  if (best !== -1) {
    activeIndex = best;
    return { key: keys[best], index: best, warnCooldown: true };
  }
  return { key: null, index: -1 };
}

// ── Request building ──────────────────────────────────────────────
function dataUrlToInline(image) {
  if (typeof image !== 'string') return null;
  const match = image.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mime_type: match[1], data: match[2] };
}

function buildContents({ prompt, image, history = [] }) {
  const contents = [];
  if (Array.isArray(history)) {
    for (const msg of history.slice(-8)) {
      const role = msg.role === 'user' ? 'user' : 'model';
      if (typeof msg.content !== 'string') continue;
      const text = msg.content
        .replace(/```[\s\S]*?```/g, '[Code block omitted from history]')
        .slice(0, 1800)
        .trim();
      if (text) contents.push({ role, parts: [{ text }] });
    }
  }
  const parts = [];
  const inline = dataUrlToInline(image);
  if (inline) parts.push({ inline_data: inline });
  parts.push({ text: prompt });
  contents.push({ role: 'user', parts });
  return contents;
}

function isRateLimitStatus(status, body = '') {
  const lower = String(body).toLowerCase();
  return status === 429 || lower.includes('resource_exhausted') || lower.includes('quota') ||
    lower.includes('rate_limit') || lower.includes('too many requests');
}

function isModelMissing(status, body = '') {
  const lower = String(body).toLowerCase();
  return status === 404 || lower.includes('not_found') || lower.includes('is not supported') ||
    lower.includes('not available');
}

function isKeyInvalid(status, body = '') {
  const lower = String(body).toLowerCase();
  return status === 401 || status === 403 || lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') || lower.includes('permission_denied');
}

function friendlyGeminiError(status, body = '') {
  if (body.includes('API_KEY_SERVICE_BLOCKED') || body.includes('are blocked')) {
    return 'This Gemini key is blocked for the Generative Language API. Create a free key at https://aistudio.google.com/app/apikey';
  }
  try {
    const parsed = JSON.parse(body);
    return parsed.error?.message || body;
  } catch {
    return body;
  }
}

function nextGeminiModel(current) {
  const idx = GEMINI_MODEL_CHAIN.indexOf(current);
  if (idx === -1) return GEMINI_MODEL_CHAIN[0];
  return idx + 1 < GEMINI_MODEL_CHAIN.length ? GEMINI_MODEL_CHAIN[idx + 1] : GEMINI_MODEL_CHAIN[0];
}

function authHeaders(key) {
  const headers = { 'Content-Type': 'application/json' };
  if (key.startsWith('ya29.')) headers.Authorization = `Bearer ${key}`;
  else headers['x-goog-api-key'] = key;
  return headers;
}

// ── Low-level streaming call ──────────────────────────────────────
async function executeGeminiStream({
  key, keyIndex, model, prompt, image, systemPrompt, history, maxTokens, temperature, onChunk, signal
}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new Error('Gemini took too long to respond.')), HTTP_TIMEOUT_MS);
  const onCallerAbort = () => controller.abort(signal?.reason || new DOMException('Generation stopped', 'AbortError'));
  signal?.addEventListener('abort', onCallerAbort, { once: true });

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    const body = {
      contents: buildContents({ prompt, image, history }),
      generationConfig: {
        temperature: temperature ?? 0.3,
        maxOutputTokens: Math.min(Math.max(256, Number(maxTokens) || 4096), 8192)
      }
    };
    if (systemPrompt && systemPrompt.trim()) {
      body.systemInstruction = { parts: [{ text: systemPrompt.trim() }] };
    }

    const response = await providerFetch(key,model,url, {
      method: 'POST',
      headers: authHeaders(key),
      body: JSON.stringify(body),
      signal: controller.signal
    });

    if (!response.ok) {
      const raw = await response.text().catch(() => `HTTP ${response.status}`);
      const err = new Error(`Gemini error (Key #${keyIndex + 1}, ${model}): ${friendlyGeminiError(response.status, raw)}`);
      err.status = response.status;
      err.body = raw;
      throw err;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    let emitted = 0;

    const emit = () => {
      const clean = stripThink(full);
      if (clean.length > emitted) {
        const delta = clean.slice(emitted);
        emitted = clean.length;
        onChunk?.(delta, clean);
      }
    };

    const consumeData = (line) => {
      if (!line.startsWith('data:')) return;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') return;
      try {
        const parsed = JSON.parse(payload);
        const parts = parsed.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
          if (part.thought === true) continue;
          if (typeof part.text === 'string' && part.text) {
            full += part.text;
            emit();
          }
        }
      } catch { /* partial frame */ }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl;
      while ((nl = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (line) consumeData(line);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) consumeData(buffer.trim());

    const finalText = stripThink(full);
    if (finalText.length > emitted) onChunk?.(finalText.slice(emitted), finalText);
    return finalText;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onCallerAbort);
  }
}

// ── Public streaming API with failover ────────────────────────────
export async function streamGemini({
  prompt,
  image = null,
  systemPrompt = '',
  history = [],
  model = DEFAULT_GEMINI_MODEL,
  maxTokens = 4096,
  temperature = 0.3,
  onChunk,
  signal
}) {
  const keys = getGeminiApiKeys();
  const configured = keys.filter(Boolean).length;
  if (configured === 0) {
    throw new Error('No Gemini API key configured. Add GEMINI_API_KEY_1..3 to .env or in the API Keys panel.');
  }

  let currentModel = model || DEFAULT_GEMINI_MODEL;
  let lastError = null;
  let timeoutRetries = 0;
  const maxAttempts = Math.max(configured * 3, 6);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const { key, index } = getAvailableGeminiKey();
    if (!key) break;

    try {
      return await executeGeminiStream({
        key, keyIndex: index, model: currentModel, prompt, image, systemPrompt,
        history, maxTokens, temperature, onChunk, signal
      });
    } catch (error) {
      lastError = error;
      if (signal?.aborted || error.name === 'AbortError') throw error;
      const status = error.status;
      const body = error.body || error.message || '';
      // A timeout is usually a stalled model/key: rotate both before giving up
      // (capped so a dead network cannot loop for minutes).
      if (!status && /took too long/i.test(String(error.message || '')) && timeoutRetries < 2) {
        timeoutRetries++;
        markGeminiKeyCooldown(index, 'timeout');
        currentModel = nextGeminiModel(currentModel);
        continue;
      }
      // Network failure / timeout is provider-wide, not key-specific: let the router fall back.
      if (!status) throw error;

      if (isKeyInvalid(status, body)) {
        markGeminiKeyInvalid(index, status === 401 ? 'Unauthorized (401)' : 'Key rejected');
        continue;
      }
      if (status === 400 && /api key/i.test(body)) {
        markGeminiKeyInvalid(index, 'Invalid API key');
        continue;
      }
      if (isModelMissing(status, body)) {
        const fallback = nextGeminiModel(currentModel);
        if (fallback && fallback !== currentModel) { currentModel = fallback; continue; }
      }
      if (isRateLimitStatus(status, body)) {
        markGeminiKeyCooldown(index, body);
        if ((attempt + 1) % configured === 0) currentModel = nextGeminiModel(currentModel);
        continue;
      }
      if (status === 500 || status === 503 || status === 504) {
        markGeminiKeyCooldown(index, String(error.message));
        continue;
      }
      // 400 invalid argument or other non-retryable client error
      throw error;
    }
  }

  throw lastError || new Error('All Gemini API keys are exhausted or unavailable.');
}

// ── Non-streaming JSON call (planner fallback) ────────────────────
export async function geminiJson({
  prompt,
  systemPrompt = '',
  image = null,
  model = DEFAULT_GEMINI_MODEL,
  maxTokens = 1800,
  temperature = 0.1,
  signal
}) {
  const keys = getGeminiApiKeys();
  const configured = keys.filter(Boolean).length;
  if (configured === 0) throw new Error('No Gemini API key configured.');

  const maxAttempts = Math.max(configured * 2, 4);
  let lastError = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const { key, index } = getAvailableGeminiKey();
    if (!key) break;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(new Error('Gemini took too long to respond.')), 45_000);
    const onCallerAbort = () => controller.abort(signal?.reason || new DOMException('Aborted', 'AbortError'));
    signal?.addEventListener('abort', onCallerAbort, { once: true });

    try {
      const body = {
        contents: buildContents({ prompt, image }),
        generationConfig: {
          temperature,
          maxOutputTokens: Math.min(Math.max(256, Number(maxTokens) || 1800), 8192),
          responseMimeType: 'application/json'
        }
      };
      if (systemPrompt.trim()) body.systemInstruction = { parts: [{ text: systemPrompt }] };

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const response = await fetch(url, {
        method: 'POST',
        headers: authHeaders(key),
        body: JSON.stringify(body),
        signal: controller.signal
      });
      if (!response.ok) {
        const raw = await response.text().catch(() => `HTTP ${response.status}`);
        const err = new Error(`Gemini JSON error (Key #${index + 1}): ${friendlyGeminiError(response.status, raw)}`);
        err.status = response.status;
        err.body = raw;
        throw err;
      }
      const data = await response.json();
      const parts = data.candidates?.[0]?.content?.parts || [];
      const text = parts.filter(p => p.thought !== true).map(p => p.text || '').join('');
      return stripThink(text);
    } catch (error) {
      lastError = error;
      if (signal?.aborted || error.name === 'AbortError') throw error;
      const status = error.status;
      const errBody = error.body || error.message || '';
      if (!status) throw error;
      if (isKeyInvalid(status, errBody)) { markGeminiKeyInvalid(index, 'Invalid API key'); continue; }
      if (isRateLimitStatus(status, errBody)) { markGeminiKeyCooldown(index, errBody); continue; }
      if (status === 400) throw error;
      markGeminiKeyCooldown(index, errBody);
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', onCallerAbort);
    }
  }

  throw lastError || new Error('All Gemini API keys are exhausted.');
}

export const GEMINI_STATIC_MODELS = Array.from(new Set([
  DEFAULT_GEMINI_MODEL,
  'gemini-2.5-flash',
  'gemini-3-flash-preview'
])).map(id => ({
  id,
  name: formatGeminiModelName(id),
  provider: 'gemini',
  vision: true
}));
