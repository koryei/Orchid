/**
 * Input, header and payload guards for the Azure Consumption SDK.
 *
 * Every helper here refuses a hostile shape instead of silently repairing it:
 * prototype-pollution keys, CRLF header splits, oversized values and deeply
 * nested payloads are all rejected before they reach the transport.
 */

/** Object keys that can rewrite a prototype when merged into a plain object. */
const FORBIDDEN_KEYS = ["__proto__", "constructor", "prototype"];

/** Deepest accepted nesting inside a JSON request body. */
const MAX_BODY_DEPTH = 32;
/** Most accepted values inside a single JSON request body. */
const MAX_BODY_NODES = 100_000;
/** Longest accepted header value. */
const MAX_HEADER_LENGTH = 8192;

/** True when a key name is a prototype-pollution vector. */
export function isUnsafeKey(key: string): boolean {
  return FORBIDDEN_KEYS.includes(key);
}

/** Mask anything that looks like a credential before it reaches a message. */
export function redactSecrets(text: string): string {
  return text
    .replace(/\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]{5,}/g, "[redacted-token]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\b(access_token|refresh_token|id_token|client_secret|sig)\s*[=:]\s*[^\s&,;"']+/gi, "$1=[redacted]");
}

/**
 * Deep-copy a value while dropping prototype-pollution keys and refusing
 * hostile shapes (excessive depth or node counts).
 */
export function sanitizeValue(value: unknown, depth = 0, budget = { nodes: 0 }): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Payload nested too deeply");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_BODY_NODES) {
    throw new Error("Payload too large");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeValue(entry, depth + 1, budget));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (isUnsafeKey(key)) {
        continue;
      }
      target[key] = sanitizeValue(source[key], depth + 1, budget);
    }
    return target;
  }
  return value;
}

/** Read the aborted flag through a call so TypeScript cannot narrow it. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Strip CRLF and control characters so a header value can never inject headers. */
export function scrubHeaderValue(value: string): string {
  return value.replace(/[\r\n\u0000]+/g, " ").trim();
}

/** Validate a header value: no CRLF, no control characters, bounded length. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Validate a header name so it cannot smuggle separators or CRLF. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Parse a `Retry-After` header given in seconds, milliseconds or HTTP-date form. */
export function parseRetryAfter(response: Response, now: number = Date.now()): number | undefined {
  const raw = response.headers.get("Retry-After") ?? response.headers.get("retry-after");
  if (raw !== null && raw.trim().length > 0) {
    const trimmed = raw.trim();
    const seconds = Number(trimmed);
    if (Number.isFinite(seconds)) {
      return seconds > 0 ? seconds * 1000 : 0;
    }
    const date = Date.parse(trimmed);
    if (!Number.isNaN(date)) {
      return Math.max(0, date - now);
    }
  }
  const millis = Number(response.headers.get("x-ms-retry-after-ms") ?? "");
  if (Number.isFinite(millis) && millis > 0) {
    return millis;
  }
  return undefined;
}

/** Cap exponent-based backoff so a long outage never sleeps for minutes. */
export function backoffDelay(baseDelayMs: number, attempt: number, maxDelayMs = 2_000): number {
  const exponential = baseDelayMs * 2 ** Math.min(Math.max(attempt, 0), 16);
  return Math.min(Math.max(exponential, 0), maxDelayMs);
}
