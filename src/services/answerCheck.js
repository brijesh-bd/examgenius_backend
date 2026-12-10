/**
 * Server-side arithmetic for simple, fully stated questions, so an AI answer
 * key can be checked against our OWN calculation (not only against the
 * AI's working). Only patterns that leave no room for interpretation are
 * recognised; anything else returns null (= "cannot calculate, not checked").
 *
 *   percentage   "What is 25% of 480?"
 *   BODMAS       "Simplify: 12 + 6 × 3 − 4 ÷ 2"  /  "18 ÷ 3 × (4 + 2) = ?"
 *   average      "Find the average of 12, 15, 18 and 21."
 *   interest     "Find the simple interest on ₹5,000 at 8% per annum for 3 years."
 *                "Find the compound interest on ₹10,000 at 10% per annum for 2 years."
 *                (compound: annually only; half-yearly / quarterly are skipped)
 *   LCM / HCF    "Find the LCM of 12, 18 and 24."  "What is the HCF of 36 and 48?"
 */

const NUM = String.raw`(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)`;
const num = (s) => Number(String(s).replace(/,/g, ''));

/** Expected numeric answer, or null when the question is not a recognised simple form. */
export function computeExpected(questionText) {
  const q = String(questionText ?? '').replace(/\s+/g, ' ').trim();
  return percentOf(q) ?? average(q) ?? interest(q) ?? lcmHcf(q) ?? bodmas(q);
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** "Find the LCM of 12, 18 and 24." / "What is the HCF of 36 and 48?" — whole numbers only. */
function lcmHcf(q) {
  const m = /^(?:what is|find|calculate|find out)\s+the\s+(lcm|l\.c\.m\.?|hcf|h\.c\.f\.?|gcd|g\.c\.d\.?)\s+of\s+([\d,\s]+(?:and\s+\d+)?)\s*[?.]?$/i.exec(q);
  if (!m) return null;
  const values = m[2].split(/\s*,\s*|\s+and\s+/i).map((s) => s.trim()).filter(Boolean).map(Number);
  if (values.length < 2 || values.some((v) => !Number.isInteger(v) || v <= 0)) return null;
  if (/^l/i.test(m[1])) return values.reduce((a, b) => (a / gcd(a, b)) * b);
  return values.reduce(gcd);
}

/** True when [expected] and an option value agree (allows 2-decimal rounding of money answers). */
export function closeEnough(expected, value) {
  return Math.abs(expected - value) <= Math.max(0.006, 1e-6 * Math.abs(expected));
}

function percentOf(q) {
  const m = new RegExp(String.raw`^(?:what is|find|calculate|find the value of)\s+${NUM}\s*%\s+of\s+₹?\s*${NUM}\s*[?.]?$`, 'i').exec(q);
  return m ? (num(m[1]) * num(m[2])) / 100 : null;
}

function average(q) {
  const m = /^(?:what is|find|calculate)\s+the\s+(?:average|mean|arithmetic mean)\s+of\s+([\d.,\s]+(?:and\s+[\d.]+)?)\s*[?.]?$/i.exec(q);
  if (!m) return null;
  // "12, 15, 18 and 21" — Indian thousands separators are not expected in such lists.
  const values = m[1].split(/\s*,\s*|\s+and\s+/i).map((s) => s.trim()).filter(Boolean).map(Number);
  if (values.length < 2 || values.some((v) => !Number.isFinite(v))) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function interest(q) {
  if (/half[- ]?year|quarter|month|semi[- ]?annual|continuous/i.test(q)) return null;
  const m = new RegExp(
    String.raw`^(?:what is|find|calculate|find out)\s+the\s+(simple|compound)\s+interest\s+on\s+(?:a sum of\s+)?(?:₹|rs\.?)\s*${NUM}\s+at\s+(?:the rate of\s+)?${NUM}\s*%\s*(?:per annum|p\.?\s*a\.?|per year)?\s+for\s+${NUM}\s+years?(?:\s*\(?compounded annually\)?)?\s*[?.]?$`,
    'i',
  ).exec(q);
  if (!m) return null;
  const [p, r, t] = [num(m[2]), num(m[3]), num(m[4])];
  if (m[1].toLowerCase() === 'simple') return (p * r * t) / 100;
  if (!Number.isInteger(t)) return null;
  return p * ((1 + r / 100) ** t - 1);
}

/**
 * "Simplify: <expr>", "Find the value of <expr>", "<expr> = ?". The
 * expression must be the whole question part (no unknowns, no words).
 */
function bodmas(q) {
  let expr = null;
  let m = /^(?:simplify|evaluate|find the value of|what is the value of|calculate)\s*:?\s*(.+?)\s*(?:=\s*\?)?\s*[?.]?$/i.exec(q);
  if (m) expr = m[1];
  else if ((m = /^(.+?)\s*=\s*\?\s*$/.exec(q))) expr = m[1];
  if (!expr) return null;
  const tokens = tokenize(expr);
  if (!tokens) return null;
  const operators = tokens.filter((t) => typeof t === 'string' && '+-*/'.includes(t)).length;
  if (operators < 2) return null; // "Find the value of 45" etc.: nothing to check
  const value = evaluate(tokens);
  return Number.isFinite(value) ? value : null;
}

/** Numbers, + − × ÷ * / and brackets only; null when anything else is present. */
function tokenize(expr) {
  const s = expr.replace(/[−–]/g, '-').replace(/[×✕]/g, '*').replace(/÷/g, '/').replace(/[[{]/g, '(').replace(/[\]}]/g, ')');
  if (!/^[\d\s.,+\-*/()]+$/.test(s)) return null; // words, %, x, ?, powers … → not checked
  const tokens = [];
  const re = /\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?|[+\-*/()])/y;
  let pos = 0;
  while (pos < s.length) {
    if (/^\s*$/.test(s.slice(pos))) break;
    re.lastIndex = pos;
    const m = re.exec(s);
    if (!m) return null;
    tokens.push(/\d/.test(m[1]) ? num(m[1]) : m[1]);
    pos = re.lastIndex;
  }
  return tokens.length ? tokens : null;
}

/** Recursive-descent evaluation with BODMAS precedence and unary minus. */
function evaluate(tokens) {
  let i = 0;
  const peek = () => tokens[i];
  const factor = () => {
    const t = tokens[i++];
    if (t === '-') return -factor();
    if (t === '+') return factor();
    if (t === '(') {
      const v = sum();
      if (tokens[i++] !== ')') throw new Error('bracket');
      return v;
    }
    if (typeof t === 'number') return t;
    throw new Error('token');
  };
  const product = () => {
    let v = factor();
    while (peek() === '*' || peek() === '/') {
      const op = tokens[i++];
      const r = factor();
      v = op === '*' ? v * r : v / r;
    }
    return v;
  };
  const sum = () => {
    let v = product();
    while (peek() === '+' || peek() === '-') {
      const op = tokens[i++];
      const r = product();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  try {
    const v = sum();
    return i === tokens.length ? v : NaN;
  } catch {
    return NaN;
  }
}
