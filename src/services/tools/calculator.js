/**
 * Devnexes AI — Calculator tool (deterministic, no LLM)
 * ------------------------------------------------------------------
 * A safe recursive-descent math evaluator used by the `calc` function node.
 * No eval / Function constructor: tokenizer + parser only.
 *
 * Supports: + - * / % ^, parentheses, unary signs, postfix percent,
 * functions (sqrt, cbrt, abs, sin, cos, tan, asin, acos, atan, log, ln,
 * log2, exp, floor, ceil, round, min, max, pow, hypot, fact, sign)
 * and constants (pi, e). Thousands separators (1,000) are accepted.
 */

const FUNCTIONS = {
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  log: Math.log10,
  log10: Math.log10,
  log2: Math.log2,
  ln: Math.log,
  exp: Math.exp,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  pow: Math.pow,
  min: Math.min,
  max: Math.max,
  hypot: Math.hypot,
  sign: Math.sign,
  fact: factorial
};

const CONSTANTS = { pi: Math.PI, e: Math.E };

function factorial(n) {
  if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error('fact() expects an integer between 0 and 170');
  let out = 1;
  for (let i = 2; i <= n; i++) out *= i;
  return out;
}

function tokenize(input) {
  const s = String(input).replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-');
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    const rest = s.slice(i);

    const numMatch = rest.match(/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:[eE][+-]?\d+)?/);
    if (numMatch) {
      tokens.push({ type: 'num', value: parseFloat(numMatch[0].replace(/,/g, '')) });
      i += numMatch[0].length;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      const idMatch = rest.match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
      tokens.push({ type: 'id', value: idMatch[0].toLowerCase() });
      i += idMatch[0].length;
      continue;
    }
    if ('+-*/%^'.includes(ch)) { tokens.push({ type: 'op', value: ch }); i++; continue; }
    if (ch === '(') { tokens.push({ type: 'lparen' }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'rparen' }); i++; continue; }
    if (ch === ',') { tokens.push({ type: 'comma' }); i++; continue; }
    throw new Error(`Unsupported character "${ch}"`);
  }
  return tokens;
}

function startsOperand(token) {
  if (!token) return false;
  return token.type === 'num' || token.type === 'id' || token.type === 'lparen';
}

export function evaluateExpression(expression) {
  const cleanExpression = String(expression || '').trim();
  if (!cleanExpression) throw new Error('Empty expression');
  const tokens = tokenize(cleanExpression);
  if (!tokens.length) throw new Error('Empty expression');

  let pos = 0;
  const peek = (offset = 0) => tokens[pos + offset];
  const next = () => tokens[pos++];

  function parseAdd() {
    let left = parseMul();
    while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = next().value;
      const right = parseMul();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseMul() {
    let left = parseUnary();
    while (true) {
      const t = peek();
      if (t?.type === 'op' && (t.value === '*' || t.value === '/')) {
        next();
        const right = parseUnary();
        if (t.value === '*') left *= right;
        else {
          if (right === 0) throw new Error('Division by zero');
          left /= right;
        }
      } else if (t?.type === 'op' && t.value === '%' && startsOperand(peek(1))) {
        next();
        const right = parseUnary();
        if (right === 0) throw new Error('Modulo by zero');
        left %= right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary() {
    const t = peek();
    if (t?.type === 'op' && (t.value === '+' || t.value === '-')) {
      next();
      const value = parseUnary();
      return t.value === '-' ? -value : value;
    }
    return parsePower();
  }

  function parsePower() {
    const base = parsePostfix();
    if (peek()?.type === 'op' && peek().value === '^') {
      next();
      const exponent = parseUnary(); // right-associative, accepts negative exponents
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parsePostfix() {
    let value = parsePrimary();
    while (peek()?.type === 'op' && peek().value === '%' && !startsOperand(peek(1))) {
      next();
      value /= 100;
    }
    return value;
  }

  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error('Unexpected end of expression');
    if (t.type === 'num') { next(); return t.value; }
    if (t.type === 'lparen') {
      next();
      const value = parseAdd();
      if (peek()?.type !== 'rparen') throw new Error('Missing closing parenthesis');
      next();
      return value;
    }
    if (t.type === 'id') {
      next();
      if (FUNCTIONS[t.value]) {
        if (peek()?.type !== 'lparen') throw new Error(`Function ${t.value}() needs parentheses`);
        next();
        const args = [];
        if (peek()?.type !== 'rparen') {
          args.push(parseAdd());
          while (peek()?.type === 'comma') {
            next();
            args.push(parseAdd());
          }
        }
        if (peek()?.type !== 'rparen') throw new Error('Missing closing parenthesis in function call');
        next();
        const result = FUNCTIONS[t.value](...args);
        if (typeof result !== 'number') throw new Error(`Function ${t.value}() returned an invalid value`);
        return result;
      }
      if (Object.hasOwn(CONSTANTS, t.value)) return CONSTANTS[t.value];
      throw new Error(`Unknown identifier "${t.value}"`);
    }
    throw new Error('Invalid expression');
  }

  const value = parseAdd();
  if (pos < tokens.length) throw new Error('Unexpected token: expression is not fully valid');
  if (!Number.isFinite(value)) throw new Error('Result is not a finite real number');
  return value;
}

export function formatNumber(value) {
  if (!Number.isFinite(value)) return String(value);
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toPrecision(12)));
}

function normalizeWords(text) {
  return text
    .replace(/\bto the power of\b/gi, '^')
    .replace(/\bmultiplied by\b/gi, '*')
    .replace(/\bdivided by\b/gi, '/')
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/\btimes\b/gi, '*')
    .replace(/\binto\b/gi, '*')
    .replace(/\bmodulo\b/gi, '%')
    .replace(/\bmod\b/gi, '%');
}

function cleanCandidate(text) {
  const normalized = normalizeWords(String(text || ''))
    // "18% of 4750" / "18 percent of 4,750" / "4750 ka 18%" → explicit fraction
    .replace(/(\d[\d,]*(?:\.\d+)?)\s*(?:%|percent|pc)\s*(?:of|ka)\s+/gi, '($1 / 100) * ')
    .replace(/(\d[\d,]*(?:\.\d+)?)\s*(?:ka|of)\s+(\d[\d,]*(?:\.\d+)?)\s*(?:%|percent)/gi, '($2 / 100) * $1')
    .replace(/=+\s*$/, '')
    .replace(/[?!;:]+/g, ' ')
    .replace(/\.(?!\d)/g, ' ')
    .trim();
  const known = new Set([...Object.keys(FUNCTIONS), ...Object.keys(CONSTANTS)]);
  // Drop explanatory words while keeping known functions/constants.
  const stripped = normalized.replace(/\b[a-zA-Z_][a-zA-Z0-9_]*\b/g, (word) => {
    const lower = word.toLowerCase();
    return known.has(lower) ? lower : ' ';
  });
  return stripped
    .replace(/[^0-9a-zA-Z_+\-*/%^(),.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:=+*/^]+/, '')
    .replace(/[\s,;:=+\-*/^]+$/, '')
    .trim();
}

function hasMathStructure(expression) {
  return /[+\-*/^%]|\(|[a-z]/i.test(expression);
}

function tryEvaluate(expression, requireStructure) {
  if (!expression) return null;
  if (requireStructure && !hasMathStructure(expression)) return null;
  try {
    return evaluateExpression(expression);
  } catch {
    return null;
  }
}

/**
 * Pull a math expression out of a natural-language instruction.
 * Returns '' when no plausible arithmetic expression exists.
 */
export function extractExpression(text) {
  if (!text) return '';
  const raw = String(text);

  // 1. Explicitly delimited expression
  const delimited = raw.match(/`([^`]+)`/) || raw.match(/"([^"]+)"/) || raw.match(/'([^']+)'/);
  if (delimited) {
    const candidate = cleanCandidate(delimited[1]);
    if (tryEvaluate(candidate, false) !== null) return candidate;
  }

  // 2. Expression following a calculator keyword
  const afterKeyword = raw.match(/(?:expression|expr|evaluate|calculate|compute|solve|what\s+is|what's|kitna(?:\s+hota\s+hai|\s+hai)?|hisab(?:\s+laga(?:o|do))?)\s*[:-]?\s*(.+)$/i);
  if (afterKeyword) {
    const candidate = cleanCandidate(afterKeyword[1]);
    if (tryEvaluate(candidate, true) !== null) return candidate;
  }

  // 3. Whole message cleaned down to math tokens
  const whole = cleanCandidate(raw);
  if (tryEvaluate(whole, true) !== null) return whole;

  return '';
}

/**
 * High-level calculator API used by the node executor.
 * Returns { ok, expression, value, formatted } or { ok: false, error }.
 */
export function calculate(input) {
  const expression = String(input || '').trim();
  if (!expression) return { ok: false, error: 'No expression provided.' };
  try {
    const value = evaluateExpression(expression);
    return { ok: true, expression, value, formatted: formatNumber(value) };
  } catch (error) {
    return { ok: false, expression, error: error.message };
  }
}
