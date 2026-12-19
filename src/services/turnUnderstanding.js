/**
 * Devnexes AI — Turn Understanding
 * ------------------------------------------------------------------
 * One deterministic read of the user's message before planning:
 * language, follow-up references, pasted payloads (URL / SQL / CSV),
 * requested deliverables and ambiguity. The planner receives a compact
 * brief so it stops defaulting to "analysis" and picks the right tool.
 */

const FOLLOW_UP_RE = /\b(?:isko|isay|ise|usko|usay|uske|uski|that|this|it|previous|pichl[aei]|same|continue|aage|aur|also|upar|above|wahi)\b/i;
const CODE_WORDS = /\b(?:code|script|program|function|class|component|api|html|css|javascript|typescript|react|jsx|tsx|python|django|flask|pandas|numpy|java|c\+\+|cpp|csharp|node(?:\.js)?|express|regex|algorithm)\b/i;
const BUILD_VERBS = /\b(?:write|create|build|make|generate|implement|develop|code|design|program|fix|debug|refactor|optimize|banao|bnao|bana|bana do|likho|likh do|likh dein)\b/i;
const IMAGE_SUBJECT = /\b(?:image|picture|photo|pic|illustration|drawing|artwork|logo|wallpaper|avatar|icon|poster)\b/i;
const IMAGE_ACTION = /\b(?:generate|create|make|draw|design|render|banao|bnao|bana|bana do|bnado|banti|banty|bnti|bnty|banaen|bana sakte|chahiye|chahiya)\b/i;
const SPEED_NET = /\b(?:internet|net|network|wifi|wi-fi|broadband|connection|4g|5g|lte)\b/i;
const SPEED_WORD = /\b(?:speed|bandwidth|mbps|kbps|ping|latency|fast|slow|tez|download|upload)\b/i;

export function analyzeTurn(prompt = '', history = []) {
  const raw = String(prompt || '');
  const lower = raw.toLowerCase();
  if (!raw.trim()) return null;

  const urduScript = /[\u0600-\u06FF]/.test(raw);
  const romanUrdu = /\b(?:hai|hain|karo|kya|kaise|mera|meri|mujhe|batao|chahiye|nahi|kar|ka|ki|ke|ha|hy|kijiye|kijye|bhai)\b/i.test(lower);
  const language = urduScript ? 'urdu' : romanUrdu ? 'roman-urdu' : 'english';

  const url = (raw.match(/https?:\/\/[^\s<>"')\]]+/i) || [])[0]?.replace(/[.,;!?]+$/, '') || '';
  const hasDocument = /\[UNTRUSTED DOCUMENT|Attached document:/i.test(raw);
  const hasCodeFence = /```/.test(raw);
  const csvLines = raw.split('\n').filter(line => line.includes(','));
  const hasCsv = !hasDocument
    ? csvLines.length >= 2 && csvLines[0].split(',').length >= 2
    : /\[UNTRUSTED DOCUMENT [^\]]*\(CSV\)/i.test(raw) || /```(?:csv|tsv)\b/i.test(raw);
  const hasSql = /```sql/i.test(raw)
    || /\b(?:insert\s+into|update\s+\w+\s+set|delete\s+from|create\s+table|alter\s+table)\b/i.test(raw)
    || (/\b(?:select|with)\b[\s\S]{0,400}\bfrom\b/i.test(raw) && /\b(?:where|join|group\s+by|order\s+by|having|limit|;)\b/i.test(raw));

  const askingHow = /^(?:how|what|why|kaise|kya)\b/i.test(lower.trim());
  const imageWanted = IMAGE_SUBJECT.test(lower) && IMAGE_ACTION.test(lower)
    && (!askingHow || /\b(?:banao|bnao|bana do|bnado)\b/i.test(lower));
  const speedWanted = (SPEED_NET.test(lower) && SPEED_WORD.test(lower)
      && /\b(?:kitni|kitna|kitne|kya|check|test|measure|how fast|how slow|my|mera|meri|slow)\b/i.test(lower))
    || /\b(?:speed\s*test|speedtest)\b/i.test(lower);
  const codeWanted = !hasCsv && !hasSql && CODE_WORDS.test(lower) && BUILD_VERBS.test(lower)
    && !/\b(?:essay|poem|story|article|blog post|letter|speech)\b/i.test(lower);
  const lookupWanted = /\b(?:wikipedia|dictionary|definition|meaning|define|matlab)\b/i.test(lower);

  const wordCount = raw.trim().split(/\s+/).length;
  const isFollowUp = Array.isArray(history) && history.length > 0 && (FOLLOW_UP_RE.test(lower) || wordCount <= 4);
  const isClearQuestion = /^(?:what|who|when|where|why|how|explain|define|kya|kaun|kab|kahan|kyun|kaise)\b/i.test(lower.trim());
  const ambiguous = wordCount <= 4 && !isClearQuestion && !url && !hasCsv && !hasSql && !hasCodeFence && !imageWanted && !speedWanted;

  const tools = [];
  if (url) tools.push('urlread');
  if (hasSql) tools.push('sql');
  if (hasCsv) tools.push('csv');
  if (imageWanted) tools.push('imagegen');
  if (speedWanted) tools.push('speedtest');
  if (codeWanted) tools.push('code');
  if (lookupWanted) tools.push('lookup');
  if (/\b(?:weather|mausam|forecast|barish|humidity)\b/i.test(lower)) tools.push('weather');
  if (/\b(?:rate|exchange|convert|usd|pkr|eur|gbp|btc|bitcoin|crypto)\b/i.test(lower) && /\b(?:rate|price|convert|kitna|exchange|worth)\b/i.test(lower)) tools.push('rates');
  if (/\bfavicon\b/i.test(lower)) tools.push('favicon');
  if (/\b(?:flowchart|flow chart|process flow)\b/i.test(lower)) tools.push('flowchart');

  return {
    language,
    isFollowUp,
    url,
    hasCodeFence,
    hasSql,
    hasCsv,
    imageWanted,
    speedWanted,
    codeWanted,
    lookupWanted,
    ambiguous,
    wordCount,
    tools: [...new Set(tools)]
  };
}

export function formatTurnBrief(brief) {
  if (!brief) return '';
  const lines = [
    `Language: ${brief.language}`,
    brief.isFollowUp ? 'Follow-up: resolve isko/that/previous against the conversation.' : '',
    brief.ambiguous ? 'Ambiguous: a short open clarifying question may be better than guessing.' : '',
    brief.url ? `URL present: ${brief.url}` : '',
    brief.hasSql ? 'SQL payload present.' : '',
    brief.hasCsv ? 'CSV/table payload present.' : '',
    brief.tools.length ? `Likely tools: ${brief.tools.join(', ')}` : ''
  ].filter(Boolean);
  return lines.join('\n');
}
