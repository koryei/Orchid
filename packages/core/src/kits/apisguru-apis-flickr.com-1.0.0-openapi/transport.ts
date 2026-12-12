/**
 * HTTP transport primitives shared by the Flickr SDK client: retryable-status
 * classification, backoff delay, sleep, body parsing and the retry loop.
 */

import { parseJsonSafely } from "./guards";

/** Statuses worth retrying: throttling plus transient gateway failures. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
export function retryDelay(retryAfter: string | null, attempt: number, baseDelayMs: number): number {
  const seconds = Number(retryAfter ?? "0");
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Parse a response body, rejecting malformed JSON only on successful replies. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return parseJsonSafely(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** True when `body` is multipart form data (upload endpoints). */
export function isFormData(body: BodyInit): boolean {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

/** Anything that can perform one HTTP round trip. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Retry/timeout configuration of a transport. */
export interface RetryConfig {
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly timeoutMs: number;
  readonly fetchFn: FetchLike;
}

/** One attempt's request description. */
export interface AttemptRequest {
  readonly method: string;
  readonly url: string;
  readonly path: string;
  readonly headers: Headers;
  readonly body?: BodyInit;
  readonly signal?: AbortSignal;
}

/**
 * Runs `send` with bounded retries. `send` performs one attempt; the loop
 * retries retryable statuses and network failures with backoff.
 */
export async function withRetries<T>(
  cfg: RetryConfig,
  request: AttemptRequest,
  send: (controller: AbortController) => Promise<{ response: Response; parsed: unknown }>
): Promise<T> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= cfg.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    request.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const { response, parsed } = await send(controller);
      if (response.ok) {
        return parsed as T;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < cfg.maxRetries) {
        await sleep(retryDelay(response.headers.get("Retry-After"), attempt, cfg.baseDelayMs));
        continue;
      }
      throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      lastError = error;
      if (attempt < cfg.maxRetries) {
        await sleep(cfg.baseDelayMs * (attempt + 1));
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timer);
      request.signal?.removeEventListener("abort", forwardAbort);
    }
  }
  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error("Request failed");
}
