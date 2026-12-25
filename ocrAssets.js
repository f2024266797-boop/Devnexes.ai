import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

// Serve the same pinned OCR dependencies in Vite dev and the production build.
export function ocrAssets(){
 const assets=new Map([
   ['worker.min.js','tesseract.js/dist/worker.min.js'],
   ...['eng','urd'].map(id=>[id+'.traineddata.gz','@tesseract.js-data/'+id+'/4.0.0_best_int/'+id+'.traineddata.gz']),
   ...['tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js'].map(name=>[name,'tesseract.js-core/'+name])
 ]);
 function read(name){return readFileSync(fileURLToPath(new URL('./node_modules/'+assets.get(name),import.meta.url)))}
 return {name:'devnexes-ocr',
  configureServer(server){
   server.middlewares.use('/ocr',(req,res,next)=>{
     const name=req.url.slice(1).split('?')[0];
     if(!assets.has(name))return next();
     res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':'application/octet-stream');
     res.end(read(name));
   });
  },
  generateBundle(){for(const name of assets.keys())this.emitFile({type:'asset',fileName:'ocr/'+name,source:read(name)})}
 };
}
