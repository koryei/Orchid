/**
 * Hostile-input guards for the Azure Virtual Network Gateway SDK.
 *
 * Every helper treats its argument as untrusted: path parameters may not
 * climb out of their segment, headers may not smuggle a second line, JSON
 * payloads may not rewrite a prototype or nest without bound, and secrets are
 * scrubbed from anything that can reach an error message.
 */
import type { ApiErrorFactory } from "./types";

/** Maximum nesting depth accepted for a JSON payload or response. */
export const MAX_DEPTH = 32;
/** Maximum serialized request body size, in bytes. */
export const MAX_BODY_BYTES = 1_048_576;
/** Maximum response body size, in bytes. */
export const MAX_RESPONSE_BYTES = 4_194_304;
/** Maximum length of one path parameter. */
export const MAX_PARAM_LENGTH = 1_024;
/** Maximum length of one query value. */
export const MAX_QUERY_VALUE_LENGTH = 2_048;
/** Upper bound applied to a server-provided `Retry-After` hint. */
export const MAX_RETRY_DELAY_MS = 2_000;

/** Object keys that would rewrite a prototype if they were merged. */
export const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
/** Header names that would let a caller rewrite the request framing. */
const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set([
  "host",
  "content-length",
  "connection",
  "transfer-encoding",
  "upgrade",
]);
const SENSITIVE_KEY =
  /(authorization|shared_?key|access_?token|refresh_?token|id_?token|client_?secret|password|secret|bearer)/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;

/** Rejects CRLF or NUL in a header value, which would split the request. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character (CRLF) in header value");
  }
  return value;
}

/** Rejects malformed header names and connection-level header overrides. */
export function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name.toLowerCase()} (origin override blocked)`);
  }
  return name;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Encodes one path parameter after rejecting traversal, separators and CRLF. */
export function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  if (value.includes("\\")) {
    throw new Error(`Invalid path separator in path parameter: ${label}`);
  }
  const decoded = safeDecode(value);
  if (
    DOT_SEGMENT.test(value) ||
    DOT_SEGMENT.test(decoded) ||
    decoded.split("/").some((segment) => segment === "." || segment === "..")
  ) {
    throw new Error(`Path traversal blocked in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Removes known secrets and bearer credentials from a message. */
export function redactText(text: string, secrets: readonly string[]): string {
  let output = text;
  for (const secret of secrets) {
    if (secret.length > 0) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output.replace(/(Bearer\s+)[A-Za-z0-9._\-+/=]+/gi, "$1[REDACTED]");
}

/** Recursively redacts sensitive keys and known secrets from a parsed value. */
export function redactValue(value: unknown, secrets: readonly string[], depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return redactText(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : redactValue(entry, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

/** Iterative depth measurement, so a hostile payload cannot exhaust the stack. */
export function measureDepth(value: unknown): number {
  let max = 0;
  const stack: [unknown, number][] = [[value, 1]];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    const [node, depth] = current;
    if (depth > max) {
      max = depth;
    }
    if (max > MAX_DEPTH) {
      return max;
    }
    const children: unknown[] = Array.isArray(node)
      ? node
      : node !== null && typeof node === "object"
        ? Object.values(node)
        : [];
    for (const entry of children) {
      stack.push([entry, depth + 1]);
    }
  }
  return max;
}

/** Drops prototype-polluting keys from a plain JSON value. */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      throw new Error("Unsupported payload object type");
    }
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (!DANGEROUS_KEYS.has(key)) {
        out[key] = sanitizeJson(entry, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/** Serializes a request body after sanitizing and bounding it. */
export function serializeBody(body: unknown): string {
  const clean = sanitizeJson(body);
  const text = JSON.stringify(clean);
  if (text === undefined) {
    throw new Error("Payload is not serializable");
  }
  if (text.length > MAX_BODY_BYTES) {
    throw new Error("Payload exceeds the maximum request body size");
  }
  if (measureDepth(clean) > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  return text;
}

/** Parses a response body, bounding its size and depth. */
export function parseBody(text: string, ok: boolean, secrets: readonly string[], apiError: ApiErrorFactory): unknown {
  if (text.length > MAX_RESPONSE_BYTES) {
    throw apiError("Response body exceeds the maximum allowed size", 0, undefined);
  }
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw apiError("Malformed JSON response", 200, redactText(text, secrets));
    }
    return redactText(text, secrets);
  }
  if (measureDepth(parsed) > MAX_DEPTH) {
    throw apiError("Response payload nesting too deep", 0, undefined);
  }
  return parsed;
}

/** Error carrying the `AbortError` name expected by abort-aware callers. */
export function abortError(): Error {
  const aborted = new Error("Request aborted");
  aborted.name = "AbortError";
  return aborted;
}

/** Parses `Retry-After` as delta-seconds, an HTTP-date or a millisecond hint. */
export function parseRetryAfter(raw: string | null): number | null {
  const trimmed = raw?.trim() ?? "";
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : null;
  }
  const delta = Date.parse(trimmed) - Date.now();
  return Number.isNaN(delta) || delta <= 0 ? null : delta;
}

/** Abort-aware sleep: rejects with `AbortError` as soon as the signal fires. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(abortError());
  }
  return new Promise((resolve, reject) => {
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
