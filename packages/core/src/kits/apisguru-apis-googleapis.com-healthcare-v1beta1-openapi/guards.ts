/**
 * Input-hardening helpers shared by the Cloud Healthcare SDK and MCP server:
 * header/query sanitising, prototype-pollution and stack-safety scanning, path
 * parameter encoding, URL assembly and `Retry-After` parsing.
 */
import type { Json, PathParams, QueryParams } from "./types";

const CTRL = /[\r\n\0]/;
const PATH_CTRL = /[\r\n\0\\]/;
/** Deepest JSON document accepted; deeper payloads are rejected (stack safety). */
const MAX_DEPTH = 64;
const BAD_KEY = new Set(["__proto__", "constructor", "prototype"]);

/** Rejects CRLF/NUL injection in any header, key or query value. */
export function check(value: string): string {
  if (CTRL.test(value)) throw new Error("Unsafe characters");
  return value;
}

/** Validates an object key before it is copied into a plain object. */
export function safeKey(name: string): string {
  if (BAD_KEY.has(name)) throw new Error(`Unsafe object key: ${name}`);
  return check(name);
}

function scanJson(value: unknown, depth: number, seen: WeakSet<object>): void {
  if (depth > MAX_DEPTH) throw new Error(`JSON nesting exceeds ${MAX_DEPTH} levels`);
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new Error("JSON contains a non-finite number");
  }
  if (value === null || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  if (seen.has(record)) throw new Error("JSON contains a cycle");
  if (!Array.isArray(value)) for (const k of Object.keys(record)) safeKey(k);
  seen.add(record);
  for (const item of Object.values(record)) scanJson(item, depth + 1, seen);
  seen.delete(record);
}

/**
 * Rejects cyclic, over-deep or prototype-polluting JSON before it is
 * serialised, so hostile bodies cannot exhaust the stack or the heap.
 */
export function assertSafeJson(value: unknown): void {
  scanJson(value, 0, new WeakSet<object>());
}

/** Removes any known secret from a message that may be surfaced to callers. */
export function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) if (secret) out = out.split(secret).join("[redacted]");
  return out;
}

function encodePathValue(value: string): string {
  if (!value) throw new Error("Empty path parameter");
  if (PATH_CTRL.test(value)) throw new Error("Unsafe characters in path parameter");
  return value
    .split("/")
    .map((segment) => {
      if (!segment) throw new Error("Empty path segment");
      if (segment === "." || segment === "..") throw new Error("Path traversal in path parameter");
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Parses a JSON response body, falling back to the raw text. */
export function parseBody(text: string): Json {
  if (!text) return null;
  try {
    return JSON.parse(text) as Json;
  } catch {
    return text;
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/**
 * Parses an HTTP `Retry-After` header (delta-seconds or HTTP-date) into
 * milliseconds. Returns `null` when the header is absent or unparseable.
 */
export function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const s = +value;
  if (Number.isFinite(s) && s >= 0) return Math.round(s * 1e3);
  const d = Date.parse(value);
  return Number.isNaN(d) ? null : Math.max(0, d - Date.now());
}

/**
 * Expands a path template against `baseUrl`, encoding each path parameter and
 * refusing anything that could escape the configured origin (SSRF guard).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: PathParams = {},
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, k: string) => {
    const value = pathParams[k];
    if (value === undefined) throw new Error(`Missing path parameter: ${k}`);
    return encodePathValue(value);
  });
  const url = new URL(base.origin + base.pathname.replace(/\/+$/, "") + resolved);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  for (const [k, value] of Object.entries(query ?? {})) {
    safeKey(k);
    if (value == null) continue;
    if (typeof value === "object") {
      for (const item of value) url.searchParams.append(k, check(String(item)));
    } else {
      url.searchParams.set(k, check(String(value)));
    }
  }
  return url;
}
