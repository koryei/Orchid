/**
 * Zero-dependency TypeScript SDK for the Azure HDInsight Extensions API
 * (`apisguru-apis-azure.com-hdinsight-extensions-2018-06-01-preview-swagger`).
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
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/clustermonitoring",
    operationId: "Extensions_DisableMonitoring",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/clustermonitoring",
    operationId: "Extensions_GetMonitoringStatus",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/clustermonitoring",
    operationId: "Extensions_EnableMonitoring",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/{extensionName}",
    operationId: "Extensions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/{extensionName}",
    operationId: "Extensions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/{extensionName}",
    operationId: "Extensions_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Operations Management Suite (OMS) parameters for cluster monitoring. */
export interface ClusterMonitoringRequest {
  /** The Operations Management Suite (OMS) workspace key. */
  readonly primaryKey?: string;
  /** The Operations Management Suite (OMS) workspace ID. */
  readonly workspaceId?: string;
}

/** The Operations Management Suite (OMS) status response. */
export interface ClusterMonitoringResponse {
  /** Whether OMS monitoring is enabled on the HDInsight cluster. */
  readonly clusterMonitoringEnabled?: boolean;
  /** The workspace ID of OMS on the HDInsight cluster. */
  readonly workspaceId?: string;
}

/** Cluster monitoring extension payload. */
export interface Extension {
  /** The certificate for the cluster monitoring extensions. */
  readonly primaryKey?: string;
  /** The workspace ID for the cluster monitoring extension. */
  readonly workspaceId?: string;
}

/** Error description and code explaining why an operation failed. */
export interface ErrorResponse {
  /** Error code. */
  readonly code?: string;
  /** Error message indicating why the operation failed. */
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Path parameters shared by every operation of this API. */
export interface ClusterScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  clusterName: string;
  apiVersion?: string;
}

/** Options accepted by `Extensions_GetMonitoringStatus` and `Extensions_DisableMonitoring`. */
export type MonitoringStatusParams = ClusterScopeParams;

/** Options accepted by `Extensions_EnableMonitoring`. */
export interface EnableMonitoringParams extends ClusterScopeParams {
  body: ClusterMonitoringRequest;
}

/** Options accepted by `Extensions_Get` and `Extensions_Delete`. */
export interface ExtensionParams extends ClusterScopeParams {
  extensionName: string;
}

/** Options accepted by `Extensions_Create`. */
export interface CreateExtensionParams extends ExtensionParams {
  body: Extension;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CLUSTER_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}";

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
 * Typed client for the Azure HDInsight cluster extensions API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * await client.extensionsGetMonitoringStatus({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   clusterName: "cluster1",
 * });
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

  /**
   * `GET .../extensions/clustermonitoring` — gets the status of the Operations
   * Management Suite (OMS) on the HDInsight cluster.
   */
  async extensionsGetMonitoringStatus(
    params: MonitoringStatusParams,
    options: RequestOptions = {}
  ): Promise<ClusterMonitoringResponse> {
    return this.request<ClusterMonitoringResponse>(
      "GET",
      this.monitoringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT .../extensions/clustermonitoring` — enables the Operations Management
   * Suite (OMS) on the HDInsight cluster.
   */
  async extensionsEnableMonitoring(
    params: EnableMonitoringParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PUT",
      this.monitoringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `DELETE .../extensions/clustermonitoring` — disables the Operations
   * Management Suite (OMS) on the HDInsight cluster.
   */
  async extensionsDisableMonitoring(
    params: MonitoringStatusParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.monitoringPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../extensions/{extensionName}` — gets the extension properties. */
  async extensionsGet(
    params: ExtensionParams,
    options: RequestOptions = {}
  ): Promise<Extension> {
    return this.request<Extension>(
      "GET",
      this.extensionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../extensions/{extensionName}` — creates an HDInsight cluster extension. */
  async extensionsCreate(
    params: CreateExtensionParams,
    options: RequestOptions = {}
  ): Promise<Extension | undefined> {
    return this.request<Extension | undefined>(
      "PUT",
      this.extensionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../extensions/{extensionName}` — deletes the specified extension. */
  async extensionsDelete(
    params: ExtensionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.extensionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private clusterRoot(params: ClusterScopeParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.HDInsight/clusters/" +
      encodeSegment(params.clusterName, "clusterName")
    );
  }

  private monitoringPath(params: MonitoringStatusParams): string {
    return `${this.clusterRoot(params)}/extensions/clustermonitoring`;
  }

  private extensionPath(params: ExtensionParams): string {
    return `${this.clusterRoot(params)}/extensions/${encodeSegment(params.extensionName, "extensionName")}`;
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

/** The cluster root template shared by every operation of this API. */
export const CLUSTER_ROOT_PATH = CLUSTER_ROOT;
