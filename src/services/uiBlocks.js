import {normalizeSheet,sheetText} from './formats.js';
/**
 * Devnexes AI — Dynamic Answer Blocks ("dvx")
 * ------------------------------------------------------------------
 * Models can enrich an answer with structured, grounded visual blocks
 * inside a ```dvx fenced code block containing strict JSON:
 *
 *   ```dvx
 *   {"type":"stats","title":"Quick numbers","items":[{"label":"Budget","value":"$1,450"}]}
 *   ```
 *
 * Everything is parsed defensively: unknown types, malformed JSON, missing
 * fields and oversized payloads are rejected or clamped so a bad block can
 * never break the chat or inject markup (React escapes all text).
 *
 * Supported types: cards, stats, compare, bars, columns, donut, line,
 *                  steps, proscons, timeline.
 */

export const DVX_TYPES = [
  'cards',
  'stats',
  'compare',
  'bars',
  'columns',
  'donut',
  'line',
  'steps',
  'proscons',
  'timeline',
  'quiz',
  'kanban',
  'diff',
  'heatmap',
  'mindmap',
  'flashcards',
  'tasks',
  'poll',
  'table',
  'radar',
  'flowchart'
];

const TYPE_ALIASES = {
  card: 'cards',
  grid: 'cards',
  stat: 'stats',
  kpi: 'stats',
  kpis: 'stats',
  metrics: 'stats',
  comparison: 'compare',
  versus: 'compare',
  vs: 'compare',
  bar: 'bars',
  barchart: 'bars',
  ranking: 'bars',
  column: 'columns',
  columnchart: 'columns',
  pie: 'donut',
  doughnut: 'donut',
  area: 'line',
  chart: 'line',  howto: 'steps',
  process: 'steps',
  stepper: 'steps',
  'pros-cons': 'proscons',
  'pros/cons': 'proscons',
  prosandcons: 'proscons',
  roadmap: 'timeline',
  milestones: 'timeline',
  quiz: 'quiz',
  q: 'quiz',
  trivia: 'quiz',
  mcq: 'quiz',
  questions: 'quiz',
  kanban: 'kanban',
  board: 'kanban',
  diff: 'diff',
  patch: 'diff',
  changes: 'diff',
  heatmap: 'heatmap',
  heat: 'heatmap',
  matrix: 'heatmap',
  mindmap: 'mindmap',
  'mind-map': 'mindmap',
  tree: 'mindmap',
  outline: 'mindmap',
  flashcards: 'flashcards',
  'flash-cards': 'flashcards',
  flash: 'flashcards',
  study: 'flashcards',
  tasks: 'tasks',
  todo: 'tasks',
  checklist: 'tasks',
  reminders: 'tasks',
  poll: 'poll',
  vote: 'poll',
  survey: 'poll',
  table: 'table',
  datatable: 'table',
  'data-table': 'table',
  'data-grid': 'table',
  radar: 'radar',
  spider: 'radar',
  flowchart: 'flowchart',
  'flow-chart': 'flowchart',
  flow: 'flowchart',
  diagram: 'flowchart'
};

const TONES = new Set(['blue', 'sky', 'emerald', 'amber', 'rose', 'violet', 'slate']);

// ── Tiny defensive normalizers ───────────────────────────────────
function str(value, max = 200) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' && Number.isFinite(value)) return String(value).slice(0, max);
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

function blockStr(value, max = 400) {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(item => str(item, max)).filter(Boolean).join('\n').slice(0, max);
  return str(value, max);
}

function list(value, maxItems = 6, maxLen = 140) {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => (typeof item === 'object' && item !== null ? str(item.text || item.label || item.title || '', maxLen) : str(item, maxLen)))
    .filter(Boolean)
    .slice(0, maxItems);
}

function num(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[,\s]/g, '').replace(/^[$€£₹]/, '').replace(/%$/, '');
  if (!cleaned || !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function clampPct(value) {
  const n = num(value);
  if (n === null) return null;
  return Math.max(0, Math.min(100, n));
}

function tone(value) {
  const t = str(value, 16).toLowerCase();
  return TONES.has(t) ? t : '';
}

function tryParseJson(text) {
  const raw = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!raw) return null;
  const candidates = [raw];
  const first = raw.indexOf('{');
  const last = raw.lastIndexOf('}');
  if (first !== -1 && last > first) candidates.push(raw.slice(first, last + 1));
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch { /* try repaired */ }
    try {
      const repaired = candidate.replace(/,\s*([}\]])/g, '$1');
      const parsed = JSON.parse(repaired);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch { /* next candidate */ }
  }
  return null;
}

function normalizeType(rawType) {
  const key = String(rawType || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (!key) return '';
  if (TYPE_ALIASES[key]) return TYPE_ALIASES[key];
  const squeezed = key.replace(/-/g, '');
  if (TYPE_ALIASES[squeezed]) return TYPE_ALIASES[squeezed];
  return DVX_TYPES.includes(key) ? key : '';
}

// ── Per-type normalizers ─────────────────────────────────────────
function normCards(raw) {
  const items = (Array.isArray(raw.items) ? raw.items : [])
    .map(item => {
      if (typeof item === 'string') return { title: str(item, 120) };
      if (!item || typeof item !== 'object') return null;
      const entry = {
        icon: str(item.icon, 24).toLowerCase(),
        title: str(item.title || item.name || item.label, 110),
        body: blockStr(item.body || item.text || item.description, 360),
        meta: str(item.meta || item.note, 90),
        badge: str(item.badge || item.tag, 28),
        tone: tone(item.tone)
      };
      return entry.title || entry.body ? entry : null;
    })
    .filter(Boolean)
    .slice(0, 8);
  if (!items.length) return null;
  return {
    type: 'cards',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    columns: Math.max(1, Math.min(3, Math.round(num(raw.columns) || (items.length === 4 ? 2 : items.length >= 3 ? 3 : 2)))),
    items
  };
}

function normStats(raw) {
  const items = (Array.isArray(raw.items) ? raw.items : [])
    .map(item => {
      if (!item || typeof item !== 'object') return null;
      const entry = {
        label: str(item.label || item.name || item.title, 60),
        value: str(item.value ?? item.amount ?? item.figure, 40),
        hint: str(item.hint || item.note || item.detail, 110),
        delta: str(item.delta || item.change, 24),
        trend: ['up', 'down', 'flat'].includes(String(item.trend || '').toLowerCase())
          ? String(item.trend).toLowerCase()
          : (str(item.delta || '', 4).startsWith('-') ? 'down' : str(item.delta || '', 4).startsWith('+') ? 'up' : ''),
        tone: tone(item.tone)
      };
      return entry.value || entry.label ? entry : null;
    })
    .filter(Boolean)
    .slice(0, 6);
  if (!items.length) return null;
  return {
    type: 'stats',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    items
  };
}

function normCompare(raw) {
  const options = (Array.isArray(raw.options) ? raw.options : Array.isArray(raw.items) ? raw.items : [])
    .map(option => {
      if (!option || typeof option !== 'object') return null;
      const name = str(option.name || option.title || option.label, 60);
      if (!name) return null;
      const rawScores = option.scores || option.metrics || option.values || option.stats;
      const scores = (Array.isArray(rawScores) ? rawScores : [])
        .map(metric => {
          if (!metric || typeof metric !== 'object') return null;
          const label = str(metric.label || metric.name || metric.title, 48);
          const value = clampPct(metric.value ?? metric.score ?? metric.amount ?? metric.percent);
          const display = str(metric.display ?? metric.text ?? metric.note ?? metric.description, 40) || (value !== null ? String(value) : '');
          if (!label || (value === null && !display)) return null;
          return { label, value, display };
        })
        .filter(Boolean)
        .slice(0, 6);
      const entry = {
        name,
        tagline: str(option.tagline || option.summary || option.description, 160),
        badge: str(option.badge || option.tag, 28),
        highlight: Boolean(option.highlight || option.best || option.recommended),
        tone: tone(option.tone),
        scores,
        pros: list(option.pros, 5, 140),
        cons: list(option.cons, 5, 140)
      };
      return entry;
    })
    .filter(Boolean)
    .slice(0, 4);
  if (!options.length) return null;

  // Collect metric labels in first-seen order for cross-option bars.
  const metricLabels = [];
  for (const option of options) {
    for (const score of option.scores) {
      if (!metricLabels.includes(score.label)) metricLabels.push(score.label);
    }
  }
  const metrics = metricLabels.slice(0, 5).map(label => ({
    label,
    entries: options
      .map((option, index) => {
        const score = option.scores.find(s => s.label === label);
        return score ? { optionIndex: index, optionName: option.name, value: score.value, display: score.display } : null;
      })
      .filter(Boolean)
  })).filter(metric => metric.entries.length > 0);

  return {
    type: 'compare',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    verdict: blockStr(raw.verdict || raw.bottomLine || raw.bottom_line, 300),
    options,
    metrics
  };
}

function normSeries(raw) {
  const source = raw.data || raw.items || raw.bars || raw.columns || raw.points || raw.values;
  const data = (Array.isArray(source) ? source : [])
    .map(item => {
      if (!item || typeof item !== 'object') return null;
      const label = str(item.label || item.name || item.title || item.category, 48);
      const value = num(item.value ?? item.amount ?? item.score ?? item.count);
      if (!label || value === null) return null;
      return {
        label,
        value,
        display: str(item.display ?? item.text, 40),
        color: /^#[0-9a-f]{6}$/i.test(String(item.color || '')) ? String(item.color) : ''
      };
    })
    .filter(Boolean)
    .slice(0, 10);
  if (!data.length) return null;
  return {
    base: {
      title: str(raw.title, 90),
      subtitle: str(raw.subtitle || raw.description, 180),
      unit: str(raw.unit, 12),
      note: str(raw.note, 120),
      data
    },
    max: num(raw.max)
  };
}

function normDonut(raw) {
  const source = raw.items || raw.data || raw.segments || raw.values;
  const items = (Array.isArray(source) ? source : [])
    .map(item => {
      if (!item || typeof item !== 'object') return null;
      const label = str(item.label || item.name || item.title, 48);
      const value = num(item.value ?? item.amount ?? item.count);
      if (!label || value === null || value <= 0) return null;
      return {
        label,
        value,
        display: str(item.display ?? item.text, 40),
        color: /^#[0-9a-f]{6}$/i.test(String(item.color || '')) ? String(item.color) : ''
      };
    })
    .filter(Boolean)
    .slice(0, 8);
  if (!items.length) return null;
  return {
    type: 'donut',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    unit: str(raw.unit, 12),
    items
  };
}

function normLine(raw) {
  const source = raw.points || raw.data || raw.items || raw.series;
  const points = (Array.isArray(source) ? source : [])
    .map(item => {
      if (!item || typeof item !== 'object') return null;
      const label = str(item.label || item.name || item.x || item.title, 36);
      const value = num(item.value ?? item.y ?? item.amount);
      if (!label || value === null) return null;
      return { label, value, display: str(item.display ?? item.text, 40) };
    })
    .filter(Boolean)
    .slice(0, 12);
  if (points.length < 2) return null;
  return {
    type: 'line',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    unit: str(raw.unit, 12),
    note: str(raw.note, 120),
    points
  };
}

function normSteps(raw) {
  const source = raw.steps || raw.items || raw.stages;
  const steps = (Array.isArray(source) ? source : [])
    .map(item => {
      if (typeof item === 'string') return { title: str(item, 120), body: '', status: '' };
      if (!item || typeof item !== 'object') return null;
      const title = str(item.title || item.name || item.label || item.step, 110);
      if (!title) return null;
      const statusRaw = String(item.status || '').toLowerCase();
      return {
        title,
        body: blockStr(item.body || item.text || item.description, 320),
        status: ['done', 'current', 'todo'].includes(statusRaw) ? statusRaw : ''
      };
    })
    .filter(Boolean)
    .slice(0, 8);
  if (!steps.length) return null;
  return {
    type: 'steps',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    steps
  };
}

function normProsCons(raw) {
  const pros = list(raw.pros || raw.advantages || raw.plus, 8, 150);
  const cons = list(raw.cons || raw.disadvantages || raw.minus, 8, 150);
  if (!pros.length && !cons.length) return null;
  return {
    type: 'proscons',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.subject || raw.description, 180),
    pros,
    cons
  };
}

function normTimeline(raw) {
  const source = raw.items || raw.events || raw.steps || raw.milestones;
  const items = (Array.isArray(source) ? source : [])
    .map(item => {
      if (!item || typeof item !== 'object') return null;
      const title = str(item.title || item.name || item.event, 110);
      if (!title) return null;
      return {
        label: str(item.date || item.label || item.time || item.year || item.when, 36),
        title,
        body: blockStr(item.body || item.text || item.description, 320)
      };
    })
    .filter(Boolean)
    .slice(0, 8);
  if (!items.length) return null;
  return {
    type: 'timeline',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    items
  };
}

function plain(value = '') {
  return String(value || '').replace(/`+/g, '').replace(/\*\*([^*]+)\*\*/g, '$1').trim();
}

function normQuiz(raw) {
  const source = raw.questions || raw.items || raw.quiz;
  const questions = (Array.isArray(source) ? source : [])
    .map(entry => {
      if (!entry || typeof entry !== 'object') return null;
      const question = plain(str(entry.question || entry.title || entry.text, 240));
      const options = (Array.isArray(entry.options) ? entry.options : [])
        .map(option => plain(str(typeof option === 'string' ? option : option?.text || option?.label, 160)))
        .filter(Boolean)
        .slice(0, 5);
      if (!question || options.length < 2) return null;
      let answer = entry.answer ?? entry.correct ?? entry.correctIndex ?? entry.correct_index;
      if (typeof answer === 'string') {
        const idx = options.findIndex(option => option.toLowerCase() === answer.toLowerCase());
        answer = idx>=0?idx:/^[A-E]$/i.test(answer)?answer.toUpperCase().charCodeAt(0)-65:/^\d$/.test(answer)?Number(answer):-1;
      }
      if(!Number.isInteger(answer)||answer<0||answer>=options.length||new Set(options.map(o=>o.toLowerCase())).size!==options.length)return null;
      return {
        question,
        options,
        answer,
        explanation: plain(blockStr(entry.explanation || entry.why || entry.reason, 300))
      };
    })
    .filter(Boolean)
    .slice(0, 50);
  if (!questions.length) return null;
  return {
    type: 'quiz',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    questions
  };
}

function normKanban(raw) {
  const source = raw.columns || raw.lists || raw.board;
  const columns = (Array.isArray(source) ? source : [])
    .map(column => {
      if (!column || typeof column !== 'object') return null;
      const title = str(column.title || column.name || column.label, 60);
      if (!title) return null;
      const cards = (Array.isArray(column.cards) ? column.cards : Array.isArray(column.items) ? column.items : [])
        .map(card => {
          if (typeof card === 'string') return { title: str(card, 120), body: '', badge: '' };
          if (!card || typeof card !== 'object') return null;
          return {
            title: str(card.title || card.name, 120),
            body: blockStr(card.body || card.text || card.description, 220),
            badge: str(card.badge || card.tag, 24)
          };
        })
        .filter(card => card && card.title)
        .slice(0, 8);
      return { title, cards, tone: tone(column.tone) };
    })
    .filter(Boolean)
    .slice(0, 5);
  if (!columns.length) return null;
  return {
    type: 'kanban',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    columns
  };
}

function codeStr(value, max = 6000) {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').slice(0, max);
}

function normDiff(raw) {
  const before = codeStr(raw.before ?? raw.old ?? raw.from ?? raw.original);
  const after = codeStr(raw.after ?? raw.new ?? raw.to ?? raw.updated);
  if (!before && !after) return null;
  return {
    type: 'diff',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    language: str(raw.language, 20),
    before,
    after
  };
}

function normHeatmap(raw) {
  const rows = (Array.isArray(raw.rows) ? raw.rows : []).map(row => str(row, 24)).filter(Boolean).slice(0, 12);
  const rawCols = raw.cols || raw.columns;
  const cols = (Array.isArray(rawCols) ? rawCols : []).map(col => str(col, 24)).filter(Boolean).slice(0, 12);
  if (!rows.length || !cols.length) return null;

  let matrix = Array.isArray(raw.values) ? raw.values : null;
  if (!matrix) {
    matrix = rows.map(() => cols.map(() => null));
    for (const point of (Array.isArray(raw.data) ? raw.data : [])) {
      if (!point || typeof point !== 'object') continue;
      const rowIdx = typeof point.row === 'number' ? point.row : rows.indexOf(str(point.row, 24));
      const colIdx = typeof point.col === 'number' ? point.col : cols.indexOf(str(point.col, 24));
      const value = num(point.value);
      if (rowIdx >= 0 && rowIdx < rows.length && colIdx >= 0 && colIdx < cols.length && value !== null) {
        matrix[rowIdx][colIdx] = value;
      }
    }
  }

  const values = matrix.slice(0, rows.length).map(row => (Array.isArray(row) ? row : []).slice(0, cols.length).map(cell => num(cell)));
  const flat = values.flat().filter(value => value !== null);
  if (!flat.length) return null;
  return {
    type: 'heatmap',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    unit: str(raw.unit, 12),
    rows,
    cols,
    values,
    min: Math.min(...flat),
    max: Math.max(...flat)
  };
}

function normMindmap(raw) {
  const normalizeBranch = (branch, depth) => {
    if (typeof branch === 'string') return { label: str(branch, 90), children: [] };
    if (!branch || typeof branch !== 'object') return null;
    const label = str(branch.label || branch.title || branch.name || branch.text, 90);
    if (!label) return null;
    const children = depth >= 4
      ? []
      : (Array.isArray(branch.children) ? branch.children : [])
        .map(child => normalizeBranch(child, depth + 1))
        .filter(Boolean)
        .slice(0, 6);
    return { label, children };
  };
  const source = raw.root || raw.tree || raw.items || raw.nodes;
  const roots = (Array.isArray(source) ? source : source ? [source] : [])
    .map(branch => normalizeBranch(branch, 0))
    .filter(Boolean)
    .slice(0, 4);
  if (!roots.length) return null;
  return {
    type: 'mindmap',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    roots
  };
}

function normFlashcards(raw) {
  const source = raw.cards || raw.items;
  const cards = (Array.isArray(source) ? source : [])
    .map(card => {
      if (!card || typeof card !== 'object') return null;
      const front = str(card.front || card.question || card.title || card.term, 180);
      const back = blockStr(card.back || card.answer || card.definition || card.body, 420);
      if (!front || !back) return null;
      return { front, back };
    })
    .filter(Boolean)
    .slice(0, 10);
  if (!cards.length) return null;
  return {
    type: 'flashcards',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    cards
  };
}

function normTasks(raw) {
  const source = raw.items || raw.tasks || raw.checklist;
  const items = (Array.isArray(source) ? source : [])
    .map(item => {
      if (typeof item === 'string') return { title: str(item, 140), done: false };
      if (!item || typeof item !== 'object') return null;
      const title = str(item.title || item.text || item.task, 140);
      if (!title) return null;
      return { title, done: Boolean(item.done || item.completed || item.checked) };
    })
    .filter(Boolean)
    .slice(0, 12);
  if (!items.length) return null;
  return {
    type: 'tasks',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    items
  };
}

function normPoll(raw) {
  const source = raw.options || raw.items || raw.choices;
  const options = (Array.isArray(source) ? source : [])
    .map(option => {
      if (typeof option === 'string') return { label: str(option, 120), votes: null };
      if (!option || typeof option !== 'object') return null;
      const label = str(option.label || option.text || option.title, 120);
      if (!label) return null;
      return { label, votes: num(option.votes ?? option.count) };
    })
    .filter(Boolean)
    .slice(0, 6);
  if (options.length < 2) return null;
  return {
    type: 'poll',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    question: str(raw.question, 200),
    options
  };
}

function normTable(raw) {
  const rawHeaders = Array.isArray(raw.headers) ? raw.headers : Array.isArray(raw.columns) ? raw.columns : [];
  const headers = rawHeaders
    .map(header => str(typeof header === 'object' ? header.label || header.name : header, 40))
    .filter(Boolean)
    .slice(0, 10);
  const source = Array.isArray(raw.rows) ? raw.rows : Array.isArray(raw.data) ? raw.data : [];
  const rows = source
    .map(row => {
      if (Array.isArray(row)) return headers.map((_, index) => str(row[index], 120));
      if (row && typeof row === 'object') return headers.map(header => str(row[header] ?? row[header.toLowerCase()], 120));
      return null;
    })
    .filter(Boolean)
    .slice(0, 40);
  if (!headers.length || !rows.length) return null;
  return {
    type: 'table',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    headers,
    rows
  };
}

function normRadar(raw) {
  const rawAxes = raw.axes || raw.labels || raw.dimensions;
  const axes = (Array.isArray(rawAxes) ? rawAxes : []).map(axis => str(axis, 30)).filter(Boolean).slice(0, 8);
  const source = raw.series || raw.items || raw.data;
  const series = (Array.isArray(source) ? source : [])
    .map(entry => {
      if (!entry || typeof entry !== 'object') return null;
      const label = str(entry.label || entry.name, 40);
      const values = (Array.isArray(entry.values) ? entry.values : [])
        .slice(0, axes.length)
        .map(value => num(value))
        .map(value => (value === null ? 0 : value));
      if (!label || values.length < 2) return null;
      return {
        label,
        values,
        color: /^#[0-9a-f]{6}$/i.test(String(entry.color || '')) ? String(entry.color) : ''
      };
    })
    .filter(Boolean)
    .slice(0, 3);
  if (axes.length < 3 || !series.length) return null;
  const max = num(raw.max) || Math.max(1, ...series.flatMap(entry => entry.values));
  return {
    type: 'radar',
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    axes,
    series,
    max
  };
}

function normFlowchart(raw) {
  const rawNodes = raw.nodes || raw.steps || raw.items;
  const seen = new Set();
  const nodes = [];
  const source = Array.isArray(rawNodes) ? rawNodes : [];
  for (let index = 0; index < source.length && nodes.length < 16; index++) {
    const entry = source[index];
    let label = '';
    let kind = 'step';
    let id = '';
    if (typeof entry === 'string') {
      label = str(entry, 60);
    } else if (entry && typeof entry === 'object') {
      label = str(entry.label || entry.title || entry.name || entry.text, 60);
      kind = String(entry.type || entry.kind || 'step').toLowerCase();
      id = str(entry.id, 20);
    }
    if (!label) continue;
    kind = ['client','gateway','service','database','queue','storage','cache','external','start', 'end', 'decision', 'step', 'process'].includes(kind) ? kind : 'step';
    id = id || `n${index}`;
    let unique = id;
    let suffix = 2;
    while (seen.has(unique)) unique = `${id.slice(0, 12)}_${suffix++}`;
    seen.add(unique);
    nodes.push({ id: unique, label, kind, ...(entry?.detail?{detail:str(entry.detail,350)}:{}) });
  }
  if (!nodes.length) return null;

  const ids = new Set(nodes.map(node => node.id));
  const rawEdges = raw.edges || raw.links || raw.connections;
  let edges = (Array.isArray(rawEdges) ? rawEdges : [])
    .map(edge => {
      if (Array.isArray(edge)) return { from: String(edge[0]), to: String(edge[1]), label: '' };
      if (!edge || typeof edge !== 'object') return null;
      return {
        from: String(edge.from ?? edge.source ?? ''),
        to: String(edge.to ?? edge.target ?? ''),
        label: str(edge.label, 30)
      };
    })
    .filter(edge => edge && ids.has(edge.from) && ids.has(edge.to) && edge.from !== edge.to)
    .slice(0, 24);
  if(raw.architecture&&!edges.length)return null;
  if (!edges.length) {
    edges = nodes.slice(1).map((node, index) => ({ from: nodes[index].id, to: node.id, label: '' }));
  }

  return {
    type: 'flowchart',
    ...(raw.architecture?{architecture:true}:{}),
    title: str(raw.title, 90),
    subtitle: str(raw.subtitle || raw.description, 180),
    nodes,
    edges
  };
}

/**
 * Parse + validate a raw ```dvx block. Returns a normalized block or null.
 * `langHint` can be "dvx", "dvx-cards", "dvx:stats"…
 */
export function parseDvxBlock(raw = '', langHint = '') {
  const parsed = tryParseJson(raw);
  if (!parsed) return null;
  if(parsed.type==='sheet') return normalizeSheet(parsed);
  const hintMatch = /^dvx(?:[-_:]([a-z0-9-]+))?$/i.exec(String(langHint || '').trim());
  const hintType = hintMatch?.[1] ? normalizeType(hintMatch[1]) : '';
  const type = normalizeType(parsed.type) || hintType;
  if (!type) return null;

  switch (type) {
    case 'cards': return normCards(parsed);
    case 'stats': return normStats(parsed);
    case 'compare': return normCompare(parsed);
    case 'bars':
    case 'columns': {
      const series = normSeries(parsed);
      if (!series) return null;
      return { type, ...series.base, max: series.max };
    }
    case 'donut': return normDonut(parsed);
    case 'line': return normLine(parsed);
    case 'steps': return normSteps(parsed);
    case 'proscons': return normProsCons(parsed);
    case 'timeline': return normTimeline(parsed);
    case 'quiz': return normQuiz(parsed);
    case 'kanban': return normKanban(parsed);
    case 'diff': return normDiff(parsed);
    case 'heatmap': return normHeatmap(parsed);
    case 'mindmap': return normMindmap(parsed);
    case 'flashcards': return normFlashcards(parsed);
    case 'tasks': return normTasks(parsed);
    case 'poll': return normPoll(parsed);
    case 'table': return normTable(parsed);
    case 'radar': return normRadar(parsed);
    case 'flowchart': return normFlowchart(parsed);
    default: return null;
  }
}

export function isDvxLanguage(lang = '') {
  return /^dvx(?:[-_:][a-z0-9-]+)?$/i.test(String(lang || '').trim());
}

export function formatNumber(value, maxDecimals = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  return n.toLocaleString('en-US', { maximumFractionDigits: maxDecimals });
}

// ── Readable plain-text export (used when copying an answer) ─────
function blockToMarkdown(block) {
  const head = (title, subtitle) => [
    title ? `**${title}**` : '',
    subtitle ? `_${subtitle}_` : ''
  ].filter(Boolean).join('\n');

  const sections = [];
  switch (block.type) {
    case 'cards': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.items.map(item => {
        const bits = [`**${item.title || 'Item'}**${item.badge ? ` (${item.badge})` : ''}`];
        if (item.body) bits.push(item.body);
        if (item.meta) bits.push(`_${item.meta}_`);
        return `- ${bits.join(' — ')}`;
      }).join('\n'));
      break;
    }
    case 'stats': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.items.map(item => {
        const delta = item.delta ? ` (${item.delta})` : '';
        const hint = item.hint ? ` — ${item.hint}` : '';
        return `- **${item.label || 'Value'}:** **${item.value}**${delta}${hint}`;
      }).join('\n'));
      break;
    }
    case 'compare': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.options.map(option => {
        const lines = [`**${option.name}**${option.badge ? ` — ${option.badge}` : ''}${option.tagline ? `: ${option.tagline}` : ''}`];
        if (option.scores.length) lines.push(option.scores.map(s => `  - ${s.label}: ${s.display || s.value}`).join('\n'));
        if (option.pros.length) lines.push(`  - Pros: ${option.pros.join('; ')}`);
        if (option.cons.length) lines.push(`  - Cons: ${option.cons.join('; ')}`);
        return lines.join('\n');
      }).join('\n\n'));
      if (block.verdict) sections.push(`**Bottom line:** ${block.verdict}`);
      break;
    }
    case 'bars':
    case 'columns': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.data.map(item => `- ${item.label}: ${item.display || `${formatNumber(item.value)}${block.unit || ''}`}`).join('\n'));
      if (block.note) sections.push(`_${block.note}_`);
      break;
    }
    case 'donut': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      const total = block.items.reduce((sum, item) => sum + item.value, 0) || 1;
      sections.push(block.items.map(item => {
        const pct = Math.round((item.value / total) * 1000) / 10;
        const val = item.display || `${formatNumber(item.value)}${block.unit || ''}`;
        return `- ${item.label}: ${val} (${pct}%)`;
      }).join('\n'));
      break;
    }
    case 'line': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.points.map(point => `- ${point.label}: ${point.display || `${formatNumber(point.value)}${block.unit || ''}`}`).join('\n'));
      if (block.note) sections.push(`_${block.note}_`);
      break;
    }
    case 'steps': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.steps.map((step, i) => {
        const status = step.status === 'done' ? ' (done)' : step.status === 'current' ? ' (in progress)' : '';
        return `${i + 1}. **${step.title}**${status}${step.body ? ` — ${step.body}` : ''}`;
      }).join('\n'));
      break;
    }
    case 'proscons': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      if (block.pros.length) sections.push(`**Pros**\n${block.pros.map(item => `- ${item}`).join('\n')}`);
      if (block.cons.length) sections.push(`**Cons**\n${block.cons.map(item => `- ${item}`).join('\n')}`);
      break;
    }
    case 'timeline': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.items.map(item => `- ${item.label ? `**${item.label}** — ` : ''}**${item.title}**${item.body ? `: ${item.body}` : ''}`).join('\n'));
      break;
    }
    case 'quiz': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.questions.map((question, index) => {
        const options = question.options.map((option, optIdx) => `  ${String.fromCharCode(65 + optIdx)}. ${option}${optIdx === question.answer ? ' ✓' : ''}`).join('\n');
        return `**Q${index + 1}. ${question.question}**\n${options}${question.explanation ? `\n  _${question.explanation}_` : ''}`;
      }).join('\n\n'));
      break;
    }
    case 'kanban': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.columns.map(column => {
        const cards = column.cards.map(card => `- **${card.title}**${card.badge ? ` (${card.badge})` : ''}${card.body ? `: ${card.body}` : ''}`).join('\n');
        return `**${column.title}**\n${cards || '- (empty)'}`;
      }).join('\n\n'));
      break;
    }
    case 'diff': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(`Before:\n\`\`\`${block.language || 'text'}\n${block.before}\n\`\`\`\n\nAfter:\n\`\`\`${block.language || 'text'}\n${block.after}\n\`\`\``);
      break;
    }
    case 'heatmap': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.rows.map((row, rowIdx) => {
        const cells = block.cols.map((col, colIdx) => {
          const value = block.values[rowIdx]?.[colIdx];
          return value === null || value === undefined ? '' : `${col}: ${formatNumber(value)}${block.unit ? ` ${block.unit}` : ''}`;
        }).filter(Boolean).join(', ');
        return `- **${row}**${cells ? ` — ${cells}` : ''}`;
      }).join('\n'));
      break;
    }
    case 'mindmap': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      const walk = (branch, depth) => {
        const line = `${'  '.repeat(depth)}- ${branch.label}`;
        return [line, ...branch.children.map(child => walk(child, depth + 1))].join('\n');
      };
      sections.push(block.roots.map(root => walk(root, 0)).join('\n'));
      break;
    }
    case 'flashcards': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.cards.map(card => `- **${card.front}** → ${card.back}`).join('\n'));
      break;
    }
    case 'tasks': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.items.map(item => `- [${item.done ? 'x' : ' '}] ${item.title}`).join('\n'));
      break;
    }
    case 'poll': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      if (block.question) sections.push(block.question);
      sections.push(block.options.map(option => `- ${option.label}${option.votes != null ? ` (${option.votes} votes)` : ''}`).join('\n'));
      break;
    }
    case 'table': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push([
        `| ${block.headers.join(' | ')} |`,
        `| ${block.headers.map(() => '---').join(' | ')} |`,
        ...block.rows.map(row => `| ${row.map(cell => String(cell).replace(/\|/g, '\\|')).join(' | ')} |`)
      ].join('\n'));
      break;
    }
    case 'radar': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      sections.push(block.series.map(entry => `- **${entry.label}**: ${block.axes.map((axis, index) => `${axis} ${formatNumber(entry.values[index])}`).join(', ')}`).join('\n'));
      break;
    }
    case 'flowchart': {
      const h = head(block.title, block.subtitle);
      if (h) sections.push(h);
      const byId = new Map(block.nodes.map(node => [node.id, node.label]));
      sections.push(block.edges.map(edge => `- ${byId.get(edge.from)}${edge.label ? ` (${edge.label})` : ''} → ${byId.get(edge.to)}`).join('\n'));
      break;
    }
    default:
      return '';
  }
  return sections.filter(Boolean).join('\n\n');
}

/** Replace ```dvx blocks with clean markdown so copied answers stay readable. */
export function dvxToReadableText(text = '') {
  const source = String(text || '');
  if (!/```dvx/i.test(source)) return source;
  return source.replace(/```(dvx(?:[-_:][a-z0-9-]+)?)\s*\n([\s\S]*?)```/gi, (match, lang, body) => {
    const parsed = parseDvxBlock(body, lang);
    if (!parsed) return match;
    const md = parsed.type==='sheet'?sheetText(parsed):blockToMarkdown(parsed);
    return md ? `${md}\n` : match;
  });
}
