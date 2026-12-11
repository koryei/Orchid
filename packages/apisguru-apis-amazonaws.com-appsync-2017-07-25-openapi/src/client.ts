/**
 * Zero-dependency TypeScript SDK for the AWS AppSync API (2017-07-25).
 *
 * The whole OpenAPI surface lives in one compact route table (see `routes.ts`);
 * every call goes through a single generic request function built on Web
 * Standards only (fetch, URL, Headers, AbortController).
 */
import { assertSafeHeader, assertSafeInput } from "./guard";
import { abortError, backoffDelay, sleep } from "./resilience";
import { appendQuery, endpoint, fillPath, resolveSameOrigin, type QueryParams } from "./routes";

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
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL.replace(DEFAULT_REGION, region)).replace(
      /\/+$/,
      ""
    );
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

    const once = async (): Promise<ApiResult> => {
      if (external?.aborted === true) {
        throw abortError();
      }
      const timeout = timeoutMs > 0 ? AbortSignal.timeout(timeoutMs) : undefined;
      const headers: Record<string, string> = { ...this.headers };
      if (payload !== undefined) {
        headers["Content-Type"] = "application/json";
      }
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        assertSafeHeader(key, value);
        headers[key] = value;
      }
      const init: RequestInit = {
        method,
        headers,
        signal: external && timeout ? AbortSignal.any([external, timeout]) : (external ?? timeout),
      };
      if (payload !== undefined) {
        init.body = payload;
      }
      const response = await this.fetchImpl(url, init);
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as ApiResult;
      }
      throw new AppSyncApiError(
        `HTTP ${response.status} for ${method} ${path}`,
        response.status,
        parsed,
        response.headers.get("Retry-After")
      );
    };

    for (let attempt = 0; ; attempt += 1) {
      try {
        return await once();
      } catch (error) {
        if (external?.aborted === true) {
          throw abortError();
        }
        const status = error instanceof AppSyncApiError ? error.status : 0;
        if ((status !== 0 && status !== 429 && status < 500) || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(
          backoffDelay(attempt, 20, error instanceof AppSyncApiError ? error.retryAfter : null),
          external
        );
      }
    }
  }

  createGraphqlApi(body: JsonObject, o?: RequestOptions): Promise<ApiResult> {
    return this.call("CreateGraphqlApi", { body, options: o });
  }

  getGraphqlApi(apiId: string, o?: RequestOptions): Promise<ApiResult> {
    return this.call("GetGraphqlApi", { params: { apiId }, options: o });
  }

  listGraphqlApis(query: PageQuery = {}, o?: RequestOptions): Promise<ApiResult> {
    return this.call("ListGraphqlApis", { query, options: o });
  }

  deleteGraphqlApi(apiId: string, o?: RequestOptions): Promise<ApiResult> {
    return this.call("DeleteGraphqlApi", { params: { apiId }, options: o });
  }

  listApiKeys(apiId: string, query: PageQuery = {}, o?: RequestOptions): Promise<ApiResult> {
    return this.call("ListApiKeys", { params: { apiId }, query, options: o });
  }

  listFunctions(apiId: string, query: PageQuery = {}, o?: RequestOptions): Promise<ApiResult> {
    return this.call("ListFunctions", { params: { apiId }, query, options: o });
  }

  getDomainName(domainName: string, o?: RequestOptions): Promise<ApiResult> {
    return this.call("GetDomainName", { params: { domainName }, options: o });
  }

  getDataSource(apiId: string, name: string, o?: RequestOptions): Promise<ApiResult> {
    return this.call("GetDataSource", { params: { apiId, name }, options: o });
  }

  createResolver(
    apiId: string,
    typeName: string,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<ApiResult> {
    return this.call("CreateResolver", { params: { apiId, typeName }, body, options: o });
  }

  getResolver(
    apiId: string,
    typeName: string,
    fieldName: string,
    o?: RequestOptions
  ): Promise<ApiResult> {
    return this.call("GetResolver", { params: { apiId, typeName, fieldName }, options: o });
  }

  getIntrospectionSchema(
    apiId: string,
    format: DefinitionFormat,
    includeDirectives?: boolean,
    o?: RequestOptions
  ): Promise<ApiResult> {
    return this.call("GetIntrospectionSchema", {
      params: { apiId },
      query: { format, includeDirectives },
      options: o,
    });
  }

  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    o?: RequestOptions
  ): Promise<ApiResult> {
    return this.call("UntagResource", { params: { resourceArn }, query: { tagKeys }, options: o });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AppSyncClientConfig = {}): AppSyncClient {
  return new AppSyncClient(config);
}
