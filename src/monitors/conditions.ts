/**
 * Typesafe Monitor Condition AST, JEV (JSON Expression & Value) parser,
 * line-diff helper, price extractor, and deterministic condition evaluator.
 */

export type MonitorNumericField =
  | "price"
  | "status"
  | "urls.added"
  | "urls.removed"
  | "links.count"
  | `json.${string}`;

export type MonitorStringField =
  | "content"
  | "title"
  | "diff.added"
  | "diff.removed"
  | `json.${string}`;

export type MonitorField = MonitorNumericField | MonitorStringField;

export type MonitorNumericOp =
  | "lt"
  | "lte"
  | "gt"
  | "gte"
  | "eq"
  | "neq"
  | "dropped_by_pct";

export type MonitorStringOp =
  | "contains"
  | "not_contains"
  | "matches_regex"
  | "equals";

export type MonitorUnaryOp = "changed" | "exists" | "not_exists";

export type MonitorOperator = MonitorNumericOp | MonitorStringOp | MonitorUnaryOp;

export interface MonitorNumericCondition {
  field: MonitorNumericField;
  op: MonitorNumericOp;
  value: number;
}

export interface MonitorStringCondition {
  field: MonitorStringField;
  op: MonitorStringOp;
  value: string;
  caseSensitive?: boolean;
}

export interface MonitorUnaryCondition {
  field: MonitorField;
  op: MonitorUnaryOp;
}

export type MonitorLeafCondition =
  | MonitorNumericCondition
  | MonitorStringCondition
  | MonitorUnaryCondition;

export type MonitorGroupCondition =
  | { all: MonitorCondition[] }
  | { any: MonitorCondition[] }
  | { not: MonitorCondition };

export type MonitorCondition = MonitorLeafCondition | MonitorGroupCondition;

export interface MonitorRuleCheck {
  rule: string;
  field: string;
  op: MonitorOperator;
  matched: boolean;
  actual: unknown;
  expected?: unknown;
}

export interface MonitorConditionEvalResult {
  matched: boolean;
  jev: string;
  summary: string;
  checks: MonitorRuleCheck[];
}

export interface MonitorEvalContext {
  content: string;
  previousContent?: string | null;
  title?: string | null;
  previousTitle?: string | null;
  status?: number;
  price?: number | null;
  previousPrice?: number | null;
  diffAdded?: string;
  diffRemoved?: string;
  urlsAdded?: number;
  urlsRemoved?: number;
  linksCount?: number;
  json?: unknown;
}

const KNOWN_FIELDS = new Set<string>([
  "price",
  "status",
  "urls.added",
  "urls.removed",
  "links.count",
  "content",
  "title",
  "diff.added",
  "diff.removed",
]);

const NUMERIC_OPS = new Set<string>([
  "lt",
  "lte",
  "gt",
  "gte",
  "eq",
  "neq",
  "dropped_by_pct",
]);

const STRING_OPS = new Set<string>([
  "contains",
  "not_contains",
  "matches_regex",
  "equals",
]);

const UNARY_OPS = new Set<string>(["changed", "exists", "not_exists"]);

export function isValidMonitorField(field: unknown): field is MonitorField {
  if (typeof field !== "string" || !field.trim()) return false;
  if (KNOWN_FIELDS.has(field)) return true;
  if (field.startsWith("json.") && field.length > 5) return true;
  return false;
}

function isNumericOnlyField(field: MonitorField): boolean {
  return (
    field === "price" ||
    field === "status" ||
    field === "urls.added" ||
    field === "urls.removed" ||
    field === "links.count"
  );
}

const OP_SYMBOLS: Record<MonitorOperator, string> = {
  lt: "<",
  lte: "<=",
  gt: ">",
  gte: ">=",
  eq: "==",
  neq: "!=",
  dropped_by_pct: "dropped_by_pct",
  contains: "contains",
  not_contains: "not_contains",
  matches_regex: "matches",
  equals: "==",
  changed: "changed",
  exists: "exists",
  not_exists: "not_exists",
};

/**
 * Formats a typesafe MonitorCondition AST into a readable JEV expression string.
 */
export function formatMonitorConditionJev(condition: MonitorCondition): string {
  if ("all" in condition) {
    return condition.all.map((c) => formatMonitorConditionJev(c)).join(" && ");
  }
  if ("any" in condition) {
    return condition.any.map((c) => formatMonitorConditionJev(c)).join(" || ");
  }
  if ("not" in condition) {
    return `!(${formatMonitorConditionJev(condition.not)})`;
  }
  const sym = OP_SYMBOLS[condition.op] || condition.op;
  if (!("value" in condition)) {
    return `${condition.field} ${sym}`;
  }
  if (typeof condition.value === "number") {
    return condition.op === "dropped_by_pct"
      ? `${condition.field} dropped_by_pct ${condition.value}%`
      : `${condition.field} ${sym} ${condition.value}`;
  }
  if (condition.op === "matches_regex") {
    return `${condition.field} matches /${condition.value}/${condition.caseSensitive ? "" : "i"}`;
  }
  return `${condition.field} ${sym} ${JSON.stringify(condition.value)}`;
}

/**
 * Parses a single JEV clause such as:
 * - `price < 50`
 * - `content contains "In stock"`
 * - `diff.added matches /v2\.\d+/i`
 * - `urls.added > 0`
 * - `status != 200`
 * - `price dropped_by_pct 15%`
 * - `content changed`
 */
function parseSingleJevClause(rawClause: string): MonitorLeafCondition {
  const clause = rawClause.trim();
  if (!clause) {
    throw new Error("Empty condition clause");
  }

  // Unary operators: `<field> (changed|exists|not_exists)`
  const unaryMatch = clause.match(/^([a-zA-Z0-9_.]+)\s+(changed|exists|not_exists)$/i);
  if (unaryMatch) {
    const field = unaryMatch[1];
    const op = unaryMatch[2].toLowerCase() as MonitorUnaryOp;
    if (!isValidMonitorField(field)) {
      throw new Error(`Unsupported monitor condition field "${field}"`);
    }
    return { field, op };
  }

  // Binary operator match
  const binMatch = clause.match(
    /^([a-zA-Z0-9_.]+)\s*(<=|>=|==|!=|<|>|=|!contains|not_contains|contains|matches_regex|matches|~=|equals|dropped_by_pct|lt|lte|gt|gte|eq|neq)\s*(.+)$/i,
  );
  if (!binMatch) {
    throw new Error(
      `Invalid condition syntax "${clause}". Expected e.g. 'price < 50' or 'content contains "In stock"'`,
    );
  }

  const field = binMatch[1];
  const rawOp = binMatch[2].toLowerCase();
  const rawRhs = binMatch[3].trim();

  if (!isValidMonitorField(field)) {
    throw new Error(`Unsupported monitor condition field "${field}"`);
  }

  // Regex literal or string on matches / matches_regex / ~=
  if (rawOp === "matches" || rawOp === "matches_regex" || rawOp === "~=") {
    let pattern = rawRhs;
    let caseSensitive = false;
    const slashMatch = rawRhs.match(/^\/(.+)\/([a-z]*)$/);
    if (slashMatch) {
      pattern = slashMatch[1];
      const flags = slashMatch[2] || "";
      caseSensitive = !flags.includes("i");
    } else if (
      (rawRhs.startsWith('"') && rawRhs.endsWith('"')) ||
      (rawRhs.startsWith("'") && rawRhs.endsWith("'"))
    ) {
      pattern = rawRhs.slice(1, -1);
    }
    try {
      new RegExp(pattern);
    } catch {
      throw new Error(`Invalid regular expression in condition: ${pattern}`);
    }
    return {
      field: field as MonitorStringField,
      op: "matches_regex",
      value: pattern,
      caseSensitive,
    };
  }

  // Unquote string or parse number
  const isQuoted =
    (rawRhs.startsWith('"') && rawRhs.endsWith('"')) ||
    (rawRhs.startsWith("'") && rawRhs.endsWith("'"));
  const unquoted = isQuoted
    ? rawRhs.slice(1, -1).replace(/\\"/g, '"').replace(/\\'/g, "'")
    : rawRhs;

  if (
    rawOp === "contains" ||
    rawOp === "not_contains" ||
    rawOp === "!contains" ||
    rawOp === "equals"
  ) {
    if (!unquoted.length) {
      throw new Error(`Condition operator "${rawOp}" requires a non-empty text value`);
    }
    const op: MonitorStringOp =
      rawOp === "!contains" ? "not_contains" : (rawOp as MonitorStringOp);
    return {
      field: field as MonitorStringField,
      op,
      value: unquoted,
    };
  }

  // Numeric operators or `==` / `!=`
  const cleanedNum = unquoted.replace(/^[£$€¥]\s*/, "").replace(/%$/, "").replace(/,/g, "").trim();
  const numericValue = Number(cleanedNum);

  const opMap: Record<string, MonitorNumericOp> = {
    "<": "lt",
    lt: "lt",
    "<=": "lte",
    lte: "lte",
    ">": "gt",
    gt: "gt",
    ">=": "gte",
    gte: "gte",
    "==": "eq",
    "=": "eq",
    eq: "eq",
    "!=": "neq",
    neq: "neq",
    dropped_by_pct: "dropped_by_pct",
  };

  const mappedOp = opMap[rawOp];
  if (!mappedOp) {
    throw new Error(`Unsupported operator "${rawOp}" in condition "${clause}"`);
  }

  // Allow string equality with `==` on string fields when quoted or non-numeric
  if ((mappedOp === "eq" || mappedOp === "neq") && (isQuoted || !Number.isFinite(numericValue))) {
    if (isNumericOnlyField(field)) {
      throw new Error(`Field "${field}" requires a numeric value, got "${rawRhs}"`);
    }
    if (mappedOp === "eq") {
      return {
        field: field as MonitorStringField,
        op: "equals",
        value: unquoted,
      };
    }
    return {
      field: field as MonitorStringField,
      op: "not_contains",
      value: unquoted,
    };
  }

  if (!Number.isFinite(numericValue)) {
    throw new Error(`Operator "${rawOp}" on field "${field}" requires a valid number, got "${rawRhs}"`);
  }

  return {
    field: field as MonitorNumericField,
    op: mappedOp,
    value: numericValue,
  };
}

/**
 * Splits a JEV string by top-level `&&` or `||` outside of quotes and regex literals.
 */
function splitTopLevelJev(expr: string, delimiter: "&&" | "||"): string[] {
  const parts: string[] = [];
  let current = "";
  let inQuote: "'" | '"' | null = null;
  let inRegex = false;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : "";
    if (!inRegex && (ch === '"' || ch === "'") && prev !== "\\") {
      if (inQuote === ch) inQuote = null;
      else if (!inQuote) inQuote = ch;
    } else if (!inQuote && ch === "/" && prev !== "\\") {
      inRegex = !inRegex;
    }
    if (!inQuote && !inRegex && expr.slice(i, i + 2) === delimiter) {
      parts.push(current.trim());
      current = "";
      i += 1;
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/**
 * Validates and normalizes either a JEV string expression or a JSON MonitorCondition AST.
 * Throws a descriptive Error if the input is invalid.
 */
export function parseMonitorCondition(input: unknown): MonitorCondition | null {
  if (input === null || input === undefined || input === "") return null;

  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return null;
    // Try JSON AST first if it starts with `{`
    if (trimmed.startsWith("{")) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        throw new Error("Invalid JSON in monitor condition");
      }
      return parseMonitorCondition(parsed);
    }

    const orParts = splitTopLevelJev(trimmed, "||");
    if (orParts.length > 1) {
      return {
        any: orParts.map((part) => {
          const sub = parseMonitorCondition(part);
          if (!sub) throw new Error(`Empty clause in OR condition "${trimmed}"`);
          return sub;
        }),
      };
    }

    const andParts = splitTopLevelJev(trimmed, "&&");
    if (andParts.length > 1) {
      return {
        all: andParts.map((part) => splitAndParseSingle(part)),
      };
    }

    return splitAndParseSingle(trimmed);
  }

  if (typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Monitor condition must be an expression string or a condition object");
  }

  const obj = input as Record<string, unknown>;

  // Support `{ jev: "price < 50" }` wrapper
  if (typeof obj.jev === "string") {
    return parseMonitorCondition(obj.jev);
  }

  if ("all" in obj) {
    if (!Array.isArray(obj.all) || obj.all.length === 0) {
      throw new Error('Condition "all" must be a non-empty array of conditions');
    }
    return {
      all: obj.all.map((item) => {
        const c = parseMonitorCondition(item);
        if (!c) throw new Error('Condition inside "all" cannot be empty');
        return c;
      }),
    };
  }

  if ("any" in obj) {
    if (!Array.isArray(obj.any) || obj.any.length === 0) {
      throw new Error('Condition "any" must be a non-empty array of conditions');
    }
    return {
      any: obj.any.map((item) => {
        const c = parseMonitorCondition(item);
        if (!c) throw new Error('Condition inside "any" cannot be empty');
        return c;
      }),
    };
  }

  if ("not" in obj) {
    const inner = parseMonitorCondition(obj.not);
    if (!inner) throw new Error('Condition inside "not" cannot be empty');
    return { not: inner };
  }

  const field = obj.field;
  const op = typeof obj.op === "string" ? obj.op.toLowerCase() : "";
  if (!isValidMonitorField(field)) {
    throw new Error(`Invalid or missing monitor condition field "${String(field)}"`);
  }

  if (UNARY_OPS.has(op)) {
    return {
      field,
      op: op as MonitorUnaryOp,
    };
  }

  if (NUMERIC_OPS.has(op)) {
    const rawVal = obj.value;
    const numVal =
      typeof rawVal === "number"
        ? rawVal
        : typeof rawVal === "string" && rawVal.trim() !== ""
          ? Number(rawVal.replace(/^[£$€¥]\s*/, "").replace(/%$/, "").replace(/,/g, "").trim())
          : NaN;
    if (!Number.isFinite(numVal)) {
      throw new Error(`Condition operator "${op}" on "${field}" requires a finite numeric value`);
    }
    return {
      field: field as MonitorNumericField,
      op: op as MonitorNumericOp,
      value: numVal,
    };
  }

  if (STRING_OPS.has(op)) {
    if (isNumericOnlyField(field)) {
      throw new Error(`Text operator "${op}" cannot be used on numeric field "${field}"`);
    }
    if (typeof obj.value !== "string" || !obj.value.length) {
      throw new Error(`Condition operator "${op}" on "${field}" requires a non-empty string value`);
    }
    if (op === "matches_regex") {
      try {
        new RegExp(obj.value);
      } catch {
        throw new Error(`Invalid regex pattern "${obj.value}"`);
      }
    }
    const cond: MonitorStringCondition = {
      field: field as MonitorStringField,
      op: op as MonitorStringOp,
      value: obj.value,
    };
    if (typeof obj.caseSensitive === "boolean") {
      cond.caseSensitive = obj.caseSensitive;
    }
    return cond;
  }

  throw new Error(`Unsupported monitor condition operator "${String(obj.op)}"`);
}

function splitAndParseSingle(clause: string): MonitorCondition {
  const trimmed = clause.trim();
  if (trimmed.startsWith("!(") && trimmed.endsWith(")")) {
    const inner = parseMonitorCondition(trimmed.slice(2, -1));
    if (!inner) throw new Error("Empty negated condition");
    return { not: inner };
  }
  return parseSingleJevClause(trimmed);
}

/**
 * Resolves dot-path values from an arbitrary JSON object (e.g. `json.offers.price`).
 */
export function resolveJsonPath(root: unknown, pathAfterPrefix: string): unknown {
  if (root === null || root === undefined || !pathAfterPrefix) return undefined;
  const parts = pathAfterPrefix.split(".").filter(Boolean);
  let cur: unknown = root;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) {
      const idx = Number(part);
      if (Number.isInteger(idx) && idx >= 0 && idx < cur.length) {
        cur = cur[idx];
      } else {
        // Search first array element that has the property
        const found = cur.find(
          (item) => item && typeof item === "object" && part in (item as Record<string, unknown>),
        );
        cur = found ? (found as Record<string, unknown>)[part] : undefined;
      }
    } else if (typeof cur === "object") {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

/**
 * Extracts a primary numeric price from JSON-LD / structured data or page markdown.
 */
export function extractPrimaryPrice(markdown: string, structuredData?: unknown): number | null {
  // 1. Check structured data (JSON-LD Product / Offer) first
  if (structuredData && typeof structuredData === "object") {
    const candidates = [
      resolveJsonPath(structuredData, "offers.price"),
      resolveJsonPath(structuredData, "offers.lowPrice"),
      resolveJsonPath(structuredData, "price"),
      resolveJsonPath(structuredData, "jsonLd.offers.price"),
      resolveJsonPath(structuredData, "jsonLd.price"),
    ];
    for (const c of candidates) {
      if (typeof c === "number" && Number.isFinite(c) && c >= 0) return c;
      if (typeof c === "string") {
        const cleaned = Number(c.replace(/[^0-9.]/g, ""));
        if (Number.isFinite(cleaned) && cleaned > 0) return cleaned;
      }
    }
  }

  // 2. Fall back to currency patterns in markdown (e.g. $49, $49.99, USD 120, €29.00, £19.99)
  if (!markdown) return null;
  const currencyRegex =
    /(?:[$£€]|USD\s*|EUR\s*|GBP\s*|AUD\s*|CAD\s*)(\d{1,6}(?:,\d{3})*(?:\.\d{1,2})?)\b/i;
  const match = markdown.match(currencyRegex);
  if (match && match[1]) {
    const val = Number(match[1].replace(/,/g, ""));
    if (Number.isFinite(val)) return val;
  }
  return null;
}

export interface LineDiffResult {
  changed: boolean;
  addedLines: string[];
  removedLines: string[];
  addedText: string;
  removedText: string;
  focusedCurrent: string;
  summary: string;
}

/**
 * Computes a clean line-by-line diff between previous and current markdown snapshots,
 * optionally scoped to lines relevant to `watchFor`.
 */
export function computeLineDiff(
  previousMarkdown: string | null | undefined,
  currentMarkdown: string,
  watchFor?: string | null,
): LineDiffResult {
  const normLines = (text: string): string[] =>
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

  const filterByGoal = (lines: string[]): string[] => {
    const goal = (watchFor || "").trim().toLowerCase();
    if (!goal || goal === "any change" || goal === "any") return lines;
    const keywords = goal
      .split(/[^a-z0-9$£€%]+/)
      .filter((w) => w.length >= 3 && !["the", "and", "for", "with", "page", "changes", "change", "new"].includes(w));
    if (keywords.length === 0) return lines;
    const matched: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const lower = lines[i].toLowerCase();
      if (keywords.some((kw) => lower.includes(kw))) {
        matched.push(lines[i]);
        if (i + 1 < lines.length) matched.push(lines[i + 1]);
      }
    }
    return matched.length > 0 ? Array.from(new Set(matched)) : lines;
  };

  const currAll = normLines(currentMarkdown || "");
  const currFocused = filterByGoal(currAll);
  const focusedCurrent = currFocused.slice(0, 60).join("\n");

  if (previousMarkdown === null || previousMarkdown === undefined) {
    return {
      changed: false,
      addedLines: [],
      removedLines: [],
      addedText: "",
      removedText: "",
      focusedCurrent,
      summary: "Initial baseline snapshot captured.",
    };
  }

  const prevAll = normLines(previousMarkdown);
  const prevFocused = filterByGoal(prevAll);

  const prevSet = new Set(prevFocused);
  const currSet = new Set(currFocused);

  const addedLines = currFocused.filter((l) => !prevSet.has(l));
  const removedLines = prevFocused.filter((l) => !currSet.has(l));
  const changed = addedLines.length > 0 || removedLines.length > 0;

  let summary = "No relevant content changes detected.";
  if (changed) {
    const parts: string[] = [];
    if (addedLines.length > 0) {
      parts.push(`+${addedLines.length} added (${addedLines.slice(0, 2).join(" · ").slice(0, 140)})`);
    }
    if (removedLines.length > 0) {
      parts.push(`-${removedLines.length} removed (${removedLines.slice(0, 2).join(" · ").slice(0, 140)})`);
    }
    summary = parts.join("; ");
  }

  return {
    changed,
    addedLines,
    removedLines,
    addedText: addedLines.join("\n"),
    removedText: removedLines.join("\n"),
    focusedCurrent,
    summary,
  };
}

function getFieldValue(field: MonitorField, ctx: MonitorEvalContext): unknown {
  switch (field) {
    case "price":
      return ctx.price !== undefined ? ctx.price : extractPrimaryPrice(ctx.content, ctx.json);
    case "status":
      return ctx.status ?? 200;
    case "urls.added":
      return ctx.urlsAdded ?? 0;
    case "urls.removed":
      return ctx.urlsRemoved ?? 0;
    case "links.count":
      return ctx.linksCount ?? 0;
    case "content":
      return ctx.content ?? "";
    case "title":
      return ctx.title ?? "";
    case "diff.added":
      return ctx.diffAdded ?? "";
    case "diff.removed":
      return ctx.diffRemoved ?? "";
    default:
      if (field.startsWith("json.")) {
        return resolveJsonPath(ctx.json, field.slice(5));
      }
      return undefined;
  }
}

function getPreviousFieldValue(field: MonitorField, ctx: MonitorEvalContext): unknown {
  switch (field) {
    case "price":
      return ctx.previousPrice !== undefined
        ? ctx.previousPrice
        : ctx.previousContent
          ? extractPrimaryPrice(ctx.previousContent)
          : null;
    case "content":
      return ctx.previousContent ?? null;
    case "title":
      return ctx.previousTitle ?? null;
    default:
      return null;
  }
}

function evaluateLeaf(leaf: MonitorLeafCondition, ctx: MonitorEvalContext): MonitorRuleCheck {
  const rule = formatMonitorConditionJev(leaf);
  const rawActual = getFieldValue(leaf.field, ctx);

  if (leaf.op === "exists") {
    const matched =
      rawActual !== null &&
      rawActual !== undefined &&
      (typeof rawActual !== "string" || rawActual.trim().length > 0);
    return { rule, field: leaf.field, op: leaf.op, matched, actual: rawActual };
  }

  if (leaf.op === "not_exists") {
    const matched =
      rawActual === null ||
      rawActual === undefined ||
      (typeof rawActual === "string" && rawActual.trim().length === 0);
    return { rule, field: leaf.field, op: leaf.op, matched, actual: rawActual };
  }

  if (leaf.op === "changed") {
    const prev = getPreviousFieldValue(leaf.field, ctx);
    const matched = prev !== null && prev !== undefined && prev !== rawActual;
    return { rule, field: leaf.field, op: leaf.op, matched, actual: rawActual, expected: prev };
  }

  if (NUMERIC_OPS.has(leaf.op)) {
    const numCond = leaf as MonitorNumericCondition;
    const actualNum =
      typeof rawActual === "number"
        ? rawActual
        : typeof rawActual === "string" && rawActual.trim() !== ""
          ? Number(rawActual.replace(/[^0-9.-]/g, ""))
          : NaN;

    if (!Number.isFinite(actualNum)) {
      return {
        rule,
        field: leaf.field,
        op: leaf.op,
        matched: false,
        actual: rawActual ?? null,
        expected: numCond.value,
      };
    }

    let matched = false;
    switch (numCond.op) {
      case "lt":
        matched = actualNum < numCond.value;
        break;
      case "lte":
        matched = actualNum <= numCond.value;
        break;
      case "gt":
        matched = actualNum > numCond.value;
        break;
      case "gte":
        matched = actualNum >= numCond.value;
        break;
      case "eq":
        matched = Math.abs(actualNum - numCond.value) < 1e-6;
        break;
      case "neq":
        matched = Math.abs(actualNum - numCond.value) >= 1e-6;
        break;
      case "dropped_by_pct": {
        const prev = getPreviousFieldValue(leaf.field, ctx);
        const prevNum = typeof prev === "number" ? prev : NaN;
        if (Number.isFinite(prevNum) && prevNum > 0) {
          const pctDrop = ((prevNum - actualNum) / prevNum) * 100;
          matched = pctDrop >= numCond.value;
        }
        break;
      }
    }

    return {
      rule,
      field: leaf.field,
      op: leaf.op,
      matched,
      actual: actualNum,
      expected: numCond.value,
    };
  }

  // String conditions
  const strCond = leaf as MonitorStringCondition;
  const actualStr = rawActual === null || rawActual === undefined ? "" : String(rawActual);
  const hay = strCond.caseSensitive ? actualStr : actualStr.toLowerCase();
  const needle = strCond.caseSensitive ? strCond.value : strCond.value.toLowerCase();

  let matched = false;
  switch (strCond.op) {
    case "contains":
      matched = hay.includes(needle);
      break;
    case "not_contains":
      matched = !hay.includes(needle);
      break;
    case "equals":
      matched = hay.trim() === needle.trim();
      break;
    case "matches_regex": {
      try {
        const re = new RegExp(strCond.value, strCond.caseSensitive ? "" : "i");
        matched = re.test(actualStr);
      } catch {
        matched = false;
      }
      break;
    }
  }

  const previewActual =
    actualStr.length > 80 ? `${actualStr.slice(0, 77)}...` : actualStr;

  return {
    rule,
    field: leaf.field,
    op: leaf.op,
    matched,
    actual: previewActual,
    expected: strCond.value,
  };
}

/**
 * Evaluates a typesafe MonitorCondition AST against a scraped page/site context.
 */
export function evaluateMonitorCondition(
  condition: MonitorCondition,
  ctx: MonitorEvalContext,
): MonitorConditionEvalResult {
  const jev = formatMonitorConditionJev(condition);

  const evalNode = (
    node: MonitorCondition,
  ): { matched: boolean; checks: MonitorRuleCheck[] } => {
    if ("all" in node) {
      const checks: MonitorRuleCheck[] = [];
      let allMatched = true;
      for (const child of node.all) {
        const res = evalNode(child);
        checks.push(...res.checks);
        if (!res.matched) allMatched = false;
      }
      return { matched: allMatched, checks };
    }
    if ("any" in node) {
      const checks: MonitorRuleCheck[] = [];
      let anyMatched = false;
      for (const child of node.any) {
        const res = evalNode(child);
        checks.push(...res.checks);
        if (res.matched) anyMatched = true;
      }
      return { matched: anyMatched, checks };
    }
    if ("not" in node) {
      const res = evalNode(node.not);
      return { matched: !res.matched, checks: res.checks };
    }
    const check = evaluateLeaf(node, ctx);
    return { matched: check.matched, checks: [check] };
  };

  const { matched, checks } = evalNode(condition);
  const checkSummaries = checks.map((c) => {
    const actualLabel =
      c.actual === null || c.actual === undefined || c.actual === ""
        ? "none"
        : typeof c.actual === "number"
          ? String(c.actual)
          : JSON.stringify(c.actual);
    return `${c.rule} (actual: ${actualLabel})`;
  });

  const summary = matched
    ? `Condition matched: ${checkSummaries.join(", ")}`
    : `Condition not met: ${checkSummaries.join(", ")}`;

  return {
    matched,
    jev,
    summary,
    checks,
  };
}
