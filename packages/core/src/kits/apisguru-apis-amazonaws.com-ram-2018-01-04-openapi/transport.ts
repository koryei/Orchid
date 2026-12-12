/**
 * Generic request engine of the RAM SDK: one function drives every endpoint
 * row of the table (timeouts, abort signals, retry with backoff, error bodies).
 */
import { computeBackoff, parseRetryAfter } from "./backoff";
import { abortableSleep } from "./resilience";
import { resolveSameOrigin, stripFragment } from "./url";

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration of a request. */
export interface RamTransportConfig {
  baseUrl: string;
  headers: Record<string, string>;
  fetch: typeof globalThis.fetch;
  timeoutMs: number;
  maxRetries: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RamApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RamApiError";
    this.status = status;
    this.body = body;
  }
}

/** Statuses worth retrying: throttling plus transient server failures. */
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Parses a JSON body, falling back to the raw text for non-JSON payloads. */
function parseJsonOrText(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
function backoffDelay(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  return computeBackoff({
    attempt,
    retryAfterMs: parseRetryAfter(retryAfter),
    baseMs: baseDelayMs,
    maxMs: 2000,
  });
}

/** Resolves after `ms` milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Sends one operation request and parses its JSON response. */
export async function requestOperation<T>(
  config: RamTransportConfig,
  operationId: string,
  method: string,
  path: string,
  body: Readonly<Record<string, unknown>> | undefined,
  options?: RequestOptions
): Promise<T> {
  const url = resolveSameOrigin(config.baseUrl, stripFragment(path));
  const payload = body === undefined ? undefined : JSON.stringify(body);
  const external = options?.signal ?? config.signal;
  let lastError: unknown;

  for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);
    const onAbort = (): void => controller.abort();
    external?.addEventListener("abort", onAbort);
    try {
      const headers = new Headers(config.headers);
      headers.set("X-Amz-Target", `AWSRAMScheduledSharingService.${operationId}`);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, value);
      }
      const response = await config.fetch(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const parsed = parseJsonOrText(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < config.maxRetries) {
        await sleep(backoffDelay(attempt, 50, response.headers.get("Retry-After")));
        continue;
      }
      throw new RamApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
    } catch (error) {
      lastError = error;
      if (error instanceof RamApiError) {
        throw error;
      }
      if (attempt < config.maxRetries) {
        await sleep(backoffDelay(attempt, 50, null));
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }
  throw lastError;
}
