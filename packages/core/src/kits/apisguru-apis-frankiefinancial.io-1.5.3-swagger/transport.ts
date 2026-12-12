/**
 * Retrying, abortable HTTP transport shared by every Frankie Financial call.
 */
import {
  buildClientUrl,
  fillPath,
  parseBody,
  retryDelay,
  sanitizeHeaderValue,
  serializeBody,
} from "./guards";
import type { CallParams, FetchLike, RequestOptions } from "./types";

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

/** Statuses worth retrying: throttling plus transient upstream failures. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Every setting one transport needs, already resolved from client options. */
export interface TransportConfig {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  readonly customerId: string | undefined;
  readonly customerChildId: string | undefined;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetchFn: FetchLike;
}

/** Resolves the API key for one call, sharing a single in-flight refresh. */
export class ApiKeyResolver {
  private readonly staticKey: string | undefined;
  private readonly provider: (() => Promise<string>) | undefined;
  private refreshPromise: Promise<string> | null = null;

  constructor(apiKey: string | undefined, provider: (() => Promise<string>) | undefined) {
    this.staticKey = apiKey;
    this.provider = provider;
  }

  async resolve(): Promise<string | undefined> {
    const provider = this.provider;
    if (provider === undefined) {
      return this.staticKey;
    }
    if (this.refreshPromise === null) {
      this.refreshPromise = provider()
        .then((token) => {
          if (token.length === 0 || /[\u0000-\u001f\u007f]/.test(token)) {
            throw new Error("invalid token");
          }
          return token;
        })
        .finally(() => {
          this.refreshPromise = null;
        });
    }
    try {
      return await this.refreshPromise;
    } catch {
      throw new Error("API key refresh failed");
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function buildHeaders(
  cfg: TransportConfig,
  apiKey: string | undefined,
  options: RequestOptions
): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(cfg.headers)) {
    headers.set(key, sanitizeHeaderValue(key, value));
  }
  headers.set("Accept", "application/json");
  if (apiKey !== undefined) {
    headers.set("api_key", sanitizeHeaderValue("api_key", apiKey));
  }
  const customerId = options.customerId ?? cfg.customerId;
  if (customerId !== undefined) {
    headers.set("X-Frankie-CustomerID", sanitizeHeaderValue("X-Frankie-CustomerID", customerId));
  }
  const childId = options.customerChildId ?? cfg.customerChildId;
  if (childId !== undefined) {
    headers.set("X-Frankie-CustomerChildID", sanitizeHeaderValue("X-Frankie-CustomerChildID", childId));
  }
  if (options.background) {
    headers.set("X-Frankie-Background", "1");
  }
  return headers;
}

/** One attempt: fetch, parse and classify the response. */
async function attemptOnce<T>(
  cfg: TransportConfig,
  method: string,
  url: URL,
  path: string,
  payload: string | undefined,
  apiKey: string | undefined,
  options: RequestOptions,
  attempt: number
): Promise<{ done: true; value: T } | { done: false }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
  const forwardAbort = (): void => controller.abort();
  options.signal?.addEventListener("abort", forwardAbort, { once: true });
  try {
    const headers = buildHeaders(cfg, apiKey, options);
    const init: RequestInit = { method, headers, signal: controller.signal };
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
      init.body = payload;
    }
    const response = await cfg.fetchFn(url, init);
    const parsed = parseBody(await response.text(), response.ok, ApiError);
    if (response.ok) {
      return { done: true, value: parsed as T };
    }
    if (RETRYABLE_STATUS.has(response.status) && attempt < cfg.maxRetries) {
      await sleep(retryDelay(response, attempt, cfg.baseDelayMs));
      return { done: false };
    }
    throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", forwardAbort);
  }
}

/**
 * Performs a request with bounded retries. Retries network failures and the
 * retryable statuses; rethrows `ApiError` and abort errors immediately.
 */
export async function sendRequest<T>(
  cfg: TransportConfig,
  keys: ApiKeyResolver,
  method: string,
  pathTemplate: string,
  params: CallParams = {},
  options: RequestOptions = {}
): Promise<T> {
  if (!/^[A-Z]+$/.test(method)) {
    throw new Error("Unsafe HTTP method");
  }
  const path = fillPath(pathTemplate, params.path ?? {});
  const url = buildClientUrl(cfg.baseUrl, path, params.query);
  const payload = params.body === undefined ? undefined : serializeBody(params.body);
  const apiKey = await keys.resolve();

  let lastError: unknown = null;
  for (let attempt = 0; attempt <= cfg.maxRetries; attempt += 1) {
    try {
      const outcome = await attemptOnce<T>(cfg, method, url, path, payload, apiKey, options, attempt);
      if (outcome.done) {
        return outcome.value;
      }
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
    }
  }
  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error(`Request failed: ${method} ${path}`);
}
