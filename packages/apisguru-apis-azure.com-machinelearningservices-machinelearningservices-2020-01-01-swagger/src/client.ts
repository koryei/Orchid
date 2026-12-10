/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Workspaces API
 * (`apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2020-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices";
const WS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces";
const COMPUTE = `${WS}/{workspaceName}/computes/{computeName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.MachineLearningServices/operations", operationId: "Operations_List" },
  { method: "GET", path: `${SUB}/locations/{location}/Quotas`, operationId: "Quotas_List" },
  { method: "POST", path: `${SUB}/locations/{location}/updateQuotas`, operationId: "Quotas_Update" },
  { method: "GET", path: `${SUB}/locations/{location}/usages`, operationId: "Usages_List" },
  { method: "GET", path: `${SUB}/locations/{location}/vmSizes`, operationId: "VirtualMachineSizes_List" },
  { method: "GET", path: `${SUB}/workspaces`, operationId: "Workspaces_ListBySubscription" },
  { method: "GET", path: `${SUB}/workspaces/skus`, operationId: "ListSkus" },
  { method: "GET", path: WS, operationId: "Workspaces_ListByResourceGroup" },
  { method: "DELETE", path: `${WS}/{workspaceName}`, operationId: "Workspaces_Delete" },
  { method: "GET", path: `${WS}/{workspaceName}`, operationId: "Workspaces_Get" },
  { method: "PATCH", path: `${WS}/{workspaceName}`, operationId: "Workspaces_Update" },
  { method: "PUT", path: `${WS}/{workspaceName}`, operationId: "Workspaces_CreateOrUpdate" },
  { method: "GET", path: `${WS}/{workspaceName}/computes`, operationId: "MachineLearningCompute_ListByWorkspace" },
  { method: "DELETE", path: COMPUTE, operationId: "MachineLearningCompute_Delete" },
  { method: "GET", path: COMPUTE, operationId: "MachineLearningCompute_Get" },
  { method: "PATCH", path: COMPUTE, operationId: "MachineLearningCompute_Update" },
  { method: "PUT", path: COMPUTE, operationId: "MachineLearningCompute_CreateOrUpdate" },
  { method: "POST", path: `${COMPUTE}/listKeys`, operationId: "MachineLearningCompute_ListKeys" },
  { method: "POST", path: `${COMPUTE}/listNodes`, operationId: "MachineLearningCompute_ListNodes" },
  { method: "GET", path: `${WS}/{workspaceName}/features`, operationId: "WorkspaceFeatures_List" },
  { method: "POST", path: `${WS}/{workspaceName}/listKeys`, operationId: "Workspaces_ListKeys" },
  { method: "DELETE", path: `${WS}/{workspaceName}/privateEndpointConnections/{privateEndpointConnectionName}`, operationId: "PrivateEndpointConnections_Delete" },
  { method: "GET", path: `${WS}/{workspaceName}/privateEndpointConnections/{privateEndpointConnectionName}`, operationId: "PrivateEndpointConnections_Get" },
  { method: "PUT", path: `${WS}/{workspaceName}/privateEndpointConnections/{privateEndpointConnectionName}`, operationId: "PrivateEndpointConnections_Put" },
  { method: "GET", path: `${WS}/{workspaceName}/privateLinkResources`, operationId: "PrivateLinkResources_ListByWorkspace" },
  { method: "POST", path: `${WS}/{workspaceName}/resyncKeys`, operationId: "Workspaces_ResyncKeys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A paginated ARM collection response. */
export interface PagedResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2020-01-01`). */
  apiVersion?: string;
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
  apiVersion?: string;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2020-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/** Substitute `{name}` placeholders with URL-encoded path parameter values. */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
    const value = params[rawName];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${rawName}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Machine Learning Workspaces API.
 *
 * @example
 * const client = new OrchidClient({ apiVersion: "2020-01-01" });
 * const workspace = await client.workspacesGet(subId, "rg", "ws");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    if (/(^|\/)\.\.(\/|$)/.test(path)) {
      throw new Error("Path traversal blocked");
    }
    const base = this.baseUrl.replace(/\/+$/, "");
    if (path.startsWith("//") || path.startsWith("/\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.host !== new URL(base).host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  // --- Operations -------------------------------------------------------

  /** `GET /providers/Microsoft.MachineLearningServices/operations` */
  async operationsList(options: RequestOptions = {}): Promise<PagedResult<unknown>> {
    return this.send<PagedResult<unknown>>("GET", "/providers/Microsoft.MachineLearningServices/operations", {}, options);
  }

  // --- Quotas -----------------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/.../locations/{location}/Quotas` */
  async quotasList(subscriptionId: string, location: string, options: RequestOptions = {}): Promise<PagedResult<unknown>> {
    return this.send<PagedResult<unknown>>("GET", `${SUB}/locations/{location}/Quotas`, { subscriptionId, location }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/.../locations/{location}/updateQuotas` */
  async quotasUpdate(subscriptionId: string, location: string, body: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", `${SUB}/locations/{location}/updateQuotas`, { subscriptionId, location }, options, body);
  }

  // --- Usages / VM sizes -------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/.../locations/{location}/usages` */
  async usagesList(subscriptionId: string, location: string, options: RequestOptions = {}): Promise<PagedResult<unknown>> {
    return this.send<PagedResult<unknown>>("GET", `${SUB}/locations/{location}/usages`, { subscriptionId, location }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/.../locations/{location}/vmSizes` */
  async virtualMachineSizesList(subscriptionId: string, location: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", `${SUB}/locations/{location}/vmSizes`, { subscriptionId, location }, options);
  }

  // --- Workspaces ---------------------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/.../workspaces` */
  async workspacesListBySubscription(subscriptionId: string, options: RequestOptions = {}): Promise<PagedResult<unknown>> {
    return this.send<PagedResult<unknown>>("GET", `${SUB}/workspaces`, { subscriptionId }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/.../workspaces/skus` */
  async listSkus(subscriptionId: string, options: RequestOptions = {}): Promise<PagedResult<unknown>> {
    return this.send<PagedResult<unknown>>("GET", `${SUB}/workspaces/skus`, { subscriptionId }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/.../workspaces` */
  async workspacesListByResourceGroup(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<PagedResult<unknown>> {
    return this.send<PagedResult<unknown>>("GET", WS, { subscriptionId, resourceGroupName }, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/.../workspaces/{workspaceName}` */
  async workspacesDelete(subscriptionId: string, resourceGroupName: string, workspaceName: string, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", `${WS}/{workspaceName}`, { subscriptionId, resourceGroupName, workspaceName }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/.../workspaces/{workspaceName}` */
  async workspacesGet(subscriptionId: string, resourceGroupName: string, workspaceName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", `${WS}/{workspaceName}`, { subscriptionId, resourceGroupName, workspaceName }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/.../workspaces/{workspaceName}` */
  async workspacesUpdate(subscriptionId: string, resourceGroupName: string, workspaceName: string, body: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("PATCH", `${WS}/{workspaceName}`, { subscriptionId, resourceGroupName, workspaceName }, options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/.../workspaces/{workspaceName}` */
  async workspacesCreateOrUpdate(subscriptionId: string, resourceGroupName: string, workspaceName: string, body: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("PUT", `${WS}/{workspaceName}`, { subscriptionId, resourceGroupName, workspaceName }, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/.../workspaces/{workspaceName}/computes` */
  async machineLearningComputeListByWorkspace(subscriptionId: string, resourceGroupName: string, workspaceName: string, options: RequestOptions = {}): Promise<PagedResult<unknown>> {
    return this.send<PagedResult<unknown>>("GET", `${WS}/{workspaceName}/computes`, { subscriptionId, resourceGroupName, workspaceName }, options);
  }

  // --- Computes -----------------------------------------------------------

  /** `DELETE /subscriptions/{subscriptionId}/.../computes/{computeName}` */
  async machineLearningComputeDelete(subscriptionId: string, resourceGroupName: string, workspaceName: string, computeName: string, underlyingResourceAction: "Delete" | "Detach", options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      COMPUTE,
      { subscriptionId, resourceGroupName, workspaceName, computeName },
      { ...options, query: { ...options.query, underlyingResourceAction } }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/.../computes/{computeName}` */
  async machineLearningComputeGet(subscriptionId: string, resourceGroupName: string, workspaceName: string, computeName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", COMPUTE, { subscriptionId, resourceGroupName, workspaceName, computeName }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/.../computes/{computeName}` */
  async machineLearningComputeUpdate(subscriptionId: string, resourceGroupName: string, workspaceName: string, computeName: string, body: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("PATCH", COMPUTE, { subscriptionId, resourceGroupName, workspaceName, computeName }, options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/.../computes/{computeName}` */
  async machineLearningComputeCreateOrUpdate(subscriptionId: string, resourceGroupName: string, workspaceName: string, computeName: string, body: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("PUT", COMPUTE, { subscriptionId, resourceGroupName, workspaceName, computeName }, options, body);
  }

  /** `POST /subscriptions/{subscriptionId}/.../computes/{computeName}/listKeys` */
  async machineLearningComputeListKeys(subscriptionId: string, resourceGroupName: string, workspaceName: string, computeName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", `${COMPUTE}/listKeys`, { subscriptionId, resourceGroupName, workspaceName, computeName }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/.../computes/{computeName}/listNodes` */
  async machineLearningComputeListNodes(subscriptionId: string, resourceGroupName: string, workspaceName: string, computeName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", `${COMPUTE}/listNodes`, { subscriptionId, resourceGroupName, workspaceName, computeName }, options);
  }

  // --- Workspace features / keys ------------------------------------------

  /** `GET /subscriptions/{subscriptionId}/.../workspaces/{workspaceName}/features` */
  async workspaceFeaturesList(subscriptionId: string, resourceGroupName: string, workspaceName: string, options: RequestOptions = {}): Promise<PagedResult<unknown>> {
    return this.send<PagedResult<unknown>>("GET", `${WS}/{workspaceName}/features`, { subscriptionId, resourceGroupName, workspaceName }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/.../workspaces/{workspaceName}/listKeys` */
  async workspacesListKeys(subscriptionId: string, resourceGroupName: string, workspaceName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", `${WS}/{workspaceName}/listKeys`, { subscriptionId, resourceGroupName, workspaceName }, options);
  }

  // --- Private endpoints / links ------------------------------------------

  /** `DELETE /subscriptions/{subscriptionId}/.../privateEndpointConnections/{privateEndpointConnectionName}` */
  async privateEndpointConnectionsDelete(subscriptionId: string, resourceGroupName: string, workspaceName: string, privateEndpointConnectionName: string, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      `${WS}/{workspaceName}/privateEndpointConnections/{privateEndpointConnectionName}`,
      { subscriptionId, resourceGroupName, workspaceName, privateEndpointConnectionName },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/.../privateEndpointConnections/{privateEndpointConnectionName}` */
  async privateEndpointConnectionsGet(subscriptionId: string, resourceGroupName: string, workspaceName: string, privateEndpointConnectionName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>(
      "GET",
      `${WS}/{workspaceName}/privateEndpointConnections/{privateEndpointConnectionName}`,
      { subscriptionId, resourceGroupName, workspaceName, privateEndpointConnectionName },
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/.../privateEndpointConnections/{privateEndpointConnectionName}` */
  async privateEndpointConnectionsPut(subscriptionId: string, resourceGroupName: string, workspaceName: string, privateEndpointConnectionName: string, body: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>(
      "PUT",
      `${WS}/{workspaceName}/privateEndpointConnections/{privateEndpointConnectionName}`,
      { subscriptionId, resourceGroupName, workspaceName, privateEndpointConnectionName },
      options,
      body
    );
  }

  /** `GET /subscriptions/{subscriptionId}/.../workspaces/{workspaceName}/privateLinkResources` */
  async privateLinkResourcesListByWorkspace(subscriptionId: string, resourceGroupName: string, workspaceName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", `${WS}/{workspaceName}/privateLinkResources`, { subscriptionId, resourceGroupName, workspaceName }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/.../workspaces/{workspaceName}/resyncKeys` */
  async workspacesResyncKeys(subscriptionId: string, resourceGroupName: string, workspaceName: string, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("POST", `${WS}/{workspaceName}/resyncKeys`, { subscriptionId, resourceGroupName, workspaceName }, options);
  }

  // --- Transport ----------------------------------------------------------

  private async send<T>(
    method: string,
    pathTemplate: string,
    params: Record<string, string>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const path = expandPath(pathTemplate, params);
    const apiVersion = options.apiVersion ?? this.apiVersion;
    const url = this.buildUrl(path, { ...options.query, "api-version": apiVersion });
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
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

/** A documented operation invocation (method, path template and inputs). */
export interface OperationInvocation {
  readonly method: string;
  readonly pathTemplate: string;
  readonly params?: Record<string, string>;
  readonly options?: RequestOptions;
  readonly body?: unknown;
}
