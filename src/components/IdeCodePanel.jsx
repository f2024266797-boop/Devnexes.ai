import React, { useState, useRef, useEffect } from 'react';
import { 
  Copy, 
  Check, 
  FileCode, 
  Download, 
  X, 
  Code2, 
  Eye, 
  Maximize2
} from 'lucide-react';

/**
 * Devnexes AI Enhanced Code Canvas & Document Workbench
 * Feature-rich IDE panel with multi-mode tabs (Code / Live Preview),
 * real-time line counters, file export/download, syntax gutter, and status bar.
 */
export default function IdeCodePanel({ 
  isOpen, writing, onStop,
  onClose, 
  code, 
  title, 
  language, 
  onOpenPreview 
}) {
  const [copied, setCopied] = useState(false);
  const [previewWidth,setPreviewWidth]=useState('fit');
  const [activeTab, setActiveTab] = useState('code'); // 'code' | 'preview'
  const editorRef = useRef(null);

  // Clean raw code: remove markdown code fence tags (e.g. ```cpp ... ```) for pure source display
  const cleanCode = (code || '')
    .replace(/^```[a-z0-9_]*\n?/i, '')
    .replace(/\n?```\s*$/i, '')
    .trim();

  // Auto-scroll to bottom live as LLM streams code tokens in real-time
  useEffect(() => {
    if (editorRef.current && activeTab === 'code') {
      editorRef.current.scrollTop = editorRef.current.scrollHeight;
    }
  }, [cleanCode, activeTab]);
  useEffect(() => { if (isOpen || writing) setActiveTab('code'); }, [isOpen, writing, title]);
  if (!isOpen) return null;

  const handleCopy = () => {
    if (!cleanCode) return;
    navigator.clipboard.writeText(cleanCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!cleanCode) return;
    const blob = new Blob([cleanCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const langTag = (language || 'code').toLowerCase();
  const isWebPreviewable = langTag === 'html' || langTag === 'htm' || (cleanCode && (cleanCode.includes('<!DOCTYPE') || cleanCode.includes('<html')));

  const extMap = { 
    cpp: '.cpp', 
    python: '.py', 
    javascript: '.js', 
    typescript: '.ts',
    jsx: '.jsx',
    tsx: '.tsx',
    html: '.html', 
    css: '.css', 
    java: '.java', 
    sql: '.sql',
    json: '.json',
    markdown: '.md'
  };
  const fileExt = extMap[langTag] || `.${langTag}`;
  const fileName = (title || 'main_canvas').toLowerCase().replace(/[^a-z0-9]/g, '_') + fileExt;

  const lines = cleanCode ? cleanCode.split('\n') : [];
  const lineCount = lines.length;
  const byteSize = new Blob([cleanCode]).size;
  const formattedSize = byteSize > 1024 ? `${(byteSize / 1024).toFixed(1)} KB` : `${byteSize} B`;

  return (
    <div data-testid="code-panel" className="fixed inset-y-0 right-0 w-[96%] z-50 md:relative md:inset-auto md:z-20 md:w-1/2 xl:w-[55%] shrink-0 min-w-0 h-full bg-[var(--surface)] dark:bg-[var(--panel)] border-l border-ink-200 dark:border-ink-800 flex flex-col overflow-hidden select-none transition-all duration-300 animate-fade-in shadow-2xl lg:shadow-none font-sans">
      
      {/* ── Top Bar / Tab Strip with Mirror Effect ─────────────────────────────────── */}
      <div className="relative h-11 sm:h-12 px-2.5 sm:px-4 bg-[var(--soft)] dark:bg-[var(--soft)] backdrop-blur-md border-b border-ink-200 dark:border-ink-800 flex items-center justify-between shrink-0 overflow-hidden">
        {/* Mirror Shimmer Highlight Edge */}
        <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-blue-500/30 dark:via-blue-400/25 to-transparent pointer-events-none" />
        
        {/* Left: File Tab & View Switcher */}
        <div className="flex items-center space-x-1 sm:space-x-2 truncate pr-2">
          
          {/* Active File Pill */}
          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[var(--panel)] border border-ink-200/90 dark:border-ink-700/70 text-[11px] sm:text-xs font-mono text-ink-800 dark:text-ink-100 shadow-2xs truncate">
            <FileCode size={13} className="text-blue-600 shrink-0" />
            <span className="font-semibold truncate max-w-[110px] sm:max-w-[180px]">{fileName}</span>
            <span className="text-[9.5px] px-1 py-0.2 rounded bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 font-bold uppercase font-sans shrink-0">
              {langTag}
            </span>
          </div>

          {/* Code vs Live Preview Mode Switcher (if HTML/Web) */}
          {isWebPreviewable && (
            <div className="flex items-center bg-ink-200/70 dark:bg-ink-800/70 p-0.5 rounded-lg text-[11px] sm:text-xs font-sans">
              <button
                onClick={() => setActiveTab('code')}
                className={`flex items-center space-x-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md transition-all cursor-pointer ${
                  activeTab === 'code'
                    ? 'bg-white dark:bg-ink-900 text-blue-600 dark:text-blue-400 font-semibold shadow-2xs'
                    : 'text-ink-600 dark:text-ink-400 hover:text-ink-900 dark:hover:text-ink-50'
                }`}
              >
                <Code2 size={11} />
                <span className="hidden sm:inline">Code</span>
              </button>
              <button
                onClick={() => setActiveTab('preview')}
                className={`flex items-center space-x-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md transition-all cursor-pointer ${
                  activeTab === 'preview'
                    ? 'bg-white dark:bg-ink-900 text-blue-600 dark:text-blue-400 font-semibold shadow-2xs'
                    : 'text-ink-600 dark:text-ink-400 hover:text-ink-900 dark:hover:text-ink-50'
                }`}
              >
                <Eye size={11} />
                <span className="hidden sm:inline">Preview</span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Actions Toolbar */}
        <div className="flex items-center space-x-1 shrink-0">
          
          {/* Fullscreen Live Preview Modal Trigger */}
          {isWebPreviewable && onOpenPreview && (
            <button
              onClick={() => onOpenPreview(cleanCode, title)}
              className="p-1 sm:px-2 sm:py-0.5 rounded-md bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-[11px] font-medium transition-all shadow-xs flex items-center space-x-1 cursor-pointer"
              title="Open Fullscreen Preview"
            >
              <Maximize2 size={12} />
              <span className="hidden md:inline">Fullscreen</span>
            </button>
          )}

          {/* Copy Button */}
          <button
            onClick={handleCopy}
            className="p-1 sm:px-2 sm:py-0.5 rounded-md bg-white dark:bg-ink-800 hover:bg-ink-100 dark:hover:bg-ink-700 text-ink-700 dark:text-ink-200 text-[11px] font-medium transition-all border border-ink-200 dark:border-ink-700 shadow-2xs flex items-center space-x-1 cursor-pointer"
            title="Copy source code"
          >
            {copied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
            <span className="hidden md:inline">{copied ? 'Copied' : 'Copy'}</span>
          </button>

          {/* Download Button */}
          <button
            onClick={handleDownload}
            disabled={!cleanCode}
            className="p-1 sm:px-2 sm:py-0.5 rounded-md bg-white dark:bg-ink-800 hover:bg-ink-100 dark:hover:bg-ink-700 text-ink-700 dark:text-ink-200 text-[11px] font-medium transition-all border border-ink-200 dark:border-ink-700 shadow-2xs flex items-center space-x-1 cursor-pointer disabled:opacity-50"
            title="Download file"
          >
            <Download size={12} />
            <span className="hidden md:inline">Save</span>
          </button>

          {/* Close Workbench Button */}
          <button
            onClick={onClose}
            className="p-1 rounded-md text-ink-400 hover:text-ink-700 dark:hover:text-ink-50 hover:bg-ink-200/60 dark:hover:bg-ink-800 transition-colors cursor-pointer"
            title="Close Canvas Workbench"
          >
            <X size={15} />
          </button>
        </div>

      </div>

      {/* ── Main Workbench Body ──────────────────────────────────── */}
      {writing && <div role="status" className="flex items-center justify-between text-xs px-4 py-2 bg-blue-500/10"><span>Gemini · Writing code…</span><button className="text-red-500 font-semibold" onClick={onStop}>Stop</button></div>}
      <div className="flex-1 relative overflow-hidden flex flex-col">

        {/* Tab 1: Code View */}
        {activeTab === 'code' && (
          <div 
            ref={editorRef}
            className="flex-1 bg-white dark:bg-[var(--code-bg)] text-ink-800 dark:text-ink-200 overflow-y-auto p-3 sm:p-4 font-mono text-[11.5px] sm:text-[12px] leading-relaxed custom-scrollbar scroll-smooth"
          >
            {cleanCode ? (
              <div className="flex space-x-3 min-h-full">
                {/* Line Numbers Gutter */}
                <div className="shrink-0 select-none text-ink-400 dark:text-ink-600 text-right pr-2.5 border-r border-ink-100 dark:border-ink-800/80 text-[10.5px] sm:text-[11px] leading-relaxed font-mono">
                  {lines.map((_, idx) => (
                    <div key={idx} className="h-[19px] sm:h-[20px]">{idx + 1}</div>
                  ))}
                </div>

                {/* Code Body */}
                <div className="flex-1 overflow-x-auto text-ink-800 dark:text-ink-100 font-mono">
                  <pre className="whitespace-pre font-mono leading-[19px] sm:leading-[20px]">{cleanCode}</pre>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-ink-400 space-y-2.5 pt-12 font-sans">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-blue-600">
                  <Code2 size={20} />
                </div>
                <h3 className="text-xs sm:text-sm font-semibold text-ink-700 dark:text-ink-300">Code Canvas Workspace</h3>
                <p className="text-[11px] sm:text-xs text-ink-500 max-w-xs leading-normal">
                  {writing ? 'Waiting for the first lines from Gemini…' : 'Use /code to start a file with Gemini. Your source appears only here.'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Live HTML Preview */}
        {activeTab === 'preview' && isWebPreviewable && (
          <div className="flex-1 bg-white dark:bg-[var(--panel)] flex flex-col overflow-hidden">
            <div className="size-picker">
              {['fit','375','768','1280'].map((size,i)=><button key={size} aria-pressed={size===previewWidth} onClick={()=>setPreviewWidth(size)}>{['Fit','Mobile','Tablet','Desktop'][i]}</button>)}
            </div>
            <div className="preview-viewport">
            <iframe style={{width:previewWidth==='fit'?'100%':previewWidth+'px',maxWidth:'none',height:'100%',marginInline:'auto'}}
              srcDoc={cleanCode}
              title="Live Code Preview"
              sandbox="allow-scripts allow-modals allow-forms"
              className="w-full flex-1 border-0 bg-white"
            />
            </div>
          </div>
        )}

      </div>

      {/* ── Bottom Status Bar ───────────────────────────────────── */}
      <div className="h-6 sm:h-7 px-3 bg-[var(--soft)] dark:bg-[var(--soft)] border-t border-ink-200 dark:border-ink-800/80 flex items-center justify-between text-[10px] sm:text-[10.5px] font-mono text-ink-500 dark:text-ink-400 shrink-0">
        <div className="flex items-center space-x-2.5">
          <span className="flex items-center space-x-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>{writing ? 'Writing' : 'Ready'}</span>
          </span>
          <span>{lineCount} lines</span>
          <span>{formattedSize}</span>
        </div>

        <div className="flex items-center space-x-2.5">
          <span className="uppercase">{langTag}</span>
          <span className="hidden sm:inline">UTF-8</span>
        </div>
      </div>

    </div>
  );
}
