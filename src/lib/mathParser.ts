/**
 * Safe recursive-descent parser for single-variable math expressions (x).
 * No eval, no Function constructor: the input is tokenised, parsed into an AST,
 * and the AST is evaluated by a switch-based interpreter.
 *
 * Supported: x, numbers, + - * / ^, unary minus/plus, parentheses,
 * implicit multiplication (2x, 3(x-1), 2sin(x)), functions
 * sin cos tan sqrt abs ln exp, constant pi.
 */

export type Node =
  | {type: 'num'; value: number}
  | {type: 'var'}
  | {type: 'const'; name: 'pi'}
  | {type: 'neg'; arg: Node}
  | {type: 'bin'; op: '+' | '-' | '*' | '/' | '^'; left: Node; right: Node}
  | {type: 'call'; fn: FnName; arg: Node};

export type FnName = 'sin' | 'cos' | 'tan' | 'sqrt' | 'abs' | 'ln' | 'exp';
const FN_NAMES: ReadonlyArray<FnName> = ['sin', 'cos', 'tan', 'sqrt', 'abs', 'ln', 'exp'];

export const MAX_INPUT_LENGTH = 120;
const MAX_DEPTH = 48;
const MAX_TOKENS = 240;

export type ParseResult =
  | {ok: true; ast: Node; source: string}
  | {ok: false; error: string; hint: string; position: number};

type Tok =
  | {k: 'num'; v: number; p: number}
  | {k: 'id'; v: string; p: number}
  | {k: 'op'; v: '+' | '-' | '*' | '/' | '^' | '(' | ')'; p: number};

/** Normalise Persian/Arabic digits, minus and multiplication signs, and Persian punctuation. */
export function normalizeMathInput(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[−–—]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[٫,]/g, '.')
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\s+/g, '')
    .replace(/^f\(x\)=|^g\(x\)=|^h\(x\)=|^y=/i, '');
}

function tokenize(src: string): {toks: Tok[]} | {error: string; hint: string; position: number} {
  const toks: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c >= '0' && c <= '9' || c === '.') {
      const m = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i));
      if (!m) return {error: 'عدد نامعتبر', hint: 'نقطه را فقط میان ارقام عدد بگذارید، مثلاً 1.5', position: i};
      if (src[i + m[1].length] === '.') return {error: 'عدد نامعتبر', hint: 'نقطهٔ اضافی در عدد است', position: i + m[1].length};
      toks.push({k: 'num', v: Number(m[1]), p: i});
      i += m[1].length;
      continue;
    }
    if (/[a-zA-Z]/.test(c)) {
      const m = /^[a-zA-Z]+/.exec(src.slice(i))!;
      toks.push({k: 'id', v: m[0].toLowerCase(), p: i});
      i += m[0].length;
      continue;
    }
    if ('+-*/^()'.includes(c)) {
      toks.push({k: 'op', v: c as '+' | '-' | '*' | '/' | '^' | '(' | ')', p: i});
      i += 1;
      continue;
    }
    return {error: `نویسه ناشناخته «${c}»`, hint: 'فقط x، عدد، + - * / ^ ، پرانتز و توابع مجاز است', position: i};
  }
  if (toks.length > MAX_TOKENS) return {error: 'عبارت خیلی طولانی است', hint: 'عبارت را کوتاه‌تر بنویسید', position: 0};
  return {toks};
}

class ParseError extends Error {
  constructor(public readonly hint: string, public readonly position: number) {
    super(hint);
  }
}

class Parser {
  private i = 0;
  private depth = 0;
  constructor(private readonly toks: Tok[], private readonly endPos: number) {}

  private peek(): Tok | undefined {
    return this.toks[this.i];
  }
  private isOp(v: string): boolean {
    const t = this.peek();
    return !!t && t.k === 'op' && t.v === v;
  }
  private enter(): void {
    this.depth += 1;
    if (this.depth > MAX_DEPTH) throw new ParseError('عبارت بیش از حد تودرتو است', this.peek()?.p ?? this.endPos);
  }
  private leave(): void {
    this.depth -= 1;
  }

  parse(): Node {
    if (this.toks.length === 0) throw new ParseError('عبارتی وارد نشده است', 0);
    const node = this.expr();
    if (this.i < this.toks.length) {
      const t = this.toks[this.i];
      throw new ParseError(t.k === 'op' && t.v === ')' ? 'پرانتز اضافی است' : 'بخشی از عبارت خوانده نشد', t.p);
    }
    return node;
  }

  // expr := term (('+'|'-') term)*
  private expr(): Node {
    this.enter();
    let left = this.term();
    while (this.isOp('+') || this.isOp('-')) {
      const op = (this.peek() as {v: '+' | '-'}).v;
      this.i += 1;
      const right = this.term();
      left = {type: 'bin', op, left, right};
    }
    this.leave();
    return left;
  }

  // term := unary (('*'|'/') unary | implicit-factor)*
  private term(): Node {
    let left = this.unary();
    for (;;) {
      if (this.isOp('*') || this.isOp('/')) {
        const op = (this.peek() as {v: '*' | '/'}).v;
        this.i += 1;
        left = {type: 'bin', op, left, right: this.unary()};
        continue;
      }
      // implicit multiplication: next token starts a factor (number, x, const, function, '(')
      const t = this.peek();
      if (t && (t.k === 'num' || t.k === 'id' || (t.k === 'op' && t.v === '('))) {
        left = {type: 'bin', op: '*', left, right: this.unary()};
        continue;
      }
      break;
    }
    return left;
  }

  // unary := ('-'|'+') unary | power   (so -x^2 = -(x^2))
  private unary(): Node {
    if (this.isOp('-')) {
      this.i += 1;
      return {type: 'neg', arg: this.unary()};
    }
    if (this.isOp('+')) {
      this.i += 1;
      return this.unary();
    }
    return this.power();
  }

  // power := primary ('^' unary)?   (right-associative)
  private power(): Node {
    const base = this.primary();
    if (this.isOp('^')) {
      this.i += 1;
      return {type: 'bin', op: '^', left: base, right: this.unary()};
    }
    return base;
  }

  private primary(): Node {
    const t = this.peek();
    if (!t) throw new ParseError('عبارت ناتمام است؛ بعد از علامت باید عدد یا x بیاید', this.endPos);
    if (t.k === 'num') {
      this.i += 1;
      return {type: 'num', value: t.v};
    }
    if (t.k === 'id') {
      this.i += 1;
      if (t.v === 'x') return {type: 'var'};
      if (t.v === 'pi') return {type: 'const', name: 'pi'};
      if ((FN_NAMES as ReadonlyArray<string>).includes(t.v)) {
        if (!this.isOp('(')) throw new ParseError(`بعد از «${t.v}» باید پرانتز بیاید، مثلاً ${t.v}(x)`, t.p);
        this.i += 1;
        const arg = this.expr();
        if (!this.isOp(')')) throw new ParseError('پرانتز باز بسته نشده است', t.p);
        this.i += 1;
        return {type: 'call', fn: t.v as FnName, arg};
      }
      throw new ParseError(`نام «${t.v}» شناخته نیست؛ از x، pi یا توابع پشتیبانی‌شده استفاده کنید`, t.p);
    }
    if (t.k === 'op' && t.v === '(') {
      this.i += 1;
      const inner = this.expr();
      if (!this.isOp(')')) throw new ParseError('پرانتز باز بسته نشده است', t.p);
      this.i += 1;
      return inner;
    }
    throw new ParseError('این نویسه در این جایگاه معتبر نیست', t.p);
  }
}

export function parseMath(raw: string): ParseResult {
  const source = normalizeMathInput(String(raw ?? ''));
  if (source.length === 0) return {ok: false, error: 'عبارت خالی است', hint: 'مثلاً x^2 - 2x را وارد کنید', position: 0};
  if (source.length > MAX_INPUT_LENGTH) return {ok: false, error: 'عبارت طولانی است', hint: `حداکثر ${MAX_INPUT_LENGTH} نویسه`, position: 0};
  const lexed = tokenize(source);
  if ('error' in lexed) return {ok: false, ...lexed};
  try {
    const ast = new Parser(lexed.toks, source.length).parse();
    return {ok: true, ast, source};
  } catch (e) {
    if (e instanceof ParseError) return {ok: false, error: e.hint, hint: 'بررسی کنید پرانتزها و علامت‌ها کامل باشند', position: e.position};
    return {ok: false, error: 'عبارت نامعتبر است', hint: 'ساختار عبارت را بررسی کنید', position: 0};
  }
}

/** Evaluate an AST at x. Returns NaN outside the real domain (sqrt<0, ln<=0, division by 0). */
export function evaluate(node: Node, x: number): number {
  switch (node.type) {
    case 'num':
      return node.value;
    case 'var':
      return x;
    case 'const':
      return Math.PI;
    case 'neg':
      return -evaluate(node.arg, x);
    case 'bin': {
      const a = evaluate(node.left, x);
      const b = evaluate(node.right, x);
      switch (node.op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': return b === 0 ? NaN : a / b;
        case '^': {
          const r = Math.pow(a, b);
          return Number.isFinite(r) ? r : NaN;
        }
      }
      return NaN;
    }
    case 'call': {
      const v = evaluate(node.arg, x);
      switch (node.fn) {
        case 'sin': return Math.sin(v);
        case 'cos': return Math.cos(v);
        case 'tan': return Math.tan(v);
        case 'sqrt': return v < 0 ? NaN : Math.sqrt(v);
        case 'abs': return Math.abs(v);
        case 'ln': return v <= 0 ? NaN : Math.log(v);
        case 'exp': return Math.exp(v);
      }
      return NaN;
    }
  }
  return NaN;
}

/** Compile once, evaluate many times. Returns null for invalid input. */
export function compileMath(raw: string): ((x: number) => number) | null {
  const r = parseMath(raw);
  if (!r.ok) return null;
  const ast = r.ast;
  return (x: number) => evaluate(ast, x);
}

/** Find sign changes of f − g on [lo, hi] and refine each root by bisection. */
export function findIntersections(f: (x: number) => number, g: (x: number) => number, lo: number, hi: number, steps = 600): number[] {
  const roots: number[] = [];
  const h = (x: number) => f(x) - g(x);
  const addRoot = (r: number) => {
    if (Number.isFinite(f(r)) && Math.abs(h(r)) < 1e-6 && !roots.some(q => Math.abs(q - r) < 1e-5)) roots.push(r);
  };
  let px = lo, pv = h(lo);
  for (let i = 1; i <= steps; i++) {
    const x = lo + ((hi - lo) * i) / steps;
    const v = h(x);
    if (Number.isFinite(v) && v === 0) {
      addRoot(x); // exact hit on the grid
    } else if (Number.isFinite(pv) && Number.isFinite(v) && pv !== 0 && Math.sign(pv) !== Math.sign(v)) {
      let a = px, b = x, fa = pv;
      for (let k = 0; k < 60; k++) {
        const m = (a + b) / 2;
        const fm = h(m);
        if (!Number.isFinite(fm)) break;
        if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else { b = m; }
      }
      addRoot((a + b) / 2);
    }
    px = x;
    pv = v;
  }
  return roots;
}
