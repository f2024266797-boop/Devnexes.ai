import React, { useState } from 'react';
import { X, Play, Code, Copy, Check } from 'lucide-react';

export default function ArtifactModal({ isOpen, onClose, code, title }) {
  const [activeTab, setActiveTab] = useState('preview'); // 'preview' | 'code'
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const cleanCode = (code || '')
    .replace(/^```[a-zA-Z]*\n?/, '')
    .replace(/```$/, '')
    .trim();

  const handleCopy = () => {
    navigator.clipboard.writeText(cleanCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-ink-950/50 backdrop-blur-md animate-fade-in">
      <div className="bg-[var(--panel)] border border-[var(--border)] rounded-2xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border)] bg-[var(--soft)]">
          <div className="flex items-center space-x-3 truncate">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-bold font-mono">
              HTML
            </div>
            <h3 className="text-sm font-semibold text-ink-800 dark:text-ink-200 truncate">
              {title || 'Artifact Preview'}
            </h3>
          </div>

          {/* Controls */}
          <div className="flex items-center space-x-2">
            <div className="flex items-center bg-ink-200/70 dark:bg-ink-800 p-0.5 rounded-lg text-xs font-sans">
              <button
                onClick={() => setActiveTab('preview')}
                className={`px-3 py-1 rounded-md flex items-center space-x-1 font-semibold transition-colors ${
                  activeTab === 'preview'
                    ? 'bg-white dark:bg-[var(--panel)] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-ink-600 dark:text-ink-400 hover:text-ink-900 dark:hover:text-ink-50'
                }`}
              >
                <Play size={12} fill="currentColor" />
                <span>Live Demo</span>
              </button>
              <button
                onClick={() => setActiveTab('code')}
                className={`px-3 py-1 rounded-md flex items-center space-x-1 font-semibold transition-colors ${
                  activeTab === 'code'
                    ? 'bg-white dark:bg-[var(--panel)] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-ink-600 dark:text-ink-400 hover:text-ink-900 dark:hover:text-ink-50'
                }`}
              >
                <Code size={12} />
                <span>Code</span>
              </button>
            </div>

            <button
              onClick={handleCopy}
              className="p-1.5 rounded-lg text-ink-500 hover:text-ink-800 dark:hover:text-ink-50 hover:bg-ink-200/60 dark:hover:bg-ink-800 transition-colors"
              title="Copy Code"
            >
              {copied ? <Check size={16} className="text-emerald-500" /> : <Copy size={16} />}
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-ink-400 hover:text-ink-600 dark:hover:text-ink-200 hover:bg-ink-200/60 dark:hover:bg-ink-800 transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 bg-[var(--panel)] overflow-hidden relative">
          {activeTab === 'preview' ? (
            <iframe
              srcDoc={cleanCode}
              title="Artifact Preview"
              className="w-full h-full border-0 bg-white"
              sandbox="allow-scripts allow-modals"
            />
          ) : (
            <div className="w-full h-full p-4 overflow-auto font-mono text-xs text-ink-800 dark:text-ink-200 bg-[var(--surface)] dark:bg-[var(--code-bg)] custom-scrollbar">
              <pre className="whitespace-pre">{cleanCode}</pre>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
