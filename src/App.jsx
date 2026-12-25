import {readyNotice} from './services/codeTile';
import {branch,readable,replyContext} from './services/chatActions';
import {MessageActions} from './components/MessageActions';
import './components/actionsNext.css';
import {restored, saveWorkspace} from './services/localVault';
import {resumeTask} from './services/contextLive.js';
import {SentContent} from './components/Attachments';
import {displayUser,attachmentTask,fileMeta} from './services/attachments';
import './workspace.css';
import './live.css';
import './refine.css';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import AgentTraceTree from './components/AgentTraceTree';
import ChatInput from './components/ChatInput';
import ApiKeyModal from './components/ApiKeyModal';
import ArtifactModal from './components/ArtifactModal';
import IdeCodePanel from './components/IdeCodePanel';
import MemoryModal from './components/MemoryModal';
import AuthScreen from './components/AuthScreen';
import { generateDynamicAgentPipeline, getModelCatalogWithStatus, AVAILABLE_MODELS } from './services/groqService';
import { hasAnyCloudKey } from './services/aiRouter';
import MarkdownRenderer from './components/MarkdownRenderer';
import { dvxToReadableText } from './services/uiBlocks';
import { addMemory, clearMemories, detectMemory, getMemories, removeMemory } from './services/memory';
import { wrapUntrusted } from './services/untrusted';
import { getSession, logout } from './services/auth';
import { scopedKey } from './services/userStorage';
import {
  AlertCircle,
  Code2,
  PanelLeftOpen,
  SquarePen,
  ArrowDown,
  X,
  Copy,
  Check,
  RotateCcw,
  Pencil,
} from 'lucide-react';


function savePreference(key,value) {
  try {
    localStorage.setItem(key,value);
  } catch {
    window.dispatchEvent(new Event('preference-warning'));
  }
}

const createInitialConversation = () => ({
  id: `conv-${Date.now()}`,
  title: 'New Chat',
  messages: []
});

function cleanCodeContent(code) {
  if (!code) return '';
  return code
    .replace(/^```[a-zA-Z0-9_-]*\n?/m, '')
    .replace(/\n?```\s*$/m, '')
    .trim();
}

function visiblePrompt(text) {
  return String(text||'').replace(/^\[Format: [a-z-]+\]\s*/i,'').replace(/^\/(?:google|search|canvas|code|think|fast)\s+/i,'');
}

function userText(message){
  const {caption,files}=displayUser(message);
  return [visiblePrompt(caption),...files.map(d=>d.name),message.image?message.imageName||'Image':''].filter(Boolean).join('\n');
}

function chatTitle(text) {
  const title = visiblePrompt(text).trim().replace(/\s+/g,' ');
  return title.length <= 60 ? title : (title.slice(0, 60).replace(/\s+\S*$/, '') || title.slice(0,60)) + '…';
}

function Waiting() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds(value => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return <div role="status" className="flex gap-2 items-center text-sm text-blue-600 dark:text-blue-400">
    <span className="animate-pulse">●</span>Preparing your answer · {seconds}s
  </div>;
}

function hasAnswer(msg) {
  return Boolean(msg.content?.trim() || msg.traceData?.steps?.some(step =>
    (step.type === 'response' && step.content?.trim()) || step.clarification || step.type === 'clarification'));
}

function restoreChat(chat) {
  return {...chat, messages: chat.messages.map(msg => {
    if(msg.role==='user'){
      const {caption,files}=displayUser(msg);
      const expired=msg.image?.endsWith?.('...');
      return {...msg,displayContent:caption,attachments:expired?[...files,{name:msg.imageName||'Image',kind:'image'}]:files,image:expired?null:msg.image};
    }
    if (msg.role !== 'assistant' || hasAnswer(msg)) return msg;
    const steps = (msg.traceData?.steps || []).filter(step => step.type !== 'response')
      .map(step => step.status === 'running' ? {...step, status:'error', isStreaming:false} : step);
    const content = 'Response interrupted. Choose Regenerate to try again.';
    return steps.length ? {...msg, traceData:{steps:[...steps,{type:'response',content}]}}
      : {...msg, isTrace:false, content};
  })};
}


function WelcomeHeading({name}) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const first = name?.trim().split(/\s+/)[0];
  return <div className="welcome-heading">
    <div className="welcome-copy">
      <p>{greeting}{first && !first.includes('@') && first.length <= 22 ? ', '+first : ''}</p>
      <h1>What can I help with<span>?</span></h1>
    </div>
    <svg className="welcome-art" aria-hidden="true" viewBox="0 0 240 110" fill="none">
      <defs>
        <linearGradient id="ribbon-sky" x1="0%" x2="100%" y1="65%" y2="35%">
          <stop stopColor="currentColor" stopOpacity="0"/>
          <stop offset=".38" stopColor="currentColor" stopOpacity=".44"/>
          <stop offset=".78" stopColor="currentColor"/>
          <stop offset="1" stopColor="currentColor" stopOpacity=".05"/>
        </linearGradient>
      </defs>
      {Array.from({length:18},(_,i)=><path key={i} stroke="url(#ribbon-sky)" strokeWidth="1.15"
        d={`M 0 ${84+i*.7} C 54 ${115-i*3.2} 65 ${6+i*2.9} 114 ${44+i*2.5} S 180 ${-3+i*2.3} 239 ${12+i*2.8}`}/>)}
    </svg>
  </div>;
}

export default function App() {
  const session = getSession();
  if (!session) return <AuthScreen />;
  return <Workspace session={session} />;
}

function Workspace({ session }) {

  const [allChats, setConversations] = useState(() => {
    try {
      if(restored?.length)return restored.map(restoreChat);
      const saved = localStorage.getItem(scopedKey('devnexes_conversations'));
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.map(restoreChat);
      }
    } catch (e) {
      console.warn('Failed to load saved conversations:', e);
    }
    return [createInitialConversation()];
  });

  const conversations=React.useMemo(()=>allChats.filter(c=>!c.deleted),[allChats]);
  const [activeId, setActiveId] = useState(() => {
    const savedActive = localStorage.getItem(scopedKey('devnexes_active_id'));
    return savedActive || undefined;
  });

  const [selectedModel, setSelectedModel] = useState(() => {
    const saved = localStorage.getItem(scopedKey('devnexes_selected_model'));
    return AVAILABLE_MODELS.find(item => item.id === saved)?.id || AVAILABLE_MODELS[0].id;
  });
  const [availableModels, setAvailableModels] = useState(AVAILABLE_MODELS);
  const [providerStatus, setProviderStatus] = useState({
    groq:false, gemini:false, search:false, cloud:false, available:false
  });
  const [providersVersion, setProvidersVersion] = useState(0);

  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
    return false; // Default to Light Theme as requested
  });
  const [hasApiKey, setHasApiKey] = useState(() => hasAnyCloudKey());
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [agentTraceMode, setAgentTraceMode] = useState(false); // Default to Fast Chat as requested
  const [isWebSearchActive, setIsWebSearchActive] = useState(false);
  const [isCanvasCodeActive, setIsCanvasCodeActive] = useState(false);
  const [answerLength, setAnswerLength] = useState(() => {
    const saved = localStorage.getItem(scopedKey('answerLength'));
    return ['short', 'balanced', 'detailed'].includes(saved) ? saved : 'balanced';
  });
  const [memories, setMemories] = useState(() => getMemories());
  const [isMemoryModalOpen, setIsMemoryModalOpen] = useState(false);
  const [reply,setReply]=useState(null);
  const [pendingByChat,setPendingByChat]=useState({});
  const pendingId=pendingByChat[activeId];
  const hasPending=Object.keys(pendingByChat).length>0;
  const isLoading = Boolean(pendingId);

  const [previewModal, setPreviewModal] = useState({ isOpen: false, code: '', title: '' });
  const [idePanel, setIdePanel] = useState({ isOpen: false, code: '', title: '', language: '' });
  const [selectedImageModal, setSelectedImageModal] = useState({ isOpen: false, url: '' });
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 767px)');
    const collapse = () => { if (mobile.matches) setIsSidebarCollapsed(true); };
    mobile.addEventListener('change', collapse);
    return () => mobile.removeEventListener('change', collapse);
  }, []);
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editingText, setEditingText] = useState('');

  const handleToggleWebSearch = useCallback(() => {
    setIsWebSearchActive(prev => !prev);
  }, []);

  const handleToggleCanvasCode = useCallback(() => {
    setIsCanvasCodeActive(prev => !prev);
  }, []);

  const handleCycleAnswerLength = useCallback(() => {
    setAnswerLength(previous => {
      const order = ['balanced', 'short', 'detailed'];
      const next = order[(order.indexOf(previous) + 1) % order.length];
      savePreference(scopedKey('answerLength'), next);
      return next;
    });
  }, []);

  const handleExportPdf = useCallback(() => {
    const conversation = conversations.find(item => item.id === activeId);
    if (!conversation?.messages?.length) return;
    const escapeHtml = value => String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const sections = conversation.messages.map(message => {
      if (message.role === 'user') {
        const text = escapeHtml(userText(message)).replace(/\n/g, '<br>');
        return `<section class="msg user"><h3>You</h3><p>${text}</p></section>`;
      }
      const response = message.content || message.traceData?.steps?.find(step => step.type === 'response')?.content || '';
      const text = escapeHtml(dvxToReadableText(response)).replace(/\n/g, '<br>');
      return `<section class="msg ai"><h3>Devnexes AI</h3><p>${text}</p></section>`;
    }).join('');
    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) return;
    printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(conversation.title || 'Conversation')}</title><style>
      body { font-family: Inter, 'Segoe UI', system-ui, sans-serif; max-width: 760px; margin: 32px auto; padding: 0 24px; color: #0f172a; line-height: 1.6; }
      h1 { font-size: 22px; margin: 0 0 4px; }
      .meta { color: #64748b; font-size: 12px; margin-bottom: 22px; }
      .msg { margin: 16px 0; padding: 14px 16px; border-radius: 12px; page-break-inside: avoid; }
      .user { background: #eff6ff; border: 1px solid #bfdbfe; }
      .ai { background: #f8fafc; border: 1px solid #e2e8f0; }
      h3 { font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: #64748b; margin: 0 0 6px; }
      p { margin: 0; white-space: pre-wrap; word-break: break-word; font-size: 13px; }
      @media print { body { margin: 0; } .msg { border: none; padding: 8px 0; } }
    </style></head><body><h1>${escapeHtml(conversation.title || 'Conversation')}</h1><div class="meta">Exported from Devnexes AI · ${escapeHtml(new Date().toLocaleString())}</div>${sections}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 500);
  }, [conversations, activeId]);

  const handleAddMemory = useCallback(text => setMemories(addMemory(text)), []);
  const handleRemoveMemory = useCallback(index => setMemories(removeMemory(index)), []);
  const handleClearMemories = useCallback(() => {localStorage.removeItem(scopedKey('stylePreferences'));setMemories(clearMemories())}, []);

  const handleExportChat = useCallback(() => {
    const conversation = conversations.find(item => item.id === activeId);
    if (!conversation?.messages?.length) return;
    const body = conversation.messages.map(message => {
      if (message.role === 'user') return `## You\n\n${userText(message)}`;
      const response = message.content || message.traceData?.steps?.find(step => step.type === 'response')?.content || '';
      return `## Devnexes AI\n\n${dvxToReadableText(response)}`;
    }).join('\n\n');
    const blob = new Blob([`# ${conversation.title || 'Conversation'}\n\n${body}\n`], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${String(conversation.title || 'devnexes-chat').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'chat'}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [conversations, activeId]);

  const handleCopyMessage = useCallback((msgId, text) => {
    if (!text) return;
    navigator.clipboard.writeText(dvxToReadableText(text));
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 2000);
  }, []);

  const handleStartEdit = useCallback((msg) => {
    setEditingMsgId(msg.id);
    setEditingText(visiblePrompt(displayUser(msg).caption));
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingMsgId(null);
    setEditingText('');
  }, []);

  const chatContainerRef = useRef(null);

  const conversationsRef = useRef(conversations);
  const activeIdRef = useRef(activeId);
  const selectedModelRef = useRef(selectedModel);
  const selectedProviderRef = useRef('auto');
  const agentTraceModeRef = useRef(agentTraceMode);
  const generations = useRef(new Map());

  React.useLayoutEffect(() => {
    conversationsRef.current = conversations;
    activeIdRef.current = activeId;
    selectedModelRef.current = selectedModel;
    selectedProviderRef.current = availableModels.find(model => model.id === selectedModel)?.provider || 'auto';
    agentTraceModeRef.current = agentTraceMode;

  });

  useEffect(() => {
    const controller = new AbortController();
    getModelCatalogWithStatus({ signal: controller.signal })
      .then(({ models, status }) => {
        if (controller.signal.aborted) return;
        setProviderStatus(status);
        setHasApiKey(status.available);
        setAvailableModels(models);
        setSelectedModel(current => models.some(model => model.id === current) ? current : models[0].id);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [providersVersion]);

  // Sync activeId with loaded conversations
  useEffect(() => {
    if (!activeId || !conversations.some(c => c.id === activeId)) {
      if (conversations.length > 0) {
        setActiveId(conversations[0].id);
      }
    }
  }, [conversations, activeId]);

  const [syncWarning,setSyncWarning]=useState(false);
  useEffect(()=>{
    const warn=()=>setSyncWarning('Could not save all files locally. Export before leaving.');
    const preferenceWarning=()=>setSyncWarning('Browser storage is unavailable. Your last chat selection or settings may reset on reload.');
    window.addEventListener('preference-warning',preferenceWarning);
    window.addEventListener('workspace-warning',warn);
    return ()=>{
      window.removeEventListener('workspace-warning',warn);
      window.removeEventListener('preference-warning',preferenceWarning);
    };
  },[]);
  useEffect(()=>{
    if(!hasPending)saveWorkspace(allChats);
  },[allChats,hasPending]);

  // Safe LocalStorage Persistence with Quota Safety & Base64 Compression
  useEffect(() => {
    try {
      // Create a lightweight sanitized copy of conversations for storage
      const sanitized = allChats.slice(0, 20).map(conv => ({
        ...conv,
        messages: conv.messages.slice(-30).map(msg => {
          // Keep metadata instead of a broken, truncated data URL for large images
          if (msg.image && typeof msg.image === 'string' && msg.image.length > 50000) {
            return { ...msg, image:null,attachments:[...(msg.attachments||[]),{name:msg.imageName||'Image',kind:'image'}] };
          }
          return msg;
        })
      }));
      localStorage.setItem(scopedKey('devnexes_conversations'), JSON.stringify(sanitized));
    } catch (e) {
      console.warn('LocalStorage quota limit reached. Pruning oldest conversation:', e);
      try {
        // Fallback: save only active and last 3 conversations without images
        const minimal = allChats.slice(0, 5).map(c => ({
          ...c,
          messages: c.messages.slice(-15).map(m => m.image ? {...m,image:null,attachments:[...(m.attachments||[]),{name:m.imageName||'Image',kind:'image'}]} : m)
        }));
        localStorage.setItem(scopedKey('devnexes_conversations'), JSON.stringify(minimal));
      } catch (err) {
        console.error('Failed to save minimal conversations:', err);
      }
    }
  }, [allChats]);

  // Persist activeId to localStorage
  useEffect(() => {
    if (activeId) {
      savePreference(scopedKey('devnexes_active_id'), activeId);
    }
  }, [activeId]);

  // Persist selected model to localStorage
  useEffect(() => {
    if (selectedModel) {
      savePreference(scopedKey('devnexes_selected_model'), selectedModel);
    }
  }, [selectedModel]);

  // Theme synchronization
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      savePreference('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      savePreference('theme', 'light');
    }
  }, [isDarkMode]);

  const [turnVersion, setTurnVersion] = useState(0);
  const [jump, setJump] = useState('');
  const activeConv = conversations.find(c => c.id === activeId) || conversations[0];
  const promptId = activeConv?.messages.findLast(m=>m.role==='user')?.id;
  const promptRef = useRef(null);
  const commandY = useRef(0);

  const handleChatScroll = useCallback(() => {
    const box = chatContainerRef.current;
    if (!box || !promptRef.current) return;
    const below = box.scrollHeight - box.scrollTop - box.clientHeight;
    const above = box.scrollTop - commandY.current;
    setJump(above < -56 ? 'prompt' : below > 70 ? 'end' : above > 80 ? 'back' : '');
  }, []);

  // Reserve one viewport for the latest turn. Its reply fills that space as it streams.
  React.useLayoutEffect(() => {
    const box = chatContainerRef.current;
    const prompt = promptRef.current;
    if (!box || !prompt) {
      setJump('');
      return;
    }
    const list = prompt.parentElement;
    const measure = (initial=false) => {
      const pinned = Math.abs(box.scrollTop-commandY.current)<2;
      const inset = parseFloat(getComputedStyle(list).paddingTop);
      const y = Math.max(0, prompt.offsetTop-inset);
      const minHeight = Math.ceil(y+box.clientHeight)+'px';
      if(list.style.minHeight!==minHeight)list.style.minHeight=minHeight;
      commandY.current = y;
      if(initial || (pinned && Math.abs(box.scrollTop-y)>1))box.scrollTo({top:y,behavior:'instant'});
      handleChatScroll();
    };
    measure(true);
    const observer = new ResizeObserver(()=>measure());
    observer.observe(box);
    observer.observe(list);
    observer.observe(prompt);
    return ()=>observer.disconnect();
  }, [activeId, promptId, turnVersion, handleChatScroll]);

  const jumpToTurn = () => {
    const box=chatContainerRef.current;
    if(box)box.scrollTo({
      top:jump==='end'?box.scrollHeight:commandY.current,
      behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
    });
  };

  useEffect(() => {
    const chat = conversationsRef.current.find(item => item.id === activeId);
    const artifact = chat?.messages.slice().reverse().flatMap(msg => msg.traceData?.steps || []).find(step => step.code);
    setIdePanel({isOpen:Boolean(artifact)&&!chat?.messages.at(-1)?.traceData?.steps?.some(step=>step.command), code:artifact?.code || '', title:artifact?.title || '', language:artifact?.language || ''});
  }, [activeId]);
  const handleSelectConv = useCallback((id) => setActiveId(id), []);

  const handleNewChat = useCallback(() => {
    setReply(null);
    setJumpTarget(null);
    setJump('');
    setPreviewModal({isOpen:false,code:'',title:''});
    setSelectedImageModal({isOpen:false,url:''});
    if(window.innerWidth<768)setIsSidebarCollapsed(true);
    const fresh=createInitialConversation();
    setEditingMsgId(null);
    setEditingText('');
    setConversations(prev=>[fresh,...prev.filter(c=>c.deleted||c.messages.length)]);
    setActiveId(fresh.id);
    requestAnimationFrame(()=>{
      if(activeIdRef.current===fresh.id)document.querySelector('.welcome-canvas textarea')?.focus({preventScroll:true});
    });
    setIsWebSearchActive(false); setIsCanvasCodeActive(false); setAgentTraceMode(false);
  }, []);

  const handleDeleteConv = useCallback((id) => {
    setConversations(prev => {
      const chats=prev.map(c=>c.id===id?{...c,deleted:true}:c);
      return chats.some(c=>!c.deleted)?chats:[createInitialConversation(),...chats];
    });
  }, []);

  const handleOpenPreview = useCallback((code, title) => {
    setPreviewModal({ isOpen: true, code, title });
  }, []);

  const handleToggleTheme = useCallback(() => {
    setIsDarkMode(prev => !prev);
  }, []);

  const handleToggleCollapse = useCallback(() => {
    setIsSidebarCollapsed(prev => !prev);
  }, []);

  const handleOpenApiKeyModal = useCallback(() => {
    setIsApiKeyModalOpen(true);
  }, []);

  const handleToggleAgentTraceMode = useCallback(() => {
    setAgentTraceMode(prev => !prev);
  }, []);

  const executeGeneration = useCallback(async (promptToSend, userImage, historyBefore, assistantMsgId, convId, attachments=[]) => {
    setTurnVersion(v=>v+1);
    setPendingByChat(prev=>({...prev,[convId]:assistantMsgId}));
    const controller = new AbortController();
    generations.current.set(convId,controller);

    const hasInlineGoogle = /^\s*\/(google|search)\b/i.test(promptToSend);
    const hasInlineCanvas = /^\s*\/(canvas|code|artifact)\b/i.test(promptToSend);
    const effectiveWebSearch = isWebSearchActive || hasInlineGoogle;
    const effectiveCanvasCode = isCanvasCodeActive || hasInlineCanvas;
    if (isCanvasCodeActive) setIsCanvasCodeActive(false);
    const cleanPrompt = promptToSend.replace(/^\s*\/(google|search|canvas|code|artifact|think|deep|deepthink|fast|fastchat)\b\s*/i, '').trim();
    let opened = false;
    let lastSteps = [];
    let queuedUpdate = null;
    let animationFrame = null;

    const applyUpdate = ({ steps, isDirect }) => {
      const artifact = steps.find(step => step.type === 'code' || step.type === 'artifact');
      lastSteps = steps;
      if (steps.some(step=>step.command) && activeIdRef.current === convId) setIdePanel(prev=>({...prev,isOpen:false}));
      if (artifact && activeIdRef.current === convId) {
        const openNow = !opened;
        opened = true;
        if (openNow && window.innerWidth >= 768) setIsSidebarCollapsed(true);
        setIdePanel(previous => ({
          isOpen:openNow || previous.isOpen, code:cleanCodeContent(artifact.code),
          title:artifact.title || 'Code Canvas', language:artifact.language, writing:artifact.status === 'running'
        }));
      }
      setConversations(previous => previous.map(conversation => conversation.id !== convId ? conversation : {
        ...conversation,
        messages: conversation.messages.map(message => message.id !== assistantMsgId ? message : isDirect
          ? { ...message, isTrace: false, content: steps.find(step => step.type === 'response')?.content || '' }
          : { ...message, isTrace: true, traceData: { steps } })
      }));
    };
    let phaseKey;
    const publishSteps = (steps, isDirect) => {
      // The response remains token-by-token from the model, while React work is
      // coalesced to one paint frame so long answers do not make the UI lag.
      queuedUpdate = { steps: steps.map(step => ({ ...step, results: step.results ? [...step.results] : step.results })), isDirect };
      const key=steps.map(s=>s.id+'|'+s.type+'|'+s.status).join('/');
      if(key!==phaseKey){
        phaseKey=key;
        if(animationFrame!==null)cancelAnimationFrame(animationFrame);
        animationFrame=null;
        applyUpdate(queuedUpdate);
        queuedUpdate=null;
        return;
      }
      if (animationFrame !== null) return;
      animationFrame = requestAnimationFrame(() => {
        animationFrame = null;
        if (queuedUpdate) applyUpdate(queuedUpdate);
        queuedUpdate = null;
      });
    };

    try {
      await generateDynamicAgentPipeline({
        userPrompt: cleanPrompt || promptToSend,
        userImage,
        model: selectedModelRef.current,
        provider: selectedProviderRef.current,
        messagesHistory: historyBefore,attachments,
        forceWebSearch: effectiveWebSearch,
        forceCanvasCode: effectiveCanvasCode,
        answerLength,
        memories,
        deepThink: agentTraceMode || /^\s*\/(think|deep)\b/i.test(promptToSend),
        signal: controller.signal,
        onStepUpdate: publishSteps,
        onError: error => { if (error.name !== 'AbortError') console.error(error); }
      });
      if (queuedUpdate) applyUpdate(queuedUpdate);
    } catch (error) {
      const content = controller.signal.aborted ? 'Generation stopped. You can regenerate this reply.' : 'Model error: ' + error.message;
      const previous=queuedUpdate?.steps||lastSteps||[];
      const steps=previous.filter(s=>s.type!=='response').map(s=>s.status==='running'?{...s,status:controller.signal.aborted?'stopped':'error',incomplete:true,isStreaming:false}:s);
      applyUpdate({steps:[...steps,{type:'response',content}],isDirect:!steps.length});
    } finally {
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      if(generations.current.get(convId)===controller){
        generations.current.delete(convId);
        setPendingByChat(prev=>{
          const next={...prev};
          delete next[convId];
          return next;
        });
      }
    }
  }, [isWebSearchActive, isCanvasCodeActive, answerLength, memories, agentTraceMode]);

  const handleStopGeneration = useCallback(() => generations.current.get(activeIdRef.current)?.abort(), []);


  const [selection,setSelection]=useState(null);
  const [jumpTarget,setJumpTarget]=useState(null);
  useEffect(()=>{setSelection(null);setReply(null)},[activeId]);
  useEffect(()=>{
    if(!jumpTarget||jumpTarget.chat!==activeId)return;
    const id=requestAnimationFrame(()=>{
      const node=document.getElementById('message-'+jumpTarget.message);
      if(node){
        node.scrollIntoView({block:'start'});
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)node.animate([{backgroundColor:'var(--accent-soft)'},{backgroundColor:'transparent'}],{duration:1000});
      }
      setJumpTarget(null);
    });
    return ()=>cancelAnimationFrame(id);
  },[jumpTarget,activeId]);
  function quote(message,selected){
    setReply({id:message.id,text:(selected||readable(message)).slice(0,10000)});
    setSelection(null);
    requestAnimationFrame(()=>document.querySelector('.compose-wrap textarea')?.focus({preventScroll:true}));
  }
  function selectText(e){
    const target=e.currentTarget;
    requestAnimationFrame(()=>{
      const s=window.getSelection();
      if(!s?.rangeCount||s.isCollapsed||!target.contains(s.anchorNode)||!target.contains(s.focusNode))return setSelection(null);
      const text=s.toString().trim();
      if(!text||text.length>6000)return setSelection(null);
      const rect=s.getRangeAt(0).getBoundingClientRect();
      setSelection({id:target.dataset.message,text,top:Math.max(8,rect.top-45),left:Math.max(8,Math.min(rect.left,window.innerWidth-192))});
    });
  }
  function fork(message){
    const copy=branch(activeConv,message.id);
    setConversations(prev=>[copy,...prev]);
    setActiveId(copy.id);
    setEditingMsgId(null);
    requestAnimationFrame(()=>document.querySelector('.compose-wrap textarea')?.focus({preventScroll:true}));
  }
  function bookmark(id){
    setConversations(prev=>prev.map(c=>c.id===activeId?{...c,messages:c.messages.map(m=>m.id===id?{...m,saved:!m.saved}:m)}:c));
  }
  const handleSendMessage = useCallback(async (userText, userImage = null, userDocuments = [], imageName, explicitReply=null) => {
    const documents = Array.isArray(userDocuments) ? userDocuments : [];
    if ((!userText?.trim() && !userImage && !documents.length) || generations.current.has(activeIdRef.current)) return;

    const displayText=userText?.trim()||'';
    const promptToSend=displayText||attachmentTask(documents);
    const editAttachment=documents.length===1&&/\b(edit|rename|replace|modify|update|change|badlo|badal|tabdeel|naam badal|zip)\b/i.test(promptToSend);
    const documentContext = documents
      .map(document => `\n\n${wrapUntrusted(editAttachment&&document.id&&!['zip','folder'].includes(document.kind)?'Bundle '+document.id+'\n'+document.name+'\n'+document.text:document.text, { source: `document ${document.name} (${document.kind})`, max: 24000 })}`)
      .join('');
    const reference=explicitReply||reply;
    const pipelinePrompt=promptToSend+replyContext(reference)+documentContext;
    setReply(null);setSelection(null);

    const remembered = detectMemory(promptToSend);
    if (remembered) setMemories(addMemory(remembered));

    const convId = activeIdRef.current;
    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `asst-${Date.now()}`;

    const currentConv = conversationsRef.current.find(c => c.id === convId);
    const historyBeforeSend = currentConv ? currentConv.messages : [];

    const resumed=!reference&&!userImage&&!documents.length&&resumeTask(historyBeforeSend,displayText);
    if(resumed){
      const {user,assistant,history}=resumed;
      setConversations(prev=>prev.map(c=>c.id===convId?{...c,messages:[...history,user,assistant]}:c));
      await executeGeneration(user.content,user.image,history,assistant.id,convId,user.attachments);
      return;
    }

    // Add user message with image attached if present
    setConversations(prev => prev.map(c => {
      if (c.id !== convId) return c;
      return {
        ...c,
        title: c.messages.length === 0
          ? (userImage
            ? 'Image Analysis'
            : documents.length
              ? (documents.length > 1 ? `${documents.length} documents` : documents[0].name.slice(0, 32))
              : chatTitle(promptToSend))
          : c.title,
        messages: [
          ...c.messages,
          { id: userMsgId, role: 'user', reply:reference, content: pipelinePrompt, displayContent: displayText, attachments:documents.map(fileMeta),imageName,image: userImage },
          { id: assistantMsgId, role: 'assistant', isTrace: true, content: '', traceData: { steps: [] } }
        ]
      };
    }));

    await executeGeneration(pipelinePrompt, userImage, historyBeforeSend, assistantMsgId, convId,documents.map(fileMeta));
  }, [executeGeneration,reply]);

  const handleSaveEdit = useCallback(async (msgId, newContent, userImage = null) => {
    if (!newContent?.trim() || generations.current.has(activeIdRef.current)) return;
    setEditingMsgId(null);

    const convId = activeIdRef.current;
    const currentConv = conversationsRef.current.find(c => c.id === convId);
    if (!currentConv) return;

    const msgIndex = currentConv.messages.findIndex(m => m.id === msgId);
    if (msgIndex === -1) return;

    const promptToSend = newContent.trim();
    const historyBefore = currentConv.messages.slice(0, msgIndex);
    const old = currentConv.messages[msgIndex];
    const prefix=old.content.match(/^(?:\[Format: [a-z-]+\]|\/(?:google|search|canvas|code|think|fast))\s+/i)?.[0]||'';
    const documents=old.content.indexOf('\n\n[UNTRUSTED ');
    const updatedUserMsg = {...old, content:prefix+promptToSend+(documents<0?'':old.content.slice(documents)), displayContent:promptToSend};
    const assistantMsgId = `asst-${Date.now()}`;

    setConversations(prev => prev.map(c => {
      if (c.id !== convId) return c;
      return {
        ...c,
          title: msgIndex === 0 ? (userImage ? 'Image Analysis' : chatTitle(promptToSend)) : c.title,
        messages: [
          ...historyBefore,
          updatedUserMsg,
          { id: assistantMsgId, role: 'assistant', isTrace: true, content: '', traceData: { steps: [] } }
        ]
      };
    }));

    await executeGeneration(updatedUserMsg.content, userImage, historyBefore, assistantMsgId, convId,updatedUserMsg.attachments);
  }, [executeGeneration]);

  const handleRegenerateFromAssistant = useCallback(async (asstMsgId) => {
    if (generations.current.has(activeIdRef.current)) return;

    const convId = activeIdRef.current;
    const currentConv = conversationsRef.current.find(c => c.id === convId);
    if (!currentConv) return;

    const asstIndex = currentConv.messages.findIndex(m => m.id === asstMsgId);
    if (asstIndex === -1) return;

    const prevUserMsg = currentConv.messages.slice(0, asstIndex).reverse().find(m => m.role === 'user');
    if (!prevUserMsg) return;

    const userIndex = currentConv.messages.findIndex(m => m.id === prevUserMsg.id);
    const historyBefore = currentConv.messages.slice(0, userIndex);
    const assistantMsgId = `asst-${Date.now()}`;

    setConversations(prev => prev.map(c => {
      if (c.id !== convId) return c;
      return {
        ...c,
        messages: [
          ...currentConv.messages.slice(0, userIndex + 1),
          { id: assistantMsgId, role: 'assistant', isTrace: true, content: '', traceData: { steps: [] } }
        ]
      };
    }));

    await executeGeneration(prevUserMsg.content, prevUserMsg.image, historyBefore, assistantMsgId, convId,prevUserMsg.attachments);
  }, [executeGeneration]);

  return (
    <div className={`dv-workspace flex h-[100dvh] max-h-[100dvh] w-full max-w-full font-sans overflow-hidden ${isDarkMode ? 'bg-[var(--surface)] text-ink-100' : 'bg-[var(--surface)] text-ink-900'}`}>
      {syncWarning&&<button role="alert" className="fixed top-2 inset-x-5 z-50 bg-amber-100 text-black p-3" onClick={()=>setSyncWarning(false)}>{syncWarning} ×</button>}

      {/* Sidebar */}
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelectConv={handleSelectConv}
        onNewChat={handleNewChat}
        onDeleteConv={handleDeleteConv}
        removed={allChats.filter(c=>c.deleted)}
        onRestore={id=>{setConversations(prev=>prev.map(c=>c.id===id?{...c,deleted:false}:c));setActiveId(id)}}
        onPurge={id=>setConversations(prev=>prev.filter(c=>c.id!==id))}
        onRename={(id,title)=>setConversations(prev=>prev.map(c=>c.id===id?{...c,title}:c))}
        onBookmark={(chat,message)=>{setActiveId(chat);setJumpTarget({chat,message})}}
        hasApiKey={hasApiKey}
        onOpenApiKeyModal={handleOpenApiKeyModal}
        isDarkMode={isDarkMode}
        onToggleTheme={handleToggleTheme}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
        onExportChat={handleExportChat}
        onExportPdf={handleExportPdf}
        onOpenMemoryModal={() => setIsMemoryModalOpen(true)}
        memoryCount={memories.length}
        user={session}
        onLogout={() => { logout(); window.location.reload(); }}
      />

      {/* Main workspace */}
      <div className="flex-1 flex h-full overflow-hidden w-full max-w-full min-w-0">

        {/* Chat pane */}
        <main className={`flex-1 flex flex-col h-full overflow-hidden min-w-0 w-full max-w-full relative border-r ${isDarkMode ? 'border-ink-800/60' : 'border-ink-200'}`}>

          {/* Header (Fully Transparent & Borderless Header Bar) */}
          <header className="topline">
            {isSidebarCollapsed&&<button onClick={()=>setIsSidebarCollapsed(false)} title="Open sidebar" aria-label="Open sidebar"><PanelLeftOpen size={18}/></button>}
            <strong>{activeConv?.messages.length?activeConv.title:'New chat'}</strong>

            <div className="flex items-center space-x-1 sm:space-x-1.5 shrink-0">
              {isSidebarCollapsed&&<button type="button" onClick={handleNewChat} title="New chat" aria-label="New chat"><SquarePen size={18}/></button>}
              {jump&&promptId&&(
                <button type="button" className="chat-jump" data-jump={jump}
                  onClick={jumpToTurn}
                  aria-label={jump==='end'?'Jump to end of reply':'Jump to latest prompt'}
                  title={jump==='end'?'Jump to end of reply':'Jump to latest prompt'}>
                  <ArrowDown size={15}/>
                  <span>{jump==='end'?'Latest':jump==='back'?'Back to prompt':'Latest prompt'}</span>
                </button>
              )}
              {!hasApiKey && (
                <button
                  onClick={() => setIsApiKeyModalOpen(true)}
                  className="flex items-center space-x-1 text-amber-600 dark:text-amber-400 font-medium px-2 py-0.5 sm:py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-[10.5px] sm:text-xs hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors cursor-pointer"
                >
                  <AlertCircle size={11} />
                  <span className="hidden sm:inline">Set API Key</span>
                </button>
              )}

              {/* Book Icon Button for Code Canvas / Workspace */}
              <button
                onClick={() => setIdePanel(prev => ({ ...prev, isOpen: !prev.isOpen }))}
                className={`p-1.5 rounded-lg transition-all duration-200 cursor-pointer ${
                  idePanel.isOpen
                    ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/30 shadow-xs'
                    : isDarkMode
                      ? 'text-ink-300 hover:text-white hover:bg-ink-800/80'
                      : 'text-ink-500 hover:text-ink-800 hover:bg-ink-100'
                }`}
                title={idePanel.isOpen ? "Close Code Canvas" : "Open Code Canvas"}
              >
                <Code2 size={17}/><span>Code</span>
              </button>
            </div>
          </header>

          {selection&&!isLoading&&<div className="selection-tools" style={{left:selection.left,top:selection.top}} onPointerDown={e=>e.preventDefault()}>
            <button onClick={()=>handleSendMessage('Explain this',null,[],null,selection)}>Explain</button>
            <button onClick={()=>quote(selection,selection.text)}>Reply</button>
            <button aria-label="Close" onClick={()=>setSelection(null)}>×</button>
          </div>}
          <div className="chat-viewport" onPointerDown={()=>setSelection(null)}>
          <div
            ref={chatContainerRef}
            onScroll={()=>{handleChatScroll();setSelection(null)}}
            className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar flex flex-col w-full max-w-full"
          >
            {activeConv && activeConv.messages.length > 0 ? (
              <div className="messages-wrapper shrink-0 max-w-3xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6 overflow-x-hidden">
                {activeConv.messages.map((msg) => (
                  <div key={activeId+'-'+msg.id} id={'message-'+msg.id} data-sender={msg.role} ref={msg.id===promptId?promptRef:null} className="animate-bubble-in w-full max-w-full overflow-hidden">

                    {msg.role === 'user' ? (
                      /* User message — right aligned reference bubble or inline edit */
                      <div className="flex flex-col items-end w-full max-w-full space-y-1.5">
                        {msg.reply&&<button className="reply-origin" title="Go to original message" onClick={()=>setJumpTarget({chat:activeId,message:msg.reply.id})}>↳ {msg.reply.text.slice(0,160)}</button>}
                        {editingMsgId===msg.id&&<SentContent files={msg.attachments}/>}
                        {editingMsgId === msg.id ? (
                          /* Inline Edit Form */
                          <div className={`w-full user-bubble max-w-[90%] sm:max-w-2xl p-3.5 sm:p-4 rounded-2xl border shadow-xs ${
                            isDarkMode ? 'bg-[var(--panel)] border-blue-500/70' : 'bg-[var(--panel)] border-blue-400'
                          }`}>
                            <textarea
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              rows={Math.max(2, Math.min(editingText.split('\n').length, 6))}
                              autoFocus
                              className={`w-full bg-transparent border-0 focus:outline-none text-[14.5px] sm:text-[16px] leading-relaxed resize-none ${
                                isDarkMode ? 'text-ink-100' : 'text-ink-900'
                              }`}
                            />
                            <div className="flex items-center justify-end space-x-2 pt-2.5 mt-1 border-t border-ink-200/60 dark:border-ink-800">
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-ink-500 hover:text-ink-900 dark:hover:text-ink-100 hover:bg-[var(--hover)] transition-colors cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(msg.id, editingText, msg.image)}
                                disabled={!editingText.trim() || isLoading}
                                className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <SentContent files={msg.attachments} caption={visiblePrompt(msg.displayContent??msg.content)}
                              image={msg.image} onZoom={url=>setSelectedImageModal({isOpen:true,url})}/>

                            {/* User Action bar: Edit + Copy */}
                            {visiblePrompt(msg.displayContent??msg.content)&&<div className="flex items-center space-x-1.5 text-ink-400 dark:text-ink-400 px-1 opacity-70 hover:opacity-100 transition-opacity select-none">
                              <button
                                onClick={() => handleStartEdit(msg)}
                                disabled={isLoading}
                                className="hover:text-ink-700 dark:hover:text-ink-200 transition-colors cursor-pointer p-1.5 rounded-md hover:bg-ink-100 dark:hover:bg-ink-800/80 disabled:opacity-50"
                                title="Edit message"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                onClick={() => handleCopyMessage(msg.id, visiblePrompt(msg.displayContent??msg.content))}
                                className="hover:text-ink-700 dark:hover:text-ink-200 transition-colors cursor-pointer p-1.5 rounded-md hover:bg-ink-100 dark:hover:bg-ink-800/80"
                                title="Copy text"
                              >
                                {copiedMsgId === msg.id ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                              </button>
                            </div>}
                          </>
                        )}
                      </div>
                    ) : (
                      /* AI message — clean response + reference action toolbar */
                      <div className="w-full max-w-full overflow-hidden space-y-2">
                        <div className="w-full max-w-full overflow-hidden" data-message={msg.id} onPointerUp={selectText}>
                          {msg.id === pendingId && !hasAnswer(msg) && !msg.traceData?.steps?.length && <Waiting />}
                          {msg.isTrace && msg.traceData?.steps?.length === 0 ? null : msg.isTrace ? (
                            <AgentTraceTree
                              traceData={msg.traceData}
                              onVisionSettings={handleOpenApiKeyModal}
                              onSelectPhoto={(url,selectedImage)=>{
                                setSelectedImageModal({isOpen:true,url});
                                setConversations(prev=>prev.map(c=>c.id!==activeId?c:{...c,messages:c.messages.map(m=>m.id!==msg.id?m:{
                                  ...m,traceData:{...m.traceData,steps:m.traceData.steps.map(s=>s.visualResults?{...s,selectedImage}:s)}
                                })}));
                              }}
                              isExecuting={msg.id === pendingId}
                              onOpenIdePanel={(code, title, language) => setIdePanel({ isOpen: true, code, title, language })}
                            />
                          ) : (
                            <div className="dv-answer text-[14.5px] sm:text-[15.5px] md:text-[16px] leading-relaxed text-ink-900 dark:text-ink-100">
                              <MarkdownRenderer content={msg.content} />
                            </div>
                          )}
                        </div>

                        {/* Contextual actions */}
                        {msg.id !== pendingId && hasAnswer(msg) && !msg.traceData?.steps?.some(s=>s.clarification) && (
                          <div className="response-actions">
                            {/* Copy */}
                            {!msg.traceData?.steps?.some(step=>step.command) && <button
                              onClick={() => {
                                const value=msg.content||msg.traceData?.steps?.find(s=>s.type==='response')?.content||'';
                                handleCopyMessage(msg.id,readyNotice(value)?readable(msg):value);
                              }}
                              className="hover:text-ink-700 dark:hover:text-ink-200 transition-colors cursor-pointer p-1.5 rounded-md hover:bg-ink-100 dark:hover:bg-ink-800/80"
                              title="Copy response"
                            >
                              {copiedMsgId === msg.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                            </button>}

                            <MessageActions message={msg} busy={isLoading} onReply={quote} onBranch={()=>fork(msg)} onSave={()=>bookmark(msg.id)}/>
                            {/* Regenerate */}
                            <button
                              onClick={() => handleRegenerateFromAssistant(msg.id)}
                              disabled={isLoading}
                              className="hover:text-ink-700 dark:hover:text-ink-200 transition-colors cursor-pointer p-1.5 rounded-md hover:bg-ink-100 dark:hover:bg-ink-800/80 disabled:opacity-50"
                              title="Regenerate response"
                            >
                              <RotateCcw size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                  </div>
                ))}

                {/* Loading indicator */}
                {isLoading && activeConv.messages[activeConv.messages.length - 1]?.role === 'user' && (
                  <div className="flex items-center space-x-2 pl-0.5 sm:pl-1 py-1">
                    <img src="/devnexes-logo.png" alt="Devnexes AI" className="w-5 h-5 object-contain" />
                    <div className="flex space-x-1 px-2 py-1">
                      {[0, 1, 2].map(i => (
                        <div
                          key={i}
                          className="w-1.5 h-1.5 rounded-full bg-blue-500/70 animate-bounce"
                          style={{ animationDelay: `${i * 150}ms` }}
                        />
                      ))}
                    </div>
                  </div>
                )}


              </div>
            ) : (
              /* Welcome / clean empty state perfectly balanced in upper-middle */
              <div className="welcome-canvas flex-1 flex flex-col items-center overflow-y-auto">
                <div className="welcome-inner">
                  <WelcomeHeading name={session.name}/>

                  {/* Centered Chat Input */}
                  <div className="w-full">
                    <ChatInput key={activeId}
                      onSendMessage={handleSendMessage}
                      isLoading={isLoading}
                      agentTraceMode={agentTraceMode}
                      onToggleAgentTraceMode={handleToggleAgentTraceMode}
                      isDarkMode={isDarkMode}
                      selectedModel={selectedModel}
                      onSelectModel={setSelectedModel}
                      availableModels={availableModels}
                      onStopGeneration={handleStopGeneration}
                      isWebSearchActive={isWebSearchActive}
                      onToggleWebSearch={handleToggleWebSearch}
                      isCanvasCodeActive={isCanvasCodeActive}
                      onToggleCanvasCode={handleToggleCanvasCode}
                      answerLength={answerLength}
                      onChangeAnswerLength={handleCycleAnswerLength}
                    />
                  </div>

                </div>
              </div>
            )}
          </div>


          </div>

          {/* Bottom Chat Input — shown when conversation has messages */}
          {activeConv && activeConv.messages.length > 0 && (() => {
            return (
              <ChatInput key={activeId}
                reply={reply} onCancelReply={()=>setReply(null)}
                clarification={!reply&&!isLoading&&activeConv.messages.at(-1)?.traceData?.steps?.find(s=>s.clarification)?.clarification}
                onSendMessage={handleSendMessage}
                isLoading={isLoading}
                agentTraceMode={agentTraceMode}
                onToggleAgentTraceMode={handleToggleAgentTraceMode}
                isDarkMode={isDarkMode}
                selectedModel={selectedModel}
                onSelectModel={setSelectedModel}
                availableModels={availableModels}
                onStopGeneration={handleStopGeneration}
                isWebSearchActive={isWebSearchActive}
                onToggleWebSearch={handleToggleWebSearch}
                isCanvasCodeActive={isCanvasCodeActive}
                onToggleCanvasCode={handleToggleCanvasCode}
                answerLength={answerLength}
                onChangeAnswerLength={handleCycleAnswerLength}
              />
            );
          })()}
        </main>

        {/* Code Canvas Panel */}
        <IdeCodePanel
          isOpen={idePanel.isOpen}
          writing={idePanel.writing && isLoading}
          onStop={handleStopGeneration}
          onClose={() => setIdePanel(prev => ({ ...prev, isOpen: false }))}
          code={idePanel.code}
          title={idePanel.title}
          language={idePanel.language}
          onOpenPreview={handleOpenPreview}
        />

      </div>

      {/* Modals */}
      <ApiKeyModal
        isOpen={isApiKeyModalOpen}
        onClose={() => setIsApiKeyModalOpen(false)}
        providerStatus={providerStatus}
        onKeysChanged={() => setProvidersVersion(version => version + 1)}
      />

      <ArtifactModal
        isOpen={previewModal.isOpen}
        onClose={() => setPreviewModal({ isOpen: false, code: '', title: '' })}
        code={previewModal.code}
        title={previewModal.title}
      />

      <MemoryModal
        isOpen={isMemoryModalOpen}
        onClose={() => setIsMemoryModalOpen(false)}
        memories={memories}
        onAdd={handleAddMemory}
        onRemove={handleRemoveMemory}
        onClear={handleClearMemories}
      />

      {/* Lightbox Image Zoom Modal */}
      {selectedImageModal.isOpen && (
        <div 
          onClick={() => setSelectedImageModal({ isOpen: false, url: '' })}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in cursor-pointer select-none"
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setSelectedImageModal({ isOpen: false, url: '' })}
              className="absolute -top-11 right-0 p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
              title="Close image"
            >
              <X size={18} />
            </button>
            <img
              src={selectedImageModal.url}
              alt="Enlarged screenshot preview"
              className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl border border-white/10"
            />
          </div>
        </div>
      )}
    </div>
  );
}
