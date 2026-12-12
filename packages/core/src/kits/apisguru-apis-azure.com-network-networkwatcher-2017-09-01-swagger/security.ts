/**
 * Hardening helpers shared by the SDK and MCP server of the Azure Network
 * Watcher package: header validation, path-segment sanitizing, payload
 * scrubbing, defensive body parsing and retry timing.
 */
import { ApiError } from "./models";

const BAD_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CRLF = /[\r\n\0]/;
const TOKEN_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const UNSAFE = /\.\.|\/|\\|%2e|%2f|%5c|%00|[\r\n\0]/i;
const SECRET = /\b(?:eyJ[\w-]+\.){2}[\w-]+|\b(?:token|secret|password|api[_-]?key)[\w-]*(?:[=:]\s*)?[^\s,;]*/gi;

/** Upper bound on a decoded response body. */
const MAX_BODY = 8_388_608;
/** Upper bound on a single retry delay. */
const MAX_RETRY_DELAY_MS = 2_000;

/** True when a caller-provided signal has already been aborted. */
export function aborted(signal?: AbortSignal): boolean {
  return signal?.aborted === true;
}

/** The DOM-shaped error raised when a caller aborts a request. */
export function abortError(): DOMException {
  return new DOMException("The operation was aborted.", "AbortError");
}

/** Reject CRLF / NUL sequences that could split headers. */
export function headerValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function headerName(name: string): string {
  if (!TOKEN_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** True when a key could mutate an object prototype when merged downstream. */
export function isBadKey(key: string): boolean {
  return BAD_KEYS.has(key);
}

/** Redact anything that looks like a bearer token or credential. */
export function redactSecret(text: string): string {
  return text.replace(SECRET, "[redacted]");
}

/**
 * Reject traversal, encoded separators, encoded dots and control characters
 * in a path parameter before percent-encoding it for the URL.
 */
export function segment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error("Malformed percent-encoding in path parameter");
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (UNSAFE.test(decoded)) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Fill every `{param}` placeholder of a path template with sanitized argument values. */
export function expandPath(path: string, args: readonly unknown[]): string {
  let index = 0;
  return path.replace(/\{(\w+)\}/g, (_match, key: string) => segment(key, String(args[index++] ?? "")));
}

/**
 * Walk untrusted JSON. In strict mode (request bodies) prototype-polluting
 * keys and excessive depth throw; otherwise they are dropped, which is what
 * response payloads need.
 */
export function scrub(value: unknown, strict: boolean, depth = 0): unknown {
  if (depth > 64) {
    if (strict) {
      throw new Error("Payload nesting too deep");
    }
    return null;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => scrub(entry, strict, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = strict ? {} : (Object.create(null) as Record<string, unknown>);
    for (const key of Object.keys(source)) {
      if (BAD_KEYS.has(key)) {
        if (strict) {
          throw new Error(`Prototype pollution key rejected: ${key}`);
        }
        continue;
      }
      out[key] = scrub(source[key], strict, depth + 1);
    }
    return out;
  }
  return value;
}

/** Parse a response body defensively, bounded in size. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length > MAX_BODY) {
    throw new ApiError("Response body too large", 0, undefined);
  }
  if (text.length === 0) {
    return undefined;
  }
  try {
    return scrub(JSON.parse(text), false);
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, 200));
    }
    return text.slice(0, 2000);
  }
}

/** Abort-aware sleep used between retry attempts. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (aborted(signal)) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
export function retryAfter(raw: string | null): number | null {
  const text = raw?.trim() ?? "";
  const seconds = Number(text);
  const ms = text.length > 0 && Number.isFinite(seconds) ? seconds * 1000 : Date.parse(text) - Date.now();
  return ms > 0 ? ms : null;
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
export function retryDelay(raw: string | null, attempt: number, baseDelayMs: number): number {
  const hinted = retryAfter(raw);
  return hinted === null ? baseDelayMs * (attempt + 1) : Math.min(hinted, MAX_RETRY_DELAY_MS);
}
