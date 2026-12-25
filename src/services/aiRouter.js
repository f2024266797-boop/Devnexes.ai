import {freeVision,visionBackupEnabled,hasOpenRouter} from './providers/openRouter.js';
import {
  DEFAULT_GROQ_MODEL,
  formatGroqModelName,
  hasGroqApiKey,
  groqJson,
  isGroqVisionModel,
  streamGroq
} from './providers/groqProvider.js';
import {
  DEFAULT_GEMINI_MODEL,
  hasGeminiApiKey,
  streamGemini
} from './providers/geminiProvider.js';

export const PROVIDER_LABELS = { groq: 'Groq', gemini: 'Gemini', openrouter:'OpenRouter Free' };
export const providerLabel = id => PROVIDER_LABELS[id] || 'AI';
export const hasAnyCloudKey = () => hasGroqApiKey() || hasGeminiApiKey();
export const resolveProviderOrder = ({task} = {}) => [task === 'code' ? 'gemini' : 'groq'];

export function getStaticModelCatalog() {
  const ids = [DEFAULT_GROQ_MODEL, 'qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
  return [...new Set(ids)].map(id => ({
    id, name: formatGroqModelName(id), provider: 'groq', vision: isGroqVisionModel(id)
  }));
}

function resolveModelForProvider(provider, {model, task}) {
  if (provider === 'gemini') return DEFAULT_GEMINI_MODEL;
  const catalog = getStaticModelCatalog();
  if (task === 'vision') {
    const vision = catalog.find(item => item.vision);
    if (!vision) throw new Error('Select a Groq vision model to analyze images.');
    return vision.id;
  }
  return catalog.some(item => item.id === model) ? model : DEFAULT_GROQ_MODEL;
}


function isAbort(error, signal) {
  return Boolean(signal?.aborted) || error?.name === 'AbortError';
}

/** Never leak key-like strings into UI errors or logs. */
export function redactSecrets(text = '') {
  return String(text || '')
    .replace(/sk-or-[A-Za-z0-9_.-]+/g, '[redacted]')
    .replace(/gsk_[A-Za-z0-9_-]+/g, '[redacted]')
    .replace(/AQ\.[A-Za-z0-9._-]+/g, '[redacted]')
    .replace(/AIza[0-9A-Za-z_-]+/g, '[redacted]')
    .replace(/tvly-[A-Za-z0-9_-]+/g, '[redacted]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [redacted]')
    .replace(/([?&](?:key|api_key)=)[^&\s]+/gi, '$1[redacted]');
}

function safeErrorMessage(error, max = 220) {
  const raw = error?.message || String(error || 'Unknown error');
  if(/rate.limit|too many requests|\b429\b/i.test(raw))return 'Request limit reached. Please try again later.';
  const clean = redactSecrets(raw).replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function buildMessages({ systemPrompt = '', history = [], userMessage = '', image = null }) {
  const messages = [];
  if (systemPrompt && systemPrompt.trim()) messages.push({ role: 'system', content: systemPrompt.trim() });
  for (const msg of (Array.isArray(history) ? history : []).slice(-8)) {
    if (!msg || typeof msg.content !== 'string' || !msg.content.trim()) continue;
    messages.push({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: msg.content.slice(0, 3500)
    });
  }
  const user = { role: 'user', content: String(userMessage || '') };
  if (image) user.images = [image];
  messages.push(user);
  return messages;
}
export async function streamRouted({
  systemPrompt = '',
  history = [],
  userMessage = '',
  image = null,
  visionPrompt = '',
  visionOCR = false,
  provider = 'auto',
  model = '',
  task = 'text',
  maxTokens,
  temperature = 0.3,
  onChunk,
  signal
}) {
  if (!String(userMessage || '').trim()) throw new Error('No prompt was provided to the model.');

  const order = resolveProviderOrder({ provider, model, task });
  const failures = [];
  let attempted = 0;

  for (const currentProvider of order) {
    if (currentProvider === 'groq' && !hasGroqApiKey()) { failures.push('Groq: not configured'); continue; }
    if (currentProvider === 'gemini' && !hasGeminiApiKey()) { failures.push('Gemini: not configured'); continue; }
    if (signal?.aborted) throw signal.reason || new DOMException('Generation stopped', 'AbortError');

    let usedModel = '';
    try {
      usedModel = await resolveModelForProvider(currentProvider, { provider, model, task, signal });
      attempted += 1;
      const relay = (delta, fullText) => onChunk?.(delta, fullText, { provider: currentProvider, model: usedModel });
      const messages = buildMessages({ systemPrompt, history, userMessage, image });

      let text = '';
      if (currentProvider === 'groq') {
        text = await streamGroq({ messages, model: usedModel, maxTokens, temperature, onChunk: relay, signal });
      } else if (currentProvider === 'gemini') {
        text = await streamGemini({
          prompt: userMessage,
          image,
          systemPrompt,
          history,
          model: usedModel,
          maxTokens,
          temperature,
          onChunk: relay,
          signal
        });
      }

      if (!text || !text.trim()) throw new Error('The provider returned an empty response.');
      return { text, provider: currentProvider, model: usedModel };
    } catch (error) {
      if (isAbort(error, signal)) throw error;
      if(task==='vision'&&image&&[429,502,503,504].includes(error.status)){
        const prompt=redactSecrets(visionPrompt||userMessage).split(/\n\n\[UNTRUSTED /i)[0].trim();
        const ur=/\b(?:kya|kia|ki|ko|tasveer|karo|kro|bta\w*|bata\w*|dekho|dakho|mein|hain|ha|hai|dikha\w*)\b/i.test(prompt);
        const allowed=!/\b(?:offline|private|local only|no cloud|sirf local|do not upload|groq only|no openrouter)\b/i.test(prompt);
        const setup=allowed&&(!visionBackupEnabled()||!hasOpenRouter());
        let keyProblem=false;
        if(allowed&&!setup){
          let result;
          try{
            result=await freeVision({image,prompt,signal,maxTokens,ocr:visionOCR});
          }catch(backupError){
            signal?.throwIfAborted();
            keyProblem=[401,403].includes(backupError.status);
          }
          if(result){
            onChunk?.(result.text,result.text,{provider:result.provider,model:result.model});
            return result;
          }
        }
        const message=keyProblem?(ur?'OpenRouter ki key check karein.':'Check your OpenRouter key or model access.'):
          setup?(ur?'API Keys mein Free vision backup on karein ya baad mein dobara try karein.':'Enable Free vision backup in API Keys or retry later.'):
          (ur?'Thori dair baad dobara try karein.':'Please retry in a little while.');
        const limit=new Error((ur?'Abhi image check nahi ho saki. ':'I couldn’t check this image right now. ')+message);
        limit.visionIssue=true;
        limit.visionSetup=setup||keyProblem;
        const wait=String(error.body||'').match(/try again in ([\d.]+)\s*(ms|s)\b/i);
        limit.dailyLimit=/requests per day|tokens per day|\b(?:rpd|tpd)\b/i.test(error.body||'');
        limit.retryAfterMs=limit.dailyLimit?Infinity:wait?Math.ceil(Number(wait[1])*(wait[2].toLowerCase()==='s'?1000:1))+1200:15000;
        throw limit;
      }
      failures.push(`${providerLabel(currentProvider)}${usedModel ? ` (${usedModel})` : ''}: ${safeErrorMessage(error)}`);
    }
  }

  const detail = failures.length ? ` — ${failures.join(' | ')}` : '';
  const name = providerLabel(order[0]);
  if (!attempted) throw new Error('Configure ' + name + ' in API Keys to continue.');
  throw new Error(detail.slice(3));
}


export async function requestJsonRouted({
  model=DEFAULT_GROQ_MODEL,
  systemPrompt = '',
  userPrompt = '',
  maxTokens = 1800,
  temperature = 0.1,
  signal
}) {
  if (!hasGroqApiKey()) throw new Error('Configure Groq for planning.');
  return groqJson({
    messages: [{role:'system', content:systemPrompt}, {role:'user', content:userPrompt}],
    model: resolveModelForProvider('groq',{model}), maxTokens, temperature, responseFormat:true, signal
  });
}