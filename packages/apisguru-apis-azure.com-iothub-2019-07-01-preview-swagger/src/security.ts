/**
 * Defense-in-depth helpers shared by the SDK client and the MCP server:
 * origin pinning, path-traversal rejection, prototype-pollution filtering,
 * header/CRLF validation, bounded JSON traversal and secret redaction.
 */

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(?:^|[\\/])\.\.(?:[\\/]|$)/;
const BEARER_TOKEN = /Bearer\s+[^\s"',;]+/gi;
const AUTHORIZATION_PAIR = /(authorization["']?\s*[:=]\s*)["']?[^"',;\s]+/gi;

/** Maximum accepted length of a single HTTP header value. */
export const MAX_HEADER_VALUE_LENGTH = 8192;
/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_JSON_DEPTH = 32;
/** Maximum accepted node count of a JSON payload. */
export const MAX_JSON_NODES = 20_000;

/** True for keys that can mutate object prototypes when merged. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Validate an HTTP header name, rejecting prototype keys and separators. */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name) || isUnsafeKey(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CRLF, NUL and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value exceeds maximum length");
  }
  return value;
}

/**
 * Reject traversal, separators and control characters in a path parameter.
 * Percent-encoded payloads are decoded up to three times so that
 * `%2e%2e%2f` and double-encoded `%252e%252e` cannot slip through.
 */
export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  const levels: string[] = [raw];
  let current = raw;
  for (let i = 0; i < 3; i += 1) {
    let next = current;
    try {
      next = decodeURIComponent(current);
    } catch {
      next = current;
    }
    if (next === current) break;
    levels.push(next);
    current = next;
  }
  for (const candidate of levels) {
    if (
      candidate.includes("..") ||
      candidate.includes("/") ||
      candidate.includes("\\") ||
      CONTROL_CHARS.test(candidate)
    ) {
      throw new Error("Unsafe path parameter");
    }
  }
  return encodeURIComponent(raw);
}

/** Reject path templates that can escape their origin or contain traversal. */
export function assertSafePathTemplate(template: string): string {
  if (
    !template.startsWith("/") ||
    template.startsWith("//") ||
    template.includes("\\") ||
    CONTROL_CHARS.test(template) ||
    TRAVERSAL.test(template)
  ) {
    throw new Error("Unsafe path template");
  }
  return template;
}

/** Deep-copy a JSON value while dropping prototype-polluting keys. */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload exceeds maximum nesting depth");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (isUnsafeKey(key)) continue;
    out[key] = sanitizeJson(entry, depth + 1);
  }
  return out;
}

/** Return the first prototype-polluting key found anywhere in a JSON value. */
export function findUnsafeKey(value: unknown): string | null {
  const stack: unknown[] = [value];
  const seen: Set<object> = new Set();
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === null || typeof current !== "object") continue;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const [key, entry] of Object.entries(current)) {
      if (isUnsafeKey(key)) return key;
      stack.push(entry);
    }
  }
  return null;
}

/**
 * Iteratively measure a JSON value without recursion, returning an error
 * message when it exceeds the given depth or node budget.
 */
export function inspectJsonShape(value: unknown, maxDepth: number, maxNodes: number): string | null {
  let nodes = 0;
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) break;
    nodes += 1;
    if (nodes > maxNodes) {
      return `Payload exceeds maximum node count (${maxNodes})`;
    }
    if (current.depth > maxDepth) {
      return `Payload exceeds maximum nesting depth (${maxDepth})`;
    }
    const entry = current.value;
    if (Array.isArray(entry)) {
      for (const item of entry) {
        stack.push({ value: item, depth: current.depth + 1 });
      }
    } else if (entry !== null && typeof entry === "object") {
      for (const item of Object.values(entry)) {
        stack.push({ value: item, depth: current.depth + 1 });
      }
    }
  }
  return null;
}

/** Strip bearer tokens and a known secret from a message before it is surfaced. */
export function redactSecrets(message: string, secret?: string): string {
  let out = message.replace(BEARER_TOKEN, "Bearer [REDACTED]");
  out = out.replace(AUTHORIZATION_PAIR, "$1[REDACTED]");
  if (secret !== undefined && secret.length > 0) {
    out = out.split(secret).join("[REDACTED]");
  }
  return out;
}
