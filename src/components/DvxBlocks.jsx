import React, { memo, useId, useRef, useState } from 'react';
import {
  Sparkles,
  Target,
  Lightbulb,
  Shield,
  Zap,
  Check,
  BookOpen,
  TrendingUp,
  Code2,
  Globe,
  Clock,
  Star,
  Users,
  Layers,
  Heart,
  Rocket,
  Lock,
  MessageSquare,
  Compass,
  Award,
  Cpu,
  Activity,
  Flag,
  Gift,
  Briefcase,
  DollarSign,
  Search,
  Calendar,
  Link as LinkIcon,
  Settings,
  Info,
  AlertTriangle,
  ThumbsUp,
  ThumbsDown,
  Wrench,
  GraduationCap,
  Leaf,
  Sun,
  Moon,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  CheckCircle2,
  XCircle,
  BarChart3,
  PieChart,
  LineChart,
  ListChecks,
  GitCompare,
  Milestone,
  Table2
} from 'lucide-react';
import { formatNumber } from '../services/uiBlocks';

// ── Shared visual tokens ──────────────────────────────────────────
const PALETTE = ['#2563eb', '#0ea5e9', '#6366f1', '#14b8a6', '#8b5cf6', '#f59e0b', '#ec4899', '#22c55e'];

const TONES = {
  blue: 'bg-blue-50 text-blue-600 border-blue-200/70 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60',
  sky: 'bg-sky-50 text-sky-600 border-sky-200/70 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900/60',
  emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60',
  amber: 'bg-amber-50 text-amber-600 border-amber-200/70 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60',
  rose: 'bg-rose-50 text-rose-600 border-rose-200/70 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60',
  violet: 'bg-violet-50 text-violet-600 border-violet-200/70 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-900/60',
  slate: 'bg-ink-100 text-ink-600 border-ink-200/80 dark:bg-ink-800 dark:text-ink-300 dark:border-ink-700'
};

const CHIP_TONES = {
  blue: 'bg-blue-100/80 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300',
  sky: 'bg-sky-100/80 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
  emerald: 'bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
  amber: 'bg-amber-100/80 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
  rose: 'bg-rose-100/80 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
  violet: 'bg-violet-100/80 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300',
  slate: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300'
};

const ICONS = {
  sparkles: Sparkles, target: Target, lightbulb: Lightbulb, bulb: Lightbulb, shield: ShieldCheckIcon,
  zap: Zap, check: Check, book: BookOpen, trending: TrendingUp, chart: BarChart3, code: Code2,
  globe: Globe, clock: Clock, star: Star, users: Users, layers: Layers, heart: Heart,
  rocket: Rocket, lock: Lock, message: MessageSquare, compass: Compass, award: Award,
  cpu: Cpu, activity: Activity, flag: Flag, gift: Gift, briefcase: Briefcase, dollar: DollarSign,
  money: DollarSign, search: Search, calendar: Calendar, link: LinkIcon, settings: Settings,
  info: Info, alert: AlertTriangle, wrench: Wrench, education: GraduationCap, leaf: Leaf,
  sun: Sun, moon: Moon, scale: GitCompare, list: ListChecks, table: Table2, chartline: LineChart,
  pie: PieChart, milestone: Milestone
};

function ShieldCheckIcon(props) {
  // Small local alias keeps the icon map tidy (Shield is already imported above).
  return <Shield {...props} />;
}

function iconFor(name) {
  return ICONS[String(name || '').toLowerCase()] || Sparkles;
}

// ── Shell ─────────────────────────────────────────────────────────
function BlockShell({ icon: Icon, title, subtitle, children }) {
  const HeaderIcon = Icon || Sparkles;
  return (
    <figure className="dvx-block my-4 w-full max-w-full min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-3.5 sm:p-4 shadow-2xs overflow-hidden whitespace-normal font-sans">
      {(title || subtitle) && (
        <figcaption className="flex items-start gap-2.5 mb-3">
          <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/50 flex items-center justify-center shrink-0">
            <HeaderIcon size={14} />
          </span>
          <div className="min-w-0">
            {title && (
              <div className="font-display text-[14px] sm:text-[15px] font-semibold tracking-[-0.01em] text-[var(--text)] leading-snug break-words">
                {title}
              </div>
            )}
            {subtitle && (
              <p className="text-[11.5px] sm:text-[12px] text-[var(--text-3)] leading-snug mt-0.5 break-words">
                {subtitle}
              </p>
            )}
          </div>
        </figcaption>
      )}
      {children}
    </figure>
  );
}

// ── Cards ─────────────────────────────────────────────────────────
function CardsBlock({ block }) {
  const gridCls = block.columns === 1
    ? 'grid-cols-1'
    : block.columns === 3 && block.items.length >= 3
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2';

  return (
    <BlockShell icon={Sparkles} title={block.title} subtitle={block.subtitle}>
      <div className={`grid gap-2.5 ${gridCls}`}>
        {block.items.map((item, idx) => {
          const Icon = iconFor(item.icon);
          const accent = item.tone || 'blue';
          return (
            <div key={idx} className="dvx-card rounded-xl border border-[var(--border)] bg-[var(--soft)]/60 p-3.5 flex flex-col gap-1.5 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${TONES[accent] || TONES.blue}`}>
                    <Icon size={13.5} />
                  </span>
                  <h4 className="font-display text-[13px] sm:text-[13.5px] font-semibold text-[var(--text)] leading-snug break-words">
                    {item.title}
                  </h4>
                </div>
                {item.badge && (
                  <span className={`shrink-0 px-1.5 py-0.5 rounded-md text-[9.5px] font-semibold uppercase tracking-wide ${CHIP_TONES[accent] || CHIP_TONES.blue}`}>
                    {item.badge}
                  </span>
                )}
              </div>
              {item.body && (
                <p className="text-[12.5px] leading-relaxed text-[var(--text-2)] whitespace-pre-line break-words">
                  {item.body}
                </p>
              )}
              {item.meta && (
                <p className="mt-auto pt-0.5 text-[11px] leading-snug text-[var(--text-3)] flex items-center gap-1.5">
                  <Info size={10.5} className="shrink-0" />
                  <span className="break-words">{item.meta}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </BlockShell>
  );
}

// ── Stats / KPI tiles ─────────────────────────────────────────────
function StatsBlock({ block }) {
  const count = block.items.length;
  const gridCls = count === 1
    ? 'grid-cols-1'
    : count === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : count === 3
        ? 'grid-cols-1 sm:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <BlockShell icon={TrendingUp} title={block.title} subtitle={block.subtitle}>
      <div className={`grid gap-2 ${gridCls}`}>
        {block.items.map((item, idx) => {
          const trend = item.trend;
          const trendCls = trend === 'up'
            ? 'text-emerald-600 dark:text-emerald-400'
            : trend === 'down'
              ? 'text-rose-500 dark:text-rose-400'
              : 'text-[var(--text-3)]';
          const TrendIcon = trend === 'up' ? ArrowUpRight : trend === 'down' ? ArrowDownRight : Minus;
          return (
            <div
              key={idx}
              title={item.hint || undefined}
              className="dvx-card rounded-xl border border-[var(--border)] bg-[var(--soft)]/50 px-3.5 py-3 min-w-0 overflow-hidden"
            >
              <div className="text-[11px] font-medium text-[var(--text-3)] truncate">
                {item.label}
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                <span className="font-display text-[21px] sm:text-[23px] font-semibold tracking-[-0.02em] text-[var(--text)] leading-tight break-words tabular-nums">
                  {item.value}
                </span>
                {item.delta && (
                  <span className={`inline-flex items-center gap-0.5 text-[11px] font-medium shrink-0 ${trendCls}`}>
                    {trend && <TrendIcon size={11} />}
                    {item.delta}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </BlockShell>
  );
}

// ── Compare (options + metric bars + verdict) ────────────────────
function CompareBlock({ block }) {
  const n = block.options.length;
  const gridCls = n === 1
    ? 'grid-cols-1'
    : n === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : n === 3
        ? 'grid-cols-1 sm:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2';

  return (
    <BlockShell icon={GitCompare} title={block.title} subtitle={block.subtitle}>
      <div className={`grid gap-2.5 ${gridCls}`}>
        {block.options.map((option, idx) => {
          const badge = option.badge || (option.highlight ? 'Best fit' : '');
          return (
            <div
              key={idx}
              className={`rounded-xl border p-3.5 min-w-0 flex flex-col ${
                option.highlight
                  ? 'border-blue-400/70 bg-blue-50/50 dark:border-blue-500/50 dark:bg-blue-950/25 ring-1 ring-blue-500/10'
                  : 'border-[var(--border)] bg-[var(--soft)]/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="font-display text-[14px] sm:text-[14.5px] font-semibold tracking-[-0.01em] text-[var(--text)] leading-snug break-words">
                  {option.name}
                </h4>
                {badge && (
                  <span className={`shrink-0 px-1.5 py-0.5 rounded-md text-[9.5px] font-semibold uppercase tracking-wide ${
                    option.highlight || option.badge
                      ? (CHIP_TONES[option.tone || 'blue'] || CHIP_TONES.blue)
                      : CHIP_TONES.blue
                  }`}>
                    {badge}
                  </span>
                )}
              </div>
              {option.tagline && (
                <p className="mt-1 text-[12px] text-[var(--text-3)] leading-snug break-words">{option.tagline}</p>
              )}

              {option.pros.length > 0 && (
                <ul className="mt-2.5 space-y-1">
                  {option.pros.map((pro, pIdx) => (
                    <li key={pIdx} className="flex items-start gap-1.5 text-[12px] leading-snug text-[var(--text-2)]">
                      <CheckCircle2 size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span className="break-words">{pro}</span>
                    </li>
                  ))}
                </ul>
              )}
              {option.cons.length > 0 && (
                <ul className="mt-1.5 space-y-1">
                  {option.cons.map((con, cIdx) => (
                    <li key={cIdx} className="flex items-start gap-1.5 text-[12px] leading-snug text-[var(--text-2)]">
                      <XCircle size={12} className="text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                      <span className="break-words">{con}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {block.metrics.length > 0 && (
        <div className="mt-3 space-y-2.5">
          {block.metrics.map((metric, mIdx) => (
            <div key={mIdx} className="rounded-xl border border-[var(--border)] bg-[var(--soft)]/50 p-3">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--text-3)] mb-2">
                {metric.label}
              </div>
              <div className="space-y-1.5">
                {metric.entries.map((entry, eIdx) => {
                  const color = PALETTE[entry.optionIndex % PALETTE.length];
                  const pct = entry.value !== null ? Math.max(2, Math.min(100, entry.value)) : 0;
                  return (
                    <div key={eIdx} className="flex items-center gap-2">
                      <span className="w-20 sm:w-28 shrink-0 truncate text-[11.5px] text-[var(--text-2)]" title={entry.optionName}>
                        {entry.optionName}
                      </span>
                      <div className="flex-1 h-2 rounded-full bg-[var(--inset)] overflow-hidden min-w-0">
                        {entry.value !== null && (
                          <div
                            className="h-full rounded-full dvx-bar-fill"
                            style={{ width: `${pct}%`, background: color, animationDelay: `${eIdx * 70}ms` }}
                          />
                        )}
                      </div>
                      <span className="w-14 sm:w-20 shrink-0 text-right text-[11px] font-mono text-[var(--text)] truncate">
                        {entry.display}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {block.verdict && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-blue-200/70 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/25 px-3 py-2.5">
          <Sparkles size={13} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <p className="text-[12.5px] leading-relaxed text-[var(--text-2)] break-words">
            <span className="font-semibold text-[var(--text)]">Bottom line: </span>
            {block.verdict}
          </p>
        </div>
      )}
    </BlockShell>
  );
}

// ── Horizontal bars ───────────────────────────────────────────────
function BarsBlock({ block }) {
  const maxValue = block.max !== null && block.max > 0
    ? block.max
    : Math.max(...block.data.map(item => item.value), 0);

  return (
    <BlockShell icon={BarChart3} title={block.title} subtitle={block.subtitle}>
      <div className="space-y-2.5">
        {block.data.map((item, idx) => {
          const pct = maxValue > 0 ? Math.max(2, Math.min(100, (item.value / maxValue) * 100)) : 2;
          const color = item.color || PALETTE[idx % PALETTE.length];
          const valueText = item.display || `${formatNumber(item.value)}${block.unit || ''}`;
          return (
            <div key={idx} className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <span className="w-24 sm:w-36 shrink-0 truncate text-[12px] text-[var(--text-2)]" title={item.label}>
                {item.label}
              </span>
              <div className="flex-1 h-2.5 rounded-full bg-[var(--inset)] overflow-hidden min-w-0">
                <div
                  className="h-full rounded-full dvx-bar-fill"
                  style={{ width: `${pct}%`, background: color, animationDelay: `${idx * 60}ms` }}
                />
              </div>
              <span className="w-16 sm:w-20 shrink-0 text-right text-[11.5px] font-mono text-[var(--text)] truncate">
                {valueText}
              </span>
            </div>
          );
        })}
      </div>
      {block.note && (
        <p className="mt-3 pt-2.5 border-t border-[var(--border)]/70 text-[11px] text-[var(--text-3)] leading-snug flex items-start gap-1.5">
          <Info size={11} className="shrink-0 mt-0.5" />
          <span>{block.note}</span>
        </p>
      )}
    </BlockShell>
  );
}

// ── Vertical columns ──────────────────────────────────────────────
function ColumnsBlock({ block }) {
  const maxValue = block.max !== null && block.max > 0
    ? block.max
    : Math.max(...block.data.map(item => item.value), 0);

  return (
    <BlockShell icon={BarChart3} title={block.title} subtitle={block.subtitle}>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--soft)]/50 px-3 pt-3 pb-2.5">
        <div className="flex items-stretch gap-2 sm:gap-3 h-44 sm:h-52">
          {block.data.map((item, idx) => {
            const pct = maxValue > 0 ? Math.max(5, Math.min(100, (item.value / maxValue) * 100)) : 5;
            const color = item.color || PALETTE[idx % PALETTE.length];
            const valueText = item.display || `${formatNumber(item.value)}${block.unit || ''}`;
            return (
              <div key={idx} className="flex-1 min-w-0 flex flex-col items-center">
                <div className="flex-1 w-full min-h-0 flex flex-col justify-end items-center gap-1.5">
                  <span className="text-[10px] sm:text-[10.5px] font-mono font-medium text-[var(--text-2)] truncate max-w-full px-0.5">
                    {valueText}
                  </span>
                  <div
                    className="w-full max-w-[44px] rounded-t-lg dvx-col-fill shadow-2xs"
                    style={{ height: `${pct}%`, background: color, animationDelay: `${idx * 70}ms` }}
                    title={`${item.label}: ${valueText}`}
                  />
                </div>
                <span className="mt-1.5 w-full text-center text-[10px] sm:text-[10.5px] text-[var(--text-3)] truncate" title={item.label}>
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      {block.note && (
        <p className="mt-3 text-[11px] text-[var(--text-3)] leading-snug flex items-start gap-1.5">
          <Info size={11} className="shrink-0 mt-0.5" />
          <span>{block.note}</span>
        </p>
      )}
    </BlockShell>
  );
}

// ── Donut ─────────────────────────────────────────────────────────
function DonutBlock({ block }) {
  const total = block.items.reduce((sum, item) => sum + item.value, 0);
  const R = 44;
  const C = 2 * Math.PI * R;
  let offsetPct = 0;
  const segments = block.items.map((item, idx) => {
    const fraction = total > 0 ? item.value / total : 0;
    const start = offsetPct;
    offsetPct += fraction * 100;
    return {
      ...item,
      color: item.color || PALETTE[idx % PALETTE.length],
      fraction,
      startPct: start,
      dash: Math.max(0, fraction * C - (block.items.length > 1 ? 1.6 : 0))
    };
  });

  return (
    <BlockShell icon={PieChart} title={block.title} subtitle={block.subtitle}>
      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
        <div className="relative w-[132px] h-[132px] sm:w-[148px] sm:h-[148px] shrink-0">
          <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" role="img" aria-label={block.title || 'Donut chart'}>
            <circle cx="60" cy="60" r={R} fill="none" stroke="var(--inset)" strokeWidth="15" />
            {segments.map((seg, idx) => (
              <circle
                key={idx}
                cx="60"
                cy="60"
                r={R}
                fill="none"
                stroke={seg.color}
                strokeWidth="15"
                strokeDasharray={`${seg.dash} ${C}`}
                strokeDashoffset={-seg.startPct * C / 100}
                strokeLinecap="butt"
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
            <span className="font-display text-[19px] sm:text-[21px] font-bold tracking-[-0.02em] text-[var(--text)] leading-none">
              {formatNumber(total, 1)}{block.unit || ''}
            </span>
            <span className="mt-1 text-[9.5px] font-medium uppercase tracking-[0.1em] text-[var(--text-3)]">
              Total
            </span>
          </div>
        </div>

        <div className="flex-1 w-full min-w-0 space-y-1.5">
          {segments.map((seg, idx) => {
            const pct = Math.round(seg.fraction * 1000) / 10;
            const valueText = seg.display || `${formatNumber(seg.value, 1)}${block.unit || ''}`;
            return (
              <div key={idx} className="flex items-center gap-2.5 text-[12px] min-w-0">
                <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ background: seg.color }} />
                <span className="flex-1 truncate text-[var(--text-2)]" title={seg.label}>{seg.label}</span>
                <span className="shrink-0 font-mono text-[11px] text-[var(--text)]">{valueText}</span>
                <span className="w-11 shrink-0 text-right font-mono text-[10.5px] text-[var(--text-3)]">{pct}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </BlockShell>
  );
}

// ── Line / area chart ─────────────────────────────────────────────
function LineBlock({ block }) {
  const gradientId = `dvxline${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const W = 320;
  const H = 128;
  const padX = 14;
  const padY = 16;
  const values = block.points.map(point => point.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal;
  const usableW = W - padX * 2;
  const usableH = H - padY * 2;
  const coords = block.points.map((point, idx) => {
    const x = padX + (idx / Math.max(1, block.points.length - 1)) * usableW;
    const y = range === 0
      ? H / 2
      : H - padY - ((point.value - minVal) / range) * usableH;
    return { x, y, ...point };
  });

  const linePath = coords.map((point, idx) => `${idx === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(' ');
  const baseline = H - padY + 4;
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${baseline} L ${coords[0].x.toFixed(2)} ${baseline} Z`;
  const labelFor = point => point.display || `${formatNumber(point.value)}${block.unit || ''}`;

  return (
    <BlockShell icon={LineChart} title={block.title} subtitle={block.subtitle}>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--soft)]/50 px-2.5 pt-2 pb-2.5">
        <div className="flex items-center justify-between px-1 pb-1 text-[10px] font-mono text-[var(--text-3)]">
          <span>High · {formatNumber(maxVal)}{block.unit || ''}</span>
          <span>Low · {formatNumber(minVal)}{block.unit || ''}</span>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-32 sm:h-36"
          role="img"
          aria-label={block.title || 'Trend chart'}
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[0, 1, 2].map(line => {
            const y = padY + (line / 2) * usableH;
            return (
              <line
                key={line}
                x1={padX}
                x2={W - padX}
                y1={y}
                y2={y}
                stroke="var(--border)"
                strokeWidth="1"
                strokeDasharray="3 5"
              />
            );
          })}
          <path d={areaPath} fill={`url(#${gradientId})`} />
          <path
            d={linePath}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="dvx-line-path"
            style={{ '--dvx-dash-len': '760px' }}
          />
          {coords.map((point, idx) => (
            <g key={idx}>
              <circle cx={point.x} cy={point.y} r="5.5" fill="var(--accent)" opacity="0.14" />
              <circle
                cx={point.x}
                cy={point.y}
                r="3"
                fill="var(--panel)"
                stroke="var(--accent)"
                strokeWidth="2"
              >
                <title>{`${point.label}: ${labelFor(point)}`}</title>
              </circle>
            </g>
          ))}
        </svg>
        <div className="flex items-start justify-between gap-1 px-1 pt-1">
          {block.points.map((point, idx) => (
            <span key={idx} className="flex-1 min-w-0 text-center text-[9.5px] text-[var(--text-3)] truncate" title={point.label}>
              {point.label}
            </span>
          ))}
        </div>
      </div>
      {block.note && (
        <p className="mt-3 text-[11px] text-[var(--text-3)] leading-snug flex items-start gap-1.5">
          <Info size={11} className="shrink-0 mt-0.5" />
          <span>{block.note}</span>
        </p>
      )}
    </BlockShell>
  );
}

// ── Steps ─────────────────────────────────────────────────────────
function StepsBlock({ block }) {
  return (
    <BlockShell icon={ListChecks} title={block.title} subtitle={block.subtitle}>
      <ol className="space-y-0">
        {block.steps.map((step, idx) => {
          const isDone = step.status === 'done';
          const isCurrent = step.status === 'current';
          return (
            <li key={idx} className="relative pl-9 pb-3.5 last:pb-0">
              {idx < block.steps.length - 1 && (
                <span className="absolute left-[11px] top-[26px] bottom-0 w-px bg-[var(--border)]" />
              )}
              <span
                className={`absolute left-0 top-0 w-[22px] h-[22px] rounded-full border flex items-center justify-center text-[10px] font-bold font-mono shrink-0 ${
                  isDone
                    ? 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900/60'
                    : isCurrent
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs shadow-blue-500/25'
                      : 'bg-[var(--panel)] text-blue-600 dark:text-blue-300 border-[var(--border)]'
                }`}
              >
                {isDone ? <Check size={11} strokeWidth={2.8} /> : idx + 1}
              </span>
              <div className="pt-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-[13px] font-semibold text-[var(--text)] leading-snug break-words">
                    {step.title}
                  </span>
                  {isCurrent && (
                    <span className="px-1.5 py-0.2 rounded-full text-[9px] font-semibold uppercase tracking-wide bg-blue-50 text-blue-600 border border-blue-200/70 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900/60">
                      In progress
                    </span>
                  )}
                </div>
                {step.body && (
                  <p className="mt-1 text-[12px] sm:text-[12.5px] leading-relaxed text-[var(--text-2)] whitespace-pre-line break-words">
                    {step.body}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </BlockShell>
  );
}

// ── Pros & cons ───────────────────────────────────────────────────
function ProsConsBlock({ block }) {
  const twoCols = block.pros.length > 0 && block.cons.length > 0;
  return (
    <BlockShell icon={GitCompare} title={block.title} subtitle={block.subtitle}>
      <div className={`grid gap-2.5 ${twoCols ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
        {block.pros.length > 0 && (
          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5">
            <div className="flex items-center gap-1.5 mb-2">
              <span className="w-5 h-5 rounded-md bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                <ThumbsUp size={11} />
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-700 dark:text-emerald-300">Pros</span>
            </div>
            <ul className="space-y-1.5">
              {block.pros.map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5 text-[12.5px] leading-snug text-[var(--text-2)]">
                  <Check size={12.5} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" strokeWidth={2.4} />
                  <span className="break-words">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {block.cons.length > 0 && (
          <div className="rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 p-3.5">
            <div className="flex items-center gap-1.5 mb-2">
              <span className="w-5 h-5 rounded-md bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-300 flex items-center justify-center">
                <ThumbsDown size={11} />
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-rose-700 dark:text-rose-300">Cons</span>
            </div>
            <ul className="space-y-1.5">
              {block.cons.map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5 text-[12.5px] leading-snug text-[var(--text-2)]">
                  <XCircle size={12.5} className="text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span className="break-words">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </BlockShell>
  );
}

// ── Timeline ──────────────────────────────────────────────────────
function TimelineBlock({ block }) {
  return (
    <BlockShell icon={Milestone} title={block.title} subtitle={block.subtitle}>
      <ol className="space-y-0">
        {block.items.map((item, idx) => (
          <li key={idx} className="relative pl-7 pb-3.5 last:pb-0">
            {idx < block.items.length - 1 && (
              <span className="absolute left-[5px] top-[15px] bottom-0 w-px bg-[var(--border)]" />
            )}
            <span className="absolute left-0 top-[5px] w-[11px] h-[11px] rounded-full border-2 border-blue-600 dark:border-blue-400 bg-[var(--panel)]" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {item.label && (
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-blue-50 text-blue-700 border border-blue-200/70 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60">
                    {item.label}
                  </span>
                )}
                <span className="text-[13px] font-semibold text-[var(--text)] leading-snug break-words">
                  {item.title}
                </span>
              </div>
              {item.body && (
                <p className="mt-1 text-[12px] sm:text-[12.5px] leading-relaxed text-[var(--text-2)] whitespace-pre-line break-words">
                  {item.body}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </BlockShell>
  );
}

// ── Quiz ──────────────────────────────────────────────────────────
function QuizBlock({ block }) {
  const [answers, setAnswers] = useState({});
  const answered = Object.keys(answers).length;
  const correct = block.questions.reduce((sum, question, index) => sum + (answers[index] === question.answer ? 1 : 0), 0);

  return (
    <BlockShell icon={ListChecks} title={block.title} subtitle={block.subtitle}>
      <div className="space-y-2.5">
        {block.questions.map((question, qIdx) => {
          const picked = answers[qIdx];
          const hasPicked = picked !== undefined;
          return (
            <div key={qIdx} className="rounded-xl border border-[var(--border)] bg-[var(--soft)]/50 p-3.5 min-w-0">
              <div className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 text-[10px] font-bold font-mono flex items-center justify-center shrink-0">
                  {qIdx + 1}
                </span>
                <p className="text-[13px] font-semibold text-[var(--text)] leading-snug break-words">{question.question}</p>
              </div>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {question.options.map((option, oIdx) => {
                  const isPicked = picked === oIdx;
                  const isCorrect = hasPicked && oIdx === question.answer;
                  const isWrong = isPicked && oIdx !== question.answer;
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      disabled={hasPicked}
                      onClick={() => setAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                      className={`text-left px-2.5 py-1.5 rounded-lg border text-[12px] transition-all flex items-center gap-2 min-w-0 ${
                        isCorrect
                          ? 'border-emerald-300 bg-emerald-50/70 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                          : isWrong
                            ? 'border-rose-300 bg-rose-50/70 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300'
                            : hasPicked
                              ? 'border-[var(--border)] text-[var(--text-3)] opacity-70'
                              : 'border-[var(--border)] hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 text-[var(--text-2)] cursor-pointer'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full border border-current/30 text-[9px] font-bold flex items-center justify-center shrink-0">
                        {String.fromCharCode(65 + oIdx)}
                      </span>
                      <span className="min-w-0 break-words">{option}</span>
                      {isCorrect && <CheckCircle2 size={12} className="ml-auto text-emerald-500 shrink-0" />}
                      {isWrong && <XCircle size={12} className="ml-auto text-rose-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>
              {hasPicked && question.explanation && (
                <p className="mt-2 text-[11.5px] text-[var(--text-3)] leading-snug flex items-start gap-1.5">
                  <Info size={11} className="shrink-0 mt-0.5" />
                  <span>{question.explanation}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
      {block.questions.length > 1 && answered > 0 && (
        <div className="mt-2.5 text-[11.5px] font-medium text-[var(--text-3)]">
          Score: <span className="text-[var(--text)] font-semibold">{correct}/{block.questions.length}</span>
        </div>
      )}
    </BlockShell>
  );
}

// ── Kanban board ─────────────────────────────────────────────────
function KanbanBlock({ block }) {
  const [columns, setColumns] = useState(() => block.columns.map(column => ({ title: column.title, cards: [...column.cards] })));
  const dragRef = useRef(null);
  const count = columns.length;
  const gridCls = count >= 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : count === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';

  const handleDrop = targetIndex => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    setColumns(previous => {
      const next = previous.map(column => ({ ...column, cards: [...column.cards] }));
      const [card] = next[drag.columnIndex].cards.splice(drag.cardIndex, 1);
      if (!card) return previous;
      next[targetIndex].cards.push(card);
      return next;
    });
  };

  return (
    <BlockShell icon={Layers} title={block.title} subtitle={block.subtitle}>
      <div className={`grid grid-cols-1 gap-2.5 ${gridCls}`}>
        {columns.map((column, cIdx) => (
          <div
            key={cIdx}
            onDragOver={event => event.preventDefault()}
            onDrop={() => handleDrop(cIdx)}
            className="rounded-xl border border-[var(--border)] bg-[var(--soft)]/50 p-2.5 min-w-0 transition-colors"
          >
            <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
              <span className="text-[11px] font-semibold text-[var(--text-2)] truncate">{column.title}</span>
              <span className="text-[10px] font-mono text-[var(--text-3)] px-1.5 py-0.2 rounded bg-[var(--inset)] shrink-0">{column.cards.length}</span>
            </div>
            <div className="space-y-1.5">
              {column.cards.map((card, cardIdx) => (
                <div
                  key={`${card.title}-${cardIdx}`}
                  draggable
                  onDragStart={() => { dragRef.current = { columnIndex: cIdx, cardIndex: cardIdx }; }}
                  onDragEnd={() => { dragRef.current = null; }}
                  className="rounded-lg border border-[var(--border)] bg-[var(--panel)] p-2.5 shadow-2xs min-w-0 cursor-grab active:cursor-grabbing active:opacity-70 transition-opacity"
                  title="Drag to another column"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[12px] font-medium text-[var(--text)] leading-snug break-words">{card.title}</p>
                    {card.badge && (
                      <span className="shrink-0 px-1.5 py-0.2 rounded-md text-[9px] font-semibold uppercase tracking-wide bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                        {card.badge}
                      </span>
                    )}
                  </div>
                  {card.body && (
                    <p className="mt-1 text-[11px] text-[var(--text-3)] leading-snug line-clamp-3 break-words">{card.body}</p>
                  )}
                </div>
              ))}
              {!column.cards.length && (
                <p className="text-[11px] text-[var(--text-4)] px-1 py-3 text-center border border-dashed border-[var(--border)] rounded-lg">
                  Drop a card here
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[10px] text-[var(--text-4)]">Drag cards between columns</p>
    </BlockShell>
  );
}

// ── Code diff ────────────────────────────────────────────────────
function diffParts(before, after) {
  const a = String(before).split('\n');
  const b = String(after).split('\n');
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { out.push({ type: 'same', line: a[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: 'del', line: a[i] }); i++; }
    else { out.push({ type: 'add', line: b[j] }); j++; }
  }
  while (i < a.length) out.push({ type: 'del', line: a[i++] });
  while (j < b.length) out.push({ type: 'add', line: b[j++] });
  return out;
}

function DiffBlock({ block }) {
  const parts = diffParts(block.before, block.after);
  const added = parts.filter(part => part.type === 'add').length;
  const removed = parts.filter(part => part.type === 'del').length;

  return (
    <BlockShell icon={GitCompare} title={block.title} subtitle={block.subtitle}>
      <div className="rounded-xl border border-[var(--border)] overflow-hidden bg-[var(--code-bg)]">
        <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--code-header)] border-b border-[var(--border)] text-[10.5px] font-mono">
          <span className="text-[var(--text-3)] uppercase tracking-wide">{block.language || 'diff'}</span>
          <span className="font-semibold">
            <span className="text-emerald-600 dark:text-emerald-400">+{added}</span>
            <span className="mx-1 text-[var(--text-4)]">/</span>
            <span className="text-rose-500 dark:text-rose-400">−{removed}</span>
          </span>
        </div>
        <div className="max-h-72 overflow-y-auto font-mono text-[11.5px] leading-relaxed">
          {parts.map((part, index) => (
            <div
              key={index}
              className={`px-3 whitespace-pre-wrap break-words ${
                part.type === 'add'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : part.type === 'del'
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300'
                    : 'text-[var(--text-3)]'
              }`}
            >
              <span className="select-none inline-block w-3 opacity-70">{part.type === 'add' ? '+' : part.type === 'del' ? '-' : ' '}</span>
              {part.line || ' '}
            </div>
          ))}
        </div>
      </div>
    </BlockShell>
  );
}

// ── Heatmap ──────────────────────────────────────────────────────
const HEAT_STEPS = [
  'bg-blue-100 dark:bg-blue-950/50',
  'bg-blue-200 dark:bg-blue-900/60',
  'bg-blue-400 dark:bg-blue-700',
  'bg-blue-600 dark:bg-blue-500'
];

function HeatmapBlock({ block }) {
  const range = block.max - block.min || 1;
  const unit = block.unit ? ` ${block.unit}` : '';
  const cellClass = value => {
    if (value === null || value === undefined) return 'bg-[var(--inset)]';
    const ratio = (value - block.min) / range;
    if (ratio < 0.25) return HEAT_STEPS[0];
    if (ratio < 0.5) return HEAT_STEPS[1];
    if (ratio < 0.75) return HEAT_STEPS[2];
    return HEAT_STEPS[3];
  };

  return (
    <BlockShell icon={Table2} title={block.title} subtitle={block.subtitle}>
      <div className="overflow-x-auto">
        <div
          className="grid items-center gap-0.5 min-w-[280px]"
          style={{ gridTemplateColumns: `minmax(56px, auto) repeat(${block.cols.length}, minmax(20px, 1fr))` }}
        >
          <div />
          {block.cols.map((col, colIdx) => (
            <div key={colIdx} className="text-[9.5px] text-[var(--text-3)] text-center pb-1 truncate" title={col}>
              {col}
            </div>
          ))}
          {block.rows.map((row, rowIdx) => (
            <React.Fragment key={rowIdx}>
              <div className="text-[10.5px] text-[var(--text-3)] pr-2 py-0.5 truncate" title={row}>
                {row}
              </div>
              {block.cols.map((col, colIdx) => {
                const value = block.values[rowIdx]?.[colIdx];
                return (
                  <div
                    key={colIdx}
                    title={`${row} · ${col}: ${value === null || value === undefined ? 'no data' : `${formatNumber(value)}${unit}`}`}
                    className={`h-5 rounded-[3px] ${cellClass(value)}`}
                  />
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[9.5px] text-[var(--text-4)]">
        <span>{formatNumber(block.min)}{unit}</span>
        {HEAT_STEPS.map((cls, index) => <span key={index} className={`w-3.5 h-3 rounded-[2px] ${cls}`} />)}
        <span>{formatNumber(block.max)}{unit}</span>
      </div>
    </BlockShell>
  );
}

// ── Mind map ─────────────────────────────────────────────────────
function MindBranch({ branch, depth }) {
  return (
    <li className="relative pl-4">
      {depth > 0 && <span className="absolute left-0 top-[14px] w-2.5 h-px bg-[var(--border-strong)]" />}
      <div className="py-0.5 min-w-0">
        <span className={`inline-block max-w-full rounded-md px-2 py-0.5 text-[12px] leading-snug break-words ${
          depth === 0
            ? 'bg-blue-600 text-white font-semibold shadow-2xs'
            : depth === 1
              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-900/50 font-medium'
              : 'text-[var(--text-2)]'
        }`}>
          {branch.label}
        </span>
      </div>
      {branch.children.length > 0 && (
        <ul className="ml-2 border-l border-[var(--border)] pl-1">
          {branch.children.map((child, index) => <MindBranch key={index} branch={child} depth={depth + 1} />)}
        </ul>
      )}
    </li>
  );
}

function MindmapBlock({ block }) {
  return (
    <BlockShell icon={GitCompare} title={block.title} subtitle={block.subtitle}>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--soft)]/40 p-3 overflow-x-auto">
        <ul className="space-y-1.5 min-w-0">
          {block.roots.map((root, index) => <MindBranch key={index} branch={root} depth={0} />)}
        </ul>
      </div>
    </BlockShell>
  );
}

// ── Flashcards ───────────────────────────────────────────────────
function FlashcardsBlock({ block }) {
  const [flipped, setFlipped] = useState({});
  const revealed = Object.values(flipped).filter(Boolean).length;

  return (
    <BlockShell icon={BookOpen} title={block.title} subtitle={block.subtitle}>
      <div className="grid gap-2 sm:grid-cols-2">
        {block.cards.map((card, index) => {
          const isFlipped = Boolean(flipped[index]);
          return (
            <button
              key={index}
              type="button"
              onClick={() => setFlipped(prev => ({ ...prev, [index]: !prev[index] }))}
              className={`text-left rounded-xl border p-3.5 min-h-[92px] flex flex-col gap-2 transition-all cursor-pointer active:scale-[0.99] ${
                isFlipped
                  ? 'border-blue-300/70 bg-blue-50/50 dark:border-blue-900/60 dark:bg-blue-950/20'
                  : 'border-[var(--border)] bg-[var(--soft)]/50 hover:border-blue-400'
              }`}
            >
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[var(--text-4)]">
                Card {index + 1} · {isFlipped ? 'Answer' : 'Tap to reveal'}
              </span>
              <span className={`text-[12.5px] leading-snug break-words ${isFlipped ? 'text-[var(--text-2)]' : 'text-[var(--text)] font-medium'}`}>
                {isFlipped ? card.back : card.front}
              </span>
            </button>
          );
        })}
      </div>
      {block.cards.length > 1 && (
        <div className="mt-2 text-[11px] text-[var(--text-3)]">Revealed {revealed} of {block.cards.length}</div>
      )}
    </BlockShell>
  );
}

// ── Task list (persists per block in localStorage) ───────────────
function tasksStorageKey(block) {
  const seed = `${block.title}|${block.items.map(item => item.title).join('|')}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return `dvx_tasks_${Math.abs(hash)}`;
}

function TasksBlock({ block }) {
  const storageKey = tasksStorageKey(block);
  const [done, setDone] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (Array.isArray(saved) && saved.length === block.items.length) return saved.map(Boolean);
    } catch { /* ignore */ }
    return block.items.map(item => item.done);
  });

  const toggle = index => setDone(prev => {
    const next = prev.map((value, i) => (i === index ? !value : value));
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });

  const completed = done.filter(Boolean).length;
  const percent = block.items.length ? Math.round((completed / block.items.length) * 100) : 0;

  return (
    <BlockShell icon={ListChecks} title={block.title} subtitle={block.subtitle}>
      <div className="flex items-center gap-2.5 mb-2.5">
        <div className="h-1.5 flex-1 rounded-full bg-[var(--inset)] overflow-hidden">
          <div className="h-full rounded-full bg-blue-500 transition-all duration-500" style={{ width: `${percent}%` }} />
        </div>
        <span className="text-[10.5px] font-medium text-[var(--text-3)] tabular-nums shrink-0">{completed}/{block.items.length}</span>
      </div>
      <ul className="space-y-1.5">
        {block.items.map((item, index) => (
          <li key={index}>
            <button
              type="button"
              onClick={() => toggle(index)}
              className="w-full text-left flex items-start gap-2 px-2.5 py-2 rounded-lg border border-[var(--border)] hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-all cursor-pointer group"
            >
              <span className={`mt-[1px] w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                done[index] ? 'bg-blue-600 border-blue-600 text-white' : 'border-[var(--border-strong)] text-transparent group-hover:border-blue-400'
              }`}>
                <Check size={10} strokeWidth={3} />
              </span>
              <span className={`text-[12.5px] leading-snug break-words ${done[index] ? 'text-[var(--text-3)] line-through' : 'text-[var(--text-2)]'}`}>
                {item.title}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </BlockShell>
  );
}

// ── Poll ─────────────────────────────────────────────────────────
function PollBlock({ block }) {
  const [voted, setVoted] = useState(null);
  const baseVotes = block.options.map(option => option.votes || 0);
  const totalVotes = baseVotes.reduce((sum, value) => sum + value, 0) + (voted !== null ? 1 : 0);
  const counts = baseVotes.map((value, index) => value + (voted === index ? 1 : 0));

  return (
    <BlockShell icon={BarChart3} title={block.title} subtitle={block.subtitle}>
      {block.question && (
        <p className="text-[12.5px] font-medium text-[var(--text)] mb-2 break-words">{block.question}</p>
      )}
      <div className="space-y-1.5">
        {block.options.map((option, index) => {
          const percent = totalVotes ? Math.round((counts[index] / totalVotes) * 100) : 0;
          const isVoted = voted === index;
          return (
            <button
              key={index}
              type="button"
              disabled={voted !== null}
              onClick={() => setVoted(index)}
              className={`relative w-full text-left px-3 py-2 rounded-lg border overflow-hidden transition-all ${
                isVoted
                  ? 'border-blue-500 ring-1 ring-blue-500/20'
                  : 'border-[var(--border)]'
              } ${voted === null ? 'cursor-pointer hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-blue-950/20' : ''}`}
            >
              {voted !== null && (
                <span
                  className="absolute inset-y-0 left-0 bg-blue-500/10 dark:bg-blue-400/10 transition-all duration-500"
                  style={{ width: `${percent}%` }}
                />
              )}
              <span className="relative flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--text-2)] break-words">{option.label}</span>
                {voted !== null && (
                  <span className="text-[10.5px] font-mono text-[var(--text-3)] shrink-0">{percent}%</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[10.5px] text-[var(--text-4)]">
        {voted !== null ? `Your pick is highlighted · ${totalVotes} ${totalVotes === 1 ? 'vote' : 'votes'}` : 'Pick one option'}
      </p>
    </BlockShell>
  );
}

// ── Sortable table ──────────────────────────────────────────────
function TableBlock({ block }) {
  const [sort, setSort] = useState({ index: -1, direction: 1 });
  const rows = sort.index < 0 ? block.rows : [...block.rows].sort((a, b) => {
    const left = a[sort.index] || '';
    const right = b[sort.index] || '';
    const leftNum = Number(String(left).replace(/[^0-9.-]/g, ''));
    const rightNum = Number(String(right).replace(/[^0-9.-]/g, ''));
    if (String(left).trim() && String(right).trim() && Number.isFinite(leftNum) && Number.isFinite(rightNum)) {
      return (leftNum - rightNum) * sort.direction;
    }
    return left.localeCompare(right) * sort.direction;
  });
  const toggle = index => setSort(previous => (
    previous.index === index ? { index, direction: -previous.direction } : { index, direction: 1 }
  ));

  return (
    <BlockShell icon={Table2} title={block.title} subtitle={block.subtitle}>
      <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
        <table className="w-full text-[12px] border-collapse">
          <thead className="bg-[var(--soft)]">
            <tr>
              {block.headers.map((header, index) => (
                <th key={index} className="text-left border-b border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => toggle(index)}
                    className="w-full px-3 py-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-3)] hover:text-[var(--text)] transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap"
                  >
                    {header}
                    <span className="text-[9px] opacity-70">
                      {sort.index === index ? (sort.direction === 1 ? '↑' : '↓') : '↕'}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="hover:bg-[var(--soft)]/60 transition-colors">
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className="px-3 py-2 text-[var(--text-2)] align-top break-words">
                    {cell || '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </BlockShell>
  );
}

// ── Radar chart ────────────────────────────────────────────────
function RadarBlock({ block }) {
  const width = 280;
  const height = 240;
  const cx = width / 2;
  const cy = height / 2 + 6;
  const radius = 86;
  const count = block.axes.length;
  const angle = index => (Math.PI * 2 * index) / count - Math.PI / 2;
  const point = (index, ratio) => [
    cx + Math.cos(angle(index)) * radius * ratio,
    cy + Math.sin(angle(index)) * radius * ratio
  ];

  return (
    <BlockShell icon={Activity} title={block.title} subtitle={block.subtitle}>
      <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-5">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-[260px] h-[220px] shrink-0" role="img" aria-label={block.title || 'Radar chart'}>
          {[0.25, 0.5, 0.75, 1].map((ring, ringIndex) => (
            <polygon
              key={ringIndex}
              points={block.axes.map((_, index) => point(index, ring).join(',')).join(' ')}
              fill="none"
              stroke="var(--border)"
              strokeWidth="1"
            />
          ))}
          {block.axes.map((_, index) => {
            const [x, y] = point(index, 1);
            return <line key={index} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" strokeWidth="1" />;
          })}
          {block.series.map((entry, seriesIndex) => {
            const color = entry.color || PALETTE[seriesIndex % PALETTE.length];
            const points = entry.values.map((value, index) => point(index, Math.max(0, Math.min(1, value / block.max))));
            return (
              <g key={seriesIndex}>
                <polygon
                  points={points.map(([x, y]) => `${x},${y}`).join(' ')}
                  fill={color}
                  fillOpacity="0.16"
                  stroke={color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {points.map(([x, y], pointIndex) => (
                  <circle key={pointIndex} cx={x} cy={y} r="2.6" fill="var(--panel)" stroke={color} strokeWidth="1.6" />
                ))}
              </g>
            );
          })}
          {block.axes.map((axis, index) => {
            const [x, y] = point(index, 1.2);
            return (
              <text key={index} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fill="var(--text-3)" fontSize="9">
                {axis}
              </text>
            );
          })}
        </svg>
        <div className="space-y-1.5 min-w-0">
          {block.series.map((entry, index) => (
            <div key={index} className="flex items-center gap-2 text-[11.5px] min-w-0">
              <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ background: entry.color || PALETTE[index % PALETTE.length] }} />
              <span className="text-[var(--text-2)] truncate">{entry.label}</span>
            </div>
          ))}
        </div>
      </div>
    </BlockShell>
  );
}

// ── Flowchart ───────────────────────────────────────────────────
const FLOW_STROKES = { start: '#10b981', end: '#3b82f6', decision: '#f59e0b', step: 'var(--border-strong)', process: 'var(--border-strong)' };

function flowLayout(nodes, edges) {
  const ids = nodes.map(node => node.id);
  const outgoing = new Map(ids.map(id => [id, []]));
  const incoming = new Map(ids.map(id => [id, []]));
  for (const edge of edges) {
    if (!outgoing.has(edge.from) || !incoming.has(edge.to)) continue;
    outgoing.get(edge.from).push(edge.to);
    incoming.get(edge.to).push(edge.from);
  }
  const level = new Map();
  const roots = ids.filter(id => incoming.get(id).length === 0);
  const queue = (roots.length ? roots : [ids[0]]).map(id => [id, 0]);
  while (queue.length) {
    const [id, depth] = queue.shift();
    if (level.has(id)) continue;
    level.set(id, depth);
    for (const next of outgoing.get(id)) queue.push([next, depth + 1]);
  }
  let fallback = Math.max(0, ...level.values()) + 1;
  for (const id of ids) if (!level.has(id)) level.set(id, fallback++);
  const levels = [];
  for (const id of ids) {
    const depth = level.get(id);
    (levels[depth] ||= []).push(id);
  }
  return levels.filter(Boolean);
}

function FlowchartBlock({ block }) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const markerId = `flow-arrow-${rawId}`;
  const boxW = 148;
  const boxH = 42;
  const gapX = 18;
  const gapY = 50;
  const pad = 10;
  const levels = flowLayout(block.nodes, block.edges);
  const maxCount = Math.max(...levels.map(level => level.length), 1);
  const width = Math.max(maxCount * (boxW + gapX) - gapX + pad * 2, 220);
  const height = levels.length * (boxH + gapY) - gapY + pad * 2;
  const positions = new Map();
  levels.forEach((level, row) => {
    const rowWidth = level.length * (boxW + gapX) - gapX;
    const startX = (width - rowWidth) / 2;
    level.forEach((id, column) => {
      positions.set(id, { x: startX + column * (boxW + gapX), y: pad + row * (boxH + gapY) });
    });
  });

  return (
    <BlockShell icon={GitCompare} title={block.title} subtitle={block.subtitle}>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--soft)]/40 p-2 overflow-x-auto">
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="max-w-full h-auto" role="img" aria-label={block.title || 'Flowchart'}>
          <defs>
            <marker id={markerId} markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 Z" fill="var(--text-4)" />
            </marker>
          </defs>

          {block.edges.map((edge, index) => {
            const from = positions.get(edge.from);
            const to = positions.get(edge.to);
            if (!from || !to) return null;
            const x1 = from.x + boxW / 2;
            const y1 = from.y + boxH;
            const x2 = to.x + boxW / 2;
            const y2 = to.y;
            const path = y2 > y1 + 4
              ? `M ${x1} ${y1} C ${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`
              : `M ${x1} ${y1} C ${Math.max(x1, x2) + 46} ${y1}, ${Math.max(x1, x2) + 46} ${y2}, ${x2} ${y2}`;
            return <path key={index} d={path} fill="none" stroke="var(--border-strong)" strokeWidth="1.4" markerEnd={`url(#${markerId})`} />;
          })}

          {block.nodes.map(node => {
            const position = positions.get(node.id);
            if (!position) return null;
            const stroke = FLOW_STROKES[node.kind] || FLOW_STROKES.step;
            const label = node.label.length > 20 ? `${node.label.slice(0, 19)}…` : node.label;
            return (
              <g key={node.id}>
                <rect x={position.x} y={position.y} width={boxW} height={boxH} rx="9" fill="var(--panel)" stroke={stroke} strokeWidth="1.4" />
                <circle cx={position.x + 12} cy={position.y + boxH / 2} r="3" fill={stroke} />
                <text x={position.x + boxW / 2 + 5} y={position.y + boxH / 2} textAnchor="middle" dominantBaseline="middle" fill="var(--text)" fontSize="10.5">
                  {label}
                </text>
                <title>{node.label}</title>
              </g>
            );
          })}
        </svg>
      </div>
    </BlockShell>
  );
}

// ── Dispatcher ────────────────────────────────────────────────────
function DvxBlockRenderer({ block }) {
  if (!block || !block.type) return null;
  switch (block.type) {
    case 'cards': return <CardsBlock block={block} />;
    case 'stats': return <StatsBlock block={block} />;
    case 'compare': return <CompareBlock block={block} />;
    case 'bars': return <BarsBlock block={block} />;
    case 'columns': return <ColumnsBlock block={block} />;
    case 'donut': return <DonutBlock block={block} />;
    case 'line': return <LineBlock block={block} />;
    case 'steps': return <StepsBlock block={block} />;
    case 'proscons': return <ProsConsBlock block={block} />;
    case 'timeline': return <TimelineBlock block={block} />;
    case 'quiz': return <QuizBlock block={block} />;
    case 'kanban': return <KanbanBlock block={block} />;
    case 'diff': return <DiffBlock block={block} />;
    case 'heatmap': return <HeatmapBlock block={block} />;
    case 'mindmap': return <MindmapBlock block={block} />;
    case 'flashcards': return <FlashcardsBlock block={block} />;
    case 'tasks': return <TasksBlock block={block} />;
    case 'poll': return <PollBlock block={block} />;
    case 'table': return <TableBlock block={block} />;
    case 'radar': return <RadarBlock block={block} />;
    case 'flowchart': return <FlowchartBlock block={block} />;
    default: return null;
  }
}

export default memo(DvxBlockRenderer);
