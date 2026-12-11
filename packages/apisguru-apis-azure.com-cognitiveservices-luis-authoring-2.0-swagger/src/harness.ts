/**
 * Hostile-input hardening helpers for the LUIS Authoring SDK.
 *
 * Every helper is pure and dependency-free so the SDK bundle stays small.
 */

/** Longest single path/query/header value the SDK accepts. */
export const MAX_INPUT_LENGTH = 8_192;

/** Deepest JSON body the SDK accepts before refusing it. */
export const MAX_BODY_DEPTH = 32;

/** Most values one query object may carry. */
export const MAX_QUERY_KEYS = 256;

const TRAVERSAL_PATTERNS: readonly RegExp[] = [
  /\.\./,
  /%2e/i,
  /%252e/i,
  /%c0%ae/i,
  /%c0%2f/i,
  /%c0%af/i,
  /%c1%9c/i,
  /%2f/i,
  /%5c/i,
  /\\/,
];

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const SECRET_PATTERNS: readonly RegExp[] = [
  /(Ocp-Apim-Subscription-Key\s*[:=]\s*)\S+/gi,
  /((?:api[-_]?key|subscription[-_]?key|authorization|bearer|token|secret)["']?\s*[:=]\s*["']?)[^\s"',;]+/gi,
];

/** Replace anything that looks like a credential with a fixed mask. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (_match, prefix: string) => `${prefix}[REDACTED]`);
  }
  return out;
}

/** Redact a known credential value (and anything credential-shaped) from text. */
export function maskSecret(text: string, secret: string | undefined): string {
  const masked = redactSecrets(text);
  if (!secret || secret.length < 4) {
    return masked;
  }
  return masked.split(secret).join("[REDACTED]");
}

/** True when `value` contains a traversal / encoding-evasion sequence. */
export function hasTraversal(value: string): boolean {
  for (const pattern of TRAVERSAL_PATTERNS) {
    if (pattern.test(value)) {
      return true;
    }
  }
  return /[\u0000-\u001f\u007f]/.test(value);
}

/**
 * Refuse a path or query value that could escape its segment:
 * `..`, encoded dots/slashes, backslashes, control characters, or
 * anything longer than {@link MAX_INPUT_LENGTH}.
 */
export function assertSafeSegment(value: string, label: string): string {
  if (value.length > MAX_INPUT_LENGTH) {
    throw new Error(`Input too long for ${label}`);
  }
  if (hasTraversal(value)) {
    throw new Error(`Path traversal blocked in ${label}`);
  }
  return value;
}

/** Refuse header names/values that could split the request or smuggle data. */
export function assertSafeHeader(name: string, value: string): void {
  if (!/^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_INPUT_LENGTH) {
    throw new Error(`Input too long for header ${name}`);
  }
}

/** Refuse a request path that could escape the configured origin. */
export function assertSafePath(path: string): string {
  if (path.length > MAX_INPUT_LENGTH * 8) {
    throw new Error("Path too long");
  }
  if (/[\\\u0000-\u001f\u007f]/.test(path)) {
    throw new Error("Illegal character in request path");
  }
  if (path.startsWith("//")) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (/(^|\/)\.\.(\/|$)/.test(path) || /%2e|%2f|%5c|%00/i.test(path)) {
    throw new Error("Path traversal blocked in request path");
  }
  return path;
}

/** True when `key` would write through the prototype chain. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** True when a record carries a prototype-polluting key. */
export function hasDangerousKey(record: Record<string, unknown>): boolean {
  return Object.keys(record).some((key) => isDangerousKey(key));
}

/** Deeply copy untrusted JSON, dropping prototype-polluting keys. */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (isDangerousKey(key)) {
      continue;
    }
    out[key] = sanitizeJson(entry, depth + 1);
  }
  return out;
}

/** Validate and copy a query object. */
export function sanitizeQuery(query: Record<string, unknown>): Record<string, string | number | boolean> {
  const keys = Object.keys(query);
  if (keys.length > MAX_QUERY_KEYS) {
    throw new Error("Too many query parameters");
  }
  const out: Record<string, string | number | boolean> = Object.create(null) as Record<string, string | number | boolean>;
  for (const key of keys) {
    if (isDangerousKey(key)) {
      throw new Error(`Prototype pollution blocked in query key "${key}"`);
    }
    const value = query[key];
    if (value === null || value === undefined) {
      continue;
    }
    if (typeof value === "object") {
      throw new Error(`Unsupported query value for "${key}"`);
    }
    out[key] = assertSafeSegment(String(value), `query parameter ${key}`);
  }
  return out;
}

/** Serialise a request body after sanitising it. */
export function encodeBody(rawBody: string | undefined, body: unknown): string | undefined {
  if (rawBody !== undefined) {
    if (rawBody.length > MAX_INPUT_LENGTH * 64) {
      throw new Error("Raw body too large");
    }
    return rawBody;
  }
  if (body === undefined) {
    return undefined;
  }
  if (body !== null && typeof body === "object") {
    return JSON.stringify(sanitizeJson(body));
  }
  return String(body);
}

/** Shape metrics gathered while walking an untrusted JSON value. */
export interface JsonMetrics {
  readonly depth: number;
  readonly nodes: number;
}

/**
 * Walk `value` iteratively (never recursing, so a hostile payload cannot blow
 * the stack) and refuse anything deeper than `maxDepth` or larger than
 * `maxNodes` entries.
 */
export function jsonMetrics(value: unknown, maxDepth = MAX_BODY_DEPTH, maxNodes = 100_000): JsonMetrics {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let depth = 0;
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Payload too large");
    }
    if (item.depth > maxDepth) {
      throw new Error("Payload nesting too deep");
    }
    depth = Math.max(depth, item.depth);
    const current = item.value;
    if (Array.isArray(current)) {
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      for (const entry of Object.values(current as Record<string, unknown>)) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    } else if (typeof current === "string" && current.length > MAX_INPUT_LENGTH * 64) {
      throw new Error("Payload string too large");
    }
  }
  return { depth, nodes };
}

/** Boolean form of {@link jsonMetrics} for Zod refinements. */
export function jsonIsSafe(value: unknown): boolean {
  try {
    jsonMetrics(value);
    return true;
  } catch {
    return false;
  }
}

/** In-flight token refreshes, keyed by refresh scope (mutex against stampedes). */
const refreshLocks = new Map<string, Promise<string>>();

/** Refresh an OAuth token at most once per scope, sharing the in-flight request. */
export async function refreshAccessToken(scope: string, refresher: () => Promise<string>): Promise<string> {
  const pending = refreshLocks.get(scope);
  if (pending) {
    return pending;
  }
  const started = refresher().then(
    (token) => {
      refreshLocks.delete(scope);
      return token;
    },
    (error: unknown) => {
      refreshLocks.delete(scope);
      throw error;
    }
  );
  refreshLocks.set(scope, started);
  return started;
}
/** True when `path` embeds an absolute URL (origin-override / SSRF attempt). */
export function hasSchemeOverride(path: string): boolean {
  return /^\/?(?:[a-zA-Z][a-zA-Z0-9+.-]*:)?\/\//.test(path) || /^\/?[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(path);
}
