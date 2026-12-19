/**
 * Devnexes AI — Local Ollama provider (optional third tier)
 * Keeps the original local-model behaviour: models are discovered from
 * /api/tags and streamed via /api/chat. Used only when the user selects a
 * local model or when no cloud key is configured.
 */

import { readEnv, stripThink } from './env.js';

export const OLLAMA_MODEL = readEnv('VITE_OLLAMA_MODEL') || 'qwen2.5vl:3b';
export const OLLAMA_BASE_URL = (readEnv('VITE_OLLAMA_BASE_URL') || 'http://localhost:11434').replace(/\/$/, '');

export function isOllamaVisionModel(modelName = '') {
  return /(?:qwen2\.5vl|qwen-vl|qwen3-vl|llava|vision|moondream|minicpm-v)/i.test(modelName);
}

function imageDataUrlToBase64(imageUrl) {
  if (typeof imageUrl !== 'string') return null;
  const comma = imageUrl.indexOf(',');
  return imageUrl.startsWith('data:image/') && comma !== -1 ? imageUrl.slice(comma + 1) : null;
}

function normalizeOllamaMessage(message) {
  const images = [];
  if (Array.isArray(message?.images)) {
    for (const img of message.images) {
      const b64 = imageDataUrlToBase64(img);
      if (b64) images.push(b64);
    }
  }
  let content = message?.content;
  if (Array.isArray(content)) {
    const text = content.filter(p => p?.type === 'text').map(p => p.text || '').join('\n');
    for (const part of content) {
      if (part?.type === 'image_url') {
        const b64 = imageDataUrlToBase64(part.image_url?.url);
        if (b64) images.push(b64);
      }
    }
    content = text;
  }
  return {
    role: message.role,
    content: typeof content === 'string' ? content : '',
    ...(images.length ? { images } : {})
  };
}

/** Discover installed Ollama models; returns [] when Ollama is not running. */
export async function listOllamaModels({ signal } = {}) {
  try {
    const timeout = AbortSignal.timeout(1800);
    const combined = signal && AbortSignal.any ? AbortSignal.any([signal, timeout]) : timeout;
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: combined });
    if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
    const data = await response.json();
    return (data.models || []).map(item => {
      const vision = isOllamaVisionModel(item.name);
      return {
        id: item.name,
        name: `${item.name} (Local)`,
        provider: 'ollama',
        vision,
        size: item.size
      };
    });
  } catch {
    return [];
  }
}

/** Quick reachability probe used before falling back to a local model. */
export async function isOllamaReachable({ signal } = {}) {
  const models = await listOllamaModels({ signal });
  return models.length > 0;
}

export async function streamOllama({
  messages,
  model = OLLAMA_MODEL,
  maxTokens,
  temperature = 0.3,
  onChunk,
  signal
}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new Error('The local model took too long to respond.')), 120_000);
  const onCallerAbort = () => controller.abort(signal?.reason || new DOMException('Generation stopped', 'AbortError'));
  signal?.addEventListener('abort', onCallerAbort, { once: true });

  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: messages.map(normalizeOllamaMessage),
        stream: true,
        options: { num_predict: maxTokens || 4096, temperature }
      }),
      signal: controller.signal
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => `HTTP ${response.status}`);
      const err = new Error(`Ollama error: ${errText.slice(0, 300)}`);
      err.status = response.status;
      throw err;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullRaw = '';
    let emitted = 0;
    let buffer = '';

    const consumeLine = (line) => {
      if (!line) return;
      try {
        const parsed = JSON.parse(line);
        const delta = parsed.message?.content || '';
        if (delta) {
          fullRaw += delta;
          const clean = stripThink(fullRaw);
          if (clean.length > emitted) {
            const outDelta = clean.slice(emitted);
            emitted = clean.length;
            onChunk?.(outDelta, clean);
          }
        }
      } catch { /* malformed frame */ }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl;
      while ((nl = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (line) consumeLine(line);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) consumeLine(buffer.trim());
    return stripThink(fullRaw);
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onCallerAbort);
  }
}
