import Attachments from './Attachments';
import FilesDialog from './FilesDialog';
import {FolderOpen} from 'lucide-react';
import {readBundle,editable} from '../services/tools/archive';
import React, { useState, useRef, useEffect, memo } from 'react';
import { 
  Gauge,
  Globe, 
  Code2, 
  X, 
  ChevronDown, 
  Check, 
  ArrowUp,
  Brain,
  Sparkles,
  Square,
  Plus,
  AlignLeft
} from 'lucide-react';
import { readDocumentFile } from '../services/tools/documentReader';

const ANSWER_LENGTH_LABELS = { short: 'Short', balanced: 'Balanced', detailed: 'Detailed' };

const SLASH_COMMANDS = [
  {
    id: 'google',
    tag: '/google',
    aliases: ['/google', '/search'],
    name: 'Web search',
    description: 'Live real-time web search grounding',
    icon: Globe,
    action: 'google'
  },
  {
    id: 'canvas',
    tag: '/canvas',
    aliases: ['/canvas', '/code'],
    name: 'Canvas Code',
    description: 'Build complete interactive code into Code Canvas',
    icon: Code2,
    action: 'canvas'
  },
  {
    id: 'think',
    tag: '/think',
    aliases: ['/think', '/deep'],
    name: 'Deep Think',
    description: 'Autonomous multi-stage graph reasoning pipeline',
    icon: Brain,
    action: 'think'
  },
  {
    id: 'fast',
    tag: '/fast',
    aliases: ['/fast'],
    name: 'Fast Chat',
    description: 'Instant direct high-speed conversational response',
    icon: Sparkles,
    action: 'fast'
  }
];

const PROVIDER_META = {
  groq: {
    label: 'Groq',
    className: 'bg-orange-50 text-orange-600 border-orange-200/80 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-900/60'
  },
  gemini: {
    label: 'Gemini',
    className: 'bg-sky-50 text-sky-600 border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900/60'
  },
};

function ProviderTag({ provider }) {
  const meta = PROVIDER_META[provider];
  if (!meta) return null;
  return (
    <span className={`px-1.5 py-0.5 rounded-md border text-[9px] font-semibold uppercase tracking-wide leading-none shrink-0 ${meta.className}`}>
      {meta.label}
    </span>
  );
}

function ChatInput({
  clarification,reply,onCancelReply,
  onSendMessage,
  isLoading,
  isDarkMode,
  selectedModel,
  agentTraceMode, onToggleAgentTraceMode,
  onSelectModel,
  availableModels = [],
  isWebSearchActive,
  onToggleWebSearch,
  isCanvasCodeActive,
  onToggleCanvasCode,
  answerLength = 'balanced',
  onChangeAnswerLength,
  onStopGeneration
}) {
  const [text, setText] = useState('');
  const [toolsOpen,setToolsOpen]=useState(false);
  const [attachedImage, setAttachedImage] = useState(null);
  const [attachedDocuments, setAttachedDocuments] = useState([]);
  const [documentError, setDocumentError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [isSlashMenuForced, setIsSlashMenuForced] = useState(false);
  const [selectedSlashIndex, setSelectedSlashIndex] = useState(0);
  const textareaRef = useRef(null);
  const [desk,setDesk]=useState(null);
  const [readStatus,setReadStatus]=useState('');
  const [reading,setReading]=useState(false);
  const fileInputRef = useRef(null);
  const modelDropdownRef = useRef(null);
  const slashMenuRef = useRef(null);

  // Universal & instant slash command detection: matches / anywhere where user is typing a command token
  const lastSlashIdx = text.lastIndexOf('/');
  const isTypingSlash = lastSlashIdx !== -1 && !text.slice(lastSlashIdx + 1).includes(' ');
  const slashQuery = isTypingSlash ? text.slice(lastSlashIdx + 1).toLowerCase() : '';
  const isSlashActive = isSlashMenuForced || isTypingSlash;

  const filteredSlashCommands = isSlashActive
    ? (slashQuery 
        ? SLASH_COMMANDS.filter(cmd => 
            cmd.tag.toLowerCase().includes(slashQuery) || 
            cmd.name.toLowerCase().includes(slashQuery) || 
            cmd.id.includes(slashQuery) ||
            cmd.aliases.some(a => a.toLowerCase().includes(slashQuery))
          )
        : SLASH_COMMANDS)
    : [];

  useEffect(() => {
    setSelectedSlashIndex(0);
  }, [slashQuery, isSlashActive]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const targetHeight = Math.min(Math.max(textareaRef.current.scrollHeight, 64), 240);
      textareaRef.current.style.height = `${targetHeight}px`;
    }
  }, [text]);

  // Close slash menu on click outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (slashMenuRef.current && !slashMenuRef.current.contains(e.target)) {
        setIsSlashMenuForced(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close model dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (modelDropdownRef.current && !modelDropdownRef.current.contains(e.target)) {
        setIsModelDropdownOpen(false);
      }
    }
    if (isModelDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isModelDropdownOpen]);

  const handleApplySlashCommand = (cmd) => {
    if (!cmd) return;
    setIsSlashMenuForced(false);

    if (cmd.action === 'google' && onToggleWebSearch && !isWebSearchActive) onToggleWebSearch();
    if (cmd.action === 'canvas' && onToggleCanvasCode && !isCanvasCodeActive) onToggleCanvasCode();

    // Replace the slash token with the explicit command tag in the input
    setText(prev => {
      const idx = prev.lastIndexOf('/');
      if (idx !== -1) {
        return `${prev.slice(0, idx)}${cmd.tag} `.trimStart();
      }
      return `${prev} ${cmd.tag} `.trimStart();
    });

    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleProcessFile = async (file) => {
    if (!file) return;
    setDocumentError('');
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setAttachedImage({
          url: e.target.result,
          name: file.name || 'Screenshot',
          size: file.size ? `${Math.round(file.size / 1024)} KB` : ''
        });
        setAttachedDocuments([]);
      };
      reader.readAsDataURL(file);
      return;
    }
    setReading(true);setReadStatus('Reading file…');
    try {
      let document;
      if(editable(file.name)&&file.size<=1000000){
        const selection=await readBundle([file]);
        document={...selection,text:(await file.text()).slice(0,24000),truncated:file.size>24000,kind:file.name.split('.').pop().toLowerCase()};
      }else document = /\.zip$/i.test(file.name)?await readBundle([file]):await readDocumentFile(file,setReadStatus);
      document.bytes=file.size;
      setAttachedDocuments(previous => [...previous.filter(item => item.name !== document.name), document].slice(0, 3));
      setAttachedImage(null);
    } catch (error) {
      setDocumentError(String(error?.message || error).slice(0, 180));
    }finally{setReading(false);setReadStatus('')}
  };

  async function loadBundle(files){
    setReading(true);setDocumentError('');
    try{const bundle=await readBundle(files);setAttachedDocuments([bundle]);setAttachedImage(null)}
    catch(e){setDocumentError(e.message)}
    finally{setReading(false)}
  }
  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if(files.length>1||files[0]?.webkitRelativePath||/\.zip$/i.test(files[0]?.name||''))loadBundle(files);
    else if(files.length)handleProcessFile(files[0]);
    e.target.value='';
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const blob = items[i].getAsFile();
        if (blob) {
          handleProcessFile(blob);
          break;
        }
      }
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if(e.dataTransfer.files.length>1||/\.zip$/i.test(e.dataTransfer.files[0]?.name||'')){loadBundle([...e.dataTransfer.files]);return}
    const file = e.dataTransfer.files?.[0];
    if (file) handleProcessFile(file);
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    setIsSlashMenuForced(false);
    const cleanText = text.trim();
    if (reading || (!cleanText && !attachedImage && !attachedDocuments.length) || isLoading) return;

    const finalImage = attachedImage ? attachedImage.url : null;

    onSendMessage(cleanText, finalImage, attachedDocuments,attachedImage?.name); setToolsOpen(false);
    setText('');
    setAttachedImage(null);
    setAttachedDocuments([]);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const handleKeyDown = (e) => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    // If Slash Command dropdown is open, handle arrow keys and Enter
    if (isSlashActive && filteredSlashCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedSlashIndex(prev => (prev + 1) % filteredSlashCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedSlashIndex(prev => (prev - 1 + filteredSlashCommands.length) % filteredSlashCommands.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        handleApplySlashCommand(filteredSlashCommands[selectedSlashIndex] || filteredSlashCommands[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsSlashMenuForced(false);
        setText(prev => prev.replace(/(?:^|\s)\/[a-zA-Z0-9_-]*$/, '').trimEnd());
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey && !isMobile) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const canSend = !reading && (text.trim().length > 0 || !!attachedImage || attachedDocuments.length > 0) && !isLoading;
  const currentModelObj = availableModels.find(m => m.id === selectedModel) || availableModels[0] || { name: selectedModel || 'Connecting…' };

  return (
    <div className="compose-wrap px-3 sm:px-6 md:px-8 pb-3.5 sm:pb-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 sm:pt-1.5 w-full max-w-3xl mx-auto transition-all shrink-0 relative z-30">

      {reply&&<div className="reply-draft"><span>↳ {reply.text.slice(0,240)}</span><button aria-label="Cancel reply" onClick={onCancelReply}>×</button></div>}
      {clarification&&<section className="clarify" aria-live="polite">
        <strong>{clarification.question}</strong>
        {clarification.options?.map((opt,i)=><button type="button" key={i} onClick={()=>onSendMessage(opt)}>{opt}</button>)}
      </section>}
      {desk&&<FilesDialog source={desk} onClose={()=>setDesk(null)} onAttach={doc=>{
        setAttachedDocuments(prev=>prev.some(d=>d.id===desk.id&&d.id)?prev.map(d=>d.id===desk.id?doc:d):[...prev,doc].slice(-3));
        setAttachedImage(null);setDocumentError('');
      }}/>}
      {reading&&<div role="status">{readStatus||'Reading files…'}</div>}
      {attachedDocuments.some(d=>d.kind==='folder'||d.kind==='zip')&&<div className="px-3 py-1 text-xs">Names and excerpts may be sent to AI providers. When you request image analysis, selected pictures go to Groq.</div>}
      {/* Hidden file input for screenshot / image upload */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        multiple
        accept="image/png,image/jpeg,image/jpg,image/webp,image/gif,.pdf,.docx,.xlsx,.zip,.txt,.md,.csv,.tsv,.json,.js,.ts,.css,.html,.py,.jsx,.tsx,.xml,.yaml,.sql"
        className="hidden"
      />

      {/* Main input container */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`chatbar-theme-hover group relative flex flex-col rounded-[22px] sm:rounded-[26px] border bg-[var(--panel)] ${
          isDarkMode
            ? 'border-[var(--border)] shadow-[var(--composer-shadow)] hover:border-[var(--border-strong)]'
            : 'border-[var(--border)] shadow-[var(--composer-shadow)] hover:border-[var(--border-strong)]'
        } ${isDragging ? 'ring-2 ring-blue-500 border-blue-500' : ''}`}
      >
        {/* Floating Slash Commands Menu - Anchored directly over the input card */}
        {isSlashActive && filteredSlashCommands.length > 0 && (
          <div 
            ref={slashMenuRef}
            onMouseDown={(e) => e.stopPropagation()}
            className={`absolute bottom-[calc(100%+10px)] left-2 sm:left-4 w-[300px] sm:w-[350px] max-w-[calc(100vw-24px)] rounded-2xl border p-1.5 shadow-2xl z-50 animate-fade-in backdrop-blur-2xl ${
              isDarkMode 
                ? 'bg-[var(--panel)] border-ink-700/90 text-ink-200 shadow-[0_20px_50px_rgba(0,0,0,0.65)]' 
                : 'bg-[var(--panel)] border-[var(--border)] text-ink-800 shadow-[0_18px_50px_rgba(15,23,42,0.14)]'
            }`}
          >
            <div className="space-y-1 max-h-64 overflow-y-auto custom-scrollbar">
              {filteredSlashCommands.map((cmd, cIdx) => {
                const Icon = cmd.icon;
                const isSelected = cIdx === selectedSlashIndex;

                return (
                  <button
                    key={cmd.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleApplySlashCommand(cmd);
                    }}
                    onMouseEnter={() => setSelectedSlashIndex(cIdx)}
                    className={`w-full text-left p-2 rounded-xl text-xs transition-all duration-150 flex items-center space-x-2.5 cursor-pointer group ${
                      isSelected
                        ? 'bg-blue-50/90 dark:bg-blue-950/80 border border-blue-400/50 text-blue-600 dark:text-blue-300 font-medium shadow-xs'
                        : 'hover:bg-ink-100/80 dark:hover:bg-ink-800/60 text-ink-700 dark:text-ink-300 border border-transparent'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isSelected 
                        ? 'bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300' 
                        : 'bg-ink-100 dark:bg-ink-800 text-ink-500 dark:text-ink-400 group-hover:text-ink-700 dark:group-hover:text-ink-200'
                    }`}>
                      <Icon size={15} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-semibold text-[13px] leading-tight truncate">{cmd.name}</span>
                        <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md shrink-0 ${
                          isSelected 
                            ? 'bg-blue-200/60 dark:bg-blue-900/60 text-blue-600 dark:text-blue-300 font-bold' 
                            : 'bg-ink-100 dark:bg-ink-800 text-ink-500 dark:text-ink-400'
                        }`}>
                          {cmd.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-500 dark:text-ink-400 truncate leading-tight mt-0.5">
                        {cmd.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Attached Image Preview Pill */}
        {attachedImage && (
          <div className="mx-3.5 sm:mx-4 mt-3 p-1.5 pl-2 pr-2.5 rounded-xl bg-[var(--soft)] border border-[var(--border)] flex items-center justify-between gap-2 max-w-sm animate-smooth-expand">
            <div className="flex items-center space-x-2 min-w-0">
              <img
                src={attachedImage.url}
                alt="Attached preview"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover shrink-0 border border-ink-300 dark:border-ink-600 bg-white"
              />
              <div className="min-w-0 truncate">
                <p className="text-xs sm:text-sm font-semibold text-ink-800 dark:text-ink-200 truncate leading-tight">
                  {attachedImage.name}
                </p>
                {attachedImage.size && (
                  <p className="text-[10px] text-ink-500 dark:text-ink-400 font-mono">
                    {attachedImage.size}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              className="p-1 rounded-lg text-ink-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Remove image"
            >
              <X size={13} />
            </button>
          </div>
        )}

        <Attachments files={attachedDocuments} onOpen={setDesk}
          onRemove={index=>setAttachedDocuments(prev=>prev.filter((_,i)=>i!==index))}/>

        {/* Document read error */}
        {documentError && (
          <div className="mx-3.5 sm:mx-4 mt-3 px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-[11.5px] text-rose-600 dark:text-rose-300 flex items-center justify-between gap-2">
            <span className="min-w-0 break-words">{documentError}</span>
            <button type="button" onClick={() => setDocumentError('')} className="shrink-0 p-0.5 cursor-pointer" title="Dismiss error">
              <X size={12} />
            </button>
          </div>
        )}

          {agentTraceMode && <div className="flex flex-wrap gap-1 px-4 pt-2">
          {agentTraceMode && <button className="fmt-chip" type="button" onClick={onToggleAgentTraceMode}>Deep Think <X size={12}/></button>}
        </div>}
        {/* Textarea — Perfectly proportioned vertically for comfortable typing */}
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          aria-label="Message Devnexes AI" placeholder="Ask anything…"
          rows={2}
          className={`w-full px-4 sm:px-5 pt-4 pb-1.5 bg-transparent resize-none border-0 focus:outline-none text-[15px] sm:text-[16px] leading-relaxed custom-scrollbar min-h-[58px] sm:min-h-[66px] max-h-56 font-sans ${
            isDarkMode
              ? 'text-ink-100 placeholder:text-ink-500'
              : 'text-ink-900 placeholder:text-ink-400'
          }`}
        />

        {/* Active Filter Badges Bar (Inside Chatbar) */}
        {(isWebSearchActive || isCanvasCodeActive) && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 pb-1.5 select-none animate-fade-in">
            {isWebSearchActive && (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-blue-50 dark:bg-blue-950/70 border border-blue-200/90 dark:border-blue-900 text-blue-700 dark:text-blue-300">
                <Globe size={12} />
                <span>Web search</span>
                {onToggleWebSearch && (
                  <button 
                    type="button" 
                    onClick={onToggleWebSearch} 
                    className="hover:bg-blue-200/70 dark:hover:bg-blue-900 rounded-full p-0.5 ml-0.5 cursor-pointer"
                    title="Remove Web search filter"
                  >
                    <X size={10} />
                  </button>
                )}
              </span>
            )}
            {isCanvasCodeActive && (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-blue-50 dark:bg-blue-950/70 border border-blue-200/90 dark:border-blue-900 text-blue-700 dark:text-blue-300">
                <span>Gemini · Code</span>
                <span>Canvas Code</span>
                {onToggleCanvasCode && (
                  <button 
                    type="button" 
                    onClick={onToggleCanvasCode} 
                    className="hover:bg-blue-200/70 dark:hover:bg-blue-900 rounded-full p-0.5 ml-0.5 cursor-pointer"
                    title="Remove Canvas Code add-in"
                  >
                    <X size={10} />
                  </button>
                )}
              </span>
            )}
          </div>
        )}

        {/* Bottom toolbar */}
        <div className="compose-actions flex items-center justify-between px-2.5 sm:px-3 pb-2 sm:pb-2.5 pt-0.5">

          {/* Left: Attach Button */}
          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 select-none ${
                attachedImage || attachedDocuments.length
                  ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/70'
                  : 'text-[var(--text-2)] hover:text-[var(--text)] hover:bg-[var(--hover)]'
              }`}
              aria-label="Attach image or document" title="Attach image or document"
            >
              <Plus size={19} strokeWidth={1.8} />
            </button>
            <button className="fmt-btn" type="button" title="Files, folders and ZIP" aria-label="Files, folders and ZIP" onClick={()=>setDesk(attachedDocuments.find(d=>d.kind==='zip'||d.kind==='folder')||{})}><FolderOpen size={17}/></button>
            <div className="relative" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setToolsOpen(false)}}>
              <button className="fmt-btn" type="button" title="Tools" aria-expanded={toolsOpen} onClick={()=>setToolsOpen(!toolsOpen)} onKeyDown={e=>{if(e.key==='Escape')setToolsOpen(false)}}><Sparkles size={16}/></button>
              {toolsOpen && <div className="fmt-menu">{[
                ['Web search',Globe,isWebSearchActive,onToggleWebSearch],
                ['Code panel',Code2,isCanvasCodeActive,onToggleCanvasCode],
                ['Deep Think',Brain,agentTraceMode,onToggleAgentTraceMode]
              ].map(([name,Icon,active,toggle])=><button key={name} type="button" aria-pressed={active} onClick={()=>{if(name==='Code panel' && isWebSearchActive)onToggleWebSearch();if(name==='Web search' && isCanvasCodeActive)onToggleCanvasCode();toggle();setToolsOpen(false);textareaRef.current?.focus()}}><Icon size={15}/>{name}{active&&<Check size={13}/>}</button>)}<button type="button" disabled={isLoading||isCanvasCodeActive} title="Download sample up to 25 MB" onClick={()=>{setToolsOpen(false);onSendMessage("Check my internet speed")}}><Gauge size={15}/>Speed test</button></div>}
            </div>
          </div>

          {/* Right: Model Selector & Send Button */}
          <div className="flex items-center space-x-1 sm:space-x-1.5">
            {/* Answer length: Short → Balanced → Detailed */}
            {onChangeAnswerLength && (
              <button
                type="button"
                onClick={onChangeAnswerLength}
                className="h-8 px-2 rounded-lg text-[11px] sm:text-[12px] font-medium transition-colors cursor-pointer select-none flex items-center space-x-1.5 border border-transparent text-[var(--text-2)] hover:text-[var(--text)] hover:bg-[var(--hover)]"
                title={`Answer length: ${ANSWER_LENGTH_LABELS[answerLength] || 'Balanced'} — click to change`}
              >
                <AlignLeft size={13} className="opacity-70 shrink-0" />
                <span className="hidden sm:inline">{ANSWER_LENGTH_LABELS[answerLength] || 'Balanced'}</span>
              </button>
            )}

            {/* Model Selector Button */}
            {onSelectModel && (
              <div className="relative" ref={modelDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
                  className={`h-8 pl-2.5 pr-2 rounded-lg text-[12px] sm:text-[12.5px] font-medium transition-colors cursor-pointer select-none flex items-center space-x-1.5 border ${
                    isModelDropdownOpen
                      ? 'bg-[var(--hover)] border-transparent text-[var(--text)]'
                      : 'bg-transparent border-transparent text-[var(--text-2)] hover:text-[var(--text)] hover:bg-[var(--hover)]'
                  }`}
                  title={`${currentModelObj.name}${currentModelObj.provider ? ` · ${PROVIDER_META[currentModelObj.provider]?.label || currentModelObj.provider}` : ''} — Switch chat model · Code always uses Gemini`}
                >
                  <span className="model-name truncate max-w-[56px] sm:max-w-[100px]">{currentModelObj.name}</span>
                  <ChevronDown size={12} className={`opacity-50 shrink-0 transition-transform duration-200 ${isModelDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Dropdown menu - opens upwards so it is always 100% visible and never clipped */}
                {isModelDropdownOpen && (
                  <div className={`absolute bottom-full right-0 mb-2 w-[min(14rem,65vw)] sm:w-64 max-h-72 overflow-y-auto custom-scrollbar rounded-2xl border p-1.5 shadow-2xl z-50 animate-fade-in ${
                    isDarkMode
                      ? 'bg-[var(--panel)] border-ink-700/80 text-ink-200 shadow-[0_16px_44px_rgba(0,0,0,0.55)]'
                      : 'bg-[var(--panel)] border-[var(--border)] text-ink-800 shadow-[0_16px_44px_rgba(15,23,42,0.14)]'
                  }`}>
                    {availableModels.map(m => (
                      <button
                        key={`${m.provider || 'model'}:${m.id}`}
                        type="button"
                        onClick={() => {
                          onSelectModel(m.id);
                          setIsModelDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-medium transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                          selectedModel === m.id
                            ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 font-medium'
                            : 'hover:bg-[var(--soft)] text-ink-700 dark:text-ink-300 hover:text-ink-900 dark:hover:text-ink-50'
                        }`}
                      >
                        <span className="truncate">{m.name}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          <ProviderTag provider={m.provider} />
                          {m.vision && <span className="text-[9px] font-mono uppercase tracking-wide text-emerald-600 dark:text-emerald-400">Vision</span>}
                          {selectedModel === m.id && <Check size={14} className="text-blue-600 dark:text-blue-400" />}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Send Button */}
            <button
              onClick={isLoading ? onStopGeneration : handleSubmit}
              disabled={isLoading ? !onStopGeneration : !canSend}
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 ${
                (canSend || isLoading)
                  ? isLoading
                    ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-sm shadow-rose-500/25 hover:scale-105 active:scale-95'
                    : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-900/20 hover:scale-105 active:scale-95'
                  : isDarkMode
                    ? 'bg-ink-800/70 text-ink-500 cursor-not-allowed'
                    : 'bg-[var(--inset)] text-ink-400 cursor-not-allowed'
              }`}
              title={isLoading ? "Stop generation" : "Send message"}
            >
              {isLoading ? <Square size={12} fill="currentColor" /> : <ArrowUp size={16} strokeWidth={canSend ? 2.4 : 2} />}
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}

export default memo(ChatInput);
