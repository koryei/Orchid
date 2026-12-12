/**
 * Hardening primitives of the Amazon WorkLink SDK: bounded input, safe keys,
 * header screening, secret redaction, single-flight credentials, path
 * templating, origin-locked URL construction and query assembly.
 */

/** Maximum nesting depth accepted for one untrusted JSON payload. */
export const MAX_INPUT_DEPTH = 32;
/** Maximum number of object keys accepted for one untrusted payload. */
export const MAX_INPUT_KEYS = 4096;
/** Maximum length accepted for one untrusted string. */
export const MAX_STRING_LENGTH = 262144;

const GADGETS = new Set(["__proto__", "constructor", "prototype"]);
const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const SENSITIVE = /^(?:authorization|.*(?:cookie|secret|token|password|api[_-]?key))$/i;
const SECRET =
  /\b(?:bearer\s+[A-Za-z0-9._~+/-]{8,}=*|aws4-hmac-sha256\s+[^\s,]+|AQoDYXdz[A-Za-z0-9+/=]{8,})/gi;
const REDACTED = "[REDACTED]";

/** Matches `.` or `..` path segments, including percent-encoded dot segments. */
const DOT_SEGMENT = /(^|\/)(?:\.|%2e){1,2}(?:\/|$)/i;
/** Matches an absolute URI with a scheme, e.g. `https://host` or `file:`. */
const ABSOLUTE_URI = /^[A-Za-z][A-Za-z0-9+.-]*:/;
const FOREIGN = "Refusing foreign origin";

/** Raised when untrusted input would be unsafe to forward. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** True when `key` is not a prototype-pollution gadget. */
export function isSafeKey(key: string): boolean {
  return !GADGETS.has(key);
}

/** Rejects `__proto__`, `constructor` and `prototype` keys. */
export function assertSafeKey(key: string): void {
  if (GADGETS.has(key)) {
    throw new UnsafeInputError(`Refusing unsafe object key: ${key}`);
  }
}

/** Rejects header names that are not RFC 7230 tokens and values with CR, LF or NUL. */
export function assertSafeHeader(name: string, value: string): void {
  if (!TOKEN.test(name)) {
    throw new UnsafeInputError(`Refusing invalid header name: ${name}`);
  }
  if (CONTROL.test(value)) {
    throw new UnsafeInputError(`Refusing unsafe header value: ${name}`);
  }
}

/** Rejects control characters in query parameter names or values. */
export function assertSafeQueryPart(kind: string, value: string): void {
  if (CONTROL.test(value)) {
    throw new UnsafeInputError(`Refusing ${kind} with control characters`);
  }
}

/**
 * Walks an untrusted payload and rejects dangerous keys, excessive nesting
 * depth, too many keys or oversized strings before any schema sees it.
 */
export function assertBounded(value: unknown): void {
  let keys = 0;
  const walk = (node: unknown, depth: number): void => {
    if (depth > MAX_INPUT_DEPTH) {
      throw new UnsafeInputError(`Payload exceeds maximum depth of ${MAX_INPUT_DEPTH}`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        throw new UnsafeInputError(`String exceeds maximum length of ${MAX_STRING_LENGTH}`);
      }
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      assertSafeKey(key);
      keys += 1;
      if (keys > MAX_INPUT_KEYS) {
        throw new UnsafeInputError(`Payload exceeds maximum key count of ${MAX_INPUT_KEYS}`);
      }
      walk(child, depth + 1);
    }
  };
  walk(value, 0);
}

/** Deep-copies a payload while rejecting prototype-pollution keys and unbounded nesting. */
export function sanitizePayload<T>(value: T): T {
  const copy = (node: unknown, depth: number): unknown => {
    if (depth > MAX_INPUT_DEPTH) {
      throw new UnsafeInputError(`Payload exceeds maximum depth of ${MAX_INPUT_DEPTH}`);
    }
    if (Array.isArray(node)) {
      return node.map((item) => copy(item, depth + 1));
    }
    if (node === null || typeof node !== "object") {
      return node;
    }
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      assertSafeKey(key);
      out[key] = copy(child, depth + 1);
    }
    return out;
  };
  return copy(value, 0) as T;
}

function redactValue(value: unknown, depth: number): unknown {
  if (typeof value === "string") {
    return value.replace(SECRET, REDACTED);
  }
  if (depth > 64) {
    return "[TRUNCATED]";
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE.test(key) ? REDACTED : redactValue(child, depth + 1);
  }
  return out;
}

/** Removes credential-bearing fields and token-shaped substrings from a value. */
export function redactSecrets(value: unknown): unknown {
  return redactValue(value, 0);
}

/** Removes token-shaped substrings from a free-form message. */
export function redactMessage(message: string): string {
  return message.replace(SECRET, REDACTED);
}

/** A source of short-lived credentials. */
export interface CredentialSource {
  get(): Promise<string>;
}

/**
 * Single-flight credential cache: concurrent callers share exactly one
 * in-flight refresh and a failed refresh leaves no cached value behind.
 */
export class SingleFlightCredentials implements CredentialSource {
  private readonly refresh: () => Promise<string>;
  private readonly ttlMs: number;
  private inflight: Promise<string> | null = null;
  private cached: { token: string; expiresAt: number } | null = null;
  private refreshes = 0;

  constructor(refresh: () => Promise<string>, ttlMs = 300_000) {
    this.refresh = refresh;
    this.ttlMs = ttlMs;
  }

  /** Number of refresh attempts performed so far. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Drops the cached token so the next `get` refreshes. */
  invalidate(): void {
    this.cached = null;
  }

  get(): Promise<string> {
    const cached = this.cached;
    if (cached !== null && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached.token);
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = this.refreshOnce();
    this.inflight = pending;
    return pending;
  }

  private async refreshOnce(): Promise<string> {
    this.refreshes += 1;
    try {
      const token = await this.refresh();
      assertSafeHeader("Authorization", token);
      this.cached = { token, expiresAt: Date.now() + this.ttlMs };
      return token;
    } finally {
      this.inflight = null;
    }
  }
}

/** Substitutes `{name}` placeholders with percent-encoded parameter values. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function assertTraversalFree(segment: string): void {
  let decoded: string;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    throw new UnsafeInputError("Refusing malformed percent-encoding");
  }
  if (decoded.includes("..") || decoded.includes("\\")) {
    throw new UnsafeInputError("Refusing path traversal");
  }
}

/** Resolves `path` against `baseUrl`, refusing anything that escapes the origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (ABSOLUTE_URI.test(path) || relative.startsWith("//") || relative.includes("\\")) {
    throw new Error(FOREIGN);
  }
  const bare = (relative.split("#")[0] ?? "").split("?")[0] ?? "";
  if (DOT_SEGMENT.test(bare)) {
    throw new UnsafeInputError("Refusing path traversal");
  }
  for (const segment of bare.split("/")) {
    assertTraversalFree(segment);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN);
  }
  return url.toString();
}

/** Value accepted for a single query parameter. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/**
 * Inserts query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped and array values are repeated once per item.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    assertSafeQueryPart("query parameter name", key);
    for (const item of typeof value === "object" ? value : [String(value)]) {
      assertSafeQueryPart("query parameter value", item);
      entries.push([key, item]);
    }
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const at = path.indexOf("#");
  const head = at < 0 ? path : path.slice(0, at);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${at < 0 ? "" : path.slice(at)}`;
}
