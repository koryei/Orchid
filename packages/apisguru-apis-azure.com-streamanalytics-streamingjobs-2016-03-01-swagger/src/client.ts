/**
 * Zero-dependency TypeScript SDK for the Azure Stream Analytics streaming jobs API
 * (`apisguru-apis-azure.com-streamanalytics-streamingjobs-2016-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.StreamAnalytics/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.StreamAnalytics/streamingjobs",
    operationId: "StreamingJobs_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs",
    operationId: "StreamingJobs_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}",
    operationId: "StreamingJobs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}",
    operationId: "StreamingJobs_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}",
    operationId: "StreamingJobs_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}",
    operationId: "StreamingJobs_CreateOrReplace",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/start",
    operationId: "StreamingJobs_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/stop",
    operationId: "StreamingJobs_Stop",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Controls certain runtime behaviors of the streaming job. */
export type CompatibilityLevel = "1.0";

/** Indicates the policy to apply to events that arrive out of order. */
export type EventsOutOfOrderPolicy = "Adjust" | "Drop";

/** Indicates the policy to apply to events that arrive at the output and cannot be written. */
export type OutputErrorPolicy = "Stop" | "Drop";

/** Starting point of the output event stream. */
export type OutputStartMode = "JobStartTime" | "CustomTime" | "LastOutputEventTime";

/** The base resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The properties that are associated with a SKU. */
export interface Sku {
  readonly name?: "Standard";
}

/** Parameters supplied to the Start Streaming Job operation. */
export interface StartStreamingJobParameters {
  readonly outputStartMode?: OutputStartMode;
  readonly outputStartTime?: string;
}

/** The properties that are associated with a streaming job. */
export interface StreamingJobProperties {
  readonly compatibilityLevel?: CompatibilityLevel;
  readonly createdDate?: string;
  readonly dataLocale?: string;
  readonly etag?: string;
  readonly eventsLateArrivalMaxDelayInSeconds?: number;
  readonly eventsOutOfOrderMaxDelayInSeconds?: number;
  readonly eventsOutOfOrderPolicy?: EventsOutOfOrderPolicy;
  readonly functions?: readonly unknown[];
  readonly inputs?: readonly unknown[];
  readonly jobId?: string;
  readonly jobState?: string;
  readonly lastOutputEventTime?: string;
  readonly outputErrorPolicy?: OutputErrorPolicy;
  readonly outputStartMode?: OutputStartMode;
  readonly outputStartTime?: string;
  readonly outputs?: readonly unknown[];
  readonly provisioningState?: string;
  readonly sku?: Sku;
  readonly transformation?: unknown;
}

/** A streaming job object, containing all information associated with the named streaming job. */
export interface StreamingJob extends Resource {
  readonly properties?: StreamingJobProperties;
}

/** Object containing a list of streaming jobs. */
export interface StreamingJobListResult {
  readonly nextLink?: string;
  readonly value?: readonly StreamingJob[];
}

/** A Stream Analytics REST API operation. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of the request to list Stream Analytics operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one streaming job. */
export interface StreamingJobParams {
  readonly resourceGroupName: string;
  readonly jobName: string;
}

/** Parameters for operations accepting the `$expand` OData query parameter. */
export interface ExpandOptions extends RequestOptions {
  readonly expand?: string;
}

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-03-01";
const JOBS_PATH = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs";
const JOB_PATH = `${JOBS_PATH}/{jobName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Stream Analytics streaming jobs API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const jobs = await client.listStreamingJobs();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.StreamAnalytics/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.StreamAnalytics/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET .../streamingjobs` — list all streaming jobs in the subscription. */
  async listStreamingJobs(options: ExpandOptions = {}): Promise<StreamingJobListResult> {
    return this.request<StreamingJobListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.StreamAnalytics/streamingjobs",
      {},
      undefined,
      options,
      { $expand: options.expand }
    );
  }

  /** `GET .../resourcegroups/{resourceGroupName}/.../streamingjobs` — list jobs in a resource group. */
  async listByResourceGroup(
    resourceGroupName: string,
    options: ExpandOptions = {}
  ): Promise<StreamingJobListResult> {
    return this.request<StreamingJobListResult>(
      "GET",
      JOBS_PATH,
      { resourceGroupName },
      undefined,
      options,
      { $expand: options.expand }
    );
  }

  /** `GET .../streamingjobs/{jobName}` — get details about one streaming job. */
  async get(params: StreamingJobParams, options: ExpandOptions = {}): Promise<StreamingJob> {
    return this.request<StreamingJob>("GET", JOB_PATH, { ...params }, undefined, options, {
      $expand: options.expand,
    });
  }

  /** `PUT .../streamingjobs/{jobName}` — create or replace a streaming job (long running). */
  async createOrReplace(
    params: StreamingJobParams,
    body: StreamingJob,
    options: RequestOptions & { ifMatch?: string; ifNoneMatch?: string } = {}
  ): Promise<StreamingJob> {
    return this.request<StreamingJob>(
      "PUT",
      JOB_PATH,
      { ...params },
      body,
      options,
      {},
      { "If-Match": options.ifMatch, "If-None-Match": options.ifNoneMatch }
    );
  }

  /** `PATCH .../streamingjobs/{jobName}` — partially update a streaming job. */
  async update(
    params: StreamingJobParams,
    body: StreamingJob,
    options: RequestOptions & { ifMatch?: string } = {}
  ): Promise<StreamingJob> {
    return this.request<StreamingJob>(
      "PATCH",
      JOB_PATH,
      { ...params },
      body,
      options,
      {},
      { "If-Match": options.ifMatch }
    );
  }

  /** `DELETE .../streamingjobs/{jobName}` — delete a streaming job (long running). */
  async deleteJob(params: StreamingJobParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", JOB_PATH, { ...params }, undefined, options);
  }

  /** `POST .../streamingjobs/{jobName}/start` — start a streaming job (long running). */
  async start(
    params: StreamingJobParams,
    body?: StartStreamingJobParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("POST", `${JOB_PATH}/start`, { ...params }, body, options);
  }

  /** `POST .../streamingjobs/{jobName}/stop` — stop a running streaming job (long running). */
  async stop(params: StreamingJobParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${JOB_PATH}/stop`, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {},
    extraHeaders: Record<string, string | undefined> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...extraQuery,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value !== undefined && value !== "") {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
