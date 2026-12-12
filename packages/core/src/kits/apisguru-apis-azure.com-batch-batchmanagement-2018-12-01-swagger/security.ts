/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper is pure, allocation-light and dependency free so the whole SDK
 * keeps its zero-runtime-dependency promise.
 */

/** Keys that can poison an object prototype if they are copied blindly. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum accepted nesting depth for an untrusted payload. */
export const MAX_DEPTH = 64;

/** Maximum accepted number of values inside an untrusted payload. */
export const MAX_NODES = 20_000;

/** C0/C1 control characters, including CR and LF. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Credential shapes scrubbed from every message that can reach a caller. */
const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  /\b(?:sig|se|sp|sv|skoid|sharedaccesssignature)=[^&\s"']+/gi,
];

/**
 * Remove credentials from arbitrary text.
 *
 * `secrets` holds exact live values (a bearer token, a shared key) which are
 * replaced verbatim; well-known credential shapes are replaced as well so a
 * token echoed by an upstream error body never reaches a log or a tool result.
 */
export function redact(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length > 0) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  return out;
}

/**
 * Scrub credentials from a structured value, dropping polluting keys while the
 * copy is rebuilt. Depth is bounded so a hostile response cannot overflow the
 * stack while it is being sanitised.
 */
export function redactValue(value: unknown, secrets: readonly string[] = [], depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return redact(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secrets, depth + 1));
  }
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = redactValue(item, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

/** True when a value is a prototype-polluting key. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** True when a string contains a control character (CR/LF/NUL included). */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/**
 * Detect a path-traversal or origin-override attempt in a single path segment.
 *
 * Raw, percent-encoded and double/triple-encoded forms are decoded before the
 * check, so `%2e%2e%2f`, `..%2f`, `%2e%2e/` and `..\` are all rejected, as are
 * embedded slashes, backslashes, control characters and scheme separators.
 */
export function isUnsafePathSegment(value: string): boolean {
  if (value.includes("..") || value.includes("/") || value.includes("\\") || value.includes(":")) {
    return true;
  }
  if (hasControlChars(value)) {
    return true;
  }
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return true;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\") || decoded.includes(":")) {
    return true;
  }
  return hasControlChars(decoded);
}

/**
 * Iteratively walk an untrusted value and reject prototype-pollution keys and
 * pathological nesting.
 *
 * The walk keeps its own explicit stack, so a payload nested thousands of
 * levels deep can never exhaust the JavaScript call stack, and the node budget
 * bounds the work done for any single request.
 */
export function assertSafeValue(value: unknown, label = "body"): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error(`Oversized ${label}: more than ${MAX_NODES} values`);
    }
    if (frame.depth > MAX_DEPTH) {
      throw new Error(`Oversized ${label}: nesting deeper than ${MAX_DEPTH}`);
    }
    const node = frame.node;
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: frame.depth + 1 });
      }
      continue;
    }
    if (typeof node === "object" && node !== null) {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Unsafe object key in ${label}: ${key}`);
        }
        stack.push({ node: record[key], depth: frame.depth + 1 });
      }
    }
  }
}
