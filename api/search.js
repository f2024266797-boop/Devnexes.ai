import {findImages} from '../imageSearch.js';
// Vercel serverless function. Configure TAVILY_API_KEY in Vercel Project
// Settings; never prefix it with VITE_ (that would publish it to browsers).
const MAX_QUERY_LENGTH = 500;

function json(response, status, body) {
  response.status(status).setHeader('Content-Type', 'application/json');
  response.setHeader('Cache-Control', 'no-store');
  return response.json(body);
}

export default async function handler(request, response) {
  if (request.method !== 'POST') return json(response, 405, { error: 'Method not allowed' });

  const body = typeof request.body === 'string' ? JSON.parse(request.body || '{}') : request.body || {};
  const query = typeof body.query === 'string' ? body.query.trim().slice(0, MAX_QUERY_LENGTH) : '';
  if (!query) return json(response, 400, { error: 'A search query is required.' });
  if(body.images===true){
    try{return json(response,200,await findImages(query,process.env,AbortSignal.timeout(12000),body.openOnly===true,body.skipped))}
    catch{return json(response,502,{images:[]})}
  }
  if (!process.env.TAVILY_API_KEY) return json(response, 503, { error: 'Secure search is not configured.' });

  try {
    const upstream = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: process.env.TAVILY_API_KEY,
        query,
        search_depth: 'basic',
        ...(/\b(today|latest news|aaj|breaking news|this week)\b/i.test(query)?{time_range:'week'}:{}),
        include_answer: false,
        include_raw_content: false,
        max_results: 5
      }),
      signal: AbortSignal.timeout(10_000)
    });
    if (!upstream.ok) throw new Error(`Search provider returned HTTP ${upstream.status}`);

    const data = await upstream.json();
    const results = (data.results || []).flatMap(item => {
      try {
        const url = new URL(item.url);
        return [{
          title: String(item.title || url.hostname).slice(0, 180),
          snippet: String(item.content || '').slice(0, 500),
          url: url.toString(),
          domain: url.hostname.replace(/^www\./, ''),
          favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=32`,
          score: Number(item.score) || 0,
          source: 'tavily'
        }];
      } catch {
        return [];
      }
    });
    return json(response, 200, { results });
  } catch (error) {
    console.error('[api/search]', error.message);
    return json(response, 502, { error: 'Search provider is unavailable.' });
  }
}
