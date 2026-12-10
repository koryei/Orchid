/**
 * Zero-dependency TypeScript SDK for the Azure Resource Graph API
 * (`apisguru-apis-azure.com-resourcegraph-2018-09-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Resource Graph OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.ResourceGraph/operations",
    operationId: "Operations_List",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.ResourceGraph/resourceChangeDetails",
    operationId: "ResourceChangeDetails",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.ResourceGraph/resourceChanges",
    operationId: "ResourceChanges",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.ResourceGraph/resources",
    operationId: "Resources",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Data type of a column in a query result table. */
export type ColumnDataType = "string" | "integer" | "number" | "boolean" | "object";

/** Query result column descriptor. */
export interface Column {
  readonly name: string;
  readonly type: ColumnDataType;
}

/** Query result row: an array of cell values. */
export type Row = readonly unknown[];

/** Query output in tabular format. */
export interface Table {
  readonly columns: readonly Column[];
  readonly rows: readonly Row[];
}

/** An interval in time, inclusive start and exclusive end (`[start, end)`). */
export interface DateTimeInterval {
  readonly start: string;
  readonly end: string;
}

/** Error details. */
export interface ErrorDetails {
  readonly code: string;
  readonly message: string;
}

/** Error info returned by the service. */
export interface ErrorInfo {
  readonly code: string;
  readonly message: string;
  readonly details?: readonly ErrorDetails[];
}

/** An error response from the API. */
export interface ErrorResponse {
  readonly error: ErrorInfo;
}

/** The options for facet evaluation. */
export interface FacetRequestOptions {
  readonly $top?: number;
  readonly filter?: string;
  readonly sortBy?: string;
  readonly sortOrder?: "asc" | "desc";
}

/** A request to compute additional statistics (facets) over the query results. */
export interface FacetRequest {
  readonly expression: string;
  readonly options?: FacetRequestOptions;
}

/** Base facet shape; a facet is either a result or an error. */
export interface Facet {
  readonly expression: string;
  readonly resultType: string;
}

/** A facet whose execution resulted in an error. */
export interface FacetError extends Facet {
  readonly errors: readonly ErrorDetails[];
}

/** Successfully executed facet containing additional statistics on the query. */
export interface FacetResult extends Facet {
  readonly count: number;
  readonly data: Table;
  readonly totalRecords: number;
}

/** The options for query evaluation. */
export interface QueryRequestOptions {
  readonly $skip?: number;
  readonly $skipToken?: string;
  readonly $top?: number;
}

/** Describes a query to be executed. */
export interface QueryRequest {
  readonly subscriptions: readonly string[];
  readonly query: string;
  readonly facets?: readonly FacetRequest[];
  readonly options?: QueryRequestOptions;
}

/** Whether the query results were truncated. */
export type ResultTruncated = "true" | "false";

/** Query result. */
export interface QueryResponse {
  readonly $skipToken?: string;
  readonly count: number;
  readonly data: Table;
  readonly facets?: readonly Facet[];
  readonly resultTruncated: ResultTruncated;
  readonly totalRecords: number;
}

/** Data on a specific resource snapshot. */
export interface ResourceSnapshotData {
  readonly timestamp: string;
  readonly content?: Readonly<Record<string, unknown>>;
}

/** Data on a specific change, as a pair of before/after snapshots. */
export interface ResourceChangeData {
  readonly changeId: string;
  readonly beforeSnapshot: ResourceSnapshotData;
  readonly afterSnapshot: ResourceSnapshotData;
}

/** The parameters for a specific change details request. */
export interface ResourceChangeDetailsRequestParameters {
  readonly resourceId: string;
  readonly changeId: string;
}

/** The parameters for a specific changes request. */
export interface ResourceChangesRequestParameters {
  readonly resourceId: string;
  readonly interval: DateTimeInterval;
  readonly $skipToken?: string;
  readonly $top?: number;
}

/** A list of changes associated with a resource over a time interval. */
export interface ResourceChangeList {
  readonly $skipToken?: string;
  readonly changes?: readonly ResourceChangeData[];
}

/** Display metadata associated with an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Resource Graph REST API operation definition. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** Result of the request to list Resource Graph operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link ResourceGraphClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-09-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2018-09-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Resource Graph API.
 *
 * @example
 * const client = new ResourceGraphClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.resources({ subscriptions: ["sub"], query: "Resources" });
 */
export class ResourceGraphClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ResourceGraph/operations` - list every REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.ResourceGraph/operations", {
      signal: options.signal,
    });
  }

  /** `POST /providers/Microsoft.ResourceGraph/resources` - query resources across subscriptions. */
  async resources(
    body: QueryRequest,
    options: RequestOptions = {}
  ): Promise<QueryResponse> {
    return this.send<QueryResponse>("POST", "/providers/Microsoft.ResourceGraph/resources", {
      body,
      signal: options.signal,
    });
  }

  /** `POST /providers/Microsoft.ResourceGraph/resourceChanges` - list changes to a resource. */
  async resourceChanges(
    body: ResourceChangesRequestParameters,
    options: RequestOptions = {}
  ): Promise<ResourceChangeList> {
    return this.send<ResourceChangeList>(
      "POST",
      "/providers/Microsoft.ResourceGraph/resourceChanges",
      { body, signal: options.signal }
    );
  }

  /** `POST /providers/Microsoft.ResourceGraph/resourceChangeDetails` - details of one change. */
  async resourceChangeDetails(
    body: ResourceChangeDetailsRequestParameters,
    options: RequestOptions = {}
  ): Promise<ResourceChangeData> {
    return this.send<ResourceChangeData>(
      "POST",
      "/providers/Microsoft.ResourceGraph/resourceChangeDetails",
      { body, signal: options.signal }
    );
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const fetchImpl = this.fetchFn ?? globalThis.fetch;
        const response = await fetchImpl(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ResourceGraphClient(options)`. */
export function createClient(options: ClientOptions = {}): ResourceGraphClient {
  return new ResourceGraphClient(options);
}
