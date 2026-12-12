/**
 * Generic request engine of the CloudFront SDK: one function drives every
 * endpoint row of the table (timeouts, abort signals, retry with backoff,
 * response size caps and redacted error messages).
 */
import { redactSecrets } from "./hardening";
import type { RequestOptions } from "./types";

/** Configuration of one request engine. */
export interface TransportConfig {
  baseUrl: string;
  headers: Record<string, string>;
  fetch: typeof globalThis.fetch;
  timeoutMs: number;
  maxRetries: number;
  maxBodyBytes: number;
  signal?: AbortSignal;
  authHeader?: () => Promise<string | undefined>;
}

/** Error thrown for every non-2xx response. */
export class CloudFrontApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(message: string, status: number, body: unknown, operationId = "") {
    super(redactSecrets(message));
    this.name = "CloudFrontApiError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

/** Statuses worth retrying: throttling plus transient server failures. */
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Parses a JSON body, falling back to the raw text for non-JSON payloads. */
function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Resolves after `ms` milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Reads a response body, refusing anything above the configured cap. */
async function readBody(response: Response, maxBodyBytes: number): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared !== null && Number(declared) > maxBodyBytes) {
    throw new Error(`response body exceeds ${maxBodyBytes} bytes`);
  }
  const text = await response.text();
  if (text.length > maxBodyBytes) {
    throw new Error(`response body exceeds ${maxBodyBytes} bytes`);
  }
  return text;
}

/** Sends one operation request and parses its JSON response. */
export async function sendRequest<T>(
  config: TransportConfig,
  operationId: string,
  method: string,
  url: string,
  body: unknown,
  options?: RequestOptions
): Promise<T> {
  const payload =
    body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body);
  const external = options?.signal ?? config.signal;
  const extraHeaders = options?.headers ?? {};
  let lastError: unknown;

  for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);
    const onAbort = (): void => controller.abort();
    external?.addEventListener("abort", onAbort);
    try {
      const headers = new Headers(config.headers);
      const authorization = config.authHeader === undefined ? undefined : await config.authHeader();
      if (authorization !== undefined) headers.set("Authorization", authorization);
      if (payload !== undefined) headers.set("Content-Type", "application/json");
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.set(key, value);
      }
      const response = await config.fetch(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await readBody(response, config.maxBodyBytes);
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < config.maxRetries) {
        await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
        continue;
      }
      throw new CloudFrontApiError(
        `HTTP ${response.status} for ${operationId}`,
        response.status,
        parsed,
        operationId
      );
    } catch (error) {
      lastError = error;
      if (error instanceof CloudFrontApiError) throw error;
      if (attempt < config.maxRetries) {
        await sleep(backoffMs(attempt, 50, null));
        continue;
      }
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(redactSecrets(`request ${operationId} failed: ${detail}`));
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }
  throw lastError;
}

/** Single-flight bearer token acquisition shared by concurrent requests. */
export class SharedTokenSource {
  private pending: Promise<string> | null = null;

  constructor(private readonly provider: { getToken(): string | undefined; refresh(): Promise<string> }) {}

  /** Returns the `Bearer ...` header value, refreshing at most once at a time. */
  async header(): Promise<string | undefined> {
    const cached = this.provider.getToken();
    if (cached !== undefined && cached.length > 0) return `Bearer ${cached}`;
    if (this.pending === null) {
      const inflight = this.provider.refresh();
      this.pending = inflight;
      try {
        await inflight;
      } finally {
        this.pending = null;
      }
    }
    const shared = this.pending;
    const token = shared === null ? this.provider.getToken() : await shared;
    if (token === undefined || token.length === 0) {
      throw new Error("token refresh returned an empty token");
    }
    return `Bearer ${token}`;
  }
}
