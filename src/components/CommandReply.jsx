import {useState} from 'react';
import {Check, Copy, Terminal} from 'lucide-react';
import './commandReply.css';

export default function CommandReply({value}){
  const [status,setStatus]=useState('Copy');
  async function copy(){
    try{
      await navigator.clipboard.writeText(value);
      setStatus('Copied');
    }catch{setStatus('Select text to copy');}
  }
  return <section className="dv-terminal" aria-label="Terminal command" dir="ltr">
    <header><Terminal size={16}/>Terminal
      <button type="button" onClick={copy} onBlur={()=>setStatus('Copy')} aria-live="polite">
        {status==='Copied'?<Check size={15}/>:<Copy size={15}/>}{status}
      </button>
    </header>
    <pre><code>{value}</code></pre>
  </section>;
}
