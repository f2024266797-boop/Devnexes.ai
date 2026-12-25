import {visionBackupEnabled,saveVisionBackup,hasOpenRouter,saveOpenRouterKey,validOpenRouterKey} from '../services/providers/openRouter';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Key,
  X,
  ExternalLink,
  ShieldCheck,
  Check,
  Zap,
  Sparkles,
  Search,
  AlertTriangle
} from 'lucide-react';
import { getGroqKeysStatus, saveGroqApiKeys } from '../services/providers/groqProvider';
import { getGeminiKeysStatus, saveGeminiApiKeys } from '../services/providers/geminiProvider';
import { getSearchStatus, saveTavilyKey } from '../services/searchProvider';
import { isRealKey } from '../services/providers/env';

const EMPTY_INPUTS = { groq: ['', '', ''], gemini: ['', '', ''], openrouter:'', tavily: '' };

function keyState(slot) {
  if (!slot.configured) return { label: 'Empty', dot: 'bg-ink-300 dark:bg-ink-600', badge: 'bg-ink-100 text-ink-500 border-ink-200 dark:bg-ink-800/70 dark:text-ink-400 dark:border-ink-700' };
  if (slot.invalid) return { label: 'Rejected', dot: 'bg-rose-500', badge: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60' };
  if (slot.inCooldown) return { label: `Cooling ${Math.max(1, Math.ceil(slot.cooldownRemainingMs / 1000))}s`, dot: 'bg-amber-500', badge: 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60' };
  if (slot.isActive) return { label: 'Active', dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60' };
  return { label: 'Ready', dot: 'bg-blue-400', badge: 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60' };
}

function providerSummary(slots) {
  const configured = slots.filter(slot => slot.configured).length;
  const healthy = slots.filter(slot => slot.configured && !slot.invalid).length;
  const active = slots.some(slot => slot.isActive && slot.configured && !slot.invalid && !slot.inCooldown);
  if (configured === 0) return { label: 'Not configured', tone: 'rose', configured, healthy, active: false };
  if (healthy === 0) return { label: 'All rejected', tone: 'rose', configured, healthy, active: false };
  if (!active) return { label: 'Cooling down', tone: 'amber', configured, healthy, active: false };
  return { label: `Connected · ${healthy}/${slots.length}`, tone: 'emerald', configured, healthy, active: true };
}

const PILL_TONES = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60',
  amber: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60',
  rose: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60',
  slate: 'bg-ink-100 text-ink-600 border-ink-200 dark:bg-ink-800/80 dark:text-ink-300 dark:border-ink-700'
};

function StatusPill({ tone = 'slate', children }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap ${PILL_TONES[tone] || PILL_TONES.slate}`}>
      {children}
    </span>
  );
}

function KeySlots({ slots }) {
  return (
    <div className="space-y-1.5">
      {slots.map(slot => {
        const state = keyState(slot);
        return (
          <div
            key={slot.slot}
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-ink-50/90 dark:bg-ink-900/60 border border-ink-200/70 dark:border-ink-800"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${state.dot}`} />
              <span className="text-[11px] font-semibold text-ink-600 dark:text-ink-300 shrink-0">Key {slot.slot}</span>
              <code className="text-[11px] font-mono text-ink-500 dark:text-ink-400 truncate select-all">
                {slot.configured ? slot.maskedKey : 'Not set'}
              </code>
            </div>
            <span
              className={`text-[9.5px] font-semibold px-1.5 py-0.5 rounded-md border shrink-0 whitespace-nowrap ${state.badge}`}
              title={slot.invalid ? slot.invalidReason : undefined}
            >
              {state.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ProviderCard({
  icon: Icon,
  iconClass,
  title,
  subtitle,
  summary,
  docsUrl,
  docsLabel,
  children
}) {
  return (
    <div className="rounded-xl border border-ink-200/90 dark:border-ink-800 bg-white/85 dark:bg-[var(--panel)] p-3 space-y-2.5 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${iconClass}`}>
            <Icon size={13.5} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-900 dark:text-ink-100 leading-tight truncate">{title}</p>
            <p className="text-[10px] text-ink-500 dark:text-ink-400 leading-tight truncate">{subtitle}</p>
          </div>
        </div>
        <StatusPill tone={summary.tone}>{summary.label}</StatusPill>
      </div>
      {children}
      {docsUrl && (
        <a
          href={docsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-[10.5px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
        >
          <span>{docsLabel}</span>
          <ExternalLink size={10} />
        </a>
      )}
    </div>
  );
}

function OverrideDetails({ label, children }) {
  return (
    <details className="group rounded-lg border border-ink-200/80 dark:border-ink-800 bg-ink-50/60 dark:bg-ink-900/40">
      <summary className="flex items-center justify-between gap-2 px-2.5 py-1.5 cursor-pointer select-none text-[11px] font-medium text-ink-600 dark:text-ink-300 hover:text-blue-600 dark:hover:text-blue-400 list-none">
        <span>{label}</span>
        <span className="text-[10px] text-ink-400 group-open:rotate-180 transition-transform">▾</span>
      </summary>
      <div className="px-2.5 pb-2.5 pt-0.5 space-y-1.5">
        {children}
      </div>
    </details>
  );
}

const inputClass = 'w-full px-2.5 py-1.5 rounded-lg text-[11.5px] font-mono bg-white dark:bg-[var(--inset)] border border-ink-200 dark:border-ink-700 text-ink-900 dark:text-ink-100 placeholder:text-ink-400 dark:placeholder:text-ink-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-colors';

export default function ApiKeyModal({ isOpen, onClose, onKeysChanged }) {
  const [groqKeys, setGroqKeys] = useState([]);
  const [geminiKeys, setGeminiKeys] = useState([]);
  const [backup,setBackup]=useState(false);
  const [routerReady,setRouterReady]=useState(false);
  const [searchInfo, setSearchInfo] = useState({ configured: false, maskedKey: '' });
  const [inputs, setInputs] = useState(EMPTY_INPUTS);
  const [notice, setNotice] = useState({ tone: 'emerald', text: '' });

  const refresh = useCallback(() => {
    setGroqKeys(getGroqKeysStatus());
    setGeminiKeys(getGeminiKeysStatus());
    setSearchInfo(getSearchStatus());
    setRouterReady(hasOpenRouter());
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    refresh();
    setBackup(visionBackupEnabled());
    setInputs(EMPTY_INPUTS);
    setNotice({ tone: 'emerald', text: '' });

  }, [isOpen, refresh]);

  const hasCooldown = [...groqKeys, ...geminiKeys].some(slot => slot.configured && (slot.inCooldown || slot.invalid));
  useEffect(() => {
    if (!isOpen || !hasCooldown) return;
    const timer = setInterval(refresh, 1000);
    return () => clearInterval(timer);
  }, [isOpen, hasCooldown, refresh]);

  const handleInput = (provider, index, value) => {
    setNotice(prev => (prev.text ? { ...prev, text: '' } : prev));
    setInputs(prev => {
      if (provider === 'tavily'||provider==='openrouter') return { ...prev, [provider]: value };
      const next = [...prev[provider]];
      next[index] = value;
      return { ...prev, [provider]: next };
    });
  };

  const handleSave = (e) => {
    if (e) e.preventDefault();
    const groq = inputs.groq.map(key => key.trim());
    const gemini = inputs.gemini.map(key => key.trim());
    const tavily = inputs.tavily.trim();

    const openrouter=inputs.openrouter.trim();
    if(openrouter&&!validOpenRouterKey(openrouter)){
      setNotice({tone:'rose',text:'Enter a valid OpenRouter key beginning with sk-or-.'});return;
    }
    const entered = [...groq, ...gemini, tavily, openrouter].filter(Boolean);
    if(backup&&!openrouter&&!routerReady){
      setNotice({tone:'amber',text:'Add your OpenRouter key to enable free vision backup.'});return;
    }
    if (!entered.length&&backup===visionBackupEnabled()) {
      setNotice({ tone: 'amber', text: 'Enter at least one key to save, or reset browser overrides.' });
      return;
    }
    if (entered.some(key => !isRealKey(key))) {
      setNotice({ tone: 'rose', text: 'One of the keys looks like a placeholder or is too short. Check it and try again.' });
      return;
    }

    if(openrouter&&!saveOpenRouterKey(openrouter)){
      setNotice({tone:'rose',text:'Browser storage unavailable. The key was not saved.'});return;
    }
    if(!saveVisionBackup(backup)){
      setNotice({tone:'rose',text:'Browser storage unavailable. Vision preference was not saved.'});return;
    }
    if (groq.some(Boolean)) saveGroqApiKeys(groq);
    if (gemini.some(Boolean)) saveGeminiApiKeys(gemini);
    if (tavily) saveTavilyKey(tavily);

    setInputs(EMPTY_INPUTS);
    refresh();
    onKeysChanged?.();
    setNotice({ tone: 'emerald', text: 'Saved to this browser. New requests will use the updated keys immediately.' });
  };

  const handleResetOverrides = () => {
    saveGroqApiKeys(['', '', '']);
    saveGeminiApiKeys(['', '', '']);
    saveTavilyKey('');
    saveOpenRouterKey('');saveVisionBackup(false);setBackup(false);
    setInputs(EMPTY_INPUTS);
    refresh();
    onKeysChanged?.();
    setNotice({ tone: 'slate', text: 'Browser overrides cleared. Environment keys from .env are active again.' });
  };

  if (!isOpen) return null;

  const groqSummary = providerSummary(groqKeys.length ? groqKeys : [1, 2, 3].map(slot => ({ slot, configured: false })));
  const geminiSummary = providerSummary(geminiKeys.length ? geminiKeys : [1, 2, 3].map(slot => ({ slot, configured: false })));
  const searchTone = searchInfo.configured ? 'emerald' : 'amber';
  const toneText = notice.tone === 'rose' ? 'text-rose-600 dark:text-rose-300' : notice.tone === 'amber' ? 'text-amber-600 dark:text-amber-300' : notice.tone === 'slate' ? 'text-ink-600 dark:text-ink-300' : 'text-emerald-600 dark:text-emerald-300';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-ink-900/60 backdrop-blur-sm animate-fade-in"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div className="bg-white dark:bg-[var(--panel)] border border-ink-200 dark:border-ink-800 rounded-2xl shadow-2xl w-[95%] sm:w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between p-3.5 sm:p-4 border-b border-ink-100 dark:border-ink-800 shrink-0">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Key size={15} />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-semibold text-ink-900 dark:text-ink-50 truncate">AI Providers &amp; Keys</h2>
            <p className="text-xs text-ink-500">Groq for chat · Gemini for code · Tavily for search</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-ink-400 hover:text-ink-600 dark:hover:text-ink-200 transition-colors cursor-pointer shrink-0"
            title="Close"
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto custom-scrollbar p-3.5 sm:p-4 space-y-2.5">
          <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50 flex items-start gap-2 text-[11px] text-blue-900 dark:text-blue-300 leading-relaxed">
            <ShieldCheck size={14} className="shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
            <p>
              Browser keys are saved locally for this account. Only use a trusted device. A configured key is checked on its first request.
            </p>
          </div>

          <ProviderCard
            icon={ShieldCheck}
            iconClass="bg-indigo-50 text-indigo-600 border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300"
            title="OpenRouter Free"
            subtitle="Research, verification and optional vision backup"
            summary={routerReady?{tone:'emerald',label:'Configured'}:{tone:'slate',label:'Optional'}}
            docsUrl="https://openrouter.ai/settings/keys"
            docsLabel="Create an OpenRouter API key"
          >
            <input className={inputClass} type="password" autoComplete="off"
              aria-label="OpenRouter API key" placeholder={routerReady?'Enter a replacement key':'sk-or-…'}
              value={inputs.openrouter} onChange={e=>handleInput('openrouter',0,e.target.value)}/>
            <p className="text-xs text-[var(--text-2)]">Uses openrouter/free. Research requests and the evidence being checked go to OpenRouter and a selected model provider.</p>
            <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--soft)] p-3 cursor-pointer">
              <input type="checkbox" checked={backup} onChange={e=>setBackup(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-blue-600"/>
              <span><strong className="block text-sm">Free vision backup</strong>
              <span className="block mt-1 text-[13px] leading-relaxed text-[var(--text-2)]">If Groq is busy or reaches its limit, send the image and question to a free model via OpenRouter. This includes individual images from ZIPs and OCR checks. Free models have usage limits.</span></span>
            </label>
          </ProviderCard>

          {/* Groq */}
          <ProviderCard
            icon={Zap}
            iconClass="bg-orange-50 text-orange-600 border-orange-200/80 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900/50"
            title="Groq Cloud"
            subtitle="Chat, reasoning, planning and vision"
            summary={groqSummary}
            docsUrl="https://console.groq.com/keys"
            docsLabel="Get a Groq API key"
          >
            <KeySlots slots={groqKeys.length ? groqKeys : [1, 2, 3].map(slot => ({ slot, configured: false }))} />
            <OverrideDetails label="Override keys in this browser (optional)">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {[0, 1, 2].map(idx => (
                  <input
                    key={idx}
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={inputs.groq[idx]}
                    onChange={(e) => handleInput('groq', idx, e.target.value)}
                    placeholder={`GROQ_API_KEY_${idx + 1}`}
                    className={inputClass}
                    aria-label={`Groq API key ${idx + 1}`}
                  />
                ))}
              </div>
            </OverrideDetails>
          </ProviderCard>

          {/* Gemini */}
          <ProviderCard
            icon={Sparkles}
            iconClass="bg-sky-50 text-sky-600 border-sky-200/80 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900/50"
            title="Google Gemini"
            subtitle="Code generation and edits in the side panel only"
            summary={geminiSummary}
            docsUrl="https://aistudio.google.com/app/apikey"
            docsLabel="Get a Gemini API key"
          >
            <KeySlots slots={geminiKeys.length ? geminiKeys : [1, 2, 3].map(slot => ({ slot, configured: false }))} />
            <OverrideDetails label="Override keys in this browser (optional)">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {[0, 1, 2].map(idx => (
                  <input
                    key={idx}
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={inputs.gemini[idx]}
                    onChange={(e) => handleInput('gemini', idx, e.target.value)}
                    placeholder={`GEMINI_API_KEY_${idx + 1}`}
                    className={inputClass}
                    aria-label={`Gemini API key ${idx + 1}`}
                  />
                ))}
              </div>
            </OverrideDetails>
          </ProviderCard>

          {/* Tavily */}
          <ProviderCard
            icon={Search}
            iconClass="bg-violet-50 text-violet-600 border-violet-200/80 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-900/50"
            title="Live Web Search (Tavily)"
            subtitle="Real-time sources · falls back to Wikipedia → DuckDuckGo"
            summary={searchInfo.configured
              ? { tone: 'emerald', label: 'Connected' }
              : { tone: 'amber', label: 'Key missing' }}
            docsUrl="https://app.tavily.com"
            docsLabel="Get a Tavily API key"
          >
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-ink-50/90 dark:bg-ink-900/60 border border-ink-200/70 dark:border-ink-800">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${searchInfo.configured ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                <span className="text-[11px] font-semibold text-ink-600 dark:text-ink-300 shrink-0">API key</span>
                <code className="text-[11px] font-mono text-ink-500 dark:text-ink-400 truncate select-all">
                  {searchInfo.configured ? searchInfo.maskedKey : 'Not set — public fallback only'}
                </code>
              </div>
              <StatusPill tone={searchTone}>{searchInfo.configured ? 'Ready' : 'Fallback'}</StatusPill>
            </div>
            <OverrideDetails label="Override key in this browser (optional)">
              <input
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={inputs.tavily}
                onChange={(e) => handleInput('tavily', 0, e.target.value)}
                placeholder="TAVILY_API_KEY"
                className={inputClass}
                aria-label="Tavily API key"
              />
            </OverrideDetails>
          </ProviderCard>

          {notice.text && (
            <div className={`flex items-start gap-1.5 text-[11px] font-medium px-1 ${toneText}`}>
              {notice.tone === 'emerald' ? <Check size={13} className="shrink-0 mt-0.5" /> : <AlertTriangle size={13} className="shrink-0 mt-0.5" />}
              <span>{notice.text}</span>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 sm:p-4 border-t border-ink-100 dark:border-ink-800 bg-ink-50/60 dark:bg-[var(--soft)] shrink-0">
          <button
            type="button"
            onClick={handleResetOverrides}
            className="text-[11px] font-medium text-ink-500 dark:text-ink-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
            title="Remove keys saved in this browser and fall back to .env"
          >
            Reset browser overrides
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-ink-600 dark:text-ink-400 hover:bg-ink-100 dark:hover:bg-ink-800 rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-xs transition-all cursor-pointer"
            >
              Save keys
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
