function flowLayout(nodes, edges) {
  const ids = nodes.map(node => node.id);
  const outgoing = new Map(ids.map(id => [id, []]));
  const incoming = new Map(ids.map(id => [id, []]));
  for (const edge of edges) {
    if (!outgoing.has(edge.from) || !incoming.has(edge.to)) continue;
    outgoing.get(edge.from).push(edge.to);
    incoming.get(edge.to).push(edge.from);
  }
  const level = new Map();
  const roots = ids.filter(id => incoming.get(id).length === 0);
  const queue = (roots.length ? roots : [ids[0]]).map(id => [id, 0]);
  while (queue.length) {
    const [id, depth] = queue.shift();
    if (level.has(id)) continue;
    level.set(id, depth);
    for (const next of outgoing.get(id)) queue.push([next, depth + 1]);
  }
  let fallback = Math.max(0, ...level.values()) + 1;
  for (const id of ids) if (!level.has(id)) level.set(id, fallback++);
  const levels = [];
  for (const id of ids) {
    const depth = level.get(id);
    (levels[depth] ||= []).push(id);
  }
  return levels.filter(Boolean);
}

const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function diagram(block){
 const levels=flowLayout(block.nodes,block.edges);
 const width=Math.max(380,Math.max(...levels.map(l=>l.length))*214+54),height=levels.length*144-36;
 const positions=new Map();
 levels.forEach((row,i)=>row.forEach((id,j)=>positions.set(id,{x:width/2+(j-(row.length-1)/2)*214,y:54+i*144})));
 const shapes=[],lines=[],labels=[];
 for(const {from,to,label} of block.edges){
   const a=positions.get(from),b=positions.get(to);
   if(!a||!b)continue;
   const back=b.y<=a.y;
   const side=a.x<=width/2?14:width-14,sign=side===14?-1:1;
   const mid=(a.y+b.y)/2;
   const d=back?'M'+(a.x+sign*94)+' '+a.y+' H'+side+' V'+b.y+' H'+(b.x+sign*96):
      'M'+a.x+' '+(a.y+38)+' V'+mid+' H'+b.x+' V'+(b.y-40);
   lines.push('<path d="'+d+'" stroke="#647ba4" fill="none" stroke-width="2" marker-end="url(#a)"/>');
   if(label){
     const x=back?(side===14?50:width-50):(a.x+b.x)/2;
     labels.push('<text x="'+x+'" y="'+(mid+5)+'" font-size="14" stroke="white" stroke-width="6" paint-order="stroke" fill="#26477b">'+safe(label)+'</text>');
   }
 }
 for(const {id,label,kind} of block.nodes){
   const {x,y}=positions.get(id),decision=kind==='decision',terminal=['start','end'].includes(kind);
   const words=label.match(/\S{1,21}/gu)||[],rows=[];
   for(const word of words){
     if(!rows.length||rows.at(-1).length+word.length>20)rows.push(word);
     else rows[rows.length-1]+=' '+word;
   }
   if(block.architecture){
     const color=({client:'#165ce0',gateway:'#6748bf',service:'#185eca',database:'#087c67',storage:'#087c67',cache:'#ae5d04',queue:'#ae5d04',external:'#536681'})[kind]||'#375c90';
     shapes.push('<g transform="translate('+x+' '+y+')"><rect x="-94" y="-37" width="188" height="74" rx="14" fill="'+color+'" fill-opacity=".065" stroke="'+color+'" stroke-width="1.3"/><text y="-15" fill="'+color+'" font-size="11" font-weight="600" letter-spacing="1.1">'+safe(kind.toUpperCase())+'</text>'+rows.slice(0,2).map((s,i)=>'<text y="'+(rows.length>1?6+i*17:13)+'" font-size="15" fill="#152d50">'+safe(s)+'</text>').join('')+'</g>');
     continue;
   }
   const box=decision?'<path d="M-94 0 L-72 -37 H72 L94 0 L72 37 H-72 Z" fill="#fff7de" stroke="#d58a0d"/>':
    '<rect x="-94" y="-37" width="188" height="74" rx="'+(terminal?37:12)+'" fill="'+(terminal?'#165bce':'#edf5ff')+'" stroke="#4583dd"/>';
   shapes.push('<g transform="translate('+x+' '+y+')" stroke-width="1.6">'+box+rows.map((s,i)=>'<text y="'+(5+16*(i-(rows.length-1)/2))+'" font-size="15" fill="'+(terminal?'white':'#142e56')+'"'+(s.length>15?' textLength="142" lengthAdjust="spacingAndGlyphs"':'')+'>'+safe(s)+'</text>').join('')+'</g>');
 }
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" font-family="Arial,sans-serif" text-anchor="middle"><defs><marker id="a" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path fill="#647ba4" d="M0 0L6 3L0 6Z"/></marker></defs><rect width="100%" height="100%" fill="white"/>'+lines.join('')+shapes.join('')+labels.join('')+'</svg>';
 return {width,height,url:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)};
}
export async function wordPicture(block){
 const {width,height,url}=diagram(block);
 const img=new Image();img.src=url;await img.decode();
 const canvas=document.createElement('canvas');
 const scale=Math.min(3,3200/Math.max(width,height));
 canvas.width=width*scale;canvas.height=height*scale;
 canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
 const ratio=Math.min(5250000/width,7350000/height);
 const size='cx="'+Math.round(width*ratio)+'" cy="'+Math.round(height*ratio)+'"';
 const ns='http://schemas.openxmlformats.org/drawingml/2006/';
 const xml='<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="'+ns+'wordprocessingDrawing" xmlns:a="'+ns+'main" xmlns:pic="'+ns+'picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><wp:extent '+size+'/><wp:docPr id="1" name="Flowchart"/><a:graphic><a:graphicData uri="'+ns+'picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="flow.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext '+size+'/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
 return {xml,base64:canvas.toDataURL().split(',')[1]};
}
