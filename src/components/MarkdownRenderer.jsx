import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import './math.css';
import {mathMarkdown} from '../services/mathMarkdown';
import {AnswerShell,AnswerList,AnswerTable} from './AnswerView';
import {TableActions} from './MessageActions';
import {Tone,MarkLabel} from './ResponseTone';
import {labelTone,valueTone} from '../services/responseTone';
import {SiteIcon} from './References';
import './sourceCards.css';
import {publicLink} from '../services/presentation';
import {Globe2} from 'lucide-react';
import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ExternalLink,
  Info,
  Lightbulb,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import DvxBlockRenderer from './DvxBlocks';
import { isDvxLanguage, parseDvxBlock } from '../services/uiBlocks';

function labelTableCells() {
  const text=node=>node.value??(node.children||[]).map(text).join('');
  function visit(node) {
    if(node.type==='table'){
      const [head,...rows]=node.children;
      const labels=head.children.map(text);
      const responsive=labels.length>=3&&labels.every(s=>s.trim());
      for(const row of rows){
        row.children.forEach((cell,i)=>{
          cell.data??={};
          cell.data.hProperties={...(responsive?{'data-field':labels[i]}:{}),'data-tone':valueTone(text(cell),labels[i])};
        });
      }
    }else node.children?.forEach(visit);
  }
  return visit;
}

const elements = children => React.Children.toArray(children).filter(React.isValidElement);
const textOf = node => node.value ?? (node.children || []).map(textOf).join('');

function sourceCards(node, children) {
  const head = node.children.find(n => n.tagName === 'thead');
  const headers = head?.children.find(n => n.tagName === 'tr')?.children.filter(n => n.tagName === 'th');
  if (headers?.length !== 2 || !/^(?:web )?(?:sources?|references?|links?|citations?)$/i.test(textOf(headers[0]).trim())) return null;

  const body = elements(children).find(el => el.props.node?.tagName === 'tbody');
  const rows = elements(body?.props.children);
  if (!rows.length) return null;
  const cards = [];
  for (const row of rows) {
    const [source, detail] = elements(row.props.children);
    const cell = source?.props.node;
    const anchor = cell?.children.find(n => n.tagName === 'a');
    const url = publicLink(anchor?.properties.href);
    // Keep the ordinary table when a source cell carries additional content.
    if (!url || textOf(cell).trim() !== textOf(anchor).trim() || !detail) return null;
    const domain = url.hostname.replace(/^www\./, '');
    const label = textOf(anchor).trim();
    const named = label && !/^\[?\d+\]?$|^https?:|^source\s*\d*$/i.test(label) && label !== domain;
    cards.push(
      <article key={row.key}>
        <a href={url.href} target="_blank" rel="noreferrer" title={url.href}>
          <span className="source-mark"><Globe2 size={16}/><SiteIcon url={url.href}/></span>
          <span className="source-title">{named ? label : domain}
            {named && <small>{domain}</small>}
          </span>
          {!named && /\d/.test(label) && !label.includes('/') && <span className="source-index">{label}</span>}
          <ExternalLink size={14} aria-hidden="true"/>
        </a>
        <div>{detail.props.children}</div>
      </article>
    );
  }
  return <section className="source-results" aria-label={headers.map(textOf).join(' — ')}>{cards}</section>;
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

function MarkdownRenderer({ content, compact = false, view=0 }) {
  if (!content) return null;

  return (
    <div className={`markdown-body font-sans text-[14.5px] sm:text-[15.5px] leading-[1.72] text-[var(--text-2)] w-full max-w-full min-w-0 overflow-hidden ${compact ? 'markdown-compact' : ''}`}>
      <AnswerShell value={content} view={compact?-1:view}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm,[remarkMath,{singleDollarTextMath:false}],labelTableCells]}
        rehypePlugins={[[rehypeKatex,{trust:false,maxExpand:200,maxSize:10,strict:'ignore'}]]}
        components={{
          h1: ({ children }) => (
            <h1 className="font-display text-[23px] sm:text-[26px] font-medium tracking-[-0.02em] text-[var(--text)] mt-6 mb-2.5 first:mt-0">
              <MarkLabel>{children}</MarkLabel>
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-display text-[19.5px] sm:text-[22px] font-medium tracking-[-0.015em] text-[var(--text)] mt-6 mb-2 first:mt-0">
              <MarkLabel>{children}</MarkLabel>
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-display text-[17px] sm:text-[18.5px] font-medium tracking-[-0.01em] text-[var(--text)] mt-4.5 mb-1.5 first:mt-0">
              <MarkLabel>{children}</MarkLabel>
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="font-sans text-[14.5px] sm:text-[15px] font-semibold text-[var(--text)] mt-4 mb-1.5 first:mt-0">
              <MarkLabel>{children}</MarkLabel>
            </h4>
          ),
          p: ({ children }) => (
            <p className="text-[var(--text-2)] leading-[1.72] my-2.5 first:mt-0 last:mb-0">
              <MarkLabel>{children}</MarkLabel>
            </p>
          ),
          ul: ({ node,children }) => (!compact&&view>=0?AnswerList(node,children,view):null) ?? (
            <ul className="list-disc pl-5 marker:text-blue-400 dark:marker:text-blue-500 space-y-1.5 my-2.5 first:mt-0">
              {children}
            </ul>
          ),
          ol: ({ node,children }) => (
            <ol start={node.properties.start} className={!compact&&view>=0&&!node.properties.start&&node.children.filter(n=>n.tagName==='li').length>1?"av-steps":"list-decimal pl-5 space-y-1.5 my-2.5 first:mt-0"}>
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="text-[var(--text-2)] leading-[1.7] pl-1">
              <MarkLabel>{children}</MarkLabel>
            </li>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-[var(--text)]">
              <MarkLabel>{children}</MarkLabel>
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
            return null;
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
              return null;
            }

            return <span>{children}</span>;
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
          table: ({ node, children }) => sourceCards(node, children) ?? (<>
            {(!compact&&view>=0?AnswerTable(node,children,view):null) ?? (
            <div className="my-4 overflow-x-auto rounded-2xl border border-[var(--border)] shadow-2xs max-w-full bg-[var(--panel)]">
              <table className="w-full text-[13px] sm:text-[13.5px] text-left text-[var(--text-2)] border-collapse">
                {children}
              </table>
            </div>
            )}
            <TableActions node={node}/>
          </>),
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
              <MarkLabel>{children}</MarkLabel>
            </th>
          ),
          td: ({ children, node, ...props }) => (
            <td data-field={props["data-field"]} className="px-4 py-2.5 sm:py-3 text-[13px] sm:text-[13.5px] leading-relaxed align-top"><span className="cell-content">{labelTone(textOf(node))?<MarkLabel>{children}</MarkLabel>:<Tone tone={props["data-tone"]}>{children}</Tone>}</span></td>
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
              <SiteIcon url={href}/><span>{children}</span>
              <ExternalLink size={11} className="inline ml-0.5 opacity-70" />
            </a>
          )
        }}
      >
        {mathMarkdown(content)}
      </ReactMarkdown>
      </AnswerShell>
    </div>
  );
}

export default React.memo(MarkdownRenderer);
