/**
 * Transport core of the MGN SDK: origin-locked URL building, bounded retry
 * with `Retry-After` support, timeout and abort wiring, and typed errors.
 */
import {
  assertSafeBaseUrl,
  assertSafePathParam,
  assertSafeQueryValue,
  sanitizeHeaders,
} from "./security";
import { assertBoundedInput, redactError } from "./hardening";
import type { JsonObject, MgnClientConfig, QueryOptions, RequestOptions, Signer } from "./types";

/** Error thrown for every non-2xx response. */
export class MgnApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MgnApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://mgn.${DEFAULT_REGION}.amazonaws.com`;
export const DEFAULT_TIMEOUT_MS = 15_000;
export const DEFAULT_MAX_RETRIES = 2;

/** Statuses worth retrying: throttling and transient upstream failures. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function fillPath(path: string, params: Record<string, string> | undefined): string {
  const filled = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    assertSafePathParam(key, value);
    return encodeURIComponent(value);
  });
  const relative = filled.startsWith("/") ? filled : `/${filled}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return relative;
}

function appendQuery(url: URL, query: QueryOptions | undefined): void {
  if (query === undefined) {
    return;
  }
  if (query.maxResults !== undefined) {
    url.searchParams.set("maxResults", assertSafeQueryValue("maxResults", String(query.maxResults)));
  }
  if (query.nextToken !== undefined && query.nextToken !== "") {
    url.searchParams.set("nextToken", assertSafeQueryValue("nextToken", query.nextToken));
  }
  for (const key of query.tagKeys ?? []) {
    url.searchParams.append("tagKeys", assertSafeQueryValue("tagKeys", key));
  }
}

/**
 * Builds an absolute request URL, refusing anything that escapes the
 * configured origin so a hostile path parameter cannot cause SSRF.
 */
export function buildRequestUrl(
  baseUrl: string,
  path: string,
  pathParams?: Record<string, string>,
  query?: QueryOptions
): string {
  const base = new URL(assertSafeBaseUrl(baseUrl));
  const url = new URL(`${base.origin}${fillPath(path, pathParams)}`);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  appendQuery(url, query);
  return url.toString();
}

/** Arguments of one `call`: path parameters, query string and JSON body. */
export interface SendOptions {
  pathParams?: Record<string, string>;
  query?: QueryOptions;
  body?: JsonObject;
}

/**
 * Client core for AWS Application Migration Service.
 *
 * Transport concerns (origin locking, header validation, payload bounds,
 * timeouts, abort signals and retry with backoff) live in one place so every
 * endpoint method stays a thin wrapper over {@link call}.
 */
export class MgnHttpClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly signer: Signer | undefined;

  constructor(config: MgnClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = assertSafeBaseUrl(config.baseUrl ?? `https://mgn.${region}.amazonaws.com`);
    this.defaultHeaders = sanitizeHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    });
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = Math.max(0, config.maxRetries ?? DEFAULT_MAX_RETRIES);
    this.signal = config.signal;
    this.signer = config.signer;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, pathParams?: Record<string, string>, query?: QueryOptions): string {
    return buildRequestUrl(this.baseUrl, path, pathParams, query);
  }

  /** Runs one bounded, retrying HTTP request against `method` and `url`. */
  async send<T>(
    operationId: string,
    method: string,
    url: string,
    sendOptions?: SendOptions,
    options?: RequestOptions
  ): Promise<T> {
    if (sendOptions?.body !== undefined) {
      assertBoundedInput(sendOptions.body);
    }
    const payload = sendOptions?.body === undefined ? undefined : JSON.stringify(sendOptions.body);
    const requestHeaders = sanitizeHeaders(options?.headers);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headerRecord: Record<string, string> = { ...this.defaultHeaders, ...requestHeaders };
        if (this.signer !== undefined) {
          const signed = await this.signer({ method, url, headers: headerRecord, body: payload });
          for (const [key, value] of Object.entries(sanitizeHeaders(signed))) {
            headerRecord[key] = value;
          }
        }
        const response = await this.fetchImpl(url, {
          method,
          headers: new Headers(headerRecord),
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new MgnApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof MgnApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw redactError(error);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw redactError(lastError);
  }

  /** Runs one operation by its method, path and send options. */
  invoke<T>(
    operationId: string,
    method: string,
    path: string,
    sendOptions?: SendOptions,
    options?: RequestOptions
  ): Promise<T> {
    return this.send<T>(
      operationId,
      method,
      this.buildUrl(path, sendOptions?.pathParams, sendOptions?.query),
      sendOptions,
      options
    );
  }
}
