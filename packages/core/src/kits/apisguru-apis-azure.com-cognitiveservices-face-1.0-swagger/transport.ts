/** Request pipeline of the Face SDK: retries, timeouts, token refresh, body caps. */
import {
  MAX_REQUEST_BYTES,
  MAX_RESPONSE_BYTES,
  buildUrl,
  parseRetryAfter,
  redactObject,
  redactSecrets,
  safeAssign,
  safeStringify,
  sanitizeHeaderValue,
} from "./security.js";
import type {
  ClientOptions,
  QueryInit,
  RequestInitOptions,
  TokenProvider,
} from "./types.js";

/** Error raised for a non-2xx response or a malformed payload. */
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

/** Raised when a request exceeds its configured timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number, message?: string) {
    super(message ?? `Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Merges a JSON array response body into one contiguous buffer. */
function mergeChunks(chunks: ReadonlyArray<Uint8Array>, total: number): Uint8Array {
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

/** HTTP client for the Azure Cognitive Services Face API. */
export class FaceClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly maxResponseBytes: number;
  private readonly maxRequestBytes: number;
  private readonly secrets: string[] = [];
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}, defaultBaseUrl: string) {
    this.baseUrl = options.baseUrl ?? defaultBaseUrl;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      safeAssign(this.headers, key, value);
    }
    if (options.subscriptionKey) {
      this.secrets.push(options.subscriptionKey);
      safeAssign(this.headers, "Ocp-Apim-Subscription-Key", options.subscriptionKey);
    }
    this.tokenProvider = options.tokenProvider;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 2000;
    this.maxResponseBytes = options.maxResponseBytes ?? MAX_RESPONSE_BYTES;
    this.maxRequestBytes = options.maxRequestBytes ?? MAX_REQUEST_BYTES;
  }

  /** Single-flight token acquisition: concurrent callers share one refresh. */
  private async resolveToken(): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (!provider) return undefined;
    if (!this.refreshInFlight) {
      const pending = provider.getToken().finally(() => {
        if (this.refreshInFlight === pending) this.refreshInFlight = null;
      });
      this.refreshInFlight = pending;
    }
    const token = await this.refreshInFlight;
    if (typeof token !== "string" || /[\r\n\u0000]/.test(token)) {
      throw new Error("Token provider returned an invalid token");
    }
    if (token.length >= 3 && !this.secrets.includes(token)) {
      this.secrets.push(token);
    }
    return token;
  }

  /** Drops the cached token after a 401 so exactly one refresh happens next. */
  private invalidateToken(): void {
    this.tokenProvider?.invalidate?.();
  }

  private wrapError(error: unknown): Error {
    const message = error instanceof Error ? error.message : String(error);
    const safe = redactSecrets(message, this.secrets);
    if (error instanceof ApiError) {
      return new ApiError(safe, error.status, redactObject(error.body));
    }
    if (error instanceof TimeoutError) {
      return new TimeoutError(error.timeoutMs, safe);
    }
    const wrapped = new Error(safe);
    wrapped.name = error instanceof Error ? error.name : "Error";
    return wrapped;
  }

  /** Executes one request and normalizes every failure into a redacted error. */
  async request<T>(method: string, path: string, options: RequestInitOptions = {}): Promise<T> {
    try {
      return await this.execute<T>(method, path, options);
    } catch (error) {
      throw this.wrapError(error);
    }
  }

  private buildHeaders(payload: string | undefined, options: RequestInitOptions, token: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(key, value));
    }
    headers.set("Accept", "application/json");
    if (token) {
      headers.set("Authorization", sanitizeHeaderValue("Authorization", `Bearer ${token}`));
    }
    if (payload !== undefined) {
      headers.set("Content-Type", options.contentType ?? "application/json");
    }
    return headers;
  }

  private parseBody(text: string, response: Response): unknown {
    if (text.length === 0) return undefined;
    try {
      return JSON.parse(text);
    } catch {
      if (response.ok) {
        throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
      }
      return text;
    }
  }

  private async execute<T>(method: string, path: string, options: RequestInitOptions): Promise<T> {
    const url = buildUrl(this.baseUrl, path, (options.query ?? {}) as QueryInit);
    let lastError: unknown = new Error("Request failed");
    const payload = options.body === undefined ? undefined : safeStringify(options.body, this.maxRequestBytes);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      if (options.signal?.aborted) {
        throw new Error("Request aborted before dispatch");
      }
      const token = await this.resolveToken();
      const headers = this.buildHeaders(payload, options, token);
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const abortRelay = (): void => controller.abort();
      options.signal?.addEventListener("abort", abortRelay, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = this.parseBody(await this.readBody(response), response);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && attempt < this.maxRetries) {
          this.invalidateToken();
          await delay(0);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"), this.maxRetryDelayMs);
          await delay(retryAfter > 0 ? retryAfter : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (timedOut) {
          if (attempt < this.maxRetries) {
            await delay(this.baseDelayMs * (attempt + 1));
            continue;
          }
          throw new TimeoutError(this.timeoutMs);
        }
        if (options.signal?.aborted) {
          throw new Error("Request aborted by caller");
        }
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", abortRelay);
      }
    }
    throw lastError;
  }

  /** Reads a response body with a hard byte cap so a hostile server cannot exhaust memory. */
  private async readBody(response: Response): Promise<string> {
    const reader = response.body?.getReader();
    if (!reader) {
      const text = await response.text();
      if (new TextEncoder().encode(text).length > this.maxResponseBytes) {
        throw new ApiError("Response body exceeds the maximum allowed size", response.status, undefined);
      }
      return text;
    }
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > this.maxResponseBytes) {
        await reader.cancel();
        throw new ApiError("Response body exceeds the maximum allowed size", response.status, undefined);
      }
      chunks.push(value);
    }
    return new TextDecoder().decode(mergeChunks(chunks, total));
  }
}
