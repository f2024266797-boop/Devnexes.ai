import {findImages} from './imageSearch.js';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

// Only Vite dev/preview on this computer can use server-configured credentials.
export function localProviders(env) {
  const slots = {};
  for (const provider of ['GROQ','GEMINI','TAVILY','OPENROUTER']) {
    for (let i=1; i<=3; i++) {
      const name = provider + '_API_KEY';
      const key = env[name+'_'+i] || (i===1 && env[name]);
      if (key && key.length >= 20 && !/placeholder|your_|_here/i.test(key)) {
        slots[provider.toLowerCase()+i] = key;
      }
    }
  }
  function install(server) {
    server.middlewares.use(async (req,res,next) => {
      if(!['/api/local-provider','/api/search-images'].includes(req.url))return next();
      const fail = status => { res.statusCode=status; res.end('Provider request unavailable'); };
      const host = req.headers.host || '';
      if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
          !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
          req.headers.origin !== 'http://'+host || req.method!=='POST' ||
          req.headers['content-type'] !== 'application/json') return fail(403);
      const controller = new AbortController();
      res.on('close', () => controller.abort());
      try {
        let size=0;
        const chunks=[];
        for await (const chunk of req) {
          size+=chunk.length;
          if (size>16*1024*1024) return fail(413);
          chunks.push(chunk);
        }
        if(req.url==='/api/search-images'){
          const {query,openOnly,skipped}=JSON.parse(Buffer.concat(chunks).toString());
          if(typeof query!=='string')return fail(400);
          const data=await findImages(query,env,AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]),openOnly===true,skipped);
          res.setHeader('Content-Type','application/json');
          res.setHeader('Cache-Control','no-store');
          return res.end(JSON.stringify(data));
        }
        const {slot,model,body}=JSON.parse(Buffer.concat(chunks).toString());
        if (!Object.hasOwn(slots,slot) || !body || typeof body!=='object') return fail(400);
        const key=slots[slot];
        const headers={'Content-Type':'application/json'};
        let url;
        if (slot.startsWith('groq')) {
          url='https://api.groq.com/openai/v1/chat/completions';
          headers.Authorization='Bearer '+key;
        } else if (slot.startsWith('gemini') && /^gemini-[\w.-]+$/.test(model)) {
          url='https://generativelanguage.googleapis.com/v1beta/models/'+model+':streamGenerateContent?alt=sse';
          headers['x-goog-api-key']=key;
        } else if (slot==='openrouter1') {
          if(model!=='openrouter/free'||body.model!==model||!Array.isArray(body.messages)||body.messages.length!==2||body.stream!==false)return fail(400);
          url='https://openrouter.ai/api/v1/chat/completions';
          headers.Authorization='Bearer '+key;
          const allowed=['messages','model','stream','temperature','max_tokens'];
          if(Object.keys(body).some(k=>!allowed.includes(k))||!Number.isInteger(body.max_tokens)||body.max_tokens>3000)return fail(400);
        } else if (slot==='tavily1') {
          url=model==='extract'?'https://api.tavily.com/extract':'https://api.tavily.com/search';
          headers.Authorization='Bearer '+key;
          delete body.api_key;
        } else return fail(400);
        const upstream=await fetch(url,{method:'POST',headers,body:JSON.stringify(body),
          redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(120000)])});
        res.statusCode=upstream.status;
        res.setHeader('Cache-Control','no-store');
        res.setHeader('Content-Type',upstream.headers.get('content-type') || 'application/json');
        if (!upstream.ok) return res.end((await upstream.text()).replaceAll(key,'[redacted]').slice(0,1200));
        await pipeline(Readable.fromWeb(upstream.body),res);
      } catch {
        if (!res.headersSent) fail(502);
        else res.end();
      }
    });
  }
  return { name:'local-providers', configureServer:install, configurePreviewServer:install,
    config:()=>({define:{__LOCAL_SLOTS__:JSON.stringify(Object.keys(slots)),
      __CLOUD_MODELS__:JSON.stringify({GROQ_MODEL:env.GROQ_MODEL,GEMINI_MODEL:env.GEMINI_MODEL})}}) };
}
