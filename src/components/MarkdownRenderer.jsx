import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Copy,
  Check,
  ExternalLink,
  Info,
  Lightbulb,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Terminal
} from 'lucide-react';
import DvxBlockRenderer from './DvxBlocks';
import { isDvxLanguage, parseDvxBlock } from '../services/uiBlocks';

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);
  const [wrapCode, setWrapCode] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const langTag = (language || 'code').toLowerCase();

  return (
    <div className="relative my-3.5 rounded-2xl border border-[var(--border)] bg-[var(--code-bg)] shadow-2xs overflow-hidden font-mono text-[12.5px] sm:text-[13px] w-full max-w-full min-w-0">
      {/* Code Header Bar */}
      <div className="flex items-center justify-between px-3.5 sm:px-4 py-2 bg-[var(--code-header)] border-b border-[var(--border)] text-xs shrink-0 select-none">
        <div className="flex items-center space-x-2">
          <Terminal size={12} className="text-blue-600 dark:text-blue-400 shrink-0" />
          <span className="text-[var(--text-3)] font-semibold uppercase tracking-[0.1em] font-sans text-[10.5px]">
            {langTag}
          </span>
        </div>

        <div className="flex items-center space-x-1 font-sans">
          <button
            type="button"
            onClick={() => setWrapCode(prev => !prev)}
            className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
              wrapCode
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'text-[var(--text-3)] hover:text-[var(--text)] hover:bg-[var(--hover)]'
            }`}
            title={wrapCode ? 'Disable Word Wrap' : 'Enable Word Wrap'}
          >
            {wrapCode ? 'Wrap: On' : 'Wrap: Off'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[var(--text-2)] hover:text-[var(--text)] hover:bg-[var(--hover)] transition-colors cursor-pointer text-[11.5px] font-medium"
          >
            {copied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Code Content */}
      <div
        className="p-3.5 sm:p-4 overflow-x-auto w-full max-w-full min-w-0 text-[var(--text-2)] leading-[1.65] custom-scrollbar font-mono text-[12px] sm:text-[13px]"
        style={{ overscrollBehaviorX: 'contain', touchAction: 'pan-x pan-y' }}
      >
        <pre className={`font-mono block w-full max-w-full ${wrapCode ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'}`}>
          {code}
        </pre>
      </div>
    </div>
  );
}

function CalloutBox({ type = 'note', children }) {
  const configs = {
    note: {
      border: 'border-[var(--border-strong)]',
      bg: 'bg-[var(--soft)]',
      text: 'text-[var(--text-2)]',
      icon: <Info size={15} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />,
      label: 'Note'
    },
    tip: {
      border: 'border-emerald-200 dark:border-emerald-900/60',
      bg: 'bg-emerald-50/70 dark:bg-emerald-950/25',
      text: 'text-emerald-900 dark:text-emerald-200',
      icon: <Lightbulb size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />,
      label: 'Tip'
    },
    warning: {
      border: 'border-amber-200 dark:border-amber-900/60',
      bg: 'bg-amber-50/70 dark:bg-amber-950/25',
      text: 'text-amber-900 dark:text-amber-200',
      icon: <AlertTriangle size={15} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />,
      label: 'Warning'
    },
    important: {
      border: 'border-blue-200 dark:border-blue-900/60',
      bg: 'bg-blue-50/70 dark:bg-blue-950/25',
      text: 'text-[var(--text)]',
      icon: <CheckCircle2 size={15} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />,
      label: 'Important'
    },
    caution: {
      border: 'border-rose-200 dark:border-rose-900/60',
      bg: 'bg-rose-50/70 dark:bg-rose-950/25',
      text: 'text-rose-900 dark:text-rose-200',
      icon: <ShieldAlert size={15} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />,
      label: 'Caution'
    }
  };

  const cfg = configs[type.toLowerCase()] || configs.note;

  return (
    <div className={`my-3 p-3.5 sm:p-4 rounded-2xl border ${cfg.border} ${cfg.bg} flex items-start gap-2.5 shadow-2xs`}>
      {cfg.icon}
      <div className={`flex-1 min-w-0 text-[13.5px] sm:text-[14px] leading-relaxed ${cfg.text}`}>
        {children}
      </div>
    </div>
  );
}

function MarkdownRenderer({ content, compact = false }) {
  if (!content) return null;

  return (
    <div className={`markdown-body font-sans text-[14.5px] sm:text-[15.5px] leading-[1.72] text-[var(--text-2)] w-full max-w-full min-w-0 overflow-hidden ${compact ? 'markdown-compact' : ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="font-display text-[23px] sm:text-[26px] font-medium tracking-[-0.02em] text-[var(--text)] mt-6 mb-2.5 first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-display text-[19.5px] sm:text-[22px] font-medium tracking-[-0.015em] text-[var(--text)] mt-6 mb-2 first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-display text-[17px] sm:text-[18.5px] font-medium tracking-[-0.01em] text-[var(--text)] mt-4.5 mb-1.5 first:mt-0">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="font-sans text-[14.5px] sm:text-[15px] font-semibold text-[var(--text)] mt-4 mb-1.5 first:mt-0">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="text-[var(--text-2)] leading-[1.72] my-2.5 first:mt-0 last:mb-0">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 marker:text-blue-400 dark:marker:text-blue-500 space-y-1.5 my-2.5 first:mt-0">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 marker:text-[var(--text-3)] marker:font-medium space-y-1.5 my-2.5 first:mt-0">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="text-[var(--text-2)] leading-[1.7] pl-1">
              {children}
            </li>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-[var(--text)]">
              {children}
            </strong>
          ),
          em: ({ children }) => (
            <em className="italic text-[var(--text)]">{children}</em>
          ),
          pre: ({ children }) => {
            // A dvx block is real UI, not code: never wrap it in <pre>.
            const child = React.Children.toArray(children)[0];
            const className = child?.props?.className || '';
            if (/language-dvx/.test(className)) return <>{children}</>;
            return <pre>{children}</pre>;
          },
          code: ({ inline, className, children }) => {
            const match = /language-([\w-]+)/.exec(className || '');
            const language = match?.[1] || '';
            const codeString = String(children).replace(/\n$/, '');

            if (!inline && language) {
              if (isDvxLanguage(language)) {
                const block = parseDvxBlock(codeString, language);
                if (block) return <DvxBlockRenderer block={block} />;
              }
              return <CodeBlock language={language} code={codeString} />;
            } else if (!inline && codeString.includes('\n')) {
              return <CodeBlock language="text" code={codeString} />;
            }

            return (
              <code className="px-1.5 py-0.5 rounded-md bg-[var(--inset)] text-[var(--text)] text-[0.86em] font-mono border border-[var(--border)] font-medium">
                {children}
              </code>
            );
          },
          blockquote: ({ children }) => {
            const rawText = React.Children.toArray(children)
              .map(c => (typeof c === 'string' ? c : c?.props?.children || ''))
              .join(' ');

            if (/^\[!(NOTE|INFO)\]/i.test(rawText)) {
              return <CalloutBox type="note">{children}</CalloutBox>;
            }
            if (/^\[!TIP\]/i.test(rawText)) {
              return <CalloutBox type="tip">{children}</CalloutBox>;
            }
            if (/^\[!WARNING\]/i.test(rawText)) {
              return <CalloutBox type="warning">{children}</CalloutBox>;
            }
            if (/^\[!IMPORTANT\]/i.test(rawText)) {
              return <CalloutBox type="important">{children}</CalloutBox>;
            }
            if (/^\[!CAUTION\]/i.test(rawText)) {
              return <CalloutBox type="caution">{children}</CalloutBox>;
            }

            return (
              <blockquote className="my-3.5 pl-4 py-1.5 border-l-2 border-blue-400 dark:border-blue-500 bg-blue-50/50 dark:bg-blue-950/20 text-[var(--text-2)] rounded-r-xl text-[14.5px] sm:text-[15px] italic leading-relaxed">
                {children}
              </blockquote>
            );
          },
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto rounded-2xl border border-[var(--border)] shadow-2xs max-w-full bg-[var(--panel)]">
              <table className="w-full text-[13px] sm:text-[13.5px] text-left text-[var(--text-2)] border-collapse">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[var(--soft)] text-[var(--text)] border-b border-[var(--border)]">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-[var(--border)]">
              {children}
            </tbody>
          ),
          tr: ({ children }) => (
            <tr className="hover:bg-[var(--soft)] transition-colors">
              {children}
            </tr>
          ),
          th: ({ children }) => (
            <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-3)] whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-4 py-2.5 sm:py-3 text-[13px] sm:text-[13.5px] leading-relaxed align-top">
              {children}
            </td>
          ),
          hr: () => (
            <hr className="my-5 border-0 h-px bg-[var(--border)]" />
          ),
          img: ({ src, alt }) => (
            <img
              src={src}
              alt={alt || ''}
              loading="lazy"
              className="my-3 max-h-[420px] w-auto max-w-full rounded-xl border border-[var(--border)] shadow-sm"
            />
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-blue-700 dark:text-blue-300 hover:text-blue-800 dark:hover:text-blue-200 underline decoration-blue-300/70 dark:decoration-blue-700 underline-offset-[3px] hover:decoration-blue-500 font-medium inline items-baseline"
            >
              <span>{children}</span>
              <ExternalLink size={11} className="inline ml-0.5 opacity-70" />
            </a>
          )
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export default React.memo(MarkdownRenderer);
