/**
 * Hardening primitives shared by the NotificationHubs SDK client and MCP server:
 * origin pinning, path-parameter validation, prototype-pollution-safe JSON,
 * header sanitisation, payload budgets, secret redaction and single-flight
 * token refresh.
 */

/** Hard ceiling for a serialised JSON request body, in characters. */
export const MAX_JSON_CHARS = 1_000_000;

/** Hard ceiling for the nesting depth of untrusted JSON. */
export const MAX_JSON_DEPTH = 24;

/** Error raised when untrusted input violates a hardening rule. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

const BLOCKED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** True when `key` is a prototype-pollution vector. */
export function isBlockedKey(key: string): boolean {
  return BLOCKED_KEYS.has(key);
}

/** True when `value` contains ASCII control characters (including CR/LF and NUL). */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/**
 * Encode a single path parameter.
 *
 * Values that could restructure the request target (control characters,
 * backslashes) are rejected; everything else is percent-encoded so `../`,
 * `%2e%2e` and encoded slashes stay inside one segment.
 */
export function encodePathSegment(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new SecurityError(`Invalid path parameter "${name}": expected a non-empty string`);
  }
  if (hasControlChars(value)) {
    throw new SecurityError(`Invalid path parameter "${name}": control characters are not allowed`);
  }
  if (value.includes("\\")) {
    throw new SecurityError(`Invalid path parameter "${name}": backslashes are not allowed`);
  }
  return encodeURIComponent(value);
}

/** Validate a header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError("Invalid header name");
  }
  return name;
}

/** Reject CRLF/control-character header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  if (hasControlChars(value)) {
    throw new SecurityError("Invalid control character in header value");
  }
  return value;
}

/**
 * Deep-copy a JSON value while dropping `__proto__`, `constructor` and
 * `prototype` keys, rejecting non-finite numbers, non-JSON values and
 * over-deep nesting. Objects are rebuilt with a null prototype.
 */
export function sanitizeJson<T>(value: T): T {
  return sanitizeValue(value, 0) as T;
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new SecurityError(`JSON payload nesting exceeds ${MAX_JSON_DEPTH} levels`);
  }
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new SecurityError("JSON payload contains a non-finite number");
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry: unknown) => sanitizeValue(entry, depth + 1));
  }
  if (typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(source)) {
      if (isBlockedKey(key)) {
        continue;
      }
      out[key] = sanitizeValue(source[key], depth + 1);
    }
    return out;
  }
  throw new SecurityError(`Unsupported JSON value of type ${typeof value}`);
}

/** Enforce the serialised payload ceiling. */
export function assertPayloadBudget(text: string, maxChars: number = MAX_JSON_CHARS): string {
  if (text.length > maxChars) {
    throw new SecurityError(`JSON payload exceeds ${maxChars} characters`);
  }
  return text;
}

/** Limits applied to untrusted JSON by {@link jsonBudgetIssue}. */
export interface JsonBudget {
  readonly maxDepth?: number;
  readonly maxNodes?: number;
  readonly maxChars?: number;
}

/**
 * Walk untrusted JSON iteratively (no recursion, so a hostile deeply nested
 * document cannot exhaust the stack) and return the first budget violation.
 */
export function jsonBudgetIssue(value: unknown, budget: JsonBudget = {}): string | null {
  const maxDepth = budget.maxDepth ?? MAX_JSON_DEPTH;
  const maxNodes = budget.maxNodes ?? 10_000;
  const maxChars = budget.maxChars ?? MAX_JSON_CHARS;
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  let chars = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    nodes += 1;
    if (nodes > maxNodes) {
      return `JSON payload exceeds ${maxNodes} nodes`;
    }
    if (depth > maxDepth) {
      return `JSON payload nesting exceeds ${maxDepth} levels`;
    }
    if (typeof node === "string") {
      chars += node.length;
      if (chars > maxChars) {
        return `JSON payload exceeds ${maxChars} characters`;
      }
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, item] of Object.entries(node as Record<string, unknown>)) {
        chars += key.length;
        stack.push({ node: item, depth: depth + 1 });
      }
    }
  }
  return null;
}

const SECRET_PATTERNS: readonly { re: RegExp; replacement: string }[] = [
  { re: /Bearer\s+[A-Za-z0-9._~+/=-]+/gi, replacement: "Bearer [REDACTED]" },
  { re: /(SharedAccessKey=)[^;\s"']+/gi, replacement: "$1[REDACTED]" },
  { re: /([?&]sig=)[^&"'\s]+/gi, replacement: "$1[REDACTED]" },
  { re: /((?:primary|secondary)(?:Key|ConnectionString)\s*[:=]\s*)[^\s|,;]+/gi, replacement: "$1[REDACTED]" },
  {
    re: /("(?:primaryKey|secondaryKey|primaryConnectionString|secondaryConnectionString|access_token|refresh_token|id_token|client_secret)"\s*:\s*")[^"]*"/gi,
    replacement: '$1[REDACTED]"',
  },
];

/**
 * Remove bearer tokens, SAS keys and other credentials from text that may be
 * surfaced in errors, tool results or logs.
 */
export function redactSecrets(text: string, extraSecrets: readonly string[] = []): string {
  let out = text;
  const secrets = [...extraSecrets]
    .filter((secret) => secret.length >= 4)
    .sort((a, b) => b.length - a.length);
  for (const secret of secrets) {
    out = out.split(secret).join("[REDACTED]");
  }
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern.re, pattern.replacement);
  }
  return out;
}

/** Acquires a fresh bearer token. */
export type TokenProvider = () => Promise<string>;

/** Options for {@link TokenCache}. */
export interface TokenCacheOptions {
  /** Token lifetime in milliseconds; `0` (default) means no expiry. */
  readonly ttlMs?: number;
  /** Clock injection for deterministic tests. */
  readonly now?: () => number;
}

/**
 * Single-flight bearer-token cache.
 *
 * Concurrent callers share one in-flight refresh, so a burst of parallel
 * requests can never race two OAuth refreshes against each other and leak or
 * overwrite a freshly issued token.
 */
export class TokenCache {
  private readonly provider: TokenProvider;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private token: string | null = null;
  private expiresAt = Number.POSITIVE_INFINITY;
  private inFlight: Promise<string> | null = null;

  constructor(provider: TokenProvider, options: TokenCacheOptions = {}) {
    this.provider = provider;
    this.ttlMs = options.ttlMs ?? 0;
    this.now = options.now ?? (() => Date.now());
  }

  /** Currently cached token, if any. */
  get current(): string | null {
    return this.token;
  }

  /** Resolve a token, refreshing at most once for all concurrent callers. */
  async get(): Promise<string> {
    if (this.token !== null && this.now() < this.expiresAt) {
      return this.token;
    }
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    const flight = this.provider()
      .then((token: string) => {
        this.token = token;
        this.expiresAt = this.ttlMs > 0 ? this.now() + this.ttlMs : Number.POSITIVE_INFINITY;
        return token;
      })
      .finally(() => {
        this.inFlight = null;
      });
    this.inFlight = flight;
    return flight;
  }

  /** Drop the cached token (for example after an HTTP 401). */
  invalidate(): void {
    this.token = null;
    this.expiresAt = Number.POSITIVE_INFINITY;
  }
}
