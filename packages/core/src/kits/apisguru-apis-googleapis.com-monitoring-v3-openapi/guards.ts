/**
 * Hostile-input guards of the Cloud Monitoring SDK.
 *
 * Paths are checked for traversal in their raw, encoded and double-encoded
 * forms, header values are checked for request splitting, JSON payloads are
 * bounded and stripped of prototype-polluting keys, and secrets are redacted
 * from anything that can reach an error message.
 */
import { ApiError } from "./types";

const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 32;
const MAX_ROUNDS = 3;

/**
 * Rejects a path carrying a query string, a fragment, a NUL byte, a backslash
 * or a dot segment (after decoding up to three times).
 *
 * @throws Error when the path is hostile.
 */
export function assertPath(path: string): void {
  if (path.includes("?") || path.includes("#")) {
    throw new Error("Path must not contain a query string or fragment");
  }
  let decoded = path;
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("\u0000")) {
    throw new Error("Null byte in path is not allowed");
  }
  if (decoded.includes("\\")) {
    throw new Error("Backslash in path is not allowed");
  }
  if (decoded.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new Error("Path traversal segments are not allowed");
  }
}

/**
 * Rejects CR, LF and control characters that would split a header.
 *
 * @throws Error when the value is hostile.
 */
export function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/**
 * Copies a JSON value, dropping `__proto__`, `constructor` and `prototype`
 * keys at every level and rejecting payloads nested past {@link MAX_DEPTH}.
 *
 * @throws Error when the payload is too deep.
 */
export function cleanJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error(`Payload nesting exceeds ${MAX_DEPTH} levels`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => cleanJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (!FORBIDDEN.has(key)) {
        out[key] = cleanJson(entry, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/** Replaces every occurrence of a known secret with `[REDACTED]`. */
export function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/** True when the signal exists and has already fired. */
export function aborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Parses a response body. A malformed body of a successful response is an
 * {@link ApiError} (status 200); a malformed error body falls back to text.
 *
 * @throws ApiError when `ok` is true and the body is not JSON.
 */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.round(Number(trimmed) * 1000);
  }
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}
