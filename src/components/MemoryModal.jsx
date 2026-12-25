import React, { useState } from 'react';
import { Brain, Plus, Trash2, X } from 'lucide-react';

/**
 * Manage the facts Devnexes remembers across chats. Local to this browser.
 */
export default function MemoryModal({ isOpen, onClose, memories = [], onAdd, onRemove, onClear }) {
  const [draft, setDraft] = useState('');

  if (!isOpen) return null;

  const submit = (event) => {
    event.preventDefault();
    const value = draft.trim();
    if (!value) return;
    onAdd?.(value);
    setDraft('');
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-ink-950/45 backdrop-blur-sm animate-fade-in" onMouseDown={event => { if (event.target === event.currentTarget) onClose?.(); }}>
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--panel)] shadow-2xl overflow-hidden animate-step-reveal">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Brain size={15} />
            </span>
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-semibold text-[var(--text)] leading-tight">Memory</h3>
              <p className="text-[11px] text-[var(--text-3)] truncate">Facts Devnexes remembers in this browser</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-3)] hover:text-[var(--text)] hover:bg-[var(--hover)] transition-colors cursor-pointer" title="Close memory">
            <X size={14} />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <form onSubmit={submit} className="flex items-center gap-2">
            <input
              value={draft}
              onChange={event => setDraft(event.target.value)}
              placeholder="e.g. My name is Ahmed, I use VS Code"
              className="flex-1 h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--soft)] text-[12.5px] text-[var(--text)] placeholder:text-[var(--text-4)] focus:outline-none focus:border-blue-500 min-w-0"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className={`h-9 px-3 rounded-lg text-[12px] font-medium inline-flex items-center gap-1.5 transition-all ${draft.trim() ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer active:scale-95' : 'bg-[var(--inset)] text-[var(--text-4)] cursor-not-allowed'}`}
            >
              <Plus size={13} /> Add
            </button>
          </form>

          <div className="max-h-64 overflow-y-auto custom-scrollbar space-y-1.5">
            {memories.length === 0 && (
              <p className="text-[12px] text-[var(--text-3)] py-6 text-center">Nothing remembered yet.</p>
            )}
            {memories.map((memory, index) => (
              <div key={`${memory}-${index}`} className="group flex items-start justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--soft)]/60">
                <span className="text-[12px] text-[var(--text-2)] leading-snug break-words min-w-0">{memory}</span>
                <button
                  type="button"
                  onClick={() => onRemove?.(index)}
                  className="shrink-0 w-5 h-5 rounded-md flex items-center justify-center text-[var(--text-4)] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  title="Forget this"
                >
                  <Trash2 size={11.5} />
                </button>
              </div>
            ))}
          </div>

          {(
            <button type="button" onClick={onClear} className="text-[11.5px] font-medium text-rose-500 hover:text-rose-600 transition-colors cursor-pointer">
              Clear memories and learned style preferences
            </button>
          )}

          <p className="text-[10.5px] leading-snug text-[var(--text-4)]">
            Saved in this browser. Repeated language and layout requests help adapt later replies. Clearing memory resets these preferences.
          </p>
        </div>
      </div>
    </div>
  );
}
