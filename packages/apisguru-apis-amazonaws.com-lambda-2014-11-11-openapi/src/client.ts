/**
 * Zero-dependency TypeScript SDK for the AWS Lambda API
 * (`apisguru-apis-amazonaws.com-lambda-2014-11-11-openapi`).
 *
 * The OpenAPI document describes a REST-style surface (paths under
 * `/2014-11-13/...`, query and path parameters, JSON request bodies) which is
 * implemented one-to-one here. Pure Web Standards only: `fetch`, `URL`,
 * `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API version of the AWS Lambda REST API. */
export const API_VERSION = "2014-11-11";

/** Every operation defined by the OpenAPI document, in document order. */
export const OPERATION_IDS = [
  "AddEventSource",
  "ListEventSources",
  "DeleteFunction",
  "GetFunction",
  "GetEventSource",
  "RemoveEventSource",
  "GetFunctionConfiguration",
  "UpdateFunctionConfiguration",
  "InvokeAsync",
  "ListFunctions",
  "UploadFunction",
] as const;

/** Union of all operation identifiers of the API. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/2014-11-13/event-source-mappings/", operationId: "AddEventSource" },
  { method: "GET", path: "/2014-11-13/event-source-mappings/", operationId: "ListEventSources" },
  { method: "DELETE", path: "/2014-11-13/functions/{FunctionName}", operationId: "DeleteFunction" },
  { method: "GET", path: "/2014-11-13/functions/{FunctionName}", operationId: "GetFunction" },
  { method: "GET", path: "/2014-11-13/event-source-mappings/{UUID}", operationId: "GetEventSource" },
  { method: "DELETE", path: "/2014-11-13/event-source-mappings/{UUID}", operationId: "RemoveEventSource" },
  {
    method: "GET",
    path: "/2014-11-13/functions/{FunctionName}/configuration",
    operationId: "GetFunctionConfiguration",
  },
  {
    method: "PUT",
    path: "/2014-11-13/functions/{FunctionName}/configuration",
    operationId: "UpdateFunctionConfiguration",
  },
  {
    method: "POST",
    path: "/2014-11-13/functions/{FunctionName}/invoke-async/",
    operationId: "InvokeAsync",
  },
  { method: "GET", path: "/2014-11-13/functions/", operationId: "ListFunctions" },
  {
    method: "PUT",
    path: "/2014-11-13/functions/{FunctionName}#Runtime&Role&Handler&Mode",
    operationId: "UploadFunction",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters shared by every operation of the API. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Path parameters of a request, keyed by template placeholder name. */
export type PathParams = Readonly<Record<string, string | number | boolean>>;

/** A key/value pair map used by event source parameters. */
export type Map = Readonly<Record<string, string>>;

/** Describes a mapping between an Amazon Kinesis stream and a Lambda function. */
export interface EventSourceConfiguration {
  readonly UUID?: string;
  readonly BatchSize?: number;
  readonly EventSource?: string;
  readonly FunctionName?: string;
  readonly Parameters?: Map;
  readonly Role?: string;
  readonly LastModified?: string;
  readonly IsActive?: boolean;
  readonly Status?: string;
}

/** Metadata of a Lambda function. */
export interface FunctionConfiguration {
  readonly FunctionName?: string;
  readonly FunctionARN?: string;
  readonly ConfigurationId?: string;
  readonly Runtime?: string;
  readonly Role?: string;
  readonly Handler?: string;
  readonly Mode?: string;
  readonly CodeSize?: number;
  readonly Description?: string;
  readonly Timeout?: number;
  readonly MemorySize?: number;
  readonly LastModified?: string;
}

/** Location of the function code (presigned .zip download URL). */
export interface FunctionCodeLocation {
  readonly RepositoryType?: string;
  readonly Location?: string;
}

/** Response of `GetFunction`. */
export interface GetFunctionResponse {
  readonly Configuration?: FunctionConfiguration;
  readonly Code?: FunctionCodeLocation;
}

/** Response of `InvokeAsync`. */
export interface InvokeAsyncResponse {
  readonly Status?: number;
}

/** Response of `ListEventSources`. */
export interface ListEventSourcesResponse {
  readonly NextMarker?: string;
  readonly EventSources?: readonly EventSourceConfiguration[];
}

/** Response of `ListFunctions`. */
export interface ListFunctionsResponse {
  readonly NextMarker?: string;
  readonly Functions?: readonly FunctionConfiguration[];
}

/** Body of `AddEventSource`. */
export interface AddEventSourceRequest {
  readonly EventSource: string;
  readonly FunctionName: string;
  readonly Role: string;
  readonly BatchSize?: number;
  readonly Parameters?: Map;
}

/** Body of `InvokeAsync`. */
export interface InvokeAsyncRequest {
  readonly InvokeArgs: string;
}

/** Body of `UploadFunction`. */
export interface UploadFunctionRequest {
  readonly FunctionZip: string;
}

/** Path parameters of the function-scoped operations. */
export type FunctionRef = { readonly FunctionName: string };

/** Path parameters of the event-source-scoped operations. */
export type EventSourceRef = { readonly UUID: string };

/** Query parameters of `UpdateFunctionConfiguration`. */
export interface UpdateFunctionConfigurationParams extends Query {
  readonly Role?: string;
  readonly Handler?: string;
  readonly Description?: string;
  readonly Timeout?: number;
  readonly MemorySize?: number;
}

/** Query parameters of `UploadFunction`. */
export interface UploadFunctionParams extends Query {
  readonly Runtime: "nodejs";
  readonly Role: string;
  readonly Handler: string;
  readonly Mode: "event";
  readonly Description?: string;
  readonly Timeout?: number;
  readonly MemorySize?: number;
}

/** Query parameters of `ListEventSources`. */
export interface ListEventSourcesParams extends Query {
  readonly EventSource?: string;
  readonly FunctionName?: string;
  readonly Marker?: string;
  readonly MaxItems?: number;
}

/** Query parameters of `ListFunctions`. */
export interface ListFunctionsParams extends Query {
  readonly Marker?: string;
  readonly MaxItems?: number;
}

/** Constructor options for {@link LambdaClient}. */
export interface ClientOptions {
  /** API base URL, defaults to the regional Lambda endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://lambda.${region}.amazonaws.com`;
}

/** Reject CR/LF sequences so header values cannot be injected. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode one path parameter, rejecting traversal and separator payloads. */
function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  const lower = raw.toLowerCase();
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("\0") ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Narrow a decoded response body to the shape declared for an operation. */
function asResponse<T>(raw: unknown): T {
  const value: unknown = raw === undefined || raw === null ? {} : raw;
  return value as T;
}

/** Arguments for the internal request helper. */
interface CallArgs {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams?: PathParams;
  readonly query?: Query;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly expectEmpty?: boolean;
}

/** Options accepted by {@link LambdaClient.request}. */
export interface DispatchOptions extends RequestOptions {
  readonly pathParams?: PathParams;
  readonly query?: Query;
  readonly body?: unknown;
  readonly expectEmpty?: boolean;
}

/**
 * Typed client for the AWS Lambda API.
 *
 * @example
 * const client = new LambdaClient({ region: "eu-west-1" });
 * const { Functions } = await client.listFunctions({ MaxItems: 10 });
 */
export class LambdaClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Path templates are expanded with {@link encodePathParam} and any
   * `#fragment` marker carried by the OpenAPI path is dropped from the
   * request target (its values travel as query parameters).
   */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Query): URL {
    const base = new URL(this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const rawPath = pathTemplate.split("#")[0] ?? pathTemplate;
    const resolved = rawPath.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request<TOut = Record<string, unknown>>(
    operationId: OperationId,
    options: DispatchOptions = {}
  ): Promise<TOut> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const args: CallArgs = {
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      pathParams: options.pathParams,
      query: options.query,
      body: options.body,
      headers: options.headers,
      signal: options.signal,
      expectEmpty: options.expectEmpty,
    };
    return asResponse<TOut>(await this.call(args));
  }

  /** `POST /2014-11-13/event-source-mappings/` */
  async addEventSource(
    input: AddEventSourceRequest,
    options: RequestOptions = {}
  ): Promise<EventSourceConfiguration> {
    return this.request("AddEventSource", { ...options, body: input });
  }

  /** `GET /2014-11-13/event-source-mappings/` */
  async listEventSources(
    params: ListEventSourcesParams = {},
    options: RequestOptions = {}
  ): Promise<ListEventSourcesResponse> {
    return this.request("ListEventSources", { ...options, query: params });
  }

  /** `DELETE /2014-11-13/functions/{FunctionName}` */
  async deleteFunction(
    ref: FunctionRef,
    options: RequestOptions = {}
  ): Promise<Record<string, never>> {
    return this.request("DeleteFunction", {
      ...options,
      pathParams: ref,
      expectEmpty: true,
    });
  }

  /** `GET /2014-11-13/functions/{FunctionName}` */
  async getFunction(
    ref: FunctionRef,
    options: RequestOptions = {}
  ): Promise<GetFunctionResponse> {
    return this.request("GetFunction", { ...options, pathParams: ref });
  }

  /** `GET /2014-11-13/event-source-mappings/{UUID}` */
  async getEventSource(
    ref: EventSourceRef,
    options: RequestOptions = {}
  ): Promise<EventSourceConfiguration> {
    return this.request("GetEventSource", { ...options, pathParams: ref });
  }

  /** `DELETE /2014-11-13/event-source-mappings/{UUID}` */
  async removeEventSource(
    ref: EventSourceRef,
    options: RequestOptions = {}
  ): Promise<Record<string, never>> {
    return this.request("RemoveEventSource", {
      ...options,
      pathParams: ref,
      expectEmpty: true,
    });
  }

  /** `GET /2014-11-13/functions/{FunctionName}/configuration` */
  async getFunctionConfiguration(
    ref: FunctionRef,
    options: RequestOptions = {}
  ): Promise<FunctionConfiguration> {
    return this.request("GetFunctionConfiguration", { ...options, pathParams: ref });
  }

  /** `PUT /2014-11-13/functions/{FunctionName}/configuration` */
  async updateFunctionConfiguration(
    ref: FunctionRef,
    params: UpdateFunctionConfigurationParams = {},
    options: RequestOptions = {}
  ): Promise<FunctionConfiguration> {
    return this.request("UpdateFunctionConfiguration", {
      ...options,
      pathParams: ref,
      query: params,
    });
  }

  /** `POST /2014-11-13/functions/{FunctionName}/invoke-async/` */
  async invokeAsync(
    ref: FunctionRef,
    input: InvokeAsyncRequest,
    options: RequestOptions = {}
  ): Promise<InvokeAsyncResponse> {
    return this.request("InvokeAsync", { ...options, pathParams: ref, body: input });
  }

  /** `GET /2014-11-13/functions/` */
  async listFunctions(
    params: ListFunctionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListFunctionsResponse> {
    return this.request("ListFunctions", { ...options, query: params });
  }

  /** `PUT /2014-11-13/functions/{FunctionName}#Runtime&Role&Handler&Mode` */
  async uploadFunction(
    ref: FunctionRef,
    params: UploadFunctionParams,
    input: UploadFunctionRequest,
    options: RequestOptions = {}
  ): Promise<FunctionConfiguration> {
    return this.request("UploadFunction", {
      ...options,
      pathParams: ref,
      query: params,
      body: input,
    });
  }

  private async call(args: CallArgs): Promise<unknown> {
    const url = this.buildUrl(args.path, args.pathParams, args.query);
    const payload = args.body === undefined ? undefined : JSON.stringify(args.body);
    const extraHeaders = args.headers ?? {};
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: args.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          if (args.expectEmpty || parsed === undefined) {
            return {};
          }
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${args.method} ${args.operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${args.method} ${args.operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new LambdaClient(options)`. */
export function createClient(options: ClientOptions = {}): LambdaClient {
  return new LambdaClient(options);
}
