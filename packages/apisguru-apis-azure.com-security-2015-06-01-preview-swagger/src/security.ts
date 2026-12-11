/**
 * Hardened, dependency-free security primitives shared by the SDK transport.
 *
 * Every helper here is written so that hostile input is refused with a plain
 * `Error` before it can reach `fetch`, `URL`, `Headers`, `JSON.parse` or a Zod
 * schema. Error messages never echo a secret.
 */

/** Control characters that must never reach a header or a path segment. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Property names that can rewrite a prototype when assigned. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Longest accepted path parameter value. */
const MAX_PATH_SEGMENT = 512;

/** Longest accepted header value. */
const MAX_HEADER_VALUE = 8_192;

/** Placeholder written over any redacted secret. */
export const REDACTED = "[redacted]";

/** Byte/depth budget applied to untrusted JSON payloads. */
export interface JsonLimits {
  /** Maximum number of UTF-16 code units accepted. */
  readonly maxBytes: number;
  /** Maximum nesting depth accepted. */
  readonly maxDepth: number;
}

/** Conservative default budget for API responses. */
export const DEFAULT_JSON_LIMITS: JsonLimits = { maxBytes: 1_048_576, maxDepth: 32 };

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Validate and percent-encode one OpenAPI path parameter.
 *
 * Refuses empty values, control characters, encoded slashes and every
 * traversal shape (`..`, `%2e%2e`, `a/../b`, `a%2f..`, backslashes). Because a
 * separator can never survive, a filled path can never escape its template and
 * can never retarget the request to another origin.
 */
export function encodePathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value.length > MAX_PATH_SEGMENT) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character rejected in path parameter: ${name}`);
  }
  const decoded = decodeOnce(value);
  const lowered = decoded.toLowerCase();
  if (
    lowered === "." ||
    lowered === ".." ||
    lowered.includes("..") ||
    lowered.includes("/") ||
    lowered.includes("\\") ||
    /%2e|%2f|%5c/i.test(value)
  ) {
    throw new Error(`Path traversal segment rejected: ${name}`);
  }
  return encodeURIComponent(decoded);
}

/** Validate a custom header value, refusing CRLF and other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > MAX_HEADER_VALUE) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Validate a custom header name against the RFC 7230 token grammar. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate one query parameter name, refusing prototype-polluting keys. */
export function assertQueryKey(key: string): string {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter name rejected: ${key}`);
  }
  if (!/^[A-Za-z0-9_$.-]+$/.test(key)) {
    throw new Error("Invalid query parameter name");
  }
  return key;
}

/** Replace every occurrence of a secret with {@link REDACTED}. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out;
}

/** Recursively redact secrets from string values of an untrusted payload. */
export function redactDeep(
  value: unknown,
  secrets: readonly (string | undefined)[],
  depth = 0
): unknown {
  if (depth > 32) {
    return REDACTED;
  }
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactDeep(entry, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = redactDeep(entry, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

/** Maximum nesting depth of a JSON document, counted without parsing it. */
export function maxNestingDepth(text: string): number {
  let depth = 0;
  let deepest = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{" || char === "[") {
      depth += 1;
      if (depth > deepest) {
        deepest = depth;
      }
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  return deepest;
}

/** Refuse an oversized or deeply nested document before it is parsed. */
export function assertJsonBudget(text: string, limits: JsonLimits = DEFAULT_JSON_LIMITS): void {
  if (text.length > limits.maxBytes) {
    throw new Error(`Response body exceeds ${limits.maxBytes} code units`);
  }
  if (maxNestingDepth(text) > limits.maxDepth) {
    throw new Error(`Response nesting exceeds ${limits.maxDepth} levels`);
  }
}

/**
 * Rebuild a parsed JSON value without prototype-polluting keys and without
 * exceeding the depth budget. The result never inherits attacker keys.
 */
export function sanitizeJsonValue(value: unknown, maxDepth = 32, depth = 0): unknown {
  if (depth > maxDepth) {
    throw new Error(`Response nesting exceeds ${maxDepth} levels`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJsonValue(entry, maxDepth, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      Object.defineProperty(out, key, {
        value: sanitizeJsonValue(entry, maxDepth, depth + 1),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return out;
  }
  return value;
}

/**
 * Single-flight gate for OAuth token refresh: concurrent callers share one
 * in-flight refresh so a burst of 401 responses cannot race the identity
 * provider or leak a stale token.
 */
export class SingleFlight<T> {
  private inFlight: Promise<T> | null = null;
  private readonly task: () => Promise<T>;

  constructor(task: () => Promise<T>) {
    this.task = task;
  }

  /** Join the in-flight refresh or start exactly one new refresh. */
  run(): Promise<T> {
    const pending = this.inFlight;
    if (pending !== null) {
      return pending;
    }
    const started = this.task();
    this.inFlight = started;
    const clear = (): void => {
      if (this.inFlight === started) {
        this.inFlight = null;
      }
    };
    started.then(clear, clear);
    return started;
  }

  /** True while a refresh is running. */
  get busy(): boolean {
    return this.inFlight !== null;
  }
}
