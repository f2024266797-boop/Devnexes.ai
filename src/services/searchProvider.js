/**
 * Devnexes AI — Real-time Web Search layer
 * ------------------------------------------------------------------
 * Priority 1: server-side /api/search (Tavily key stays on the server on Vercel)
 * Priority 2: direct Tavily API (local development, key from env/localStorage)
 * Priority 3: Wikipedia Search API
 * Priority 4: DuckDuckGo Instant Answer API
 *
 * Every result is normalised to:
 *   { title, snippet, url, domain, favicon, source }
 */

import { providerFetch, readEnv, readLocalStorage, writeLocalStorage, isRealKey, maskKey } from './providers/env.js';

export function getTavilyKey() {
  const stored = readLocalStorage('devnexes_tavily_key').trim();
  if (isRealKey(stored)) return stored;
  const envKey = readEnv('VITE_TAVILY_API_KEY') || readEnv('TAVILY_API_KEY');
  return isRealKey(envKey) ? envKey : '';
}

export function saveTavilyKey(key) {
  const value = typeof key === 'string' ? key.trim() : '';
  writeLocalStorage('devnexes_tavily_key', isRealKey(value) ? value : '');
}

export function getSearchStatus() {
  const key = getTavilyKey();
  return { configured: Boolean(key), maskedKey: key ? maskKey(key) : '' };
}

function normalizeResult(item, source) {
  try {
    const url = new URL(item.url);
    if(!/^https?:$/.test(url.protocol)||url.username||url.password)return null;
    url.hash='';
    for(const key of [...url.searchParams.keys()])if(/^(utm_|fbclid|gclid)/i.test(key))url.searchParams.delete(key);
    return {
      title: String(item.title || url.hostname).slice(0, 180),
      snippet: String(item.snippet || item.content || '').replace(/\s+/g, ' ').slice(0, 500),
      url: url.toString(),
      domain: url.hostname.replace(/^www\./, ''),
      favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=32`,
      source
    };
  } catch {
    return null;
  }
}

function dedupeResults(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || !item.url) continue;
    const key = item.url.replace(/\/$/, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

async function searchViaServerless(query, signal) {
  try {
    const res = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
      signal: signal ? (AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : signal) : AbortSignal.timeout(8000)
    });
    if (!res.ok) return [];
    const type = res.headers.get('content-type') || '';
    if (!type.includes('application/json')) return []; // Vite dev serves index.html
    const data = await res.json();
    return (data.results || [])
      .map(r => normalizeResult({ ...r, url: r.url }, 'tavily'))
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function searchViaTavilyDirect(query, key, maxResults, signal) {
  if (!key) return [];
  try {
    const res = await providerFetch(key,'search','https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: key,
        query,
        search_depth: 'basic',
        ...(/\b(today|latest news|breaking news|aaj|this week)\b/i.test(query)?{time_range:'week'}:{}),
        include_answer: false,
        include_raw_content: false,
        max_results: maxResults
      }),
      signal: signal?AbortSignal.any([signal,AbortSignal.timeout(10000)]):AbortSignal.timeout(10000)
    });
    if (!res.ok) throw new Error(`Tavily HTTP ${res.status}`);
    const data = await res.json();
    return (data.results || [])
      .map(r => normalizeResult({ title: r.title, snippet: r.content, url: r.url }, 'tavily'))
      .filter(Boolean);
  } catch (error) {
    console.warn('[Search] Direct Tavily error:', error.message);
    return [];
  }
}

async function searchViaWikipedia(query, signal) {
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*&srlimit=5&srnamespace=0&srprop=snippet`;
    const res = await fetch(url, { signal: signal || AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const data = await res.json();
    const hits = data.query?.search || [];
    return hits.slice(0, 4).map(item => {
      const clean = String(item.snippet || '').replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, '&');
      return {
        title: item.title,
        snippet: clean.slice(0, 240),
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(String(item.title).replace(/ /g, '_'))}`,
        domain: 'en.wikipedia.org',
        favicon: 'https://www.google.com/s2/favicons?domain=en.wikipedia.org&sz=32',
        source: 'wikipedia'
      };
    });
  } catch {
    return [];
  }
}

async function searchViaDuckDuckGo(query, signal) {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(url, { signal: signal || AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const data = await res.json();
    const out = [];
    if (data.AbstractText) {
      out.push({
        title: data.Heading || query,
        snippet: String(data.AbstractText).slice(0, 240),
        url: data.AbstractURL || `https://duckduckgo.com/?q=${encodeURIComponent(query)}`,
        domain: (() => { try { return new URL(data.AbstractURL || 'https://duckduckgo.com').hostname.replace(/^www\./, ''); } catch { return 'duckduckgo.com'; } })(),
        favicon: 'https://www.google.com/s2/favicons?domain=duckduckgo.com&sz=32',
        source: 'duckduckgo'
      });
    }
    const topics = Array.isArray(data.RelatedTopics) ? data.RelatedTopics : [];
    for (const topic of topics.slice(0, 3)) {
      if (topic.FirstURL && topic.Text) {
        out.push({
          title: String(topic.Text).split(' - ')[0].slice(0, 120),
          snippet: String(topic.Text).slice(0, 220),
          url: topic.FirstURL,
          domain: (() => { try { return new URL(topic.FirstURL).hostname.replace(/^www\./, ''); } catch { return 'duckduckgo.com'; } })(),
          favicon: 'https://www.google.com/s2/favicons?domain=duckduckgo.com&sz=32',
          source: 'duckduckgo'
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Run one web search through the priority chain.
 * Returns [] only when every tier fails or finds nothing.
 */
export async function webSearch(query, { signal, maxResults = 6 } = {}) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return [];

  // 1. Server-side endpoint
  let results = await searchViaServerless(cleanQuery, signal);
  if (signal?.aborted) return [];

  // 2. Direct Tavily (dev / static deploys)
  if (!results.length) {
    results = await searchViaTavilyDirect(cleanQuery, getTavilyKey(), maxResults, signal);
  }
  if(results.length)return dedupeResults(results).slice(0,maxResults);
  signal?.throwIfAborted();
  if(/\b(today|latest|breaking|current|aaj|live score)\b/i.test(cleanQuery))return [];

  // 3. Wikipedia
  results = await searchViaWikipedia(cleanQuery, signal);
  if (results.length) return dedupeResults(results).slice(0, maxResults);

  // 4. DuckDuckGo
  results = await searchViaDuckDuckGo(cleanQuery, signal);
  return dedupeResults(results).slice(0, maxResults);
}

/**
 * Run multiple search queries in parallel and merge de-duplicated sources.
 */
export async function multiSearch(queries = [], { signal, maxResultsPerQuery = 5, maxTotal = 12 } = {}) {
  const unique = Array.from(new Set(queries.map(q => String(q || '').trim()).filter(Boolean))).slice(0, 4);
  const settled = await Promise.allSettled(unique.map(q => webSearch(q, { signal, maxResults: maxResultsPerQuery })));
  const merged = [];
  signal?.throwIfAborted();
  for(let i=0;i<maxResultsPerQuery;i++)for(const r of settled)if(r.status==='fulfilled'&&r.value[i])merged.push(r.value[i]);
  return { results: dedupeResults(merged).slice(0, maxTotal), queries: unique };
}

/** Format sources for LLM context. */
export function formatSourcesForPrompt(results = []) {
  return results.map((r, i) =>
    `[Source ${i + 1}] (${r.domain || r.source}) ${r.title}\n${r.snippet || ''}\nLink: ${r.url}`
  ).join('\n\n');
}
