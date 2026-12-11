import { ENDPOINT_TABLE } from "./endpoints/index";
import { pathParamNames } from "./endpoints/types";
import type {
  ClientConfig,
  FetchLike,
  RequestOptions,
  RetryConfig,
  SDKEndpoint,
  SDKResponse,
} from "./types";
import { SDKError } from "./types";

export * from "./types";

const DEFAULT_RETRY: RetryConfig = { maxAttempts: 3, baseDelayMs: 50, maxDelayMs: 2000 };

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelay(attempt: number, retry: RetryConfig, retryAfter: string | null): number {
  const header = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(header) && header >= 0) {
    return Math.min(header * 1000, retry.maxDelayMs);
  }
  const backoff = retry.baseDelayMs * 2 ** (attempt - 1);
  return Math.min(backoff, retry.maxDelayMs);
}

function fillPath(template: string, params: Record<string, string> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_whole, name: string) => {
    const value = params?.[name];
    if (value === undefined) {
      throw new SDKError(0, undefined, `missing path parameter ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function buildQuery(query: RequestOptions["query"]): string {
  if (!query) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    search.append(key, String(value));
  }
  const encoded = search.toString();
  return encoded.length > 0 ? `?${encoded}` : "";
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) return undefined;
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Zero-dependency client for the Amazon Elasticsearch Service API. */
export class ElasticsearchServiceClient {
  readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly retry: RetryConfig;
  private readonly fetcher: FetchLike;

  constructor(config: ClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.defaultHeaders = { accept: "application/json", ...config.defaultHeaders };
    this.retry = config.retry ?? DEFAULT_RETRY;
    const globalFetch = globalThis.fetch as FetchLike | undefined;
    const injected = config.fetch;
    if (injected !== undefined) {
      this.fetcher = injected;
    } else if (globalFetch !== undefined) {
      this.fetcher = globalFetch;
    } else {
      throw new SDKError(0, undefined, "no fetch implementation available");
    }
  }

  /** Perform one operation by method and path template. */
  async request<T = unknown>(
    method: string,
    template: string,
    options: RequestOptions = {}
  ): Promise<SDKResponse<T>> {
    const url = `${this.baseUrl}${fillPath(template, options.pathParams)}${buildQuery(options.query)}`;
    const headers: Record<string, string> = { ...this.defaultHeaders, ...options.headers };
    let payload: string | undefined;
    if (options.body !== undefined) {
      payload = JSON.stringify(options.body);
      headers["content-type"] = "application/json";
    }
    const init: RequestInit = { method, headers };
    if (payload !== undefined) init.body = payload;
    if (options.signal !== undefined) init.signal = options.signal;

    let attempt = 0;
    let lastError: unknown;
    while (attempt < this.retry.maxAttempts) {
      attempt += 1;
      let response: Response;
      try {
        response = await this.fetcher(url, init);
      } catch (error) {
        lastError = error;
        if (attempt >= this.retry.maxAttempts) break;
        await sleep(retryDelay(attempt, this.retry, null));
        continue;
      }
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = response.headers.get("retry-after");
        if (attempt < this.retry.maxAttempts) {
          await sleep(retryDelay(attempt, this.retry, retryAfter));
          continue;
        }
      }
      const data = (await parseBody(response)) as T;
      if (!response.ok) {
        throw new SDKError(response.status, data);
      }
      return { status: response.status, headers: response.headers, data };
    }
    throw new SDKError(0, lastError, "request failed after retries");
  }

  /** Invoke an operation described by an {@link SDKEndpoint} row. */
  call<T = unknown>(endpoint: SDKEndpoint, options: RequestOptions = {}): Promise<SDKResponse<T>> {
    return this.request<T>(endpoint.method, endpoint.path, options);
  }
}

/** Create a client bound to a regional endpoint. */
export function createClient(config: ClientConfig): ElasticsearchServiceClient {
  return new ElasticsearchServiceClient(config);
}

/** Every operation the SDK exposes, generated from the endpoint table. */
export const SDK_ENDPOINTS: readonly SDKEndpoint[] = ENDPOINT_TABLE.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

/** Operations keyed by operationId. */
export const ENDPOINTS_BY_ID: ReadonlyMap<string, SDKEndpoint> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Path template parameter names per operationId. */
export const PATH_PARAMS_BY_ID: ReadonlyMap<string, readonly string[]> = new Map(
  ENDPOINT_TABLE.map((row) => [row.operationId, pathParamNames(row.path)])
);

/** Human readable summary per operationId. */
export const SUMMARY_BY_ID: ReadonlyMap<string, string> = new Map(
  ENDPOINT_TABLE.map((row) => [row.operationId, row.summary])
);

/** Every operationId, sorted for stable iteration. */
export const OPERATION_IDS: readonly string[] = ENDPOINT_TABLE.map((row) => row.operationId).sort();

/** Invoke any operation by its operationId. */
export function callOperation<T = unknown>(
  client: ElasticsearchServiceClient,
  operationId: string,
  options: RequestOptions = {}
): Promise<SDKResponse<T>> {
  const endpoint = ENDPOINTS_BY_ID.get(operationId);
  if (endpoint === undefined) {
    throw new SDKError(404, undefined, `unknown operationId ${operationId}`);
  }
  return client.call<T>(endpoint, options);
}
