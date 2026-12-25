/**
 * Devnexes AI — Groq Cloud provider
 * ------------------------------------------------------------------
 * Handles three Groq API keys with automatic failover:
 *   - HTTP 401/403  -> key marked invalid and skipped (next key tried)
 *   - HTTP 429      -> parsed cooldown ("try again in 7.5s") + rotation
 *   - 413 / ITPM    -> prune payload and/or clamp max_tokens, rotate key
 *   - model missing -> walk the Groq model chain (qwen -> gpt-oss-120b -> gpt-oss-20b)
 *
 * Exposes streaming chat (`streamGroq`) and JSON-mode completions (`groqJson`).
 */

import {
  providerFetch, readEnv, readLocalStorage, writeLocalStorage, isRealKey, maskKey, createThinkFilter, stripThink
} from './env.js';

const SLOT_COUNT = 3;
const HTTP_TIMEOUT_MS = 90_000;

export const GROQ_MODEL_CHAIN = ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'];

export const DEFAULT_GROQ_MODEL = (() => {
  const configured = readEnv('VITE_GROQ_MODEL') || readEnv('GROQ_MODEL');
  return configured || GROQ_MODEL_CHAIN[0];
})();

/** Friendly display names for Groq models (UI never shows raw slugs). */
export function formatGroqModelName(modelId = '') {
  const id = String(modelId || '');
  const known = {
    'qwen/qwen3.8-27b': 'Qwen 3.8 27B',
    'openai/gpt-oss-120b': 'GPT-OSS 120B',
    'openai/gpt-oss-20b': 'GPT-OSS 20B',
    'openai/gpt-oss-safeguard-20b': 'GPT-OSS Safeguard 20B',
    'allam-2-7b': 'ALLaM 2 7B',
    'llama-3.3-70b-versatile': 'Llama 3.3 70B',
    'llama-3.1-8b-instant': 'Llama 3.1 8B Instant'
  };
  if (known[id]) return known[id];
  const base = id.includes('/') ? id.split('/').pop() : id;
  return base
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** Models Groq hosts that are not chat models (audio / guardrails). */
export function isNonChatGroqModel(id = '') {
  const lower = String(id).toLowerCase();
  return (
    lower.includes('whisper') || lower.includes('tts') || lower.includes('orpheus') ||
    lower.includes('prompt-guard') || lower.includes('safeguard') || lower.includes('guard')
  );
}

export function isGroqVisionModel(id = '') {
  return /\b(vision|vl)\b/i.test(id) || /qwen|llava/i.test(id);
}

// ── Multi-key state ───────────────────────────────────────────────
const cooldowns = [0, 0, 0];
const invalidReasons = ['', '', ''];
let activeIndex = 0;

function envGroqKey(idx) {
  return (
    readEnv(`VITE_GROQ_API_KEY_${idx + 1}`) ||
    readEnv(`GROQ_API_KEY_${idx + 1}`) ||
    (idx === 0 ? (readEnv('VITE_GROQ_API_KEY') || readEnv('GROQ_API_KEY')) : '')
  );
}

/** Returns the three configured keys (localStorage override, then env). */
export function getGroqApiKeys() {
  return Array.from({ length: SLOT_COUNT }, (_, idx) => {
    const stored = readLocalStorage(`devnexes_groq_key_${idx + 1}`).trim();
    if (isRealKey(stored)) return stored;
    const envKey = envGroqKey(idx);
    return isRealKey(envKey) ? envKey : '';
  });
}

export function saveGroqApiKeys(keys = []) {
  keys.forEach((key, idx) => {
    if (idx >= SLOT_COUNT) return;
    const value = typeof key === 'string' ? key.trim() : '';
    writeLocalStorage(`devnexes_groq_key_${idx + 1}`, isRealKey(value) ? value : '');
  });
}

export function hasGroqApiKey() {
  return getGroqApiKeys().some(Boolean);
}

export function getGroqKeysStatus() {
  const keys = getGroqApiKeys();
  const now = Date.now();
  return keys.map((key, idx) => ({
    slot: idx + 1,
    provider: 'groq',
    configured: Boolean(key),
    isActive: idx === activeIndex && Boolean(key),
    inCooldown: cooldowns[idx] > now,
    cooldownRemainingMs: Math.max(0, cooldowns[idx] - now),
    invalid: Boolean(invalidReasons[idx]),
    invalidReason: invalidReasons[idx] || '',
    maskedKey: key ? maskKey(key) : ''
  }));
}

export function markGroqKeyCooldown(index, errorBody = '') {
  if (index < 0 || index >= SLOT_COUNT) return;
  let duration = 15_000;
  const match = String(errorBody).match(/try again in ([0-9.]+)\s*(ms|s)/i);
  if (match) {
    const value = parseFloat(match[1]);
    duration = (match[2].toLowerCase() === 'ms' ? value : value * 1000) + 1500;
    duration = Math.min(Math.max(duration, 2_000), 180_000);
  }
  cooldowns[index] = Date.now() + duration;
}

export function markGroqKeyInvalid(index, reason = 'Unauthorized') {
  if (index < 0 || index >= SLOT_COUNT) return;
  invalidReasons[index] = reason;
  cooldowns[index] = Date.now() + 30 * 60 * 1000;
}

/** Pick the next usable key (round-robin, skipping cooled-down/invalid keys). */
export function getAvailableGroqKey() {
  const keys = getGroqApiKeys();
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
    if (key && !invalidReasons[idx] && cooldowns[idx] < earliest) {
      earliest = cooldowns[idx];
      best = idx;
    }
  });
  if (best !== -1) {
    activeIndex = best;
    return { key: keys[best], index: best, warnCooldown: true };
  }
  return { key: null, index: -1 };
}

// ── Error classification ──────────────────────────────────────────
function isRateLimit(status, body = '') {
  if (status === 429) return true;
  const lower = String(body).toLowerCase();
  return lower.includes('rate limit') || lower.includes('rate_limit') || lower.includes('too many requests') || lower.includes('quota');
}
function isOutputTokenLimit(body = '') {
  const lower = String(body).toLowerCase();
  return lower.includes('otpm') || lower.includes('output tokens per minute');
}
function isInputTokenLimit(status, body = '') {
  const lower = String(body).toLowerCase();
  return status === 413 || lower.includes('itpm') || lower.includes('input tokens per minute') ||
    lower.includes('request too large') || lower.includes('limit 7000') || lower.includes('limit 8000');
}
function isModelGone(body = '') {
  const lower = String(body).toLowerCase();
  return lower.includes('model_not_found') || lower.includes('does not exist') ||
    lower.includes('decommissioned') || lower.includes('do not have access');
}
function isRestrictedModel(body = '') {
  const lower = String(body).toLowerCase();
  return lower.includes('safeguard') || lower.includes('model_terms_required') || lower.includes('terms');
}

function nextModel(current) {
  const chain = GROQ_MODEL_CHAIN.includes(DEFAULT_GROQ_MODEL)
    ? [DEFAULT_GROQ_MODEL, ...GROQ_MODEL_CHAIN.filter(m => m !== DEFAULT_GROQ_MODEL)]
    : [DEFAULT_GROQ_MODEL, ...GROQ_MODEL_CHAIN];
  const idx = chain.indexOf(current);
  if (idx === -1) return chain[0];
  return idx + 1 < chain.length ? chain[idx + 1] : chain[0];
}

// ── Message normalisation ─────────────────────────────────────────
function normalizeGroqMessage(msg) {
  const role = msg.role === 'assistant' ? 'assistant' : msg.role === 'system' ? 'system' : 'user';
  let rawContent = typeof msg.content === 'string' ? msg.content : '';
  if (rawContent.includes('data:image/')) {
    rawContent = rawContent.replace(/data:image\/[a-zA-Z0-9.+_-]+;base64,[A-Za-z0-9+/=]{60,}/g, '[Attached Image]');
  }
  if (Array.isArray(msg.images) && msg.images.length) {
    const content = [{ type: 'text', text: rawContent }];
    for (const img of msg.images) {
      if (typeof img !== 'string') continue;
      const url = img.startsWith('data:') ? img : `data:image/jpeg;base64,${img}`;
      content.push({ type: 'image_url', image_url: { url } });
    }
    return { role, content };
  }
  return { role, content: rawContent };
}

function clampMaxTokens(modelId, requested) {
  const req = Number(requested);
  if (req && req > 0) return Math.min(req, 4096);
  return 2048;
}

/** Shrink an oversized payload so ITPM-limited keys keep working. */
function pruneMessages(messages = []) {
  return messages.map(msg => ({
    ...msg,
    content: typeof msg.content === 'string'
      ? msg.content.replace(/data:image\/[^\s'"]+/g, '[Image]').slice(0, 1200)
      : msg.content
  }));
}

// ── Live model catalog ────────────────────────────────────────────
export async function listGroqModels({ signal } = {}) {
  const { key } = getAvailableGroqKey();
  if (!key) return [];
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${key}` },
      signal: signal || AbortSignal.timeout(6000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const models = (data.data || [])
      .filter(m => m && m.id && m.active !== false && !isNonChatGroqModel(m.id))
      .map(m => ({
        id: m.id,
        name: formatGroqModelName(m.id),
        provider: 'groq',
        vision: isGroqVisionModel(m.id)
      }));
    models.sort((a, b) => {
      const ia = GROQ_MODEL_CHAIN.indexOf(a.id);
      const ib = GROQ_MODEL_CHAIN.indexOf(b.id);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return a.name.localeCompare(b.name);
    });
    return models;
  } catch (error) {
    console.warn('[Groq] Could not read model catalog:', error.message);
    return [];
  }
}

// ── Low-level single-key streaming request ────────────────────────
async function executeGroqStream({ key, keyIndex, messages, model, maxTokens, temperature, onChunk, signal }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new Error('Groq took too long to respond.')), HTTP_TIMEOUT_MS);
  const onCallerAbort = () => controller.abort(signal?.reason || new DOMException('Generation stopped', 'AbortError'));
  signal?.addEventListener('abort', onCallerAbort, { once: true });

  try {
    const response = await providerFetch(key,model,'https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages: messages.map(normalizeGroqMessage),
        stream: true,
        temperature: temperature ?? 0.25,
        max_tokens: clampMaxTokens(model, maxTokens)
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => `HTTP ${response.status}`);
      const err = new Error(`Groq error (Key #${keyIndex + 1}, ${model}): ${errText.slice(0, 500)}`);
      err.status = response.status;
      err.body = errText;
      throw err;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const filter = createThinkFilter();
    let buffer = '';
    let cleanSoFar = '';
    let emittedCleanLen = 0;
    let finish='',doneFrame=false;

    const emit = () => {
      cleanSoFar = filter.full();
      if (cleanSoFar.length > emittedCleanLen) {
        const delta = cleanSoFar.slice(emittedCleanLen);
        emittedCleanLen = cleanSoFar.length;
        onChunk?.(delta, cleanSoFar);
      }
    };

    const consumeLine = (line) => {
      if (!line.startsWith('data:')) return;
      const payload = line.slice(5).trim();
      if(payload==='[DONE]'){doneFrame=true;return}
      if(!payload)return;
      try {
        const parsed = JSON.parse(payload);
        const choice = parsed.choices?.[0];
        if(choice?.finish_reason)finish=choice.finish_reason;
        const delta = choice?.delta?.content || '';
        if (delta) {
          filter.push(delta);
          emit();
        }
      } catch { /* partial JSON frame; ignore */ }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newlineIdx;
      while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, newlineIdx).trim();
        buffer = buffer.slice(newlineIdx + 1);
        if (line) consumeLine(line);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) consumeLine(buffer.trim());

    if(finish==='length')throw new Error('Output cut short by the model. Please try again.');
    if(!doneFrame&&!finish)throw new Error('Incomplete stream. Please try again.');
    const finalText = stripThink(filter.raw());
    if (finalText.length > emittedCleanLen) {
      onChunk?.(finalText.slice(emittedCleanLen), finalText);
    }
    return finalText || cleanSoFar;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onCallerAbort);
  }
}

// ── Public streaming API with failover ────────────────────────────
export async function streamGroq({
  messages,
  model = DEFAULT_GROQ_MODEL,
  maxTokens,
  temperature = 0.25,
  onChunk,
  signal
}) {
  const keys = getGroqApiKeys();
  const configured = keys.filter(Boolean).length;
  if (configured === 0) {
    throw new Error('No Groq API key configured. Add GROQ_API_KEY_1..3 to .env or in the API Keys panel.');
  }

  let currentModel = model || DEFAULT_GROQ_MODEL;
  let payload = [...messages];
  const hasImages=messages.some(m=>m.images?.length);
  const tokenBudget = maxTokens;
  let lastError = null;
  const maxAttempts = Math.max(configured * 3, 6);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const { key, index } = getAvailableGroqKey();
    if (!key) break;

    try {
      return await executeGroqStream({
        key, keyIndex: index, messages: payload, model: currentModel,
        maxTokens: tokenBudget, temperature, onChunk, signal
      });
    } catch (error) {
      lastError = error;
      if (signal?.aborted || error.name === 'AbortError') throw error;
      const status = error.status;
      const body = error.body || error.message || '';
      // Never drop a vision request onto a text-only model.
      if(hasImages&&status!==401&&status!==403)throw error;
      // Network failure / timeout is provider-wide, not key-specific: let the router fall back.
      if (!status) throw error;

      if (status === 401 || status === 403) {
        markGroqKeyInvalid(index, status === 401 ? 'Unauthorized (401)' : 'Forbidden (403)');
        continue;
      }
      if (isOutputTokenLimit(body)) {
        currentModel = nextModel(currentModel);
        markGroqKeyCooldown(index, body);
        continue;
      }
      if (isInputTokenLimit(status, body)) {
        payload = pruneMessages(payload);
        markGroqKeyCooldown(index, body);
        if (currentModel !== 'openai/gpt-oss-120b') currentModel = 'openai/gpt-oss-120b';
        continue;
      }
      if (isModelGone(body) || isRestrictedModel(body)) {
        const fallback = nextModel(currentModel);
        if (fallback && fallback !== currentModel) {
          currentModel = fallback;
          continue;
        }
      }
      if (isRateLimit(status, body)) {
        markGroqKeyCooldown(index, body);
        // After every full pass over the keys, downgrade to the next model tier.
        if ((attempt + 1) % configured === 0) {
          currentModel = nextModel(currentModel);
        }
        continue;
      }
      // Unknown provider error: rotate key once, otherwise stop.
      markGroqKeyCooldown(index, body);
    }
  }

  throw lastError || new Error('All Groq API keys are exhausted or unavailable.');
}

// ── Non-streaming JSON-mode call (planner, classifier) ────────────
export async function groqJson({
  messages,
  model = DEFAULT_GROQ_MODEL,
  maxTokens = 1800,
  temperature = 0.1,
  responseFormat = true,
  signal
}) {
  const keys = getGroqApiKeys();
  const configured = keys.filter(Boolean).length;
  if (configured === 0) throw new Error('No Groq API key configured.');

  let currentModel = model || DEFAULT_GROQ_MODEL;
  let payload = [...messages];
  let useResponseFormat = responseFormat;
  let lastError = null;
  const maxAttempts = Math.max(configured * 2, 5);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const { key, index } = getAvailableGroqKey();
    if (!key) break;

    const body = {
      model: currentModel,
      messages: payload.map(normalizeGroqMessage),
      temperature,
      stream: false,
      max_tokens: clampMaxTokens(currentModel, maxTokens)
    };
    if (useResponseFormat) body.response_format = { type: 'json_object' };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(new Error('Groq took too long to respond.')), 45_000);
    const onCallerAbort = () => controller.abort(signal?.reason || new DOMException('Aborted', 'AbortError'));
    signal?.addEventListener('abort', onCallerAbort, { once: true });

    try {
      const response = await providerFetch(key,model,'https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => `HTTP ${response.status}`);
        const err = new Error(`Groq JSON error (Key #${index + 1}, ${currentModel}): ${errText.slice(0, 400)}`);
        err.status = response.status;
        err.body = errText;
        throw err;
      }
      const data = await response.json();
      const text = data.choices?.[0]?.message?.content || '';
      return stripThink(text);
    } catch (error) {
      lastError = error;
      if (signal?.aborted || error.name === 'AbortError') throw error;
      const status = error.status;
      const errBody = error.body || error.message || '';
      if (!status) throw error;

      if (useResponseFormat && status === 400 && /response_format|json/i.test(errBody)) {
        useResponseFormat = false;
        continue;
      }
      if (status === 401 || status === 403) {
        markGroqKeyInvalid(index, status === 401 ? 'Unauthorized (401)' : 'Forbidden (403)');
        continue;
      }
      if (isOutputTokenLimit(errBody)) {
        maxTokens = Math.max(256, Math.floor((maxTokens || 1800) * 0.5));
        markGroqKeyCooldown(index, errBody);
        continue;
      }
      if (isInputTokenLimit(status, errBody)) {
        payload = pruneMessages(payload);
        markGroqKeyCooldown(index, errBody);
        if (currentModel !== 'openai/gpt-oss-120b') currentModel = 'openai/gpt-oss-120b';
        continue;
      }
      if (isModelGone(errBody) || isRestrictedModel(errBody)) {
        const fallback = nextModel(currentModel);
        if (fallback && fallback !== currentModel) { currentModel = fallback; continue; }
      }
      if (isRateLimit(status, errBody)) {
        markGroqKeyCooldown(index, errBody);
        if ((attempt + 1) % configured === 0) currentModel = nextModel(currentModel);
        continue;
      }
      markGroqKeyCooldown(index, errBody);
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', onCallerAbort);
    }
  }

  throw lastError || new Error('All Groq API keys are exhausted or unavailable.');
}

export const GROQ_STATIC_MODELS = GROQ_MODEL_CHAIN.map(id => ({
  id,
  name: formatGroqModelName(id),
  provider: 'groq',
  vision: isGroqVisionModel(id)
}));
