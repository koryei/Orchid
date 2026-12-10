/**
 * Zero-dependency TypeScript SDK for the Azure Log Analytics API
 * (`apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-03-20-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.OperationalInsights/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/linkTargets",
    operationId: "Workspaces_ListLinkTargets",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/operations/{purgeId}",
    operationId: "Workspaces_GetPurgeStatus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/purge",
    operationId: "Workspaces_Purge",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/gateways/{gatewayId}",
    operationId: "Workspaces_DeleteGateways",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/listKeys",
    operationId: "Workspaces_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/regenerateSharedKey",
    operationId: "Workspaces_RegenerateSharedKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches",
    operationId: "SavedSearches_ListByWorkspace",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches/{savedSearchId}",
    operationId: "SavedSearches_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches/{savedSearchId}",
    operationId: "SavedSearches_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches/{savedSearchId}",
    operationId: "SavedSearches_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/schema",
    operationId: "Workspaces_GetSchema",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs",
    operationId: "StorageInsights_ListByWorkspace",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}",
    operationId: "StorageInsights_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}",
    operationId: "StorageInsights_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}",
    operationId: "StorageInsights_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload returned by the service. */
export type Json = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query value (defaults to `2015-03-20`). */
  apiVersion?: string;
  /** Bearer token used for the `azure_auth` OAuth2 security scheme. */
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
  signal?: AbortSignal;
}

/** Path parameters shared by every workspace-scoped operation. */
export interface WorkspaceParams {
  subscriptionId: string;
  resourceGroupName: string;
  workspaceName: string;
}

/** Path parameters for the purge-status operation. */
export interface PurgeStatusParams extends WorkspaceParams {
  purgeId: string;
}

/** Path parameters for the gateway deletion operation. */
export interface GatewayParams extends WorkspaceParams {
  gatewayId: string;
}

/** Path parameters for the saved-search operations. */
export interface SavedSearchParams extends WorkspaceParams {
  savedSearchId: string;
}

/** Path parameters for the storage insight operations. */
export interface StorageInsightParams extends WorkspaceParams {
  storageInsightName: string;
}

/** Body of a purge request. */
export interface WorkspacePurgeBody {
  table: string;
  filters: WorkspacePurgeBodyFilter[];
}

/** One user-defined filter of a purge request. */
export interface WorkspacePurgeBodyFilter {
  column?: string;
  key?: string;
  operator?: string;
  value?: unknown;
}

/** Response containing the operation id of a purge request. */
export interface WorkspacePurgeResponse {
  operationId: string;
}

/** Response containing the status of a purge request. */
export interface WorkspacePurgeStatusResponse {
  status: "pending" | "completed" | string;
}

/** Shared keys of a workspace. */
export interface SharedKeys {
  primarySharedKey?: string;
  secondarySharedKey?: string;
}

/** Tag attached to a saved search. */
export interface Tag {
  name: string;
  value: string;
}

/** Properties of a saved search. */
export interface SavedSearchProperties {
  category: string;
  displayName: string;
  query: string;
  tags?: Tag[];
  version?: number;
}

/** Saved search resource. */
export interface SavedSearch {
  eTag?: string;
  readonly id?: string;
  readonly name?: string;
  properties: SavedSearchProperties;
  readonly type?: string;
}

/** Saved search list response. */
export interface SavedSearchesListResult {
  __metadata?: Json;
  value?: SavedSearch[];
}

/** Metadata for search results. */
export interface SearchMetadata {
  aggregatedGroupingFields?: string;
  aggregatedValueField?: string;
  coreSummaries?: Json[];
  eTag?: string;
  id?: string;
  lastUpdated?: string;
  max?: number;
  requestId?: string;
  requestTime?: number;
  resultType?: string;
  schema?: { name?: string; version?: number };
  sort?: Json[];
  startTime?: string;
  status?: string;
  sum?: number;
  top?: number;
  total?: number;
}

/** One schema entry of a workspace. */
export interface SearchSchemaValue {
  displayName?: string;
  facet: boolean;
  indexed: boolean;
  name?: string;
  ownerType?: string[];
  stored: boolean;
  type?: string;
}

/** Workspace schema response. */
export interface SearchGetSchemaResponse {
  metadata?: SearchMetadata;
  value?: SearchSchemaValue[];
}

/** Workspace that is not linked to an Azure subscription. */
export interface LinkTarget {
  accountName?: string;
  customerId?: string;
  location?: string;
  workspaceName?: string;
}

/** Supported operation of the OperationalInsights resource provider. */
export interface Operation {
  name?: string;
  display?: {
    operation?: string;
    provider?: string;
    resource?: string;
  };
}

/** Result of the operations list request. */
export interface OperationListResult {
  value?: Operation[];
}

/** Storage account connection of a storage insight. */
export interface StorageAccount {
  id: string;
  key: string;
}

/** Status of a storage insight. */
export interface StorageInsightStatus {
  description?: string;
  state: "OK" | "ERROR" | string;
}

/** Properties of a storage insight. */
export interface StorageInsightProperties {
  containers?: string[];
  status?: StorageInsightStatus;
  storageAccount: StorageAccount;
  tables?: string[];
}

/** Storage insight resource. */
export interface StorageInsight {
  id?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
  eTag?: string;
  properties?: StorageInsightProperties;
}

/** Storage insight list response. */
export interface StorageInsightListResult {
  "@odata.nextLink"?: string;
  value?: StorageInsight[];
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
const DEFAULT_API_VERSION = "2015-03-20";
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

/** Expand `{name}` path templates with URI-encoded values. */
function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Log Analytics API.
 *
 * @example
 * const client = new OrchidClient({ token });
 * const keys = await client.listKeys({ subscriptionId, resourceGroupName, workspaceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.OperationalInsights/operations` */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.OperationalInsights/operations", {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/linkTargets` */
  async listLinkTargets(subscriptionId: string, options: RequestOptions = {}): Promise<LinkTarget[]> {
    const path = expandPath("/subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/linkTargets", {
      subscriptionId,
    });
    return this.request<LinkTarget[]>("GET", path, {}, undefined, options);
  }

  /** `GET .../workspaces/{workspaceName}/operations/{purgeId}` */
  async getPurgeStatus(params: PurgeStatusParams, options: RequestOptions = {}): Promise<WorkspacePurgeStatusResponse> {
    const path = this.workspacePath(
      "/operations/{purgeId}",
      params,
      { purgeId: params.purgeId },
      "resourceGroups"
    );
    return this.request<WorkspacePurgeStatusResponse>("GET", path, {}, undefined, options);
  }

  /** `POST .../workspaces/{workspaceName}/purge` */
  async purge(
    params: WorkspaceParams,
    body: WorkspacePurgeBody,
    options: RequestOptions = {}
  ): Promise<WorkspacePurgeResponse> {
    const path = this.workspacePath("/purge", params, {}, "resourceGroups");
    return this.request<WorkspacePurgeResponse>("POST", path, {}, body, options);
  }

  /** `DELETE .../workspaces/{workspaceName}/gateways/{gatewayId}` */
  async deleteGateway(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    const path = this.workspacePath("/gateways/{gatewayId}", params, { gatewayId: params.gatewayId }, "resourcegroups");
    await this.request<unknown>("DELETE", path, {}, undefined, options);
  }

  /** `POST .../workspaces/{workspaceName}/listKeys` */
  async listKeys(params: WorkspaceParams, options: RequestOptions = {}): Promise<SharedKeys> {
    const path = this.workspacePath("/listKeys", params, {}, "resourcegroups");
    return this.request<SharedKeys>("POST", path, {}, undefined, options);
  }

  /** `POST .../workspaces/{workspaceName}/regenerateSharedKey` */
  async regenerateSharedKey(params: WorkspaceParams, options: RequestOptions = {}): Promise<SharedKeys> {
    const path = this.workspacePath("/regenerateSharedKey", params, {}, "resourcegroups");
    return this.request<SharedKeys>("POST", path, {}, undefined, options);
  }

  /** `GET .../workspaces/{workspaceName}/savedSearches` */
  async listSavedSearches(params: WorkspaceParams, options: RequestOptions = {}): Promise<SavedSearchesListResult> {
    const path = this.workspacePath("/savedSearches", params, {}, "resourcegroups");
    return this.request<SavedSearchesListResult>("GET", path, {}, undefined, options);
  }

  /** `DELETE .../workspaces/{workspaceName}/savedSearches/{savedSearchId}` */
  async deleteSavedSearch(params: SavedSearchParams, options: RequestOptions = {}): Promise<void> {
    const path = this.workspacePath(
      "/savedSearches/{savedSearchId}",
      params,
      { savedSearchId: params.savedSearchId },
      "resourcegroups"
    );
    await this.request<unknown>("DELETE", path, {}, undefined, options);
  }

  /** `GET .../workspaces/{workspaceName}/savedSearches/{savedSearchId}` */
  async getSavedSearch(params: SavedSearchParams, options: RequestOptions = {}): Promise<SavedSearch> {
    const path = this.workspacePath(
      "/savedSearches/{savedSearchId}",
      params,
      { savedSearchId: params.savedSearchId },
      "resourcegroups"
    );
    return this.request<SavedSearch>("GET", path, {}, undefined, options);
  }

  /** `PUT .../workspaces/{workspaceName}/savedSearches/{savedSearchId}` */
  async createOrUpdateSavedSearch(
    params: SavedSearchParams,
    body: SavedSearch,
    options: RequestOptions = {}
  ): Promise<SavedSearch> {
    const path = this.workspacePath(
      "/savedSearches/{savedSearchId}",
      params,
      { savedSearchId: params.savedSearchId },
      "resourcegroups"
    );
    return this.request<SavedSearch>("PUT", path, {}, body, options);
  }

  /** `POST .../workspaces/{workspaceName}/schema` */
  async getSchema(params: WorkspaceParams, options: RequestOptions = {}): Promise<SearchGetSchemaResponse> {
    const path = this.workspacePath("/schema", params, {}, "resourcegroups");
    return this.request<SearchGetSchemaResponse>("POST", path, {}, undefined, options);
  }

  /** `GET .../workspaces/{workspaceName}/storageInsightConfigs` */
  async listStorageInsights(params: WorkspaceParams, options: RequestOptions = {}): Promise<StorageInsightListResult> {
    const path = this.workspacePath("/storageInsightConfigs", params, {}, "resourcegroups");
    return this.request<StorageInsightListResult>("GET", path, {}, undefined, options);
  }

  /** `DELETE .../workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}` */
  async deleteStorageInsight(params: StorageInsightParams, options: RequestOptions = {}): Promise<void> {
    const path = this.workspacePath(
      "/storageInsightConfigs/{storageInsightName}",
      params,
      { storageInsightName: params.storageInsightName },
      "resourcegroups"
    );
    await this.request<unknown>("DELETE", path, {}, undefined, options);
  }

  /** `GET .../workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}` */
  async getStorageInsight(params: StorageInsightParams, options: RequestOptions = {}): Promise<StorageInsight> {
    const path = this.workspacePath(
      "/storageInsightConfigs/{storageInsightName}",
      params,
      { storageInsightName: params.storageInsightName },
      "resourcegroups"
    );
    return this.request<StorageInsight>("GET", path, {}, undefined, options);
  }

  /** `PUT .../workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}` */
  async createOrUpdateStorageInsight(
    params: StorageInsightParams,
    body: StorageInsight,
    options: RequestOptions = {}
  ): Promise<StorageInsight> {
    const path = this.workspacePath(
      "/storageInsightConfigs/{storageInsightName}",
      params,
      { storageInsightName: params.storageInsightName },
      "resourcegroups"
    );
    return this.request<StorageInsight>("PUT", path, {}, body, options);
  }

  /** Build the workspace-scoped path, preserving the OpenAPI path casing. */
  private workspacePath(
    suffix: string,
    params: WorkspaceParams,
    extra: Record<string, string>,
    groupSegment: "resourceGroups" | "resourcegroups"
  ): string {
    const template =
      `/subscriptions/{subscriptionId}/${groupSegment}/{resourceGroupName}` +
      `/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}${suffix}`;
    return expandPath(template, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      workspaceName: params.workspaceName,
      ...extra,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
