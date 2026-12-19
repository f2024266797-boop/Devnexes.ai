import React, { useState, useEffect, memo } from 'react';
import MarkdownRenderer from './MarkdownRenderer';
import {
  Globe,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  CheckCircle2,
  RefreshCw,
  Code2,
  Brain,
  Search,
  ExternalLink,
  Sparkles,
  AlertTriangle,
  ArrowRight,
  ShieldAlert,
  HelpCircle,
  Eye,
  Terminal,
  BookOpen,
  Calculator,
  Gauge,
  Languages,
  FileText,
  ClipboardCheck,
  CloudSun,
  Coins,
  Link,
  Table2,
  Wrench,
  ShieldCheck,
  Image as ImageIcon,
  Database
} from 'lucide-react';

const GENERIC_NODE_META = {
  calc: { label: 'Math', Icon: Calculator },
  speedtest: { label: 'Speed test', Icon: Gauge },
  weather: { label: 'Weather', Icon: CloudSun },
  rates: { label: 'Rates', Icon: Coins },
  urlread: { label: 'URL reader', Icon: Link },
  lookup: { label: 'Lookup', Icon: BookOpen },
  csv: { label: 'CSV', Icon: Table2 },
  devtool: { label: 'Dev tool', Icon: Wrench },
  verify: { label: 'Verify', Icon: ShieldCheck },
  imagegen: { label: 'Image', Icon: ImageIcon },
  sandbox: { label: 'Sandbox', Icon: Terminal },
  sql: { label: 'SQL', Icon: Database },
  favicon: { label: 'Favicon', Icon: Globe },
  translate: { label: 'Translation', Icon: Languages },
  summarize: { label: 'Summary', Icon: FileText },
  review: { label: 'Quality check', Icon: ClipboardCheck },
  analysis: { label: 'Thinking', Icon: Sparkles }
};

// Friendly, human narration for each stage (what the agent is doing right now).
const NARRATION_BY_TYPE = {
  thinking: { running: 'Planning the smartest path to your answer…', done: 'Plan ready' },
  phase: { running: 'Working through this stage…', done: 'Stage complete' },
  search: { running: 'Let me check the live web for that…', done: 'Web checked' },
  research: { running: 'Looking into multiple sources…', done: 'Research done' },
  analysis: { running: 'Working through it carefully…', done: 'Reasoning done' },
  vision: { running: 'Reading your image…', done: 'Image inspected' },
  code: { running: 'Writing your code…', done: 'Code ready' },
  review: { running: 'Double-checking the result…', done: 'Review done' },
  cmd: { running: 'Preparing the exact commands…', done: 'Commands ready' },
  calc: { running: 'Crunching the numbers…', done: 'Numbers ready' },
  speedtest: { running: 'Checking your internet speed…', done: 'Speed checked' },
  weather: { running: 'Checking the live forecast…', done: 'Forecast ready' },
  rates: { running: 'Pulling live rates…', done: 'Rates ready' },
  urlread: { running: 'Opening the link…', done: 'Link read' },
  lookup: { running: 'Looking it up…', done: 'Lookup done' },
  csv: { running: 'Crunching the table…', done: 'Table analysed' },
  devtool: { running: 'Running the tool…', done: 'Tool finished' },
  verify: { running: 'Double-checking the facts…', done: 'Facts checked' },
  imagegen: { running: 'Painting your image…', done: 'Image ready' },
  sandbox: { running: 'Running your code…', done: 'Code finished' },
  sql: { running: 'Reading the query…', done: 'Query explained' },
  favicon: { running: 'Fetching the favicon…', done: 'Favicon ready' },
  translate: { running: 'Translating now…', done: 'Translation ready' },
  summarize: { running: 'Pulling out the key points…', done: 'Summary ready' }
};

function narrationKey(type) {
  if (type === 'tool_search') return 'search';
  if (type === 'artifact') return 'code';
  if (type === 'terminal') return 'cmd';
  return type || 'analysis';
}

function narrationFor(step) {
  const entry = NARRATION_BY_TYPE[narrationKey(step?.type)] || NARRATION_BY_TYPE.analysis;
  if (step?.status === 'error') return 'That step hit a snag';
  if (step?.status === 'running') return entry.running;
  return entry.done;
}

// Turn planner-style phase names ("CODE GENERATION") into plain language.
const PHASE_LABEL_RULES = [
  [/code|canvas|implementation|build/i, 'Building your code'],
  [/setup|run|command|terminal|verify|test/i, 'Running & verifying'],
  [/research|search|gather|source/i, 'Researching'],
  [/plan|architecture|blueprint|design/i, 'Planning'],
  [/review|audit|quality/i, 'Checking quality'],
  [/translat/i, 'Translating'],
  [/summar/i, 'Summarizing'],
  [/vision|visual|image|ocr/i, 'Looking at your image'],
  [/analy|reason|think/i, 'Working through it']
];

function friendlyPhaseName(name = '') {
  const raw = String(name || '').trim();
  if (!raw) return 'Working';
  for (const [pattern, label] of PHASE_LABEL_RULES) {
    if (pattern.test(raw)) return label;
  }
  const isShouty = raw === raw.toUpperCase() && /[A-Z]{2,}/.test(raw);
  const base = isShouty ? raw.toLowerCase() : raw;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

// ── Safe Favicon with Fallback Icon ─────────────────────────────
function FaviconIcon({ src, domain: _domain }) {
  const [hasError, setHasError] = useState(false);
  if (!src || hasError) {
    return <Globe size={13} className="text-ink-400 dark:text-ink-500 mr-2 shrink-0 mt-0.5" />;
  }
  return (
    <img
      src={src}
      alt=""
      className="w-3.5 h-3.5 rounded mt-0.5 mr-2 shrink-0 object-contain"
      onError={() => setHasError(true)}
      loading="lazy"
    />
  );
}

// ── Interactive Clarification / MCQ Card Component ──────────────
function ClarificationCard({ clarification, onSendMessage }) {
  const [selected, setSelected] = useState(null);
  const [customText, setCustomText] = useState('');
  const [isCustomActive, setIsCustomActive] = useState(false);

  if (!clarification) return null;

  const handleSelect = (opt) => {
    setSelected(opt);
    if (onSendMessage) {
      onSendMessage(opt);
    }
  };

  const handleCustomSubmit = (e) => {
    if (e) e.preventDefault();
    if (!customText.trim()) return;
    const finalVal = customText.trim();
    setSelected(finalVal);
    if (onSendMessage) {
      onSendMessage(finalVal);
    }
    setCustomText('');
  };

  const options = Array.isArray(clarification.options) ? clarification.options : [];

  return (
    <div className="my-2.5 p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-gradient-to-br from-blue-50/90 via-blue-50/30 to-ink-50/90 dark:from-[var(--panel)] dark:via-[var(--soft)] dark:to-[var(--panel)] border border-blue-200/90 dark:border-blue-900/60 shadow-xs animate-step-reveal font-sans">
      <div className="flex items-start space-x-2.5 mb-2.5">
        <div className="w-5 h-5 sm:w-5.5 sm:h-5.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
          <HelpCircle size={13} />
        </div>
        <div>
          <h4 className="text-xs sm:text-[13.5px] font-semibold text-ink-900 dark:text-ink-50 leading-tight">
            {clarification.question || 'What would you like me to do?'}
          </h4>
          <p className="text-[11px] sm:text-xs text-ink-500 dark:text-ink-400 mt-0.5">
            {options.length ? 'Pick an option below, or write your own:' : 'Type your answer below:'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 mt-2">
        {options.map((opt, oIdx) => {
          const isChosen = selected === opt;
          return (
            <button
              key={oIdx}
              onClick={() => handleSelect(opt)}
              className={`w-full text-left p-2.5 sm:p-3 rounded-lg sm:rounded-xl border transition-all duration-200 flex items-center justify-between group cursor-pointer active:scale-[0.99] ${
                isChosen
                  ? 'bg-blue-100 dark:bg-blue-950 border-blue-500 ring-2 ring-blue-500/20 text-blue-600 dark:text-blue-300'
                  : 'bg-white hover:bg-blue-50/80 dark:bg-[var(--panel)] dark:hover:bg-[var(--hover)] border-ink-200/80 hover:border-blue-400 dark:border-ink-800 dark:hover:border-blue-700 shadow-2xs hover:shadow-xs'
              }`}
            >
              <div className="flex items-center space-x-2.5 min-w-0 pr-2">
                <span className={`w-5 h-5 sm:w-5.5 sm:h-5.5 rounded-md sm:rounded-lg text-[11px] sm:text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                  isChosen
                    ? 'bg-blue-600 text-white'
                    : 'bg-ink-100 dark:bg-ink-800 text-ink-700 dark:text-ink-300 group-hover:bg-blue-100 dark:group-hover:bg-blue-950 group-hover:text-blue-600'
                }`}>
                  {String.fromCharCode(65 + oIdx)}
                </span>
                <span className="text-xs sm:text-[13px] font-medium text-ink-800 dark:text-ink-200 group-hover:text-blue-600 dark:group-hover:text-blue-300 truncate">
                  {opt}
                </span>
              </div>
              <ArrowRight size={13} className="text-ink-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          );
        })}

        {/* Option D: Custom write-in recommendation input */}
        <div className={`p-2.5 sm:p-3 rounded-lg sm:rounded-xl border transition-all duration-200 ${
          isCustomActive 
            ? 'bg-white dark:bg-[var(--panel)] border-blue-500 ring-2 ring-blue-500/20 shadow-xs' 
            : 'bg-white/80 dark:bg-[var(--panel)] border-ink-200/80 dark:border-ink-800'
        }`}>
          <div className="flex items-center space-x-2 mb-1.5">
            {options.length > 0 && (
              <span className="w-5 h-5 sm:w-5.5 sm:h-5.5 rounded-md sm:rounded-lg text-[11px] sm:text-xs font-mono font-bold flex items-center justify-center shrink-0 bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400">
                {String.fromCharCode(65 + options.length)}
              </span>
            )}
            <span className="text-xs sm:text-[12.5px] font-medium text-ink-700 dark:text-ink-300 truncate">
              {options.length ? 'Or write your own:' : 'Your answer:'}
            </span>
          </div>
          <form onSubmit={handleCustomSubmit} className="flex items-center gap-2 mt-1">
            <input
              type="text"
              value={customText}
              autoFocus={options.length === 0}
              onFocus={() => setIsCustomActive(true)}
              onBlur={() => !customText && setIsCustomActive(false)}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Type your answer…"
              className="flex-1 px-3 py-1.5 rounded-lg text-xs sm:text-[13px] bg-ink-50 dark:bg-ink-900 border border-ink-200 dark:border-ink-700 text-ink-900 dark:text-ink-100 placeholder-ink-400 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={!customText.trim()}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-[12.5px] font-semibold flex items-center space-x-1 transition-all cursor-pointer shrink-0 ${
                customText.trim()
                  ? 'bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-xs'
                  : 'bg-ink-200 dark:bg-ink-800 text-ink-400 cursor-not-allowed'
              }`}
            >
              <span>Submit</span>
              <ArrowRight size={12} />
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}

// ── Strip markdown fences ────────────────────────────────────────
function cleanCodeContent(code) {
  if (!code) return '';
  return code
    .replace(/^```[a-zA-Z0-9_-]*\n?/m, '')
    .replace(/\n?```\s*$/m, '')
    .trim();
}

// ── Professional Interactive Terminal & CLI Runner ───────────────
function ProfessionalTerminalWidget({ content, isExecuting: _isExecuting }) {
  const [copiedCmd, setCopiedCmd] = useState(null);

  const cleanText = (content || '')
    .replace(/^```[a-zA-Z0-9_-]*\n?/m, '')
    .replace(/\n?```\s*$/m, '')
    .trim();

  const handleCopySingle = (cmd, id) => {
    navigator.clipboard.writeText(cmd.trim());
    setCopiedCmd(id);
    setTimeout(() => setCopiedCmd(null), 1800);
  };

  const handleCopyAll = () => {
    const executableOnly = cleanText
      .split('\n')
      .map(l => l.trim())
      .filter(l => l && !l.startsWith('#') && !l.startsWith('//'))
      .join(' && ');
    navigator.clipboard.writeText(executableOnly || cleanText);
    setCopiedCmd('all');
    setTimeout(() => setCopiedCmd(null), 1800);
  };

  if (!cleanText) {
    return (
      <div className="dvx-terminal rounded-xl sm:rounded-2xl border border-ink-800/90 bg-[var(--terminal-bg)] text-ink-200 overflow-hidden font-mono text-xs shadow-md">
        {/* Terminal Header */}
        <div className="flex items-center justify-between px-3.5 py-2 bg-[var(--terminal-head)] border-b border-ink-800/80 select-none">
          <div className="flex items-center space-x-2">
            <Terminal size={13} className="text-blue-600 shrink-0" />
            <span className="text-[11.5px] font-semibold text-ink-200 font-mono">Commands to run</span>
          </div>
          <span className="flex items-center space-x-1.5 text-[10.5px] text-blue-400 font-medium animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping" />
            <span>Preparing commands…</span>
          </span>
        </div>
        {/* Terminal Body Skeleton */}
        <div className="p-3.5 space-y-2 text-[12px] bg-[var(--terminal-bg)]">
          <div className="flex items-center space-x-2 text-ink-500">
            <span className="text-blue-600 font-bold select-none">PS C:\workspace&gt;</span>
            <span className="w-2 h-4 bg-blue-400/80 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  // Parse lines into structured blocks
  const lines = cleanText.split('\n');

  return (
    <div className="dvx-terminal rounded-xl sm:rounded-2xl border border-ink-800/90 bg-[var(--terminal-bg)] text-ink-100 overflow-hidden font-mono text-xs shadow-lg">
      {/* Terminal Titlebar */}
      <div className="flex items-center justify-between px-3.5 py-2 bg-[var(--terminal-head)] border-b border-ink-800/80 select-none">
        <div className="flex items-center space-x-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
          <span className="text-[11.5px] font-semibold text-ink-200 font-mono">Commands to run</span>
          <span className="text-[10px] text-ink-400 px-1.5 py-0.2 rounded bg-ink-900 border border-ink-800 font-sans">
            PowerShell
          </span>
        </div>
        <button
          onClick={handleCopyAll}
          className="flex items-center space-x-1 px-2.5 py-1 rounded-md bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 text-[11px] font-sans font-semibold transition-all cursor-pointer active:scale-95 shadow-2xs"
          title="Copy full sequence to clipboard"
        >
          {copiedCmd === 'all' ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
          <span>{copiedCmd === 'all' ? 'Copied Sequence!' : 'Copy Sequence'}</span>
        </button>
      </div>

      {/* Terminal Command Sequence Lines */}
      <div className="p-3 sm:p-3.5 space-y-2 overflow-x-auto custom-scrollbar text-[12px] leading-relaxed">
        {lines.map((line, lIdx) => {
          const trimmed = line.trim();
          if (!trimmed) return null;

          const isComment = trimmed.startsWith('#') || trimmed.startsWith('//') || trimmed.startsWith('rem ');
          if (isComment) {
            const commentText = trimmed.replace(/^(?:#|\/\/|rem\b)\s*/i, '');
            return (
              <div key={lIdx} className="pt-1.5 first:pt-0 pb-0.5 flex items-center space-x-2 select-none">
                <span className="w-4 h-4 rounded flex items-center justify-center bg-blue-950/70 text-blue-600 dark:text-blue-400 text-[10px] font-mono font-bold border border-blue-900/50 shrink-0">
                  {lIdx + 1}
                </span>
                <span className="text-[11.5px] font-sans font-medium text-ink-300">{commentText}</span>
              </div>
            );
          }

          const isCopied = copiedCmd === lIdx;

          return (
            <div
              key={lIdx}
              className="group flex items-center justify-between gap-2 p-2 rounded-lg sm:rounded-xl bg-[var(--terminal-row)] border border-ink-800/80 hover:border-blue-500/40 transition-colors shadow-2xs"
            >
              <div className="flex items-center space-x-2 min-w-0 flex-1 overflow-x-auto custom-scrollbar">
                <span className="text-blue-600 font-bold select-none shrink-0 text-[11px]">PS &gt;</span>
                <code className="text-emerald-300 font-mono text-[12px] sm:text-[12.5px] whitespace-pre selection:bg-blue-500/40 font-medium">
                  {trimmed}
                </code>
              </div>
              <button
                onClick={() => handleCopySingle(trimmed, lIdx)}
                className={`px-2 py-1 rounded-md text-[10.5px] font-sans font-medium shrink-0 flex items-center space-x-1 transition-all cursor-pointer ${
                  isCopied
                    ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/80'
                    : 'bg-ink-800 hover:bg-blue-600 text-ink-300 hover:text-white border border-ink-700/60'
                }`}
                title="Copy this single command"
              >
                {isCopied ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
                <span>{isCopied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Node Status Icon Helper ──────────────────────────────────────
function NodeStatusIcon({ status, type }) {
  if (status === 'running') {
    return (
      <div className="w-4 h-4 sm:w-4.5 sm:h-4.5 rounded-full bg-blue-50 dark:bg-blue-950 border-1.5 sm:border-2 border-blue-500 flex items-center justify-center z-10 shadow-xs shadow-blue-500/20">
        <RefreshCw size={8} className="text-blue-600 animate-spin" />
      </div>
    );
  }
  if (status === 'completed') {
    return (
      <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-ink-100 dark:bg-ink-800/90 border border-ink-200 dark:border-ink-700 flex items-center justify-center z-10">
        <Check size={8} className="text-ink-600 dark:text-ink-300" strokeWidth={2.5} />
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-rose-50 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-800 flex items-center justify-center z-10">
        <AlertTriangle size={8} className="text-rose-500" />
      </div>
    );
  }
  if (type === 'cannot_perform') {
    return (
      <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-amber-50 dark:bg-amber-950/80 border border-amber-300 dark:border-amber-800 flex items-center justify-center z-10">
        <ShieldAlert size={8} className="text-amber-500" />
      </div>
    );
  }
  // Pending
  return (
    <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-ink-100 dark:bg-ink-800/60 border border-ink-200 dark:border-ink-700 flex items-center justify-center z-10">
      <div className="w-1 h-1 rounded-full bg-ink-400 dark:bg-ink-500" />
    </div>
  );
}

// ── Compact icon-only action button ─────────────────────────────
function IconAction({ title, onClick, children, active = false }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`w-6 h-6 rounded-md inline-flex items-center justify-center transition-all shadow-2xs cursor-pointer active:scale-95 border ${
        active
          ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800'
          : 'bg-ink-100 hover:bg-ink-200/80 dark:bg-ink-800/80 dark:hover:bg-ink-700 text-ink-600 dark:text-ink-300 border-ink-200/80 dark:border-ink-700/60'
      }`}
    >
      {children}
    </button>
  );
}

// ── Main AgentTraceTree Component ────────────────────────────────
function AgentTraceTree({ traceData, isExecuting, onOpenIdePanel, onSendMessage }) {
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [expandedNodes, setExpandedNodes] = useState({});
  const [isMinimized, setIsMinimized] = useState(!isExecuting);

  useEffect(() => {
    if (isExecuting) {
      setIsMinimized(false);
    } else {
      // Auto close / collapse nodes as soon as execution completes
      setIsMinimized(true);
    }
  }, [isExecuting]);

  const handleToggleMinimize = () => {
    setIsMinimized(prev => !prev);
  };

  const toggleNodeExpand = (index) => {
    // One node at a time keeps the trace short and readable.
    setExpandedNodes(prev => (prev[index] ? {} : { [index]: true }));
  };

  const handleCopyCode = (code, index) => {
    navigator.clipboard.writeText(cleanCodeContent(code));
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  if (!traceData || !traceData.steps) return null;

  const pipelineSteps = traceData.steps.filter(s => s.type !== 'response' && s.type !== 'header' && s.type !== 'thinking');
  const responseStep = traceData.steps.find(s => s.type === 'response');
  const codeNode = pipelineSteps.find(s => s.type === 'code' || s.type === 'artifact');
  const clarNode = traceData.steps.find(s => s.type === 'clarification' || s.clarification);
  const hasCodeArtifact = !!(codeNode && codeNode.code);
  const activitySteps = pipelineSteps.filter(s => s.type !== 'phase');
  const phaseCount = pipelineSteps.filter(s => s.type === 'phase').length;
  const finishedCount = activitySteps.filter(s => s.status === 'completed' || s.status === 'error').length;
  const progressPct = activitySteps.length ? Math.round((finishedCount / activitySteps.length) * 100) : 0;
  const runningActivity = activitySteps.find(s => s.status === 'running');

  return (
    <div className="font-sans text-ink-800 dark:text-ink-200 my-1 w-full max-w-full overflow-hidden">

      {/* ── Active Thinking Indicator Before Graph Arrives ────── */}
      {pipelineSteps.length === 0 && isExecuting && (
        <div className="flex items-center space-x-2 py-1.5 px-0.5 select-none animate-fade-in">
          <div className="relative w-3.5 h-3.5 flex items-center justify-center shrink-0">
            <div className="absolute inset-0 rounded-full bg-blue-400/20 animate-ping" />
            <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />
          </div>
          <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
            Thinking about the best way to help…
          </span>
        </div>
      )}

      {/* ── Pipeline Header Bar ───────────────────────────────── */}
      {pipelineSteps.length > 0 && !clarNode && (
        <div className="mb-2.5 flex items-center justify-between px-1 select-none">
          <button
            onClick={handleToggleMinimize}
            className="flex items-center space-x-2 text-xs font-medium text-ink-500 dark:text-ink-400 hover:text-ink-700 dark:hover:text-ink-200 transition-colors group cursor-pointer"
          >
            {isExecuting ? (
              <div className="flex items-center space-x-1.5">
                <div className="relative w-3.5 h-3.5 flex items-center justify-center shrink-0">
                  <div className="absolute inset-0 rounded-full bg-blue-400/20 animate-ping" />
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                </div>
                <span className="text-blue-600 dark:text-blue-400 font-semibold">
                  {runningActivity ? narrationFor(runningActivity) : 'Working on your request…'}
                </span>
              </div>
            ) : (
              <div className="flex items-center space-x-1.5">
                <Sparkles size={12} className="text-blue-600 shrink-0" />
                <span className="font-medium text-ink-600 dark:text-ink-400">
                  Here's what I did
                </span>
                <span className="text-[10.5px] font-normal text-ink-400 dark:text-ink-500">
                  {activitySteps.length} {activitySteps.length === 1 ? 'step' : 'steps'}
                </span>
                {isMinimized ? <ChevronRight size={11} className="text-ink-400" /> : <ChevronDown size={11} className="text-ink-400" />}
              </div>
            )}
          </button>

          {isExecuting && (
            <div className="flex items-center gap-2 shrink-0 pl-3">
              <div className="h-1 w-14 sm:w-20 rounded-full bg-[var(--inset)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-500 transition-all duration-500 ease-out"
                  style={{ width: `${Math.max(4, progressPct)}%` }}
                />
              </div>
              <span className="text-[10px] text-ink-400 dark:text-ink-500 tabular-nums">
                {finishedCount === 0 ? 'Starting…' : `${finishedCount} of ${activitySteps.length}`}
              </span>
            </div>
          )}
        </div>
      )}

      {/* ── Interactive Clarification / MCQ Card ───────────────── */}
      {clarNode && clarNode.clarification && (
        <ClarificationCard clarification={clarNode.clarification} onSendMessage={onSendMessage} />
      )}

      {/* ── Pipeline Steps / Execution Graph ───────────────────── */}
      {pipelineSteps.length > 0 && !clarNode && (
        <div className={`accordion-grid ${!isMinimized ? 'open mb-3 sm:mb-4' : 'mb-0'}`}>
          <div className="accordion-grid-inner">
            <div className="relative space-y-3.5 sm:space-y-4.5 pl-5 sm:pl-7 max-w-full overflow-hidden">
              {/* Vertical tree connector line */}
              <div className="absolute left-[7.5px] sm:left-[9.5px] top-3 bottom-3 w-[1.5px] bg-ink-200/90 dark:bg-ink-800/90" />

              {pipelineSteps.map((step, idx) => {
                // If currently executing, hide nodes that haven't started yet so they appear one by one with fade-up
                if (isExecuting && step.status === 'pending') return null;

                const isExpanded = expandedNodes[idx] !== undefined
                  ? expandedNodes[idx]
                  : false;
                const revealDelay = { animationDelay: '50ms' };
                const isWorking = isExecuting && step.status === 'running';
                const runningTitle = isWorking ? 'node-running-title' : '';

                // ── 1. CANNOT PERFORM / REFUSAL NODE ──────────────────
                if (step.type === 'cannot_perform') {
                  return (
                    <div key={idx} style={revealDelay} className="relative animate-step-reveal">
                      <div className="absolute -left-[18px] sm:-left-[26px] top-0.5 sm:top-1">
                        <NodeStatusIcon status="error" type="cannot_perform" />
                      </div>
                      <div className="p-3 sm:p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-900 dark:text-amber-300 animate-smooth-expand">
                        <div className="flex items-center space-x-1.5 font-semibold mb-1">
                          <ShieldAlert size={13} className="text-amber-600 dark:text-amber-400" />
                          <span>{step.name || 'Capability Boundary Refusal'}</span>
                        </div>
                        <p className="leading-relaxed opacity-95">{step.content}</p>
                      </div>
                    </div>
                  );
                }

                // ── 2. THINKING / ARCHITECTURE NODE ───────────────────
                if (step.type === 'thinking') {
                  return (
                    <div key={idx} style={revealDelay} className="relative animate-step-reveal font-sans">
                      <div className="absolute -left-[18px] sm:-left-[26px] top-0.5 sm:top-1">
                        <NodeStatusIcon status={step.status || 'completed'} type="thinking" />
                      </div>

                      <div>
                        <button
                          onClick={() => toggleNodeExpand(idx)}
                          className="flex items-center space-x-1.5 sm:space-x-2 py-0.5 group cursor-pointer select-none text-left"
                        >
                          <Brain size={13.5} className="text-blue-600 dark:text-blue-400 shrink-0" />
                          <span className="text-xs sm:text-[13px] font-medium text-ink-700 dark:text-ink-300 group-hover:text-ink-900 dark:group-hover:text-ink-50">
                            My plan
                          </span>
                          <span className="transition-transform duration-300 ease-out inline-flex">
                            {isExpanded ? <ChevronDown size={11} className="text-ink-400" /> : <ChevronRight size={11} className="text-ink-400" />}
                          </span>
                        </button>

                        <div className={`accordion-grid ${isExpanded ? 'open mt-2 sm:mt-2.5 mb-1' : 'mt-0'}`}>
                          <div className="accordion-grid-inner">
                            <div className="space-y-3 text-[12.5px] sm:text-[13.5px] leading-relaxed text-ink-700 dark:text-ink-300 bg-ink-50/90 dark:bg-ink-900/60 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 border border-ink-200/90 dark:border-ink-800 custom-scrollbar font-sans shadow-2xs">
                              {step.executionPlanSummary && (
                                <div className="p-2.5 rounded-xl bg-white dark:bg-[var(--panel)] border border-ink-200/80 dark:border-ink-800/80 shadow-2xs">
                                  <div className="flex items-center space-x-1.5 text-blue-600 dark:text-blue-400 font-semibold text-xs mb-1">
                                    <Sparkles size={12} />
                                    <span>My approach</span>
                                  </div>
                                  <p className="text-ink-600 dark:text-ink-300 text-xs sm:text-[12.5px] leading-relaxed">
                                    {step.executionPlanSummary.replace(/\bStage\s*\d+\s*:\s*/gi, '')}
                                  </p>
                                </div>
                              )}

                              {step.doneStateCriteria && (
                                <div className="flex items-start space-x-2 p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40 text-xs sm:text-[12.5px] text-emerald-900 dark:text-emerald-300">
                                  <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                  <div>
                                    <span className="font-semibold block mb-0.5 text-emerald-800 dark:text-emerald-300">What you'll get</span>
                                    <span>{step.doneStateCriteria}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                // ── 2.25. LIVE PHASE BOUNDARY ─────────────────────────
                if (step.type === 'phase') {
                  // A single phase is just noise; phases only help when they group multiple stages.
                  if (phaseCount < 2) return null;
                  const isRunning = step.status === 'running';
                  return (
                    <div key={idx} style={revealDelay} className="relative animate-step-reveal pt-2 font-sans">
                      <div className={`absolute -left-[18px] sm:-left-[26px] top-[7px] w-2 h-2 rounded-full ${isRunning ? 'bg-blue-500 animate-pulse' : 'bg-ink-300 dark:bg-ink-600'}`} />
                      <div className="flex items-center gap-2 select-none" title={step.objective || undefined}>
                        <span className={`text-[11px] font-semibold text-[var(--text-2)] truncate ${isRunning ? 'node-running-title' : ''}`}>
                          {friendlyPhaseName(step.name)}
                        </span>
                        <span className="h-px flex-1 bg-[var(--border)]" />
                        {isRunning
                          ? <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400 animate-pulse shrink-0">Working…</span>
                          : <Check size={11} className="text-emerald-500 shrink-0" />}
                      </div>
                      {isRunning && step.objective && (
                        <p className="mt-1 text-[11.5px] text-[var(--text-3)] leading-snug">{step.objective}</p>
                      )}
                    </div>
                  );
                }

                // ── 2.5. VISION / SCREENSHOT INSPECTOR NODE ───────────
                if (step.type === 'vision') {
                  return (
                    <div key={idx} style={revealDelay} className="relative animate-step-reveal font-sans">
                      <div className="absolute -left-[18px] sm:-left-[26px] top-0.5 sm:top-1">
                        <NodeStatusIcon status={step.status} type="vision" />
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                          <button
                            onClick={() => toggleNodeExpand(idx)}
                            className="flex items-center space-x-1.5 text-left group cursor-pointer select-none font-sans py-0.5"
                          >
                            <Eye size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />
                            <span className={`text-xs font-medium text-ink-700 dark:text-ink-300 group-hover:text-ink-900 dark:group-hover:text-ink-50 ${runningTitle}`}>
                              {step.name || 'Visual Inspection & OCR'}
                            </span>
                            <span className="transition-transform duration-300 ease-out inline-flex shrink-0">
                              {isExpanded ? <ChevronDown size={10} className="text-ink-400" /> : <ChevronRight size={10} className="text-ink-400" />}
                            </span>
                          </button>

                          {step.status === 'running' && (
                            <span className="text-[10px] text-blue-500 font-medium animate-pulse shrink-0 font-sans">Looking at your image…</span>
                          )}
                          {step.status === 'completed' && (
                            <span className="text-[9.5px] text-emerald-600 dark:text-emerald-400 font-medium px-1.5 py-0.2 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-900/40 shrink-0 font-sans">
                              Done
                            </span>
                          )}
                        </div>

                        <div className={`accordion-grid ${isExpanded ? 'open mt-2 sm:mt-2.5 mb-1' : 'mt-0'}`}>
                          <div className="accordion-grid-inner">
                            <div className="space-y-2.5 bg-ink-50/80 dark:bg-ink-900/50 rounded-xl p-3 sm:p-3.5 border border-ink-200/80 dark:border-ink-800 font-sans shadow-2xs">
                              {step.image && (
                                <div className="relative inline-block rounded-xl overflow-hidden border border-ink-200 dark:border-ink-800 shadow-2xs max-w-xs">
                                  <img src={step.image} alt="Uploaded screenshot" className="max-h-40 w-auto object-contain bg-ink-900/10 rounded-lg" />
                                </div>
                              )}

                              {step.content && (
                                <div className="text-xs leading-relaxed text-ink-700 dark:text-ink-300">
                                  <MarkdownRenderer content={step.content} compact />
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                // ── 3. SEARCH / RESEARCH NODE (TAVILY REAL-TIME SEARCH) ──
                if (step.type === 'search' || step.type === 'tool_search' || step.type === 'research') {
                  const isResearchNode = step.type === 'research';
                  return (
                    <div key={idx} style={revealDelay} className="relative animate-step-reveal font-sans">
                      <div className="absolute -left-[18px] sm:-left-[26px] top-0.5 sm:top-1">
                        <NodeStatusIcon status={step.status} type="search" />
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                          <button
                            onClick={() => toggleNodeExpand(idx)}
                            className="flex items-center space-x-1.5 text-left group cursor-pointer select-none font-sans py-0.5"
                          >
                            {isResearchNode
                              ? <BookOpen size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />
                              : <Search size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />}
                            <span className={`text-xs font-medium text-ink-700 dark:text-ink-300 group-hover:text-ink-900 dark:group-hover:text-ink-50 ${runningTitle}`}>
                              {step.name || 'Web Research'}
                            </span>
                            {isResearchNode && (
                              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 border border-blue-200/70 dark:border-blue-800/60 shrink-0 font-sans">
                                Multi-source
                              </span>
                            )}
                            <span className="transition-transform duration-300 ease-out inline-flex shrink-0">
                              {isExpanded ? <ChevronDown size={10} className="text-ink-400" /> : <ChevronRight size={10} className="text-ink-400" />}
                            </span>
                          </button>

                          {step.status === 'running' && (
                            <span className="text-[10px] text-blue-500 font-medium animate-pulse shrink-0 font-sans">
                              {isResearchNode ? 'Reading sources…' : 'Searching the web…'}
                            </span>
                          )}
                          {step.status === 'completed' && step.results?.length > 0 && (
                            <span className="text-[9.5px] text-emerald-600 dark:text-emerald-400 font-medium px-1.5 py-0.2 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-900/40 shrink-0 font-sans">
                              {step.results.length} sources
                            </span>
                          )}
                        </div>

                        <div className={`accordion-grid ${isExpanded ? 'open mt-2 sm:mt-2.5 mb-1' : 'mt-0'}`}>
                          <div className="accordion-grid-inner">
                            <div className="space-y-2.5 bg-ink-50/80 dark:bg-ink-900/50 rounded-xl p-3 sm:p-3.5 border border-ink-200/80 dark:border-ink-800 font-sans shadow-2xs">
                              {step.queries?.length > 0 ? (
                                <div className="flex flex-wrap items-center gap-1.5 text-xs font-sans">
                                  <span className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-white dark:bg-ink-800 text-ink-500 dark:text-ink-400 border border-ink-200/60 dark:border-ink-700/60 shadow-2xs">
                                    <Search size={11} className="text-blue-600 dark:text-blue-400 shrink-0" />
                                    <span>Queries:</span>
                                  </span>
                                  {step.queries.map((singleQuery, qIdx) => (
                                    <span
                                      key={qIdx}
                                      className="px-2 py-1 rounded-lg bg-white dark:bg-ink-800 text-ink-700 dark:text-ink-200 border border-ink-200/60 dark:border-ink-700/60 shadow-2xs font-medium"
                                    >
                                      "{singleQuery}"
                                    </span>
                                  ))}
                                </div>
                              ) : step.query && (
                                <div className="text-xs px-2.5 py-1 rounded-lg bg-white dark:bg-ink-800 text-ink-600 dark:text-ink-400 inline-flex items-center space-x-1.5 border border-ink-200/60 dark:border-ink-700/60 shadow-2xs font-sans">
                                  <Search size={11} className="text-blue-600 dark:text-blue-400 shrink-0" />
                                  <span className="text-ink-500 dark:text-ink-400 font-normal">Query:</span>
                                  <span className="font-medium text-ink-800 dark:text-ink-200">"{step.query}"</span>
                                </div>
                              )}

                              {/* Research Brief (streamed from the research node) */}
                              {isResearchNode && step.content && (
                                <div className="rounded-xl border border-ink-200/90 dark:border-ink-800 bg-white dark:bg-[var(--panel)] p-3 sm:p-3.5 shadow-2xs font-sans">
                                  <div className="flex items-center space-x-1.5 mb-2 text-[10px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                                    <BookOpen size={11} />
                                    <span>Research Brief</span>
                                    {step.status === 'running' && (
                                      <span className="normal-case tracking-normal font-medium text-blue-500 animate-pulse">· writing…</span>
                                    )}
                                  </div>
                                  <div className="text-xs leading-relaxed text-ink-700 dark:text-ink-300">
                                    <MarkdownRenderer content={step.content} compact />
                                  </div>
                                </div>
                              )}

                              {/* Search Results List */}
                              {step.results?.length > 0 && (
                                <div className="rounded-xl border border-ink-200/90 dark:border-ink-800 bg-white dark:bg-[var(--panel)] overflow-hidden shadow-2xs divide-y divide-ink-100 dark:divide-ink-800/60 custom-scrollbar font-sans">
                                  {step.results.map((result, rIdx) => {
                                    const cleanSnippet = result.snippet 
                                      ? result.snippet.replace(/#{1,6}\s*/g, '').replace(/\s+/g, ' ').trim()
                                      : '';

                                    return (
                                      <a
                                        key={rIdx}
                                        href={result.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-start px-3 py-2.5 text-xs hover:bg-ink-50 dark:hover:bg-ink-800/40 transition-colors group font-sans"
                                      >
                                        <FaviconIcon src={result.favicon} domain={result.domain} />
                                        <div className="flex-1 min-w-0 pr-1.5">
                                          <div className="flex items-center space-x-1.5 mb-0.5">
                                            <span className="text-[10px] text-ink-400 dark:text-ink-500 truncate font-medium">{result.domain}</span>
                                          </div>
                                          <p className="font-medium text-ink-800 dark:text-ink-200 truncate group-hover:text-blue-600 transition-colors text-xs leading-snug">
                                            {result.title}
                                          </p>
                                          {cleanSnippet && (
                                            <p className="text-[11px] text-ink-500 dark:text-ink-400 mt-0.5 line-clamp-2 leading-relaxed font-normal">
                                              {cleanSnippet}
                                            </p>
                                          )}
                                        </div>
                                        <ExternalLink size={11} className="shrink-0 text-ink-300 dark:text-ink-600 group-hover:text-blue-500 mt-0.5" />
                                      </a>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                // ── 4. CODE GENERATION NODE ───────────────────────────
                // Code always lives in the Code Canvas sidebar; chat only shows
                // the artifact card and its actions.
                if (step.type === 'code' || step.type === 'artifact') {
                  const langTag = (step.language || 'code').toUpperCase();
                  const cleanedCode = cleanCodeContent(step.code);
                  const lineCount = cleanedCode ? cleanedCode.split('\n').length : 0;

                  return (
                    <div key={idx} style={revealDelay} className="relative animate-step-reveal font-sans">
                      <div className="absolute -left-[18px] sm:-left-[26px] top-0.5 sm:top-1">
                        <NodeStatusIcon status={step.status} type="code" />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1">
                        <div className="flex items-center space-x-1.5 min-w-0 py-0.5">
                          <Code2 size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />
                          <span className={`text-xs font-medium text-ink-700 dark:text-ink-300 truncate ${runningTitle}`}>
                            {step.name || 'Code Artifact'}
                          </span>
                          <span className="px-1 py-0.2 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/60 font-mono text-[9px] font-bold uppercase shrink-0">
                            {langTag}
                          </span>
                          {lineCount > 0 && (
                            <span className="text-[9.5px] text-ink-400 dark:text-ink-500 font-mono shrink-0 hidden xs:inline">{lineCount} lines</span>
                          )}
                          {step.status === 'running' ? (
                            <span className="px-1.5 py-0.2 rounded-full text-[9px] font-medium bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/50 animate-pulse shrink-0">
                              Writing…
                            </span>
                          ) : step.status === 'completed' && cleanedCode ? (
                            <span className="px-1.5 py-0.2 rounded-full text-[9px] font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-900/50 inline-flex items-center gap-0.5 shrink-0">
                              <Check size={9} /> Done
                            </span>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {onOpenIdePanel && cleanedCode && (
                            <button
                              onClick={() => onOpenIdePanel(cleanedCode, step.title || step.name, step.language)}
                              className="flex items-center space-x-1 px-2 h-6 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-medium transition-all shadow-xs cursor-pointer active:scale-95"
                              title="Open in Code Canvas"
                            >
                              <Code2 size={11} />
                              <span>Open Canvas</span>
                            </button>
                          )}
                          {cleanedCode && (
                            <IconAction
                              title={copiedIndex === idx ? 'Copied' : 'Copy code'}
                              onClick={() => handleCopyCode(cleanedCode, idx)}
                            >
                              {copiedIndex === idx ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                            </IconAction>
                          )}
                        </div>
                      </div>

                      {step.status === 'error' && (
                        <p className="mt-1 text-[10.5px] text-rose-500 flex items-center gap-1.5">
                          <AlertTriangle size={11} /> Couldn't finish the code step.
                        </p>
                      )}
                      {step.incomplete && (
                        <p className="mt-1 text-[10.5px] text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                          <AlertTriangle size={11} /> The artifact may be incomplete - open the Canvas to check, or ask me to continue it.
                        </p>
                      )}
                    </div>
                  );
                }

                // ── 4.5. CMD / TERMINAL RUNNER NODE ───────────────────
                if (step.type === 'cmd' || step.type === 'terminal') {
                  return (
                    <div key={idx} style={revealDelay} className="relative animate-step-reveal font-sans">
                      <div className="absolute -left-[18px] sm:-left-[26px] top-0.5 sm:top-1">
                        <NodeStatusIcon status={step.status} type="cmd" />
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 mb-1.5">
                          <button
                            onClick={() => toggleNodeExpand(idx)}
                            className="flex items-center space-x-1.5 py-0.5 group cursor-pointer select-none text-left"
                          >
                            <Terminal size={13.5} className="text-blue-600 dark:text-blue-400 shrink-0" />
                            <span className={`text-xs font-medium text-ink-700 dark:text-ink-300 group-hover:text-ink-900 dark:group-hover:text-ink-50 truncate ${runningTitle}`}>
                              {step.name || 'Terminal Runner & Setup'}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 font-mono text-[9px] font-bold uppercase shrink-0 border border-blue-200/60 dark:border-blue-800/50">
                              PowerShell
                            </span>
                            {step.status === 'running' ? (
                              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-medium bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/50 animate-pulse shrink-0">
                                Preparing…
                              </span>
                            ) : step.status === 'completed' ? (
                              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-900/50 inline-flex items-center gap-0.5 shrink-0">
                                <Check size={9} /> Done
                              </span>
                            ) : null}
                            <span className="transition-transform duration-300 ease-out inline-flex">
                              {isExpanded ? <ChevronDown size={10} className="text-ink-400" /> : <ChevronRight size={10} className="text-ink-400" />}
                            </span>
                          </button>
                        </div>

                        <div className={`accordion-grid ${isExpanded ? 'open mt-1.5 mb-1' : 'mt-0'}`}>
                          <div className="accordion-grid-inner">
                            <ProfessionalTerminalWidget content={step.content} isExecuting={isExecuting && step.status === 'running'} />
                          </div>
                        </div>

                      </div>
                    </div>
                  );
                }

                // ── 5. SYNTHESIS NODE (COMPACT DELIVERABLE) ─────────
                if (step.type === 'synthesis') {
                  return (
                    <div key={idx} style={revealDelay} className="relative animate-step-reveal font-sans">
                      <div className="absolute -left-[18px] sm:-left-[26px] top-0.5 sm:top-1">
                        <NodeStatusIcon status={step.status} type="synthesis" />
                      </div>
                      <div className="flex items-center space-x-1.5 py-1 max-w-full">
                        <Sparkles size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className={`text-xs font-medium text-ink-700 dark:text-ink-300 truncate ${runningTitle}`}>
                          {step.name || 'Writing your answer'}
                        </span>
                        {step.status === 'running' && (
                          <span className="text-[9px] text-blue-600 dark:text-blue-400 font-medium px-1.5 py-0.2 rounded bg-blue-50 dark:bg-blue-950 font-mono animate-pulse">
                            Writing…
                          </span>
                        )}
                      </div>
                    </div>
                  );
                }

                // ── 6. ANALYSIS / TOOL / GENERAL NODE ─────────────────
                const genericMeta = GENERIC_NODE_META[step.type] || GENERIC_NODE_META.analysis;
                const GenericIcon = genericMeta.Icon;
                return (
                  <div key={idx} style={revealDelay} className="relative animate-step-reveal font-sans">
                    <div className="absolute -left-[18px] sm:-left-[26px] top-0.5 sm:top-1">
                      <NodeStatusIcon status={step.status} type={step.type} />
                    </div>

                    <div>
                      <button
                        onClick={() => toggleNodeExpand(idx)}
                        className="flex items-center space-x-1.5 mb-1 group cursor-pointer select-none text-left py-0.5"
                      >
                        <GenericIcon size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className={`text-xs font-medium text-ink-700 dark:text-ink-300 group-hover:text-ink-900 dark:group-hover:text-ink-50 ${runningTitle}`}>
                          {step.name || 'Stage Analysis & Execution'}
                        </span>
                        {step.type !== 'analysis' && (
                          <span className="px-1.5 py-0.2 rounded-full text-[9px] font-medium bg-ink-100 dark:bg-ink-800 text-ink-500 dark:text-ink-400 border border-ink-200 dark:border-ink-700 shrink-0">
                            {genericMeta.label}
                          </span>
                        )}
                        {step.type === 'translate' && step.targetLanguage && (
                          <span className="px-1.5 py-0.2 rounded-full text-[9px] font-medium bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-300 border border-sky-200/70 dark:border-sky-900/60 shrink-0">
                            → {step.targetLanguage}
                          </span>
                        )}
                        {step.type === 'calc' && step.value !== undefined && step.value !== null && (
                          <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/60 shrink-0">
                            = {step.value}
                          </span>
                        )}
                        {step.type === 'speedtest' && step.downloadMbps != null && (
                          <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/60 shrink-0">
                            ↓ {step.downloadMbps} Mbps{step.pingMs != null ? ` · ${step.pingMs} ms` : ''}
                          </span>
                        )}
                        <span className="transition-transform duration-300 ease-out inline-flex">
                          {isExpanded ? <ChevronDown size={10} className="text-ink-400" /> : <ChevronRight size={10} className="text-ink-400" />}
                        </span>
                      </button>

                      <div className={`accordion-grid ${isExpanded ? 'open mt-2 sm:mt-2.5 mb-1' : 'mt-0'}`}>
                        <div className="accordion-grid-inner">
                          <div className="space-y-2 text-xs leading-relaxed text-ink-700 dark:text-ink-300 bg-ink-50/80 dark:bg-ink-900/50 rounded-xl p-3 sm:p-3.5 border border-ink-200/80 dark:border-ink-800 font-sans shadow-2xs">
                            {step.content ? (
                              <MarkdownRenderer content={step.content} compact />
                            ) : step.status === 'running' ? (
                              <span className="inline-flex items-center gap-1.5 text-ink-500 dark:text-ink-400">
                                <RefreshCw size={11} className="animate-spin text-blue-600" />
                                {narrationFor(step)}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── Final Synthesis & Combined Response ────────────────── */}
      {responseStep && (
        responseStep.content ? (
          <div className="pt-2 animate-step-reveal">
            <div className="text-[14.5px] sm:text-[15.5px] md:text-[16px] leading-relaxed text-ink-800 dark:text-ink-200 font-sans">
              <MarkdownRenderer content={responseStep.content} />
            </div>
          </div>
        ) : isExecuting && pipelineSteps.length > 0 && pipelineSteps.every(s => s.status === 'completed') ? (
          <div className="pt-2.5 flex items-center space-x-2 text-ink-500 dark:text-ink-400 animate-pulse text-xs select-none">
            <Sparkles size={13} className="text-blue-600 animate-spin shrink-0" />
            <span className="font-medium text-ink-600 dark:text-ink-300">Putting your answer together…</span>
          </div>
        ) : null
      )}

      {/* ── Clean & Minimalist Canvas Artifact Card ────────────────── */}
      {!isExecuting && hasCodeArtifact && onOpenIdePanel && (() => {
        const cleanedCode = cleanCodeContent(codeNode.code);

        return (
          <div 
            onClick={() => onOpenIdePanel(cleanedCode, codeNode.title || 'Code Artifact', codeNode.language)}
            className="mt-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white dark:bg-[var(--soft)] border border-ink-200/90 dark:border-ink-800 hover:border-blue-500/60 dark:hover:border-blue-500/60 shadow-2xs hover:shadow-xs transition-all duration-200 flex items-center justify-between gap-2.5 cursor-pointer group animate-step-reveal select-none"
          >
            <div className="flex items-center space-x-2 min-w-0 truncate">
              <div className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900/40">
                <Code2 size={13} />
              </div>
              <div className="flex items-center space-x-1.5 min-w-0 truncate">
                <span className="text-[11.5px] sm:text-xs font-semibold text-ink-900 dark:text-ink-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                  {codeNode.title || 'Code Artifact'}
                </span>
                <span className="text-[9.5px] sm:text-[10px] text-ink-400 dark:text-ink-500 font-mono uppercase shrink-0">
                  • {codeNode.language || 'code'}
                </span>
              </div>
            </div>

            <div className="flex items-center space-x-1 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopyCode(codeNode.code, 'banner-copy');
                }}
                className="p-1 rounded-md text-ink-400 hover:text-ink-700 dark:hover:text-ink-200 hover:bg-ink-100 dark:hover:bg-ink-800 transition-colors cursor-pointer"
                title="Copy code"
              >
                {copiedIndex === 'banner-copy' ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
              </button>

              <button
                type="button"
                onClick={() => onOpenIdePanel(cleanedCode, codeNode.title || 'Code Artifact', codeNode.language)}
                className="flex items-center space-x-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-[10.5px] sm:text-[11px] font-medium transition-all shadow-2xs cursor-pointer shrink-0"
              >
                <Code2 size={10} />
                <span>Open Canvas</span>
              </button>
            </div>
          </div>
        );
      })()}

    </div>
  );
}

export default memo(AgentTraceTree);

