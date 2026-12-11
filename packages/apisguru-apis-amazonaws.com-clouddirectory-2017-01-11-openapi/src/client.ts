/**
 * Zero-dependency TypeScript SDK for Amazon Cloud Directory (2017-01-11).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is one row of the route table; the client
 * methods are generated from that table so the bundle stays tiny.
 */
import type { TokenProvider } from "./auth";
import { appendQuery, type QueryValue } from "./query";
import { RETRYABLE_STATUS, isAborted, retryDelayMs, sleep } from "./retry";
import { API_PREFIX, OPERATIONS, ROUTES, SDK_ENDPOINTS, type OperationId } from "./routes";
import type { OperationRequest, OperationResponse } from "./shapes";
import type { CallOptions, CloudDirectoryClientConfig, JsonObject } from "./types";
import { resolveUrl, splitPathFragment } from "./url";

/** Default AWS region used when the configuration omits one. */
export const DEFAULT_REGION = "us-east-1";
/** First backoff delay for retried requests. */
export const DEFAULT_RETRY_BASE_DELAY_MS = 50;
/** Header carrying the directory ARN. */
export const DATA_PARTITION_HEADER = "x-amz-data-partition";
/** Header carrying the read consistency level. */
export const CONSISTENCY_HEADER = "x-amz-consistency-level";

/** Error thrown for every non-2xx response. */
export class CloudDirectoryApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudDirectoryApiError";
    this.status = status;
    this.body = body;
  }
}

/** Fully typed signature of one generated operation method. */
export interface OperationMethod<O extends OperationId> {
  (body: OperationRequest<O>, options?: CallOptions): Promise<OperationResponse<O>>;
}

/** Every generated operation method, keyed by its camelCase method name. */
export type OperationMethods = {
  readonly [O in OperationId as Uncapitalize<O>]: OperationMethod<O>;
};

/** Cloud Directory client: generated operation methods plus transport helpers. */
export interface CloudDirectoryClient extends OperationMethods {}

/** camelCase method name of an operation id (`GetFacet` becomes `getFacet`). */
export function methodName(operationId: OperationId): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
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

/** Pagination fields mirrored from the body into the query string. */
const QUERY_KEYS = ["MaxResults", "NextToken"] as const;

function paginationParams(body: JsonObject): Record<string, QueryValue> {
  const params: Record<string, QueryValue> = {};
  for (const key of QUERY_KEYS) {
    const value = body[key];
    if (typeof value === "string" || typeof value === "number") {
      params[key] = value;
    }
  }
  return params;
}

/**
 * Transport for Amazon Cloud Directory.
 *
 * Timeouts, abort signals, retry with backoff, pagination query forwarding and
 * directory headers live in one place; every operation method is generated
 * from the route table.
 */
export class CloudDirectoryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CloudDirectoryClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://clouddirectory.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseDelayMs = config.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS;
    this.tokenProvider = config.tokenProvider;
    this.signal = config.signal;
  }

  /** Resolves an API path against the configured base URL. */
  buildUrl(pathname: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`;
    const url = resolveUrl(base, pathname.replace(/^\//, ""));
    return appendQuery(url, query);
  }

  /** Sends one operation request, retrying transient failures. */
  private async request(
    operationId: string,
    body: JsonObject,
    options?: CallOptions
  ): Promise<unknown> {
    const row = ROUTES.get(operationId);
    if (row === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const [method, path] = row;
    const { pathname } = splitPathFragment(path);
    const url = this.buildUrl(`${API_PREFIX}${pathname}`, paginationParams(body));
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    const extraHeaders = options?.headers ?? {};
    const authorization =
      this.tokenProvider === undefined ? undefined : await this.tokenProvider.getToken();
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw new DOMException("The operation was aborted.", "AbortError");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (authorization !== undefined) {
          headers.set("Authorization", `Bearer ${authorization}`);
        }
        if (options?.directoryArn !== undefined) {
          headers.set(DATA_PARTITION_HEADER, options.directoryArn);
        }
        if (options?.consistencyLevel !== undefined) {
          headers.set(CONSISTENCY_HEADER, options.consistencyLevel);
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(
            retryDelayMs(attempt, this.retryBaseDelayMs, response.headers.get("Retry-After"))
          );
          continue;
        }
        throw new CloudDirectoryApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CloudDirectoryApiError) {
          throw error;
        }
        if (isAborted(external) || controller.signal.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, this.retryBaseDelayMs, null));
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
}

const generated = CloudDirectoryClient.prototype as unknown as Record<string, unknown>;

for (const [operationId] of OPERATIONS) {
  generated[methodName(operationId)] = function operation(
    this: CloudDirectoryClient,
    body: JsonObject = {},
    options?: CallOptions
  ): Promise<unknown> {
    const transport = this as unknown as {
      request(id: string, payload: JsonObject, opts?: CallOptions): Promise<unknown>;
    };
    return transport.request(operationId, body, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudDirectoryClientConfig = {}): CloudDirectoryClient {
  return new CloudDirectoryClient(config);
}

export { API_PREFIX, SDK_ENDPOINTS };
