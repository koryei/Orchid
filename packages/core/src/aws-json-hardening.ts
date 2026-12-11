/**
 * Hostile-input hardening shared by every AWS JSON service SDK.
 *
 * Everything here treats its argument as untrusted: object graphs are bounded
 * and stripped of prototype-polluting keys before they reach
 * `JSON.stringify`, header names and values are checked for CRLF smuggling,
 * path segments are checked for traversal in their raw, encoded and
 * double-encoded forms, and secrets are scrubbed from anything that can end up
 * in an error message or a log line.
 */

/** Maximum nesting depth accepted in request payloads and responses. */
export const MAX_SAFE_DEPTH = 64;

/** Maximum response body size, in bytes, that a transport will read. */
export const MAX_RESPONSE_BYTES = 32 * 1024 * 1024;

/** Upper bound applied to any single retry delay, in milliseconds. */
export const MAX_BACKOFF_MS = 2_000;

const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const SECRET_KEY_PATTERN =
  /(?:authorization|credential|token|secret|password|passwd|api[-_]?key|access[-_]?key|signature|session)/i;

const REDACTED = "[REDACTED]";

const UNSAFE_PATH_CHARS = /[\u0000-\u001f\u007f-\u009f\\]/;

const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";

/** Message used when a payload exceeds the accepted nesting depth. */
export const TOO_DEEP_MESSAGE = "Payload nesting is too deep";

/**
 * Measures the nesting depth of a parsed JSON value, stopping as soon as
 * `limit` is exceeded so hostile deep payloads stay linear.
 */
export function jsonDepth(value: unknown, limit = MAX_SAFE_DEPTH): number {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 1 }];
  let max = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    if (entry.depth > max) {
      max = entry.depth;
    }
    if (max > limit) {
      return max;
    }
    const node = entry.node;
    if (node === null || typeof node !== "object") {
      continue;
    }
    for (const child of Object.values(node)) {
      stack.push({ node: child, depth: entry.depth + 1 });
    }
  }
  return max;
}

function scrub(node: unknown, depth: number, limit: number, redact: boolean): unknown {
  if (depth > limit) {
    return "[TRUNCATED]";
  }
  if (Array.isArray(node)) {
    return node.map((entry) => scrub(entry, depth + 1, limit, redact));
  }
  if (node === null || typeof node !== "object") {
    return node;
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, entry] of Object.entries(node)) {
    if (!POLLUTION_KEYS.has(key)) {
      out[key] =
        redact && SECRET_KEY_PATTERN.test(key) ? REDACTED : scrub(entry, depth + 1, limit, redact);
    }
  }
  return out;
}

/**
 * Returns a prototype-free copy of `value`, dropping `__proto__`,
 * `constructor` and `prototype` keys at every level.
 *
 * @throws Error when `value` is nested deeper than `limit`.
 */
export function sanitizeJson<T>(value: T, limit = MAX_SAFE_DEPTH): T {
  if (jsonDepth(value, limit) > limit) {
    throw new Error(TOO_DEEP_MESSAGE);
  }
  return scrub(value, 1, limit, false) as T;
}

/** Redacts credential-looking keys from an error body before it is exposed. */
export function sanitizeErrorBody(body: unknown, limit = MAX_SAFE_DEPTH): unknown {
  return scrub(body, 1, limit, true);
}

/** Masks a secret so only a short prefix survives in diagnostics. */
export function redactSecret(secret: string): string {
  if (secret.length === 0) {
    return REDACTED;
  }
  return `${secret.slice(0, 2)}${REDACTED}`;
}

/**
 * Validates a caller-supplied header name and value.
 *
 * @throws Error for CRLF, control characters, or non-token header names.
 */
export function assertHttpHeader(name: string, value: string): void {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Header "${name}" contains a forbidden control character`);
  }
}

/** Validates every entry of a header bag. */
export function assertHttpHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertHttpHeader(name, value);
  }
}

function hasTraversal(value: string): boolean {
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) {
        break;
      }
      decoded = next;
    } catch {
      break;
    }
  }
  return (
    /(^|[/\\])\.\.?([/\\]|$)/.test(decoded) ||
    /[.][.](?:[/\\]|[?#]|$)/.test(decoded) ||
    /%2e/i.test(decoded) ||
    /%2f|%5c/i.test(value)
  );
}

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads.
 *
 * @throws Error when the value is empty or hostile.
 */
export function encodePathParamStrict(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (UNSAFE_PATH_CHARS.test(raw) || hasTraversal(raw)) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/**
 * Substitutes `{name}` placeholders in a path template with strictly encoded
 * values.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function fillStrictPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParamStrict(value);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * userinfo, backslash-smuggled or traversal-bearing paths that would escape
 * the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveServiceOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error(FOREIGN_ORIGIN);
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (
    relative.startsWith("//") ||
    relative.includes("\\") ||
    UNSAFE_PATH_CHARS.test(relative) ||
    hasTraversal(relative.split(/[?#]/)[0] ?? "")
  ) {
    throw new Error(FOREIGN_ORIGIN);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN_ORIGIN);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error(FOREIGN_ORIGIN);
  }
  return url.toString();
}

/** Promise-based delay used between retry attempts. */
export function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
export function backoffForAttempt(
  attempt: number,
  baseDelayMs: number,
  retryAfter: string | null
): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  }
  return Math.min(baseDelayMs * (attempt + 1), MAX_BACKOFF_MS);
}
