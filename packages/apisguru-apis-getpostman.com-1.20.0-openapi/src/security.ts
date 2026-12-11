/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * They neutralise hostile input that a public API client must never forward:
 * CRLF header injection, encoded path traversal, prototype pollution keys,
 * oversized or deeply nested payloads, and secret leakage into error text.
 */

const CRLF = /[\r\n]/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const SLASH = /[\\/]/;
const DOT_SEGMENT = /(?:^|[\\/])\.\.?(?:$|[\\/])/;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const DECODE_PASSES = 3;
const MAX_DEPTH = 10;
const MAX_NODES = 20_000;
const MAX_TEXT = 1_000_000;

const SECRETS: readonly RegExp[] = [
  /(Bearer\s+)[^\s"',;]+/gi,
  /\b(PMAK-)[A-Za-z0-9-]{4,}/g,
  /((?:api[_-]?key|access[_-]?token|refresh[_-]?token|authorization)["'\s:=]+)[^\s"',;]{4,}/gi,
];

/** Reject a header value that could split the request into two messages. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject keys that would mutate an object prototype when assigned. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Decode a value up to {@link DECODE_PASSES} times.
 *
 * Attackers hide traversal behind layers of percent-encoding (`%252e%252e`),
 * so every value is inspected in its fully decoded form.
 */
function decodeRepeatedly(text: string): string {
  let probe = text;
  for (let pass = 0; pass < DECODE_PASSES; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(probe);
    } catch {
      return probe;
    }
    if (next === probe) return probe;
    probe = next;
  }
  return probe;
}

/** True when a path parameter cannot escape its own URL segment. */
export function isSafePathValue(value: string): boolean {
  const probe = decodeRepeatedly(value);
  return !CONTROL.test(probe) && !SLASH.test(probe) && !DOT_SEGMENT.test(probe);
}

/** Throw unless a path parameter stays inside its own URL segment. */
export function assertSafePathValue(value: string, key: string): void {
  if (!isSafePathValue(value)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
}

interface Budget {
  nodes: number;
  text: number;
}

function inspect(value: unknown, depth: number, budget: Budget, rejectKeys: boolean): string | null {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) return "Payload has too many values";
  if (depth > MAX_DEPTH) return "Payload nesting is too deep";
  if (typeof value === "string") {
    budget.text += value.length;
    return budget.text > MAX_TEXT ? "Payload text is too large" : null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const problem = inspect(item, depth + 1, budget, rejectKeys);
      if (problem !== null) return problem;
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isForbiddenKey(key)) {
        if (rejectKeys) return `Forbidden object key: ${key}`;
        continue;
      }
      const problem = inspect(record[key], depth + 1, budget, rejectKeys);
      if (problem !== null) return problem;
    }
  }
  return null;
}

/**
 * Describe what is wrong with a payload, or `null` when it is acceptable.
 *
 * `rejectKeys` makes prototype pollution keys an error instead of silently
 * dropping them, which is what a strict MCP schema wants.
 */
export function payloadProblem(value: unknown, rejectKeys = false): string | null {
  return inspect(value, 0, { nodes: 0, text: 0 }, rejectKeys);
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function strip(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(strip);
  if (value !== null && typeof value === "object" && isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (isForbiddenKey(key)) continue;
      out[key] = strip(item);
    }
    return out;
  }
  return value;
}

/**
 * Validate a JSON payload and drop every prototype pollution key.
 *
 * Throws when the payload is oversized or nested too deeply, so a hostile
 * body cannot exhaust the stack of a downstream consumer.
 */
export function sanitizePayload(value: unknown): unknown {
  const problem = payloadProblem(value);
  if (problem !== null) throw new Error(problem);
  return strip(value);
}

/** Mask credentials so an error message can never leak a token. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRETS) {
    out = out.replace(pattern, (_match: string, prefix: string) => `${prefix}[redacted]`);
  }
  return out;
}
