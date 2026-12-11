/**
 * Web-Standards transport helpers shared by the SDK client.
 *
 * Only `URL`, `URLSearchParams`, `Headers`, `AbortController` and `fetch` are
 * used, so the client stays zero-dependency and runs on any modern runtime.
 * The helpers also enforce the hostile-input boundaries (origin locking,
 * header hygiene, prototype-pollution stripping, payload budgets, secret
 * redaction) that the red-team regression suite exercises.
 */

/** Query parameter values accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

const HTTP_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "upgrade",
]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Maximum nesting depth accepted in a JSON payload. */
export const MAX_JSON_DEPTH = 32;
/** Maximum length of a single JSON string value. */
export const MAX_JSON_STRING_LENGTH = 1_000_000;
/** Maximum length of a JSON property name. */
export const MAX_JSON_KEY_LENGTH = 256;

/** Reports whether `key` is safe to assign onto a plain object. */
export function isSafeKey(key: string): boolean {
  return !DANGEROUS_KEYS.has(key);
}

/**
 * Validates a header name/value pair.
 *
 * @throws Error for malformed names, CRLF/NUL injection and headers that
 * would let a caller override the request target.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Refusing to override the ${name} header`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid header value for ${name}`);
  }
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute, credentialed, backslash-smuggled or control-character paths that
 * could escape that origin.
 *
 * @throws Error when the base URL is not HTTP(S) or the resolved URL is not on
 * the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (!HTTP_PROTOCOLS.has(base.protocol)) {
    throw new Error(`Refusing non-HTTP origin: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Refusing origin with embedded credentials");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\") || CONTROL_CHARS.test(relative)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped; array values are repeated once per item.
 */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, item);
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Encodes one path segment so a value can never escape its slot: slashes,
 * percent escapes, control characters and bare `.`/`..` dot segments are all
 * neutralised.
 */
export function segment(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Path parameter contains control characters");
  }
  const encoded = encodeURIComponent(value);
  if (encoded === "." || encoded === "..") {
    return encoded.replace(/\./g, "%2E");
  }
  return encoded;
}

/** Path parameter values accepted by {@link fillPath}. */
export type PathValue = string | number | boolean | undefined;

/**
 * Substitutes `{name}` placeholders in an OpenAPI path template.
 *
 * @throws Error when a placeholder has no supplied value.
 */
export function fillPath(template: string, params: Record<string, PathValue>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return segment(String(value));
  });
}

/**
 * Rebuilds a JSON value with prototype-less objects, dropping `__proto__`,
 * `constructor` and `prototype` keys at every level.
 *
 * @throws Error when the payload nests deeper than {@link MAX_JSON_DEPTH}.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload exceeds maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [key, item] of Object.entries(value)) {
      if (isSafeKey(key)) {
        out[key] = sanitizeJson(item, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/**
 * Iteratively checks a JSON value against nesting, node, key and string
 * budgets without recursing, so hostile payloads can never blow the stack.
 *
 * @returns a human readable problem description, or `null` when within budget.
 */
export function checkJsonBudget(value: unknown, maxDepth: number, maxNodes: number): string | null {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      return `JSON payload exceeds ${maxNodes} nodes`;
    }
    if (entry.depth > maxDepth) {
      return `JSON payload exceeds ${maxDepth} levels of nesting`;
    }
    if (typeof entry.node === "string" && entry.node.length > MAX_JSON_STRING_LENGTH) {
      return `JSON string exceeds ${MAX_JSON_STRING_LENGTH} characters`;
    }
    if (Array.isArray(entry.node)) {
      for (const item of entry.node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
    } else if (entry.node !== null && typeof entry.node === "object") {
      for (const [key, item] of Object.entries(entry.node)) {
        if (key.length > MAX_JSON_KEY_LENGTH) {
          return `JSON property name exceeds ${MAX_JSON_KEY_LENGTH} characters`;
        }
        stack.push({ node: item, depth: entry.depth + 1 });
      }
    }
  }
  return null;
}

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, "$1[REDACTED]"],
  [
    /((?:X-Amz-Security-Token|Authorization|access_token|refresh_token|id_token|client_secret|token)=)[^&;\s"']+/gi,
    "$1[REDACTED]",
  ],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED]"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, "[REDACTED]"],
];

/** Removes bearer tokens, session tokens, access key ids and JWTs from text. */
export function redactSecrets(text: string): string {
  let redacted = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted;
}

/** Extracts a short, bounded error detail from an API response body. */
export function errorDetail(body: unknown): string {
  if (body === null || typeof body !== "object") {
    return "";
  }
  const message = (body as { message?: unknown }).message;
  if (typeof message !== "string" || message.length === 0) {
    return "";
  }
  return `: ${message.slice(0, 200)}`;
}

/** Statuses worth retrying with backoff. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Parses a response body, falling back to raw text for non-JSON payloads. */
export function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Resolves after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Computes the backoff delay for `attempt`, honouring a `Retry-After` header
 * (in seconds) and otherwise growing linearly from `baseDelayMs`.
 */
export function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Deterministic, dependency-free hash used for request idempotency tokens. */
export function stableHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
