/**
 * Transport primitives shared by the SDK client: URL building, header/path
 * sanitising, body encoding, response parsing and retry/backoff policy.
 *
 * Zero runtime dependencies; only Web Standards are used.
 */
import type { PathValue, QueryValue, RequestBody } from "./types";

/** Base URL of the Custom Vision Training endpoint used when none is given. */
export const DEFAULT_BASE_URL =
  "https://southcentralus.api.cognitive.microsoft.com/customvision/v2.2/Training";

/** Header that carries the API key. */
export const API_KEY_HEADER = "Training-Key";

/** Status codes that are worth retrying. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Object keys that can reach the prototype chain of a plain object. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 field-name token. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters that must never reach a header value. */
const HEADER_CONTROL = /[\u0000-\u0008\u000a-\u001f\u007f]/;

/** Control characters that must never reach a URL path segment. */
const PATH_CONTROL = /[\u0000-\u001f\u007f]/;

/** Maximum nesting accepted in a JSON body or query object. */
const MAX_DEPTH = 32;

/** Maximum length accepted for a single path parameter. */
const MAX_PATH_PARAM = 512;

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Walks a JSON-like value and rejects prototype-polluting keys or absurd
 * nesting before it is serialised.
 */
export function assertSafeKeys(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Unsafe payload: nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeKeys(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    assertSafeKeys((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Validates a header name (token only, no prototype keys). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name) || UNSAFE_KEYS.has(name.toLowerCase())) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Rejects CRLF sequences and control characters that could inject headers. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (HEADER_CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** True when any decoding level of `raw` hides a separator, traversal or control byte. */
function unsafeSegment(raw: string): boolean {
  let current = raw;
  for (let level = 0; level < 3; level += 1) {
    if (
      current.includes("..") ||
      current.includes("/") ||
      current.includes("\\") ||
      current.includes("?") ||
      current.includes("#") ||
      PATH_CONTROL.test(current)
    ) {
      return true;
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return /%[0-9a-fA-F]{2}/.test(current);
    }
    if (decoded === current) {
      return false;
    }
    current = decoded;
  }
  return (
    current.includes("..") ||
    current.includes("/") ||
    current.includes("\\") ||
    PATH_CONTROL.test(current)
  );
}

/** Rejects traversal, separators and encoded separators in a path parameter. */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM || unsafeSegment(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Resolves `/a/{b}` against a base URL, guarding the origin. */
export function resolveUrl(
  baseUrl: string,
  path: string,
  pathParams: Record<string, PathValue> = {},
  query?: Record<string, QueryValue>
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  if (base.hostname === "") {
    throw new Error("Base URL must have a host");
  }
  if (base.search !== "" || base.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  if (/[{}]/.test(resolved)) {
    throw new Error("Unresolved path template");
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin || url.username !== "" || url.password !== "") {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  appendQuery(url, query);
  return url;
}

/** Appends query parameters; arrays use `style: form, explode: false`. */
export function appendQuery(url: URL, query: Record<string, QueryValue> | undefined): void {
  assertSafeKeys(query);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "object") {
      for (const item of value) {
        if (typeof item !== "string" && typeof item !== "number") {
          throw new Error(`Invalid query value for ${key}`);
        }
      }
      url.searchParams.set(key, value.join(","));
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/** Copy bytes into a plain `ArrayBuffer` so they are valid `BlobPart` values. */
export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const out = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(out).set(bytes);
  return out;
}

/** Builds the multipart form used by the image upload endpoints. */
export function imageForm(data: Blob | Uint8Array): FormData {
  const form = new FormData();
  if (data instanceof Blob) {
    form.append("imageData", data);
  } else {
    form.append("imageData", new Blob([toArrayBuffer(data)]));
  }
  return form;
}

/** Encodes a payload and sets the matching content type. */
export function encodeBody(body: RequestBody | undefined, headers: Headers): BodyInit | undefined {
  if (body === undefined) {
    return undefined;
  }
  if (body instanceof FormData) {
    return body;
  }
  if (body instanceof Blob) {
    headers.set("Content-Type", body.type || "application/octet-stream");
    return body;
  }
  if (body instanceof ArrayBuffer) {
    headers.set("Content-Type", "application/octet-stream");
    return body;
  }
  if (typeof body === "string") {
    headers.set("Content-Type", "text/plain");
    return body;
  }
  assertSafeKeys(body);
  headers.set("Content-Type", "application/json");
  return JSON.stringify(body);
}

/**
 * Parses a response body.
 *
 * An empty body (for example a `204`) resolves to `undefined`. Malformed JSON on
 * a successful response is an error; on an error response the raw text is kept.
 */
export function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** Exponential backoff for retries, capped by the caller. */
export function backoffDelay(attempt: number, baseDelayMs: number): number {
  return baseDelayMs * 2 ** attempt;
}

/**
 * Delay before retrying a response.
 *
 * `Retry-After` (delta seconds) wins when present, then the exponential
 * backoff. Both are capped by `maxDelayMs`.
 */
export function retryDelay(
  response: Response,
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number
): number {
  const header = response.headers.get("Retry-After");
  const seconds = header === null ? Number.NaN : Number(header);
  const wanted =
    Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : backoffDelay(attempt, baseDelayMs);
  return Math.min(wanted, maxDelayMs);
}

/** Abortable sleep: resolves after `ms`, rejects when `signal` aborts. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    if (signal?.aborted) {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
