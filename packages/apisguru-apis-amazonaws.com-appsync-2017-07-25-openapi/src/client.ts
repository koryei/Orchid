/**
 * Zero-dependency TypeScript SDK for the AWS AppSync API (2017-07-25).
 *
 * The whole OpenAPI surface lives in one compact route table (see `routes.ts`);
 * every call goes through a single generic request function built on Web
 * Standards only (fetch, URL, Headers, AbortController).
 */
import { assertSafeHeader, assertSafeInput, redact } from "./guard";
import { abortError, backoffDelay, sleep } from "./resilience";
import {
  appendQuery,
  endpoint,
  fillPath,
  resolveSameOrigin,
  type QueryParams,
} from "./routes";

export { SDK_ENDPOINTS, appendQuery, endpoint, fillPath, resolveSameOrigin } from "./routes";
export type { EndpointSpec, QueryParams, QueryValue } from "./routes";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AppSyncClient}. */
export interface AppSyncClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Query parameters shared by the paginated list operations. */
export type PageQuery = { nextToken?: string; maxResults?: number };

/** Schema format selector used by the type and schema operations. */
export type DefinitionFormat = "SDL" | "JSON";

/** Response payload returned by every operation. */
export type ApiResult = JsonObject;

/** Arguments accepted by the table-driven `call` dispatcher. */
export interface CallArgs {
  params?: Record<string, string>;
  body?: JsonObject;
  query?: QueryParams;
  options?: RequestOptions;
}

/** Error thrown for every non-2xx response. */
export class AppSyncApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfter: string | null;

  constructor(message: string, status: number, body: unknown, retryAfter: string | null = null) {
    super(message);
    this.name = "AppSyncApiError";
    this.status = status;
    this.body = body;
    this.retryAfter = retryAfter;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Base URL for the default region. */
export const DEFAULT_BASE_URL = `https://appsync.${DEFAULT_REGION}.amazonaws.com`;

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

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/**
 * Client for the AWS AppSync API.
 *
 * Timeouts, abort signals and retry with backoff live in one place, so every
 * endpoint is one route-table row dispatched through {@link AppSyncClient.call}.
 */
export class AppSyncClient {
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AppSyncClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://appsync.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.headers = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Dispatches one OpenAPI operation by id: `params` fills the `{name}`
   * placeholders, `query` becomes the query string (kept before any
   * `#fragment`) and `body` is sent as JSON for mutating operations.
   */
  call(operationId: string, args: CallArgs = {}): Promise<ApiResult> {
    const spec = endpoint(operationId);
    const path = appendQuery(fillPath(spec.path, args.params ?? {}), args.query ?? {});
    return this.request(spec.method, path, args.body, args.options);
  }

  /**
   * Performs one HTTP call with retries.
   *
   * Retries cover transient statuses (429/500/502/503/504), network failures
   * and per-attempt timeouts, honouring `Retry-After`. A caller-initiated abort
   * is terminal: never retried, never wrapped in {@link AppSyncApiError}.
   */
  async request(
    method: string,
    path: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<ApiResult> {
    const url = this.buildUrl(path);
    if (body !== undefined) {
      assertSafeInput(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    const timeoutMs = this.timeoutMs;
    const label = `${method} ${redact(path)}`;

    const once = async (): Promise<ApiResult> => {
      if (external?.aborted === true) {
        throw abortError();
      }
      const controller = new AbortController();
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort, { once: true });
      const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
      try {
        const headers = new Headers(this.headers);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as ApiResult;
        }
        throw new AppSyncApiError(
          `HTTP ${response.status} for ${label}`,
          response.status,
          parsed,
          response.headers.get("Retry-After")
        );
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
        external?.removeEventListener("abort", onAbort);
      }
    };

    let last: unknown = new Error(`Request failed: ${label}`);
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        return await once();
      } catch (error) {
        if (external?.aborted === true) {
          throw abortError();
        }
        last = error;
        const retryable = error instanceof AppSyncApiError ? RETRYABLE.has(error.status) : true;
        if (!retryable || attempt >= this.maxRetries) {
          throw error;
        }
        const retryAfter = error instanceof AppSyncApiError ? error.retryAfter : null;
        await sleep(backoffDelay(attempt, 20, retryAfter), external);
      }
    }
    throw last;
  }

  /** Shared body of the typed endpoint wrappers. */
  private go(
    operationId: string,
    params?: Record<string, string>,
    body?: JsonObject,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<ApiResult> {
    return this.call(operationId, { params, body, query, options });
  }

  createGraphqlApi(body: JsonObject, o?: RequestOptions): Promise<ApiResult> {
    return this.go("CreateGraphqlApi", undefined, body, undefined, o);
  }

  getGraphqlApi(apiId: string, o?: RequestOptions): Promise<ApiResult> {
    return this.go("GetGraphqlApi", { apiId }, undefined, undefined, o);
  }

  listGraphqlApis(query: PageQuery = {}, o?: RequestOptions): Promise<ApiResult> {
    return this.go("ListGraphqlApis", undefined, undefined, query, o);
  }

  deleteGraphqlApi(apiId: string, o?: RequestOptions): Promise<ApiResult> {
    return this.go("DeleteGraphqlApi", { apiId }, undefined, undefined, o);
  }

  listApiKeys(apiId: string, query: PageQuery = {}, o?: RequestOptions): Promise<ApiResult> {
    return this.go("ListApiKeys", { apiId }, undefined, query, o);
  }

  listFunctions(apiId: string, query: PageQuery = {}, o?: RequestOptions): Promise<ApiResult> {
    return this.go("ListFunctions", { apiId }, undefined, query, o);
  }

  getDomainName(domainName: string, o?: RequestOptions): Promise<ApiResult> {
    return this.go("GetDomainName", { domainName }, undefined, undefined, o);
  }

  getDataSource(apiId: string, name: string, o?: RequestOptions): Promise<ApiResult> {
    return this.go("GetDataSource", { apiId, name }, undefined, undefined, o);
  }

  createResolver(
    apiId: string,
    typeName: string,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<ApiResult> {
    return this.go("CreateResolver", { apiId, typeName }, body, undefined, o);
  }

  getResolver(
    apiId: string,
    typeName: string,
    fieldName: string,
    o?: RequestOptions
  ): Promise<ApiResult> {
    return this.go("GetResolver", { apiId, typeName, fieldName }, undefined, undefined, o);
  }

  getIntrospectionSchema(
    apiId: string,
    format: DefinitionFormat,
    includeDirectives?: boolean,
    o?: RequestOptions
  ): Promise<ApiResult> {
    return this.go("GetIntrospectionSchema", { apiId }, undefined, { format, includeDirectives }, o);
  }

  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    o?: RequestOptions
  ): Promise<ApiResult> {
    return this.go("UntagResource", { resourceArn }, undefined, { tagKeys }, o);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AppSyncClientConfig = {}): AppSyncClient {
  return new AppSyncClient(config);
}
