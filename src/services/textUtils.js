/**
 * Devnexes AI — Small shared text helpers used by the planner and node runners.
 */

export function truncate(text, max = 2000) {
  const str = String(text ?? '');
  if (str.length <= max) return str;
  const head = Math.floor(max * 0.7);
  const tail = Math.max(0, max - head - 24);
  return `${str.slice(0, head)}\n…[truncated]…\n${str.slice(str.length - tail)}`;
}

/** Turn a natural-language request into a clean standalone search query. */
export function cleanSearchQuery(prompt = '') {
  const original = String(prompt || '').trim();
  if (!original) return '';
  const cleaned = original
    .replace(/^\s*\/[a-z]+\s*/i, '')
    .replace(/\b(?:please\s+)?(?:google|search(?:\s+on)?(?:\s+the)?(?:\s+web|\s+internet)?|web search|live search|internet(?:\s+se|\s+par|\s+pe)?|dhundo|dhoondo|khojo|talash karo|pata karo|search karo)\b/gi, ' ')
    .replace(/\b(?:ke bare mein|ke baray mein|ke baare mein|ke bare me|about|regarding)\b/gi, ' ')
    .replace(/^\s*(?:what is|what's|who is|tell me|batao|btao|mujhe batao|latest)\s+/i, (m) => (/latest/i.test(m) ? 'latest ' : ''))
    .replace(/[?!]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || original).slice(0, 220);
}

export function deriveResearchQueries(prompt = '', task = '') {
  const base = cleanSearchQuery(prompt) || cleanSearchQuery(task) || 'latest information';
  return Array.from(new Set([
    base,
    `${base} latest details`,
    `${base} analysis review`
  ])).slice(0, 3);
}

const LANGUAGE_WORDS = [
  'Roman Urdu', 'Urdu', 'English', 'Hindi', 'Arabic', 'French', 'Spanish', 'German',
  'Chinese', 'Japanese', 'Korean', 'Turkish', 'Russian', 'Portuguese', 'Italian',
  'Bengali', 'Punjabi', 'Sindhi', 'Pashto', 'Persian', 'Farsi', 'Dutch', 'Indonesian'
];

const LANGUAGE_CANONICAL = {
  'roman urdu': 'Roman Urdu',
  urdu: 'Urdu',
  english: 'English',
  hindi: 'Hindi',
  arabic: 'Arabic',
  french: 'French',
  spanish: 'Spanish',
  german: 'German',
  chinese: 'Chinese',
  japanese: 'Japanese',
  korean: 'Korean',
  turkish: 'Turkish',
  russian: 'Russian',
  portuguese: 'Portuguese',
  italian: 'Italian',
  bengali: 'Bengali',
  punjabi: 'Punjabi',
  sindhi: 'Sindhi',
  pashto: 'Pashto',
  persian: 'Persian',
  farsi: 'Persian',
  dutch: 'Dutch',
  indonesian: 'Indonesian'
};

export function canonicalLanguage(value = '') {
  const lower = String(value || '').trim().toLowerCase();
  if (!lower) return '';
  return LANGUAGE_CANONICAL[lower] || String(value).trim();
}

export function inferTargetLanguage(prompt = '') {
  const raw = String(prompt || '');
  const alternation = LANGUAGE_WORDS.join('|');
  const directed = raw.match(new RegExp(`\\b(?:to|into|in|mein|me|ma|zubaan\\s+mein|zaban\\s+mein)\\s+(${alternation})\\b`, 'i'));
  if (directed) return canonicalLanguage(directed[1]);
  const mentioned = raw.match(new RegExp(`\\b(${alternation})\\b`, 'i'));
  if (mentioned) return canonicalLanguage(mentioned[1]);
  return 'English';
}

export function extractAfterColon(text = '') {
  const str = String(text || '');
  const idx = str.indexOf(':');
  if (idx <= 0) return '';
  const rest = str.slice(idx + 1).trim();
  return rest.length >= 2 ? rest : '';
}

/** Extract the largest/primary fenced code block, or clean whole-response code. */
export function extractCodeFromResponse(text = '') {
  const raw = String(text || '').replace(/\r\n/g, '\n');
  const fenceRe = /```[ \t]*([a-zA-Z0-9_+.#-]*)[ \t]*\n([\s\S]*?)```/g;
  let best = null;
  for (const match of raw.matchAll(fenceRe)) {
    const language = (match[1] || '').toLowerCase();
    const body = match[2] || '';
    const score = body.length + (language && !['text', 'txt', 'md', 'markdown'].includes(language) ? 400 : 0);
    if (!best || score > best.score) best = { score, body };
  }
  if (best) return best.body.replace(/\n+$/, '').trim();
  // Unclosed fence (e.g. truncated stream): drop the opening fence line.
  const openOnly = raw.match(/^\s*```[a-zA-Z0-9_+.#-]*[ \t]*\n([\s\S]*)$/);
  if (openOnly) return openOnly[1].replace(/\n+$/, '').trim();
  // Stray closing fence at the end.
  return raw.replace(/\n?```\s*$/, '').trim();
}

const LANGUAGE_ALIASES = {
  js: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  py: 'python',
  'c++': 'cpp',
  cxx: 'cpp',
  'c#': 'csharp',
  cs: 'csharp',
  sh: 'bash',
  shell: 'bash',
  powershell: 'powershell',
  ps1: 'powershell',
  html5: 'html',
  css3: 'css',
  md: 'markdown',
  yml: 'yaml',
  '': 'html'
};

export function normalizeCodeLanguage(value = '') {
  const lower = String(value || '').trim().toLowerCase();
  return LANGUAGE_ALIASES[lower] || lower || 'html';
}
