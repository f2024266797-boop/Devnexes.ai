/**
 * Devnexes AI — Function Node Registry
 * ------------------------------------------------------------------
 * The single source of truth for every node type the planner may schedule
 * and the executor can run. Each entry documents what the node does, which
 * tool/provider powers it, and how the planner should use it.
 *
 * Adding a new capability = add one definition here + one executor in
 * nodeExecutors.js. The planner prompt, plan validator and trace UI all
 * read from this registry.
 */

export const MAX_PLAN_NODES = 8;
export const MAX_PLAN_STAGES = 6;

export const NODE_DEFINITIONS = {
  search: {
    id: 'search',
    label: 'Real-Time Web Search',
    shortLabel: 'Web Search',
    category: 'retrieval',
    icon: 'search',
    provider: 'Tavily / Wikipedia',
    needsImage: false,
    producesCode: false,
    description: 'Runs one optimized query through the live search chain (Tavily → Wikipedia → DuckDuckGo) and returns ranked sources with snippets.',
    plannerHint: 'Use for current events, factual lookups, prices, releases or anything time-sensitive. Always set searchQuery to a sharp standalone query.'
  },
  research: {
    id: 'research',
    label: 'Deep Research Brief',
    shortLabel: 'Deep Research',
    category: 'retrieval',
    icon: 'book',
    provider: 'Multi-query Search + Groq/Gemini',
    needsImage: false,
    producesCode: false,
    description: 'Fires 2–3 focused queries in parallel, merges and de-duplicates sources, then digests them into a cited research brief.',
    plannerHint: 'Use for broad, comparative or multi-angle questions. Set researchQueries to 2–3 distinct queries (array of strings).'
  },
  analysis: {
    id: 'analysis',
    label: 'Reasoning & Analysis',
    shortLabel: 'Analysis',
    category: 'reasoning',
    icon: 'sparkles',
    provider: 'Groq / Gemini',
    needsImage: false,
    producesCode: false,
    description: 'Deep reasoning, diagnosis, architecture, planning, explanation and drafting. Consumes earlier node outputs when listed in inputFrom.',
    plannerHint: 'Use ONLY when no specific node applies: pure reasoning, explanation, drafting, or combining earlier findings. Never use it as a default or for a task another node can do.'
  },
  vision: {
    id: 'vision',
    label: 'Vision & OCR Inspector',
    shortLabel: 'Vision / OCR',
    category: 'vision',
    icon: 'eye',
    provider: 'Gemini Vision / Groq',
    needsImage: true,
    producesCode: false,
    description: 'Inspects the attached image or screenshot: OCR text extraction, UI layout review, chart reading and error diagnosis.',
    plannerHint: 'Only valid when an image is attached. Usually a single stage-1 node is enough.'
  },
  code: {
    id: 'code',
    label: 'Code Generation',
    shortLabel: 'Code',
    category: 'code',
    icon: 'code',
    provider: 'Gemini → Ollama fallback',
    needsImage: false,
    producesCode: true,
    description: 'Generates 100% complete, runnable source code as a Canvas artifact. Can modify the previous code artifact from conversation history.',
    plannerHint: 'Use when the user asks to build/write/fix code or a UI. Set artifactLanguage (html, python, javascript, typescript, cpp, java, sql…) and artifactTitle (short file name).'
  },
  review: {
    id: 'review',
    label: 'Critical Review',
    shortLabel: 'Review',
    category: 'reasoning',
    icon: 'clipboard',
    provider: 'Groq / Gemini',
    needsImage: false,
    producesCode: false,
    description: 'Audits an earlier deliverable (code, plan or answer) for bugs, security issues, missing requirements and accuracy; returns a verdict with prioritised fixes.',
    plannerHint: 'Use after a code/analysis node when quality matters (production code, important decisions). Set reviewTarget to the node id being reviewed.'
  },
  cmd: {
    id: 'cmd',
    label: 'Terminal & Setup Commands',
    shortLabel: 'CLI',
    category: 'tool',
    icon: 'terminal',
    provider: 'Groq / Gemini',
    needsImage: false,
    producesCode: false,
    description: 'Produces exact, minimal copy-pasteable Windows PowerShell / CMD commands to install, run, test or deploy the project.',
    plannerHint: 'Use after a code node to provide local setup/run commands. Keep to 1–3 real commands.'
  },
  calc: {
    id: 'calc',
    label: 'Calculator Tool',
    shortLabel: 'Calculator',
    category: 'tool',
    icon: 'calculator',
    provider: 'Local deterministic tool',
    needsImage: false,
    producesCode: false,
    description: 'Evaluates arithmetic expressions deterministically (no LLM) — supports + - * / % ^, parentheses, percent, sqrt, sin/cos/tan, log, min/max, exponents and constants pi/e.',
    plannerHint: 'Use for any arithmetic or numeric computation. Set expression to the exact math expression, e.g. "(1250 * 0.17) + sqrt(144)".'
  },
  speedtest: {
    id: 'speedtest',
    label: 'Internet Speed Check',
    shortLabel: 'Speed Test',
    category: 'tool',
    icon: 'gauge',
    provider: 'Browser network (Cloudflare)',
    needsImage: false,
    producesCode: false,
    description: 'Measures the current connection from this browser: round-trip latency (ping) and real download throughput in Mbps, with live progress.',
    plannerHint: 'Use when the user asks about their internet speed, bandwidth, ping or connection quality. No extra fields needed.'
  },
  weather: {
    id: 'weather',
    label: 'Live Weather',
    shortLabel: 'Weather',
    category: 'retrieval',
    icon: 'cloud',
    provider: 'Open-Meteo',
    needsImage: false,
    producesCode: false,
    description: 'Current conditions plus a 4-day forecast for any city: temperature, feels-like, humidity, wind, rain chance.',
    plannerHint: 'Use for weather, temperature, rain or forecast questions. Set locationQuery to the city name in English (e.g. "Lahore").'
  },
  rates: {
    id: 'rates',
    label: 'Currency & Crypto Rates',
    shortLabel: 'Rates',
    category: 'retrieval',
    icon: 'coins',
    provider: 'open.er-api.com / CoinGecko',
    needsImage: false,
    producesCode: false,
    description: 'Live fiat exchange rates and crypto prices with conversion for a requested amount.',
    plannerHint: 'Use for exchange rates, currency conversion, dollar/rupee/euro rate or crypto price. Set rateFrom and rateTo to ISO codes (USD, PKR, EUR, BTC…) and rateAmount when an amount is given.'
  },
  urlread: {
    id: 'urlread',
    label: 'Read a Link',
    shortLabel: 'URL Reader',
    category: 'retrieval',
    icon: 'link',
    provider: 'Page fetch → reader fallback',
    needsImage: false,
    producesCode: false,
    description: 'Opens a URL the user pasted and extracts its readable text so it can be summarized, analysed or questioned.',
    plannerHint: 'Use whenever the user pastes a link or asks what a page says. Set targetUrl to the exact URL.'
  },
  lookup: {
    id: 'lookup',
    label: 'Wikipedia & Dictionary',
    shortLabel: 'Lookup',
    category: 'retrieval',
    icon: 'book',
    provider: 'Wikipedia / dictionaryapi.dev',
    needsImage: false,
    producesCode: false,
    description: 'Fetches a Wikipedia summary about a topic or a dictionary definition (part of speech, meanings, examples) for a word.',
    plannerHint: 'Use when the user explicitly asks for Wikipedia, an encyclopedia summary, a definition or "meaning of <word>". Set lookupMode to "wiki" or "dictionary" and lookupQuery to the topic or word.'
  },
  csv: {
    id: 'csv',
    label: 'CSV Analyzer',
    shortLabel: 'CSV',
    category: 'tool',
    icon: 'table',
    provider: 'Local parser',
    needsImage: false,
    producesCode: false,
    description: 'Parses pasted CSV, previews the rows, and computes per-column stats (min/max/avg/sum, unique, missing) plus a chart payload.',
    plannerHint: 'Use when the user pastes CSV/TSV data or asks to analyse a spreadsheet-like table. Put the raw data in sourceText.'
  },
  devtool: {
    id: 'devtool',
    label: 'Developer Toolbox',
    shortLabel: 'Dev Tool',
    category: 'tool',
    icon: 'wrench',
    provider: 'Local tools',
    needsImage: false,
    producesCode: false,
    description: 'Formats/validates JSON, converts JSON↔CSV, tests a regex against text, produces a line diff, or probes an HTTP URL.',
    plannerHint: 'Use for "format this JSON", "convert to CSV", "test this regex", "diff these two texts" or "check this API URL". Set devtoolMode to json|csv|regex|diff|http and fill sourceText/secondaryText/expression/targetUrl as needed.'
  },
  verify: {
    id: 'verify',
    label: 'Fact Check & Verify',
    shortLabel: 'Verify',
    category: 'reasoning',
    icon: 'shieldcheck',
    provider: 'Groq / Gemini',
    needsImage: false,
    producesCode: false,
    description: 'Audits earlier findings and the draft answer against the user request and the retrieved sources, flagging unsupported claims and fixing them.',
    plannerHint: 'Use after research/search/analysis when accuracy matters, or when the user says "verify", "fact check" or "double check". Set reviewTarget to the node being verified when there is one.'
  },
  imagegen: {
    id: 'imagegen',
    label: 'Image Generation',
    shortLabel: 'Image',
    category: 'media',
    icon: 'image',
    provider: 'Pollinations AI',
    needsImage: false,
    producesCode: false,
    description: 'Creates an image from a text prompt (Pollinations AI) and shows it inline with a full-size link.',
    plannerHint: 'Use when the user asks to generate, draw, create or design an image, picture, logo, illustration, wallpaper or avatar. Set imagePrompt to a vivid standalone description and imageAspect to square|landscape|portrait.'
  },
  sandbox: {
    id: 'sandbox',
    label: 'JS Sandbox Runner',
    shortLabel: 'Sandbox',
    category: 'tool',
    icon: 'terminal',
    provider: 'Sandboxed iframe',
    needsImage: false,
    producesCode: false,
    description: 'Runs a JavaScript snippet in an isolated sandbox (no network, no DOM, 4s limit) and returns its console output.',
    plannerHint: 'Use when the user asks to run/execute a JavaScript snippet or what it will print. Put the code in sourceText.'
  },
  sql: {
    id: 'sql',
    label: 'SQL Explainer',
    shortLabel: 'SQL',
    category: 'reasoning',
    icon: 'database',
    provider: 'Groq / Gemini',
    needsImage: false,
    producesCode: false,
    description: 'Explains, reviews and optimizes a SQL query: what it returns, join/filter issues, performance risks and a cleaner rewrite.',
    plannerHint: 'Use when the user pastes a SQL query or asks to explain, debug or optimize SQL. Put the query in sourceText.'
  },
  favicon: {
    id: 'favicon',
    label: 'Favicon Finder',
    shortLabel: 'Favicon',
    category: 'tool',
    icon: 'globe',
    provider: 'Favicon services',
    needsImage: false,
    producesCode: false,
    description: 'Finds the favicon for a website or domain and returns the icon plus ready-to-use HTML link tags.',
    plannerHint: 'Use when the user asks for a favicon or the icon of a site. Set targetUrl to the site URL or domain.'
  },
  translate: {
    id: 'translate',
    label: 'Translation',
    shortLabel: 'Translate',
    category: 'utility',
    icon: 'languages',
    provider: 'Groq / Gemini',
    needsImage: false,
    producesCode: false,
    description: 'Translates content between languages (Urdu, Roman Urdu, English, Arabic, Hindi, etc.) while preserving markdown formatting.',
    plannerHint: 'Use when the user asks to translate text or reply in another language. Set targetLanguage (e.g. "Urdu", "Roman Urdu", "English"). Put the text in sourceText, or leave empty to translate inputFrom content.'
  },
  summarize: {
    id: 'summarize',
    label: 'Summarize & Extract',
    shortLabel: 'Summarize',
    category: 'utility',
    icon: 'filetext',
    provider: 'Groq / Gemini',
    needsImage: false,
    producesCode: false,
    description: 'Condenses long text or earlier node outputs into crisp key points, actions or structured extraction.',
    plannerHint: 'Use when the user pastes long content to condense or asks for key points / TL;DR. Put the content in sourceText, or depend on inputFrom.'
  }
};

export const ALLOWED_NODE_TYPES = new Set(Object.keys(NODE_DEFINITIONS));

export function getNodeDefinition(type) {
  return NODE_DEFINITIONS[type] || NODE_DEFINITIONS.analysis;
}

export function isAllowedNodeType(type) {
  return ALLOWED_NODE_TYPES.has(type);
}

/** Catalog injected into the planner system prompt. */
export function buildPlannerNodeCatalog() {
  return Object.values(NODE_DEFINITIONS)
    .map(def => `- "${def.id}" (${def.label}) [${def.provider}]: ${def.description} ${def.plannerHint}`)
    .join('\n');
}

/** Extra JSON fields accepted per node type (validated in the orchestrator). */
export const NODE_EXTRA_FIELDS = {
  search: ['searchQuery'],
  research: ['researchQueries'],
  code: ['artifactLanguage', 'artifactTitle'],
  review: ['reviewTarget'],
  calc: ['expression'],
  translate: ['targetLanguage', 'sourceText'],
  summarize: ['sourceText'],
  weather: ['locationQuery'],
  rates: ['rateAmount', 'rateFrom', 'rateTo'],
  urlread: ['targetUrl'],
  lookup: ['lookupMode', 'lookupQuery'],
  csv: ['sourceText'],
  devtool: ['devtoolMode', 'sourceText', 'secondaryText', 'expression', 'targetUrl'],
  verify: ['reviewTarget'],
  imagegen: ['imagePrompt', 'imageAspect'],
  sandbox: ['sourceText'],
  sql: ['sourceText'],
  favicon: ['targetUrl']
};
