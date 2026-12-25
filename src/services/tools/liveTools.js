import {safePage} from '../networkPlan.js';
import {getTavilyKey} from '../searchProvider.js';
import {providerFetch} from '../providers/env.js';
/**
 * Devnexes AI — Live Information & Developer Tools
 * ------------------------------------------------------------------
 * Browser-side tools that fetch real data (no secrets, no backend):
 *   weather   Open-Meteo geocoding + forecast (free, no key)
 *   rates     open.er-api.com fiat rates + CoinGecko crypto prices
 *   urlread   direct page fetch, then r.jina.ai reader fallback
 *   lookup    Wikipedia extracts + dictionaryapi.dev
 *   csv       pasted CSV → table, column stats, chart payload
 *   devtool   JSON/CSV convert, regex test, line diff, HTTP probe
 *
 * Every function returns markdown that is grounded in what was actually
 * fetched. Failures throw with a human-readable reason instead of
 * inventing data.
 */

import { wrapUntrusted } from '../untrusted.js';

// ── Shared fetch helper ──────────────────────────────────────────
async function getJson(url, { signal, timeoutMs = 12000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Request failed with HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

function fmt(n, maxDecimals = 2) {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('en-US', { maximumFractionDigits: maxDecimals });
}

// ── Weather (Open-Meteo) ────────────────────────────────────────
const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

const WMO_LABELS = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
  56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
  66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow',
  77: 'Snow grains', 80: 'Light showers', 81: 'Showers', 82: 'Violent showers',
  85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm',
  96: 'Thunderstorm with hail', 99: 'Thunderstorm with heavy hail'
};

export function weatherLabel(code) {
  return WMO_LABELS[Number(code)] || 'Mixed conditions';
}

/** Pull a likely place name out of a natural-language weather question. */
export function guessPlace(text = '') {
  return String(text || '')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\b(?:aj|aaj|abhi|kal|btao|bta|btaen|btaein|bataen|bataiye|mosam|ka|ha|hy|kesa|kesy|me|mein|main|mujhy|mujhe|mujy|karo|kro|kar|kr|se|web|search|online|chahiye|weather|forecast|today|tomorrow|now|current|currently|temperature|temp|mausam|mousam|ka|ki|ke|kya|hai|hain|ho|ga|in|at|for|of|please|batao|bata|do|de|check|barish|barsat|rain|humidity|garmi|sardi|kitna|kitni|kitne|kaisa|kaisi|how|what|is|the)\b/gi, ' ')
    .replace(/[?!.,:;()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .slice(0, 5)
    .join(' ');
}

export async function weatherReport(placeText, { signal } = {}) {
  let place = guessPlace(placeText);
  let location = null;

  if (place) {
    const geo = await getJson(`${GEO_URL}?name=${encodeURIComponent(place)}&count=1&language=en&format=json`, { signal });
    const hit = geo.results?.[0];
    if (hit) {
      location = {
        name: [hit.name, hit.admin1, hit.country].filter(Boolean).join(', '),
        latitude: hit.latitude,
        longitude: hit.longitude
      };
    }
  }

  if (!location) {
    throw new Error(place
      ? `I couldn't find a place called "${place}". Try the city name in English (e.g. "Lahore").`
      : 'Tell me the city for the weather (e.g. "weather in Lahore").');
  }

  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '4'
  });
  const data = await getJson(`${FORECAST_URL}?${params}`, { signal });
  const current = data.current || {};
  const daily = data.daily || {};
  const unit = data.current_units?.temperature_2m || '°C';

  const days = (daily.time || []).slice(0, 4).map((date, index) => ({
    date,
    code: daily.weather_code?.[index],
    max: daily.temperature_2m_max?.[index],
    min: daily.temperature_2m_min?.[index],
    rain: daily.precipitation_probability_max?.[index]
  }));

  const lines = [
    `**Weather in ${location.name}**`,
    '',
    `Right now: **${fmt(current.temperature_2m, 1)}${unit}** (feels like ${fmt(current.apparent_temperature, 1)}${unit}) · ${weatherLabel(current.weather_code)}`,
    `Humidity ${fmt(current.relative_humidity_2m, 0)}% · Wind ${fmt(current.wind_speed_10m, 1)} km/h · Rain now ${fmt(current.precipitation, 1)} mm`,
    '',
    '| Day | Conditions | High / Low | Rain chance |',
    '| --- | --- | --- | --- |'
  ];
  for (const day of days) {
    const label = day.date === days[0]?.date ? 'Today' : new Date(`${day.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    lines.push(`| ${label} | ${weatherLabel(day.code)} | ${fmt(day.max, 0)}° / ${fmt(day.min, 0)}° | ${day.rain != null ? `${fmt(day.rain, 0)}%` : '—'} |`);
  }
  lines.push('', '_Live data from Open-Meteo._');
  return lines.join('\n');
}

// ── Currency & crypto rates ────────────────────────────────────
const RATES_URL = 'https://open.er-api.com/v6/latest';
const CRYPTO_URL = 'https://api.coingecko.com/api/v3/simple/price';

const CURRENCY_ALIASES = {
  usd: 'USD', dollar: 'USD', dollars: 'USD', 'us dollar': 'USD',
  eur: 'EUR', euro: 'EUR', euros: 'EUR',
  gbp: 'GBP', pound: 'GBP', pounds: 'GBP',
  pkr: 'PKR', rupee: 'PKR', rupees: 'PKR', rupay: 'PKR',
  inr: 'INR', 'indian rupee': 'INR',
  aed: 'AED', dirham: 'AED', dirhams: 'AED',
  sar: 'SAR', riyal: 'SAR', riyals: 'SAR',
  try: 'TRY', lira: 'TRY',
  bdt: 'BDT', taka: 'BDT', cad: 'CAD', aud: 'AUD', jpy: 'JPY', yen: 'JPY',
  cny: 'CNY', yuan: 'CNY', chf: 'CHF', franc: 'CHF'
};

const CRYPTO_ALIASES = {
  btc: 'bitcoin', bitcoin: 'bitcoin', eth: 'ethereum', ethereum: 'ethereum',
  sol: 'solana', solana: 'solana', doge: 'dogecoin', dogecoin: 'dogecoin',
  xrp: 'ripple', ada: 'cardano', bnb: 'binancecoin'
};

function escapeRegExp(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Find amount + currencies (in order of appearance) in a request. */
export function parseRateIntent(text = '') {
  const lower = String(text || '').toLowerCase();
  const amountMatch = lower.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:k|thousand)?/);
  let amount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : 1;
  if (amountMatch && /\d\s*k\b/.test(amountMatch[0])) amount *= 1000;
  if (!Number.isFinite(amount) || amount <= 0) amount = 1;

  const entries = [
    ...Object.entries(CURRENCY_ALIASES).map(([alias, code]) => ({ alias, kind: 'fiat', code })),
    ...Object.entries(CRYPTO_ALIASES).map(([alias, code]) => ({ alias, kind: 'crypto', code }))
  ].sort((a, b) => b.alias.length - a.alias.length);

  const pattern = new RegExp(`\\b(?:${entries.map(entry => escapeRegExp(entry.alias)).join('|')})\\b`, 'g');
  const found = [];
  for (const match of lower.matchAll(pattern)) {
    const hit = entries.find(entry => entry.alias === match[0]);
    if (hit && !found.some(item => item.code === hit.code && item.kind === hit.kind)) found.push(hit);
  }

  const from = found[0] || { kind: 'fiat', code: 'USD' };
  const to = found[1] || (from.kind === 'crypto'
    ? { kind: 'fiat', code: 'USD' }
    : { kind: 'fiat', code: from.code === 'USD' ? 'PKR' : 'USD' });
  return { amount, from, to };
}

async function fiatRates(base, { signal } = {}) {
  const data = await getJson(`${RATES_URL}/${encodeURIComponent(base)}`, { signal });
  if (data.result !== 'success' || !data.rates) throw new Error(data['error-type'] || 'Currency service unavailable.');
  return { rates: data.rates, updatedAt: data.time_last_update_utc || '' };
}

async function cryptoUsd(id, { signal } = {}) {
  const data = await getJson(`${CRYPTO_URL}?ids=${encodeURIComponent(id)}&vs_currencies=usd`, { signal });
  const price = data?.[id]?.usd;
  if (!Number.isFinite(price)) throw new Error(`No live price found for ${id}.`);
  return price;
}

export async function ratesReport(queryText, { signal } = {}) {
  const { amount, from, to } = parseRateIntent(queryText);

  // USD-based fiat table.
  const usd = await fiatRates('USD', { signal });
  const usdRates = usd.rates;
  const updated = usd.updatedAt;

  const fiatToUsd = code => (code === 'USD' ? 1 : 1 / (usdRates[code] || NaN));
  let converted = null;
  let rate = null;
  let fromLabel = from.code;
  let toLabel = to.code;

  if (from.kind === 'crypto') {
    const price = await cryptoUsd(from.code, { signal });
    fromLabel = from.code.charAt(0).toUpperCase() + from.code.slice(1);
    rate = to.kind === 'fiat' ? price * (to.code === 'USD' ? 1 : usdRates[to.code]) : price;
    converted = amount * rate;
    toLabel = to.kind === 'fiat' ? to.code : 'USD';
  } else if (to.kind === 'crypto') {
    const price = await cryptoUsd(to.code, { signal });
    rate = fiatToUsd(from.code) / price;
    converted = amount * rate;
    toLabel = to.code.charAt(0).toUpperCase() + to.code.slice(1);
  } else {
    rate = (usdRates[to.code] || NaN) / (usdRates[from.code] || NaN);
    converted = amount * rate;
  }

  if (!Number.isFinite(rate) || !Number.isFinite(converted)) {
    throw new Error(`I couldn't get a rate for ${fromLabel} → ${toLabel}.`);
  }

  const lines = [
    `**${fmt(amount)} ${fromLabel} → ${toLabel}**`,
    '',
    `**${fmt(converted, 2)} ${toLabel}** · 1 ${fromLabel} = ${fmt(rate, rate < 0.01 ? 6 : 2)} ${toLabel}`,
    '',
    `| 1 ${fromLabel === toLabel ? 'USD' : fromLabel} | In major currencies |`,
    '| --- | --- |'
  ];
  const baseForTable = from.kind === 'crypto' ? 'USD' : from.code;
  const tableCodes = ['USD', 'EUR', 'GBP', 'PKR', 'INR', 'AED'].filter(code => code !== baseForTable);
  const baseInUsd = from.kind === 'crypto'
    ? await cryptoUsd(from.code, { signal })
    : 1 / (usdRates[from.code] || NaN);
  for (const code of tableCodes) {
    const value = baseInUsd * (usdRates[code] || NaN);
    if (Number.isFinite(value)) lines.push(`| ${code} | ${fmt(value, value < 0.01 ? 6 : 2)} |`);
  }
  lines.push('', `_Live rates from open.er-api.com & CoinGecko${updated ? ` · updated ${updated}` : ''}._`);
  return lines.join('\n');
}

// ── URL reader ─────────────────────────────────────────────────
export function extractUrl(text = '') {
  const match = String(text || '').match(/https?:\/\/[^\s<>"')\]]+/i);
  return match ? match[0].replace(/[.,;!?]+$/, '') : '';
}

function htmlToText(html = '') {
  if (typeof DOMParser === 'undefined') {
    return String(html).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const doc = new DOMParser().parseFromString(String(html), 'text/html');
  doc.querySelectorAll('script,style,noscript,iframe,svg,header,footer,nav,form,aside').forEach(el => el.remove());
  const main = doc.querySelector('article, main, [role="main"]') || doc.body;
  return String(main?.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function urlReport(rawUrl, { signal } = {}) {
  const url = extractUrl(rawUrl) || String(rawUrl || '').trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('No valid URL was provided.');

  if(!safePage(url))throw Error('Use a public page without credentials or tokens.');
  const key=getTavilyKey();
  const attempts = [
    ...(key?[{via:'extract',run:async()=>{
      const res=await providerFetch(key,'extract','https://api.tavily.com/extract',{method:'POST',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(12000)]):AbortSignal.timeout(12000),headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:key,urls:[url],extract_depth:'basic',format:'text'})});
      if(!res.ok)throw Error('Page extraction unavailable.');
      const entry=(await res.json()).results?.[0];
      return {text:entry?.raw_content||'',title:entry?.title||'',finalUrl:url};
    }}]:[]),
    {
      via: 'direct',
      run: async () => {
        const res = await fetch(url, { credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(8000)]):AbortSignal.timeout(8000), headers: { Accept: 'text/html,text/plain,application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const contentType = res.headers.get('content-type') || '';
        const body = await res.text();
        const text = /json/i.test(contentType)
          ? body
          : /html/i.test(contentType)
            ? htmlToText(body)
            : body;
        const title = (body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim();
        return { finalUrl: res.url || url, title, text };
      }
    },
    {
      via: 'reader',
      run: async () => {
        const res = await fetch(`https://r.jina.ai/${url}`, { signal, headers: { Accept: 'text/plain' } });
        if (!res.ok) throw new Error(`Reader HTTP ${res.status}`);
        const body = await res.text();
        const titleMatch = body.match(/^Title:\s*(.+)$/m);
        const content = body.includes('Markdown Content:')
          ? body.split('Markdown Content:').slice(1).join('Markdown Content:')
          : body.replace(/^(?:Title|URL Source|Published Time|Warning|Description):.*$/gm, '');
        return { finalUrl: url, title: titleMatch?.[1]?.trim() || '', text: content };
      }
    }
  ];

  let best = null;
  let lastError = null;
  for (const attempt of attempts) {
    try {
      signal?.throwIfAborted();
      const result = await attempt.run();
      const text = String(result.text || '').replace(/\s+/g, ' ').trim();
      if (text.length < 80) throw new Error('The page returned almost no readable text.');
      best = { ...result, text: String(result.text || '').trim(), via: attempt.via };
      break;
    } catch (error) {
      signal?.throwIfAborted();lastError = error;
    }
  }
  if (!best) throw new Error(`Could not read that page (${String(lastError?.message || lastError || 'unknown error')}).`);

  const clipped = best.text.length > 9000 ? `${best.text.slice(0, 9000)}\n\n…(truncated)` : best.text;
  return [
    `**${best.title || best.finalUrl}**`,
    '',
    `Source: ${best.finalUrl}`,
    '',
    wrapUntrusted(clipped, { source: `web page ${best.finalUrl}`, max: 9000 })
  ].join('\n');
}

// ── Wikipedia / dictionary lookup ──────────────────────────────
const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const DICT_API = 'https://api.dictionaryapi.dev/api/v2/entries/en';

export async function wikiReport(query, { signal } = {}) {
  const clean = String(query || '').trim();
  if (!clean) throw new Error('No topic was given.');
  const search = await getJson(`${WIKI_API}?action=query&list=search&srsearch=${encodeURIComponent(clean)}&format=json&origin=*&srlimit=1`, { signal });
  const title = search.query?.search?.[0]?.title;
  if (!title) throw new Error(`No Wikipedia article found for "${clean}".`);
  const summary = await getJson(`${WIKI_API}?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&titles=${encodeURIComponent(title)}&format=json&origin=*`, { signal });
  const page = Object.values(summary.query?.pages || {})[0] || {};
  const extract = String(page.extract || '').trim();
  if (!extract) throw new Error(`The Wikipedia article "${title}" has no summary.`);
  const pageTitle = page.title || title;
  return [
    `**${pageTitle}**`,
    '',
    wrapUntrusted(extract.length > 2600 ? `${extract.slice(0, 2600)}…` : extract, { source: 'wikipedia article', max: 3000 }),
    '',
    `Read more: https://en.wikipedia.org/wiki/${encodeURIComponent(pageTitle.replace(/ /g, '_'))}`
  ].join('\n');
}

export async function dictionaryReport(word, { signal } = {}) {
  const clean = String(word || '').trim().split(/\s+/)[0];
  if (!clean) throw new Error('No word was given.');
  const data = await getJson(`${DICT_API}/${encodeURIComponent(clean)}`, { signal });
  const entry = Array.isArray(data) ? data[0] : null;
  if (!entry) throw new Error(`No dictionary entry found for "${clean}".`);
  const lines = [];
  for (const meaning of (entry.meanings || []).slice(0, 3)) {
    lines.push(`**${meaning.partOfSpeech || 'meaning'}**`);
    for (const def of (meaning.definitions || []).slice(0, 3)) {
      lines.push(`- ${def.definition}${def.example ? `\n  _e.g. ${def.example}_` : ''}`);
    }
    lines.push('');
  }
  return `**${entry.word}**${entry.phonetic ? ` · ${entry.phonetic}` : ''}\n\n${wrapUntrusted(lines.join('\n').trim(), { source: 'dictionary definition', max: 3000 })}`;
}

// ── CSV analysis ───────────────────────────────────────────────
export function parseCsv(text = '') {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const source = String(text || '').replace(/\r\n/g, '\n');
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (inQuotes) {
      if (ch === '"' && source[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(cell => String(cell).trim() !== ''));
}

function numericValue(raw = '') {
  const cleaned = String(raw).replace(/[$€£₹,%\s]/g, '');
  if (!/^[-+]?\d*\.?\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function analyzeCsv(text = '') {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('CSV needs a header row and at least one data row.');
  const headers = rows[0].map((h, i) => String(h).trim() || `Column ${i + 1}`);
  const records = rows.slice(1).map(cells => Object.fromEntries(headers.map((header, i) => [header, String(cells[i] ?? '').trim()])));
  const columns = headers.map(header => {
    const values = records.map(r => r[header]).filter(v => v !== '');
    const numbers = values.map(numericValue).filter(n => n !== null);
    const numeric = values.length > 0 && numbers.length >= Math.max(1, Math.ceil(values.length * 0.8));
    const base = { name: header, count: values.length, missing: records.length - values.length, unique: new Set(values).size };
    if (!numeric) return { ...base, numeric: false, sample: values.slice(0, 3) };
    const sum = numbers.reduce((a, b) => a + b, 0);
    return {
      ...base,
      numeric: true,
      min: Math.min(...numbers),
      max: Math.max(...numbers),
      sum,
      avg: sum / numbers.length
    };
  });
  return { headers, records, columns, rowCount: records.length };
}

export function csvReport(text = '') {
  const data = analyzeCsv(text);
  const preview = data.records.slice(0, 8);
  const lines = [
    `**CSV analysed** · ${data.rowCount} rows × ${data.headers.length} columns`,
    '',
    `| ${data.headers.join(' | ')} |`,
    `| ${data.headers.map(() => '---').join(' | ')} |`,
    ...preview.map(record => `| ${data.headers.map(header => String(record[header]).replace(/\|/g, '\\|').slice(0, 40) || '—').join(' | ')} |`),
    data.records.length > preview.length ? `\n_Showing first ${preview.length} of ${data.records.length} rows._` : '',
    '',
    '**Column summary**',
    ...data.columns.map(col => col.numeric
      ? `- **${col.name}** (numeric): min ${fmt(col.min)}, max ${fmt(col.max)}, avg ${fmt(col.avg)}, sum ${fmt(col.sum)}`
      : `- **${col.name}** (text): ${col.unique} unique values${col.missing ? `, ${col.missing} missing` : ''}`)
  ];

  const numericColumns = data.columns.filter(col => col.numeric).slice(0, 3);
  if (numericColumns.length) {
    const bars = {
      type: 'bars',
      title: numericColumns.length === 1 ? `Average ${numericColumns[0].name}` : 'Column averages',
      data: numericColumns.map(col => ({ label: col.name, value: Number(col.avg.toFixed(2)) }))
    };
    lines.push('', '```dvx', JSON.stringify(bars), '```');
  }
  return lines.join('\n');
}

/** Pull CSV content from a fenced block or after the first colon/newline. */
export function extractCsv(text = '') {
  const source = String(text || '');
  const fenced = source.match(/```(?:csv|tsv)?\s*\n([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const afterColon = source.match(/:\s*\n?([\s\S]+)$/);
  if (afterColon && afterColon[1].includes(',')) return afterColon[1].trim();
  const lines = source.split('\n');
  const start = lines.findIndex(line => line.split(',').length >= 2);
  return start === -1 ? source.trim() : lines.slice(start).join('\n').trim();
}

// ── Developer toolbox ─────────────────────────────────────────
function jsonReport(text) {
  const raw = String(text || '').trim();
  if (!raw) throw new Error('Paste the JSON you want to format.');
  try {
    return `**Valid JSON**\n\n\`\`\`json\n${JSON.stringify(JSON.parse(raw), null, 2)}\n\`\`\``;
  } catch (error) {
    return `**Invalid JSON**\n\n${String(error.message || error)}\n\n\`\`\`text\n${raw.slice(0, 1200)}\n\`\`\``;
  }
}

function jsonToCsv(value) {
  const list = Array.isArray(value) ? value : [value];
  if (!list.length || typeof list[0] !== 'object') throw new Error('JSON must be an object or an array of objects.');
  const headers = Array.from(new Set(list.flatMap(item => Object.keys(item || {}))));
  const escape = cell => {
    const text = cell == null ? '' : typeof cell === 'object' ? JSON.stringify(cell) : String(cell);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [headers.join(','), ...list.map(item => headers.map(header => escape(item?.[header])).join(','))].join('\n');
}

function csvToJson(text) {
  const data = analyzeCsv(text);
  return JSON.stringify(data.records, null, 2);
}

function regexReport(pattern, flags, text) {
  if (!pattern) throw new Error('Give me a regex pattern, e.g. /\\d+/g and some text to test.');
  let re;
  try {
    re = new RegExp(pattern, flags);
  } catch (error) {
    return `**Invalid regex**\n\n${String(error.message || error)}`;
  }
  const safeFlags = re.global ? flags : `${flags}g`;
  const globalRe = new RegExp(pattern, safeFlags);
  const matches = [...String(text || '').matchAll(globalRe)].slice(0, 50);
  const lines = [
    `**Regex** \`/${pattern}/${flags || ''}\` · ${matches.length ? `${matches.length} match${matches.length === 1 ? '' : 'es'}` : 'no matches'}`,
    ''
  ];
  if (!matches.length) {
    lines.push('_No match in the provided text._');
  } else {
    matches.forEach((match, index) => {
      lines.push(`${index + 1}. \`${match[0]}\` at index ${match.index}${match.groups ? ` · groups: ${JSON.stringify(match.groups)}` : ''}`);
    });
  }
  return lines.join('\n');
}

export function lineDiff(before = '', after = '') {
  const a = String(before).split('\n');
  const b = String(after).split('\n');
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { out.push({ type: 'same', line: a[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: 'del', line: a[i] }); i++; }
    else { out.push({ type: 'add', line: b[j] }); j++; }
  }
  while (i < a.length) out.push({ type: 'del', line: a[i++] });
  while (j < b.length) out.push({ type: 'add', line: b[j++] });
  return out;
}

function diffReport(before, after) {
  const parts = lineDiff(before, after);
  const added = parts.filter(p => p.type === 'add').length;
  const removed = parts.filter(p => p.type === 'del').length;
  const body = parts
    .slice(0, 120)
    .map(part => `${part.type === 'add' ? '+' : part.type === 'del' ? '-' : ' '}${part.line}`)
    .join('\n');
  return `**Diff** · +${added} / −${removed}\n\n\`\`\`diff\n${body}\n\`\`\``;
}

async function httpReport(method, url, { signal } = {}) {
  if (!/^https?:\/\//i.test(url)) throw new Error('Give me a full http(s) URL to test.');
  const started = performance.now();
  try {
    const res = await fetch(url, { method, signal, headers: { Accept: 'application/json,text/plain,*/*' } });
    const ms = Math.round(performance.now() - started);
    const text = await res.text();
    const preview = text.length > 1500 ? `${text.slice(0, 1500)}…` : text;
    return `**${method} ${url}**\n\n- Status: **${res.status} ${res.statusText}**\n- Time: ${ms} ms\n- Content-Type: ${res.headers.get('content-type') || 'unknown'}\n\n\`\`\`text\n${preview || '(empty body)'}\n\`\`\``;
  } catch (error) {
    throw new Error(`The request failed (${String(error?.message || error)}). The site may block browser requests with CORS.`);
  }
}

/**
 * mode: json | csv | regex | diff | http
 * fields: sourceText, secondaryText, expression, targetUrl
 */
export async function devtoolReport({ mode = 'json', sourceText = '', secondaryText = '', expression = '', targetUrl = '', signal } = {}) {
  const text = String(sourceText || '').trim();
  switch (mode) {
    case 'json':
      return jsonReport(text);
    case 'csv': {
      const looksJson = /^[[{]/.test(text);
      if (looksJson) return `**JSON → CSV**\n\n\`\`\`csv\n${jsonToCsv(JSON.parse(text))}\n\`\`\``;
      return `**CSV → JSON**\n\n\`\`\`json\n${csvToJson(text)}\n\`\`\``;
    }
    case 'regex':
      return regexReport(expression, 'gi', text);
    case 'diff':
      return diffReport(text, String(secondaryText || ''));
    case 'http':
      return httpReport('GET', targetUrl || extractUrl(text), { signal });
    default:
      throw new Error(`Unknown developer tool mode "${mode}".`);
  }
}

export async function goldReport(q,{signal}={}){
  const spotUrl='https://api.gold-api.com/price/XAU';
  const ur=/\b(?:aj|aaj|btao|batao|ki|ka|ke|kya|hai|sona|sone|qeemat|kitna)\b/i.test(q);
  const currency=q.match(/\b(PKR|INR|AED|GBP|EUR|USD|SAR|CAD|AUD)\b/i)?.[1].toUpperCase()||
    (/\bindia\b/i.test(q)?'INR':/\b(?:dubai|uae)\b/i.test(q)?'AED':/\b(?:pakistan|pak|lahore|karachi|islamabad|rupees?)\b/i.test(q)||ur?'PKR':'USD');
  const fxUrl=RATES_URL+'/USD';
  const fail=ur?'Gold ka taza rate verify nahi hua. Thori dair baad dobara try karein.':'I could not verify a recent gold price. Please try again later.';
  try{
    const [spot,fx]=await Promise.all([getJson(spotUrl,{signal}),currency==='USD'?null:getJson(fxUrl,{signal})]);
    const time=Date.parse(spot.updatedAt),now=Date.now();
    const valid=(t,h)=>Number.isFinite(t)&&t<=now+60000&&now-t<=h*3600000;
    const rate=fx?fx.rates?.[currency]:1;
    if(spot.symbol!=='XAU'||spot.currency!=='USD'||!Number.isFinite(spot.price)||spot.price<=0||!valid(time,24)||
       (currency!=='USD'&&(!fx||fx.result!=='success'||fx.base_code!=='USD'||!valid(fx.time_last_update_unix*1000,48)))||!Number.isFinite(rate)||rate<=0)throw Error(fail);
    const karat=Number(q.match(/\b(\d{1,2})\s*(?:k|kt|karat|carat)\b/i)?.[1]||24);
    if(karat<1||karat>24)throw Error(fail);
    const oz=spot.price*rate*karat/24;
    const units={tola:oz*3/8,gram:oz/31.1034768,'troy oz':oz};
    const requested=[...q.matchAll(/\b(?:(\d+(?:\.\d+)?)\s*)?(tola|gram|g|kg|ounce|oz)s?\b/gi)].map(m=>{
      const key=/^tola$/i.test(m[2])?'tola':/^(?:oz|ounce)$/i.test(m[2])?'troy oz':'gram';
      const count=Number(m[1]||1)*(/^kg$/i.test(m[2])?1000:1);
      return [count+' '+key,units[key]*count];
    });
    const rows=requested.length?requested:Object.entries(units);
    const money=n=>currency+' '+n.toLocaleString('en-US',{maximumFractionDigits:2});
    const lines=['**Gold · '+karat+'K**',''];
    if(rows.length===1 || /\b(?:short|sirf|only|bas)\b/i.test(q)){
      const [unit,value]=requested[0]||[currency==='USD'?'troy oz':'tola',currency==='USD'?oz:units.tola];
      lines.push('**'+money(value)+'** / '+unit);
    }else lines.push('| Unit | '+currency+' |','| --- | ---: |',...rows.map(([unit,n])=>'| '+unit+' | '+money(n).slice(4)+' |'));
    const stamp=t=>new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';
    lines.push('',ur?'Ye spot estimate hai. Local sarafa rate aur making charges alag ho sakte hain.':'Spot estimate. Local retail prices and making charges may differ.',
      '', '[Gold API]('+spotUrl+') · '+stamp(time)+(fx?'  \n[ExchangeRate-API]('+fxUrl+') · '+stamp(fx.time_last_update_unix*1000):''));
    return lines.join('\n');
  }catch(e){if(signal?.aborted)throw e;throw Error(fail)}
}
