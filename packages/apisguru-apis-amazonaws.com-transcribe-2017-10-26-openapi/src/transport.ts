/**
 * Transport primitives shared by the SDK and its chaos suite: URL handling,
 * retry policy, timeouts and body parsing.
 *
 * Every value that reaches a URL or a header passes a guard from `./guard`, so
 * a hostile path, query parameter or header can never escape the pinned origin
 * or inject a second header line.
 */
import { assertHttpUrl, assertQueryPair, assertSafePath } from "./guard";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for the Transcribe client. */
export interface TranscribeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  signal?: AbortSignal;
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const SERVICE_NAME = "transcribe";

/** Builds the regional Transcribe endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://transcribe.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled, traversal or control-character paths that would escape
 * the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = assertHttpUrl(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  assertSafePath(relative);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Appends query parameters to `path`, dropping empty values and keeping any fragment. */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    const text = String(value);
    assertQueryPair(key, text);
    entries.push([key, text]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/** Error thrown for every non-2xx response from Transcribe. */
export class TranscribeApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TranscribeApiError";
    this.status = status;
    this.body = body;
  }
}

/** A tag as a key/value pair attached to a Transcribe resource. */
export interface Tag extends JsonObject {
  Key: string;
  Value: string;
}

/** Amazon S3 location of the media file to transcribe. */
export interface Media extends JsonObject {
  MediaFileUri?: string;
  RedactedMediaFileUri?: string;
}

/** Opaque JSON payloads returned by Transcribe for nested structures. */
export type TranscribePayload = JsonObject;

/** Job states shared by batch transcription resources. */
export type JobStatus = "QUEUED" | "IN_PROGRESS" | "FAILED" | "COMPLETED";
/** Vocabulary processing states. */
export type VocabularyState = "PENDING" | "READY" | "FAILED";
/** Custom language model states. */
export type ModelStatus = "IN_PROGRESS" | "FAILED" | "COMPLETED";

/** Status codes that are transient and therefore worth retrying. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Parses a response body, returning `undefined` for empty payloads. */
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
    setTimeout(resolve, Math.max(0, ms));
  });
}

/** True when `signal` exists and has already been aborted. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/**
 * Delay before retry number `attempt` (zero based).
 *
 * A `Retry-After` header wins, but is capped relative to the configured base
 * delay so a hostile or misconfigured server cannot park a request for an hour.
 * Negative, infinite and non-numeric values are ignored.
 */
export function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const base = Number.isFinite(baseDelayMs) && baseDelayMs > 0 ? baseDelayMs : 1;
  const cap = base * 20;
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, cap);
  }
  return Math.min(base * (attempt + 1), cap);
}
