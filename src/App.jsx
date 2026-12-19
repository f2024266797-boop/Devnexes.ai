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
  BookOpen,
  PanelLeftOpen,
  ArrowDown,
  X,
  Copy,
  Check,
  RotateCcw,
  Pencil,
  Globe,
  Brain,
  Code2
} from 'lucide-react';

const QUICK_CAPABILITIES = [
  {
    id: 'deepThink',
    label: 'Deep Think',
    icon: Brain,
    description: 'Autonomous multi-step reasoning & planning'
  },
  {
    id: 'googleSearch',
    label: 'Google Search',
    icon: Globe,
    description: 'Real-time web knowledge grounding'
  },
  {
    id: 'canvasCode',
    label: 'Canvas Code',
    icon: Code2,
    description: 'Interactive live UI & code canvas'
  }
];

const createInitialConversation = () => ({
  id: `conv-${Date.now()}`,
  title: 'New Chat',
  messages: []
});

const DYNAMIC_GREETINGS = [
  "What can I build for you today?",
  "How can I help you today?",
  "Where should we start?",
  "What are you working on?",
  "Ready to build something amazing?"
];

function cleanCodeContent(code) {
  if (!code) return '';
  return code
    .replace(/^```[a-zA-Z0-9_-]*\n?/m, '')
    .replace(/\n?```\s*$/m, '')
    .trim();
}

function buildFollowUps(message) {
  const steps = message.traceData?.steps || [];
  const answer = message.content || steps.find(step => step.type === 'response')?.content || '';
  const hasSources = steps.some(step => step.type === 'search' || step.type === 'research');
  const hasCode = steps.some(step => step.type === 'code' || step.type === 'artifact');
  const hasImage = steps.some(step => step.type === 'imagegen');
  const suggestions = [];
  if (hasCode) suggestions.push('Explain this code in simple words');
  if (hasSources) suggestions.push('Summarize the sources');
  if (hasImage) suggestions.push('Make another version');
  if (answer.length > 1400) suggestions.push('Make it shorter');
  if (!/[\u0600-\u06FF]/.test(answer)) suggestions.push('Roman Urdu mein samjhao');
  suggestions.push('Give a concrete example');
  return [...new Set(suggestions)].slice(0, 3);
}

export default function App() {
  const session = getSession();
  if (!session) return <AuthScreen />;
  return <Workspace session={session} />;
}

function Workspace({ session }) {
  const [greetingIndex, setGreetingIndex] = useState(() => Math.floor(Math.random() * DYNAMIC_GREETINGS.length));
  const currentGreeting = DYNAMIC_GREETINGS[greetingIndex] || DYNAMIC_GREETINGS[0];

  const [conversations, setConversations] = useState(() => {
    try {
      const saved = localStorage.getItem(scopedKey('devnexes_conversations'));
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load saved conversations:', e);
    }
    return [createInitialConversation()];
  });

  const [activeId, setActiveId] = useState(() => {
    const savedActive = localStorage.getItem(scopedKey('devnexes_active_id'));
    return savedActive || undefined;
  });

  const [selectedModel, setSelectedModel] = useState(() => {
    return localStorage.getItem(scopedKey('devnexes_selected_model')) || AVAILABLE_MODELS[0].id;
  });
  const [availableModels, setAvailableModels] = useState(AVAILABLE_MODELS);
  const [providerStatus, setProviderStatus] = useState({
    groq: false, gemini: false, search: false, ollama: false, cloud: false, available: false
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
  const [dismissedCaps, setDismissedCaps] = useState([]);
  const [memories, setMemories] = useState(() => getMemories());
  const [isMemoryModalOpen, setIsMemoryModalOpen] = useState(false);
  const [activeMobileCapIndex, setActiveMobileCapIndex] = useState(0);
  const [isMobileFlowPaused, setIsMobileFlowPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const activeAvailableCaps = QUICK_CAPABILITIES.filter(cap => !dismissedCaps.includes(cap.id));

  // Auto-flowing pill animation for mobile: flows right-to-left, pauses 1.2s at center, then advances to next
  useEffect(() => {
    if (isMobileFlowPaused || activeAvailableCaps.length <= 1) return;
    const timer = setInterval(() => {
      setActiveMobileCapIndex(prev => (prev + 1) % activeAvailableCaps.length);
    }, 2200); // 1.2s center pause + transition time
    return () => clearInterval(timer);
  }, [isMobileFlowPaused, activeAvailableCaps.length]);

  const handleDismissCapability = useCallback((id, e) => {
    e.stopPropagation();
    setDismissedCaps(prev => [...prev, id]);
  }, []);
  const [previewModal, setPreviewModal] = useState({ isOpen: false, code: '', title: '' });
  const [idePanel, setIdePanel] = useState({ isOpen: false, code: '', title: '', language: '' });
  const [selectedImageModal, setSelectedImageModal] = useState({ isOpen: false, url: '' });
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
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
      localStorage.setItem(scopedKey('answerLength'), next);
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
        const text = escapeHtml(message.displayContent || message.content).replace(/\n/g, '<br>');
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
  const handleClearMemories = useCallback(() => setMemories(clearMemories()), []);

  const handleExportChat = useCallback(() => {
    const conversation = conversations.find(item => item.id === activeId);
    if (!conversation?.messages?.length) return;
    const body = conversation.messages.map(message => {
      if (message.role === 'user') return `## You\n\n${message.content || ''}`;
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
    setEditingText(msg.content);
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingMsgId(null);
    setEditingText('');
  }, []);

  const chatContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const isAutoScrollLocked = useRef(true);

  const conversationsRef = useRef(conversations);
  const activeIdRef = useRef(activeId);
  const selectedModelRef = useRef(selectedModel);
  const selectedProviderRef = useRef('auto');
  const agentTraceModeRef = useRef(agentTraceMode);
  const isLoadingRef = useRef(isLoading);
  const generationAbortRef = useRef(null);

  useEffect(() => {
    conversationsRef.current = conversations;
    activeIdRef.current = activeId;
    selectedModelRef.current = selectedModel;
    selectedProviderRef.current = availableModels.find(model => model.id === selectedModel)?.provider || 'auto';
    agentTraceModeRef.current = agentTraceMode;
    isLoadingRef.current = isLoading;
  });

  // Model selector = cloud models (Groq + Gemini) followed by installed local Ollama
  // models, plus live provider status for the API Keys panel and sidebar badge.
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

  // Safe LocalStorage Persistence with Quota Safety & Base64 Compression
  useEffect(() => {
    try {
      // Create a lightweight sanitized copy of conversations for storage
      const sanitized = conversations.slice(0, 20).map(conv => ({
        ...conv,
        messages: conv.messages.slice(-30).map(msg => {
          // If image is a huge data URL (> 50KB), compress reference or keep lightweight thumbnail
          if (msg.image && typeof msg.image === 'string' && msg.image.length > 50000) {
            return { ...msg, image: msg.image.slice(0, 50000) + '...' };
          }
          return msg;
        })
      }));
      localStorage.setItem(scopedKey('devnexes_conversations'), JSON.stringify(sanitized));
    } catch (e) {
      console.warn('LocalStorage quota limit reached. Pruning oldest conversation:', e);
      try {
        // Fallback: save only active and last 3 conversations without images
        const minimal = conversations.slice(0, 5).map(c => ({
          ...c,
          messages: c.messages.slice(-15).map(m => ({ ...m, image: null }))
        }));
        localStorage.setItem(scopedKey('devnexes_conversations'), JSON.stringify(minimal));
      } catch (err) {
        console.error('Failed to save minimal conversations:', err);
      }
    }
  }, [conversations]);

  // Persist activeId to localStorage
  useEffect(() => {
    if (activeId) {
      localStorage.setItem(scopedKey('devnexes_active_id'), activeId);
    }
  }, [activeId]);

  // Persist selected model to localStorage
  useEffect(() => {
    if (selectedModel) {
      localStorage.setItem(scopedKey('devnexes_selected_model'), selectedModel);
    }
  }, [selectedModel]);

  // Theme synchronization
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  const [showScrollBottom, setShowScrollBottom] = useState(false);

  // Handle user scroll detection: reveals scroll-to-bottom arrow when user scrolls up
  const handleChatScroll = useCallback(() => {
    if (!chatContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    // Auto-scroll stays enabled only if user is within 80px of bottom
    const isNearBottom = distanceFromBottom < 80;
    isAutoScrollLocked.current = isNearBottom;
    setShowScrollBottom(distanceFromBottom > 90);
  }, []);

  const scrollToBottom = useCallback((smooth = true) => {
    if (chatContainerRef.current) {
      if (smooth) {
        chatContainerRef.current.scrollTo({
          top: chatContainerRef.current.scrollHeight,
          behavior: 'smooth'
        });
      } else {
        chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
      }
      setShowScrollBottom(false);
      isAutoScrollLocked.current = true;
    }
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'end' });
    }
  }, []);

  const scrollToBottomInstant = useCallback(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'auto', block: 'end' });
    }
  }, []);

  // Bulletproof live Auto-scroll: tracks all DOM height expansions (streaming tokens, steps reveal)
  useEffect(() => {
    if (!chatContainerRef.current) return;
    const container = chatContainerRef.current;
    
    const resizeObserver = new ResizeObserver(() => {
      if (isAutoScrollLocked.current) {
        container.scrollTop = container.scrollHeight;
      }
    });

    const innerDiv = container.querySelector('.messages-wrapper') || container.firstElementChild;
    if (innerDiv) {
      resizeObserver.observe(innerDiv);
    }

    return () => resizeObserver.disconnect();
  }, [activeId, conversations.length]);

  // Secondary reactive autoscroll on state updates & streaming
  useEffect(() => {
    if (!chatContainerRef.current) return;
    const container = chatContainerRef.current;
    if (isAutoScrollLocked.current) {
      container.scrollTop = container.scrollHeight;
    }
  }, [conversations, isLoading]);

  const activeConv = conversations.find(c => c.id === activeId) || conversations[0];

  const handleSelectConv = useCallback((id) => setActiveId(id), []);

  const handleNewChat = useCallback(() => {
    const newConv = createInitialConversation();
    setConversations(prev => [newConv, ...prev]);
    setActiveId(newConv.id);
    setGreetingIndex(prev => (prev + 1) % DYNAMIC_GREETINGS.length);
  }, []);

  const handleDeleteConv = useCallback((id) => {
    setConversations(prev => {
      if (prev.length <= 1) return prev;
      const remaining = prev.filter(c => c.id !== id);
      if (activeIdRef.current === id) setActiveId(remaining[0].id);
      return remaining;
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

  const executeGeneration = useCallback(async (promptToSend, userImage, historyBefore, assistantMsgId, convId) => {
    setIsLoading(true);
    const controller = new AbortController();
    generationAbortRef.current = controller;

    const hasInlineGoogle = /\/(google|search)\b/i.test(promptToSend);
    const hasInlineCanvas = /\/(canvas|code|artifact)\b/i.test(promptToSend);
    const effectiveWebSearch = isWebSearchActive || hasInlineGoogle;
    const effectiveCanvasCode = isCanvasCodeActive || hasInlineCanvas;
    const cleanPrompt = promptToSend.replace(/\/(google|search|canvas|code|artifact|think|deep|deepthink|fast|fastchat)\b/gi, '').replace(/\s{2,}/g, ' ').trim();
    let hasCode = false;
    let queuedUpdate = null;
    let animationFrame = null;

    const applyUpdate = ({ steps, isDirect }) => {
      const artifact = steps.find(step => step.type === 'code' || step.type === 'artifact');
      if (artifact?.code?.trim()) {
        hasCode = true;
        setIdePanel(previous => ({ ...previous, code: cleanCodeContent(artifact.code) || artifact.code, title: artifact.title || previous.title, language: artifact.language || previous.language }));
      }
      setConversations(previous => previous.map(conversation => conversation.id !== convId ? conversation : {
        ...conversation,
        messages: conversation.messages.map(message => message.id !== assistantMsgId ? message : isDirect
          ? { ...message, isTrace: false, content: steps.find(step => step.type === 'response')?.content || '' }
          : { ...message, isTrace: true, traceData: { steps } })
      }));
    };
    const publishSteps = (steps, isDirect) => {
      // The response remains token-by-token from the model, while React work is
      // coalesced to one paint frame so long answers do not make the UI lag.
      queuedUpdate = { steps: steps.map(step => ({ ...step, results: step.results ? [...step.results] : step.results })), isDirect };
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
        messagesHistory: historyBefore,
        forceWebSearch: effectiveWebSearch,
        forceCanvasCode: effectiveCanvasCode,
        answerLength,
        memories,
        deepThink: agentTraceMode,
        signal: controller.signal,
        onStepUpdate: publishSteps,
        onError: error => { if (error.name !== 'AbortError') console.error(error); }
      });
      if (queuedUpdate) applyUpdate(queuedUpdate);
      if (hasCode || effectiveCanvasCode) setIdePanel(previous => ({ ...previous, isOpen: true }));
    } catch (error) {
      if (error.name !== 'AbortError') {
        applyUpdate({ steps: [{ type: 'response', content: `Model error: ${error.message}` }], isDirect: true });
      }
    } finally {
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      generationAbortRef.current = null;
      setIsLoading(false);
    }
  }, [isWebSearchActive, isCanvasCodeActive, answerLength, memories, agentTraceMode]);

  const handleStopGeneration = useCallback(() => generationAbortRef.current?.abort(), []);

  const handleSendMessage = useCallback(async (userText, userImage = null, userDocuments = []) => {
    const documents = Array.isArray(userDocuments) ? userDocuments : [];
    if ((!userText?.trim() && !userImage && !documents.length) || isLoadingRef.current) return;

    const promptToSend = userText?.trim() || (documents.length
      ? 'Summarize the attached document(s) and extract the key points.'
      : 'Please analyze this screenshot / image in full detail.');
    const documentContext = documents
      .map(document => `\n\n${wrapUntrusted(document.text, { source: `document ${document.name} (${document.kind})`, max: 24000 })}`)
      .join('');
    const pipelinePrompt = `${promptToSend}${documentContext}`;
    const displayText = documents.length
      ? `${promptToSend}\n\n${documents.map(document => `📎 ${document.name}`).join('\n')}`
      : promptToSend;

    const remembered = detectMemory(promptToSend);
    if (remembered) setMemories(addMemory(remembered));

    // Instant auto-scroll to bottom on message submission across frames
    isAutoScrollLocked.current = true;
    setShowScrollBottom(false);
    scrollToBottomInstant();
    setTimeout(scrollToBottomInstant, 30);
    setTimeout(scrollToBottomInstant, 100);
    setTimeout(scrollToBottomInstant, 250);

    const convId = activeIdRef.current;
    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `asst-${Date.now()}`;

    const currentConv = conversationsRef.current.find(c => c.id === convId);
    const historyBeforeSend = currentConv ? currentConv.messages : [];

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
              : promptToSend.slice(0, 32))
          : c.title,
        messages: [
          ...c.messages,
          { id: userMsgId, role: 'user', content: pipelinePrompt, displayContent: displayText, image: userImage },
          { id: assistantMsgId, role: 'assistant', isTrace: true, content: '', traceData: { steps: [] } }
        ]
      };
    }));

    await executeGeneration(pipelinePrompt, userImage, historyBeforeSend, assistantMsgId, convId);
  }, [executeGeneration, scrollToBottomInstant]);

  const handleSaveEdit = useCallback(async (msgId, newContent, userImage = null) => {
    if (!newContent?.trim() || isLoadingRef.current) return;
    setEditingMsgId(null);

    const convId = activeIdRef.current;
    const currentConv = conversationsRef.current.find(c => c.id === convId);
    if (!currentConv) return;

    const msgIndex = currentConv.messages.findIndex(m => m.id === msgId);
    if (msgIndex === -1) return;

    const promptToSend = newContent.trim();
    const historyBefore = currentConv.messages.slice(0, msgIndex);
    const updatedUserMsg = { ...currentConv.messages[msgIndex], content: promptToSend };
    const assistantMsgId = `asst-${Date.now()}`;

    setConversations(prev => prev.map(c => {
      if (c.id !== convId) return c;
      return {
        ...c,
        title: msgIndex === 0 ? (userImage ? 'Image Analysis' : promptToSend.slice(0, 32)) : c.title,
        messages: [
          ...historyBefore,
          updatedUserMsg,
          { id: assistantMsgId, role: 'assistant', isTrace: true, content: '', traceData: { steps: [] } }
        ]
      };
    }));

    await executeGeneration(promptToSend, userImage, historyBefore, assistantMsgId, convId);
  }, [executeGeneration]);

  const handleRegenerateFromAssistant = useCallback(async (asstMsgId) => {
    if (isLoadingRef.current) return;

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

    await executeGeneration(prevUserMsg.content, prevUserMsg.image, historyBefore, assistantMsgId, convId);
  }, [executeGeneration]);

  return (
    <div className={`flex h-[100dvh] max-h-[100dvh] w-full max-w-full font-sans overflow-hidden ${isDarkMode ? 'bg-[var(--surface)] text-ink-100' : 'bg-[var(--surface)] text-ink-900'}`}>

      {/* Sidebar */}
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelectConv={handleSelectConv}
        onNewChat={handleNewChat}
        onDeleteConv={handleDeleteConv}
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
          <header className="h-11 sm:h-12 px-2.5 sm:px-4 flex items-center justify-between shrink-0 z-10 bg-transparent transition-all duration-300 relative select-none">
            {/* Left: Mobile sidebar toggle + Conversation title */}
            <div className="flex items-center space-x-2 truncate pr-2">
              <button
                onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                className={`p-1.5 rounded-lg text-ink-500 hover:text-ink-800 dark:text-ink-300 dark:hover:text-ink-50 hover:bg-ink-100 dark:hover:bg-ink-800/80 transition-colors cursor-pointer ${isSidebarCollapsed ? 'flex' : 'flex md:hidden'}`}
                title="Toggle Sidebar"
              >
                <PanelLeftOpen size={16} />
              </button>

              {activeConv && activeConv.messages.length > 0 && (
                <span className={`text-xs sm:text-[13px] font-medium truncate max-w-[200px] sm:max-w-xs md:max-w-lg ${isDarkMode ? 'text-ink-100' : 'text-ink-800'}`}>
                  {activeConv.title || 'New Chat'}
                </span>
              )}
            </div>

            {/* Right actions */}
            <div className="flex items-center space-x-1 sm:space-x-1.5 shrink-0">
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
                <BookOpen size={15} />
              </button>
            </div>
          </header>

          {/* Chat scroll area */}
          <div
            ref={chatContainerRef}
            onScroll={handleChatScroll}
            className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar flex flex-col w-full max-w-full"
          >
            {activeConv && activeConv.messages.length > 0 ? (
              <div className="messages-wrapper max-w-3xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6 overflow-x-hidden">
                {activeConv.messages.map((msg) => (
                  <div key={msg.id} className="animate-bubble-in w-full max-w-full overflow-hidden">

                    {msg.role === 'user' ? (
                      /* User message — right aligned reference bubble or inline edit */
                      <div className="flex flex-col items-end w-full max-w-full space-y-1.5">
                        {editingMsgId === msg.id ? (
                          /* Inline Edit Form */
                          <div className={`w-full max-w-[90%] sm:max-w-2xl p-3.5 sm:p-4 rounded-2xl border shadow-xs ${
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
                            <div className={`max-w-[90%] sm:max-w-2xl px-5 sm:px-6 py-3 sm:py-3.5 rounded-2xl rounded-tr-md text-[14.5px] sm:text-[16px] leading-relaxed break-words font-sans bg-[var(--bubble)] text-[var(--text)] border border-[var(--border)]`}>
                              {msg.image && (
                                <div
                                  onClick={() => setSelectedImageModal({ isOpen: true, url: msg.image })}
                                  className="mb-2.5 max-w-xs sm:max-w-sm rounded-xl overflow-hidden border border-ink-300/80 dark:border-ink-700/80 bg-ink-900/10 dark:bg-black/40 cursor-pointer group relative"
                                  title="Click to zoom image"
                                >
                                  <img src={msg.image} alt="User attachment" className="max-h-60 w-auto object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-200" />
                                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 flex items-center justify-center transition-colors">
                                    <span className="opacity-0 group-hover:opacity-100 px-2 py-0.5 rounded-md bg-black/70 text-white text-[11px] font-medium transition-opacity">Zoom</span>
                                  </div>
                                </div>
                              )}
                              {msg.displayContent || msg.content}
                            </div>

                            {/* User Action bar: Edit + Copy */}
                            <div className="flex items-center space-x-1.5 text-ink-400 dark:text-ink-400 px-1 opacity-70 hover:opacity-100 transition-opacity select-none">
                              <button
                                onClick={() => handleStartEdit(msg)}
                                disabled={isLoading}
                                className="hover:text-ink-700 dark:hover:text-ink-200 transition-colors cursor-pointer p-1.5 rounded-md hover:bg-ink-100 dark:hover:bg-ink-800/80 disabled:opacity-50"
                                title="Edit message"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                onClick={() => handleCopyMessage(msg.id, msg.displayContent || msg.content)}
                                className="hover:text-ink-700 dark:hover:text-ink-200 transition-colors cursor-pointer p-1.5 rounded-md hover:bg-ink-100 dark:hover:bg-ink-800/80"
                                title="Copy text"
                              >
                                {copiedMsgId === msg.id ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      /* AI message — clean response + reference action toolbar */
                      <div className="w-full max-w-full overflow-hidden space-y-2">
                        <div className="w-full max-w-full overflow-hidden">
                          {msg.isTrace ? (
                            <AgentTraceTree
                              traceData={msg.traceData}
                              isExecuting={isLoading && activeConv.messages[activeConv.messages.length - 1]?.id === msg.id}
                              onOpenIdePanel={(code, title, language) => setIdePanel({ isOpen: true, code, title, language })}
                              onSendMessage={handleSendMessage}
                            />
                          ) : (
                            <div className="text-[14.5px] sm:text-[15.5px] md:text-[16px] leading-relaxed text-ink-900 dark:text-ink-100">
                              <MarkdownRenderer content={msg.content} />
                            </div>
                          )}
                        </div>

                        {/* AI Response Action Toolbar: Copy + Regenerate ONLY */}
                        {(!msg.isTrace || !isLoading) && (
                          <div className="flex items-center space-x-1.5 text-ink-400 dark:text-ink-400 pt-1 select-none">
                            {/* Copy */}
                            <button
                              onClick={() => handleCopyMessage(msg.id, msg.content || msg.traceData?.steps?.find(s => s.type === 'response')?.content || '')}
                              className="hover:text-ink-700 dark:hover:text-ink-200 transition-colors cursor-pointer p-1.5 rounded-md hover:bg-ink-100 dark:hover:bg-ink-800/80"
                              title="Copy response"
                            >
                              {copiedMsgId === msg.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                            </button>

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

                        {/* One-tap next actions (dynamic from this answer) */}
                        {msg.id === activeConv.messages[activeConv.messages.length - 1]?.id && !isLoading && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {buildFollowUps(msg).map(suggestion => (
                              <button
                                key={suggestion}
                                onClick={() => handleSendMessage(suggestion)}
                                className="px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--soft)]/60 text-[11px] font-medium text-[var(--text-2)] hover:text-blue-600 hover:border-blue-400 hover:bg-blue-50/60 dark:hover:bg-blue-950/30 transition-all cursor-pointer active:scale-95"
                              >
                                {suggestion}
                              </button>
                            ))}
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

                <div ref={messagesEndRef} />
              </div>
            ) : (
              /* Welcome / clean empty state perfectly balanced in upper-middle */
              <div className="welcome-canvas flex-1 flex flex-col items-center justify-start pt-[11vh] sm:pt-[13vh] px-3.5 sm:px-6 pb-6 select-none overflow-y-auto">
                <div className="w-full max-w-3xl mx-auto space-y-4 sm:space-y-5 animate-fade-in">

                  {/* Editorial greeting */}
                  <div className="flex flex-col items-center text-center pb-1 px-2">
                    <img
                      src="/devnexes-logo.png"
                      alt="Devnexes AI"
                      className="w-9 h-9 sm:w-10 sm:h-10 object-contain mb-3 sm:mb-4 animate-logo-float"
                    />
                    <h1 className={`text-[26px] sm:text-[32px] md:text-[38px] font-display tracking-[-0.02em] leading-[1.15] font-normal ${isDarkMode ? 'text-ink-50' : 'text-ink-900'}`}>
                      {currentGreeting}
                    </h1>
                  </div>

                  {/* Centered Chat Input */}
                  <div className="w-full">
                    <ChatInput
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

                  {/* Devnexes AI Brand & Sleek Capability Chips */}
                  <div className="w-full max-w-3xl mx-auto px-2 sm:px-4 flex items-center justify-between md:justify-center gap-2.5 sm:gap-3 select-none py-1">
                    
                    {/* Brand line - Grouped with the capability pills */}
                    <div className="flex items-center space-x-2 shrink-0 py-0.5 pr-1 md:pr-2">
                      <img 
                        src="/devnexes-logo.png" 
                        alt="Devnexes AI" 
                        className="w-4 h-4 object-contain shrink-0"
                      />
                      <span className={`font-display text-[15px] font-medium tracking-[-0.01em] ${isDarkMode ? 'text-ink-200' : 'text-ink-700'}`}>
                        Devnexes AI
                      </span>
                    </div>

                    {/* MOBILE VIEW: Animated right-to-left flowing pill carousel that pauses 1 second at center */}
                    {activeAvailableCaps.length > 0 && (
                      <div 
                        className="flex md:hidden items-center space-x-2 min-w-0"
                        onMouseEnter={() => setIsMobileFlowPaused(true)}
                        onMouseLeave={() => setIsMobileFlowPaused(false)}
                        onTouchStart={() => setIsMobileFlowPaused(true)}
                        onTouchEnd={() => setTimeout(() => setIsMobileFlowPaused(false), 2000)}
                      >
                        {(() => {
                          const cap = activeAvailableCaps[activeMobileCapIndex % activeAvailableCaps.length];
                          if (!cap) return null;
                          const Icon = cap.icon;
                          const isActive = 
                            cap.id === 'deepThink' ? agentTraceMode :
                            cap.id === 'googleSearch' ? isWebSearchActive :
                            cap.id === 'canvasCode' ? isCanvasCodeActive : false;

                          return (
                            <div
                              key={`${cap.id}-${activeMobileCapIndex}`}
                              onClick={() => {
                                if (cap.id === 'deepThink') setAgentTraceMode(prev => !prev);
                                else if (cap.id === 'googleSearch') setIsWebSearchActive(prev => !prev);
                                else if (cap.id === 'canvasCode') setIsCanvasCodeActive(prev => !prev);
                              }}
                              className={`animate-slide-right-center group inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full border text-xs transition-all duration-200 cursor-pointer select-none shrink-0 whitespace-nowrap active:scale-95 ${
                                isActive
                                  ? 'bg-blue-50 dark:bg-blue-950/70 border-blue-400/70 dark:border-blue-700 text-blue-700 dark:text-blue-300 font-medium'
                                  : isDarkMode
                                    ? 'bg-[var(--panel)] hover:bg-[var(--hover)] border-ink-800 text-ink-300 hover:text-ink-50'
                                    : 'bg-[var(--panel)] hover:bg-[var(--soft)] border-[var(--border)] text-ink-600 hover:text-ink-900 hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <Icon size={12.5} className={isActive ? 'text-blue-600 dark:text-blue-400' : 'text-ink-400 group-hover:text-ink-600 dark:group-hover:text-ink-200'} />
                              <span className="text-[11.5px] font-medium">{cap.label}</span>
                              {isActive && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-300">
                                  Active
                                </span>
                              )}
                            </div>
                          );
                        })()}

                        {/* Flow dot indicators */}
                        {activeAvailableCaps.length > 1 && (
                          <div className="flex items-center space-x-1 shrink-0 pl-1">
                            {activeAvailableCaps.map((c, dIdx) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  setActiveMobileCapIndex(dIdx);
                                  setIsMobileFlowPaused(true);
                                  setTimeout(() => setIsMobileFlowPaused(false), 3000);
                                }}
                                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                                  (activeMobileCapIndex % activeAvailableCaps.length) === dIdx
                                    ? 'bg-blue-600 w-3 scale-110'
                                    : isDarkMode ? 'bg-ink-700 hover:bg-ink-500 w-1.5' : 'bg-ink-300 hover:bg-ink-400 w-1.5'
                                }`}
                                title={c.label}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* DESKTOP VIEW: Full Horizontal Capability Chips */}
                    {activeAvailableCaps.length > 0 && (
                      <div className="hidden md:flex items-center flex-nowrap gap-2 shrink-0">
                        {activeAvailableCaps.map(cap => {
                          const Icon = cap.icon;
                          const isActive = 
                            cap.id === 'deepThink' ? agentTraceMode :
                            cap.id === 'googleSearch' ? isWebSearchActive :
                            cap.id === 'canvasCode' ? isCanvasCodeActive : false;

                          return (
                            <div
                              key={cap.id}
                              onClick={() => {
                                if (cap.id === 'deepThink') setAgentTraceMode(prev => !prev);
                                else if (cap.id === 'googleSearch') setIsWebSearchActive(prev => !prev);
                                else if (cap.id === 'canvasCode') setIsCanvasCodeActive(prev => !prev);
                              }}
                              className={`group inline-flex items-center space-x-1.5 sm:space-x-2 px-3 py-1.5 rounded-full border text-xs transition-all duration-200 cursor-pointer select-none shrink-0 whitespace-nowrap active:scale-95 ${
                                isActive
                                  ? 'bg-blue-50 dark:bg-blue-950/70 border-blue-400/70 dark:border-blue-700 text-blue-700 dark:text-blue-300 font-medium'
                                  : isDarkMode
                                    ? 'bg-[var(--panel)] hover:bg-[var(--hover)] border-ink-800 text-ink-300 hover:text-ink-50 hover:border-ink-700'
                                    : 'bg-[var(--panel)] hover:bg-[var(--soft)] border-[var(--border)] text-ink-600 hover:text-ink-900 hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <Icon size={12.5} className={isActive ? 'text-blue-600 dark:text-blue-400' : 'text-ink-400 group-hover:text-ink-600 dark:group-hover:text-ink-200'} />
                              <span className="text-[11.5px] font-medium">{cap.label}</span>
                              {isActive && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-300">
                                  Active
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={(e) => handleDismissCapability(cap.id, e)}
                                className="ml-0.5 text-ink-400 hover:text-ink-600 dark:hover:text-ink-200 p-0.5 rounded-full hover:bg-ink-200/50 dark:hover:bg-ink-800 transition-colors cursor-pointer"
                                title={`Remove ${cap.label}`}
                              >
                                <X size={11} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                  </div>

                </div>
              </div>
            )}
          </div>

          {/* Floating Scroll to Bottom Arrow Button */}
          {showScrollBottom && activeConv && activeConv.messages.length > 0 && (
            <div className="absolute bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 z-40 animate-fade-in pointer-events-auto">
              <button
                type="button"
                onClick={() => scrollToBottom(true)}
                className={`flex items-center space-x-2 px-3.5 py-2 rounded-full text-xs font-semibold border shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all cursor-pointer backdrop-blur-xl group ${
                  isDarkMode
                    ? 'bg-[var(--panel)] text-ink-100 border-blue-500/40 hover:border-blue-400 shadow-[0_8px_25px_rgba(0,0,0,0.65)]'
                    : 'bg-[var(--panel)]/95 text-ink-800 border-[var(--border)] hover:border-blue-400 shadow-[0_8px_25px_rgba(37,99,235,0.16)]'
                }`}
                title="Scroll to latest message"
              >
                <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:translate-y-0.5 transition-transform">
                  <ArrowDown size={13} />
                </div>
                <span>Latest Message</span>
              </button>
            </div>
          )}

          {/* Bottom Chat Input — shown when conversation has messages */}
          {activeConv && activeConv.messages.length > 0 && (() => {
            const lastMsg = activeConv.messages[activeConv.messages.length - 1];
            const activeClarification = !isLoading && lastMsg?.isTrace
              ? lastMsg?.traceData?.steps?.find(s => s.type === 'clarification' || s.clarification)?.clarification
              : null;

            return (
              <ChatInput
                onSendMessage={handleSendMessage}
                isLoading={isLoading}
                agentTraceMode={agentTraceMode}
                onToggleAgentTraceMode={handleToggleAgentTraceMode}
                isDarkMode={isDarkMode}
                activeClarification={activeClarification}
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
