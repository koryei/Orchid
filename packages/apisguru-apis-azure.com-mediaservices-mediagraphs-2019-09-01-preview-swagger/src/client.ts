/**
 * Zero-dependency TypeScript SDK for Azure Media Services Media Graphs
 * (`apisguru-apis-azure.com-mediaservices-mediagraphs-2019-09-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const GRAPHS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs";
const GRAPH_PATH = `${GRAPHS_PATH}/{mediaGraphName}`;
const OPERATION_RESULT_PATH = `${GRAPH_PATH}/operationResults/{operationId}`;
const OPERATION_STATUS_PATH = `${GRAPH_PATH}/operationsStatus/{operationId}`;
const START_PATH = `${GRAPH_PATH}/start`;
const STOP_PATH = `${GRAPH_PATH}/stop`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: GRAPHS_PATH, operationId: "MediaGraphs_List" },
  { method: "DELETE", path: GRAPH_PATH, operationId: "MediaGraphs_Delete" },
  { method: "GET", path: GRAPH_PATH, operationId: "MediaGraphs_Get" },
  { method: "PUT", path: GRAPH_PATH, operationId: "MediaGraphs_CreateOrUpdate" },
  { method: "GET", path: OPERATION_RESULT_PATH, operationId: "OperationResults_Get" },
  { method: "GET", path: OPERATION_STATUS_PATH, operationId: "OperationsStatus_Get" },
  { method: "POST", path: START_PATH, operationId: "MediaGraphs_Start" },
  { method: "POST", path: STOP_PATH, operationId: "MediaGraphs_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** State of a Media Graph. */
export type MediaGraphState = "Running" | "Starting" | "Stopped" | "Stopping";

/** Credentials used to authenticate to Media Graph sources. */
export interface MediaGraphUserCredentials {
  readonly username: string;
  readonly password: string;
}

/** Base Media Graph sink shape discriminated by `@odata.type`. */
export interface MediaGraphSink {
  readonly "@odata.type": string;
  readonly name: string;
  readonly inputs: readonly string[];
}

/** Asset sink of a Media Graph. */
export interface MediaGraphAssetSink extends MediaGraphSink {
  readonly assetName: string;
}

/** Base Media Graph source shape discriminated by `@odata.type`. */
export interface MediaGraphSource {
  readonly "@odata.type": string;
  readonly name: string;
}

/** RTSP source of a Media Graph. */
export interface MediaGraphRtspSource extends MediaGraphSource {
  readonly rtspUrl: string;
  readonly credentials?: MediaGraphUserCredentials;
}

/** Properties of a Media Graph. */
export interface MediaGraphProperties {
  readonly created?: string;
  readonly description?: string;
  readonly lastModified?: string;
  readonly sinks: readonly MediaGraphSink[];
  readonly sources: readonly MediaGraphSource[];
  readonly state?: MediaGraphState;
}

/** A Media Graph resource. */
export interface MediaGraph {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: MediaGraphProperties;
}

/** A page of Media Graph items. */
export interface MediaGraphCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly MediaGraph[];
}

/** Operation error details. */
export interface MediaGraphOperationError {
  readonly code?: string;
  readonly message?: string;
}

/** Result of a Media Graph operation. */
export interface MediaGraphOperationResult {
  readonly [key: string]: unknown;
}

/** Status of a Media Graph operation. */
export interface MediaGraphOperationStatus {
  readonly error?: MediaGraphOperationError;
  readonly name: string;
  readonly status?: string;
}

/** Information about an OData error. */
export interface ODataError {
  readonly code?: string;
  readonly details?: readonly ODataError[];
  readonly message?: string;
  readonly target?: string;
}

/** The API error envelope. */
export interface ApiErrorBody {
  readonly error?: ODataError;
}

/** Path parameters shared by every Media Graph operation. */
export interface MediaGraphScope {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  /** `api-version` query parameter, defaults to `2019-09-01-preview`. */
  apiVersion?: string;
}

/** Options accepted by `MediaGraphs_List`. */
export interface MediaGraphsListParams extends MediaGraphScope {
  /** Non-negative integer limiting the number of returned items. */
  top?: number;
}

/** Options accepted by the single Media Graph operations. */
export interface MediaGraphParams extends MediaGraphScope {
  mediaGraphName: string;
}

/** Options accepted by `MediaGraphs_CreateOrUpdate`. */
export interface MediaGraphCreateOrUpdateParams extends MediaGraphParams {
  body: MediaGraph;
}

/** Options accepted by the operation result/status operations. */
export interface MediaGraphOperationParams extends MediaGraphParams {
  operationId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
  signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2019-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for Azure Media Services Media Graphs.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const graphs = await client.mediaGraphsList({ subscriptionId, resourceGroupName, accountName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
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

  /** `GET .../mediaGraphs` — list the Media Graphs of the Media Services account. */
  async mediaGraphsList(
    params: MediaGraphsListParams,
    options: RequestOptions = {}
  ): Promise<MediaGraphCollection> {
    return this.request<MediaGraphCollection>(
      "GET",
      this.scopePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, "$top": params.top },
      undefined,
      options
    );
  }

  /** `GET .../mediaGraphs/{mediaGraphName}` — get one Media Graph. */
  async mediaGraphsGet(
    params: MediaGraphParams,
    options: RequestOptions = {}
  ): Promise<MediaGraph> {
    return this.request<MediaGraph>(
      "GET",
      this.graphPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../mediaGraphs/{mediaGraphName}` — create or update a Media Graph. */
  async mediaGraphsCreateOrUpdate(
    params: MediaGraphCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<MediaGraph> {
    return this.request<MediaGraph>(
      "PUT",
      this.graphPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../mediaGraphs/{mediaGraphName}` — delete a Media Graph. */
  async mediaGraphsDelete(
    params: MediaGraphParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      this.graphPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../mediaGraphs/{mediaGraphName}/start` — start a Media Graph. */
  async mediaGraphsStart(
    params: MediaGraphParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `${this.graphPath(params)}/start`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../mediaGraphs/{mediaGraphName}/stop` — stop a Media Graph. */
  async mediaGraphsStop(
    params: MediaGraphParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `${this.graphPath(params)}/stop`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../operationResults/{operationId}` — get an operation result. */
  async operationResultsGet(
    params: MediaGraphOperationParams,
    options: RequestOptions = {}
  ): Promise<MediaGraphOperationResult> {
    return this.request<MediaGraphOperationResult>(
      "GET",
      `${this.graphPath(params)}/operationResults/${encodeSegment(params.operationId, "operationId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../operationsStatus/{operationId}` — get an operation status. */
  async operationsStatusGet(
    params: MediaGraphOperationParams,
    options: RequestOptions = {}
  ): Promise<MediaGraphOperationStatus> {
    return this.request<MediaGraphOperationStatus>(
      "GET",
      `${this.graphPath(params)}/operationsStatus/${encodeSegment(params.operationId, "operationId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private scopePath(params: MediaGraphScope): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Media/mediaServices/${encodeSegment(params.accountName, "accountName")}` +
      "/mediaGraphs"
    );
  }

  private graphPath(params: MediaGraphParams): string {
    return `${this.scopePath(params)}/${encodeSegment(params.mediaGraphName, "mediaGraphName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
