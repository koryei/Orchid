/**
 * Zero-dependency TypeScript SDK for the Power BI Embedded Management Client
 * (`apisguru-apis-azure.com-powerbiembedded-2016-01-29-swagger`).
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
    path: "/providers/Microsoft.PowerBI/operations",
    operationId: "getAvailableOperations",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PowerBI/locations/{location}/checkNameAvailability",
    operationId: "WorkspaceCollections_checkNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PowerBI/workspaceCollections",
    operationId: "WorkspaceCollections_listBySubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
    operationId: "WorkspaceCollections_migrate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections",
    operationId: "WorkspaceCollections_listByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}",
    operationId: "WorkspaceCollections_delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}",
    operationId: "WorkspaceCollections_getByName",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}",
    operationId: "WorkspaceCollections_update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}",
    operationId: "WorkspaceCollections_create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}/listKeys",
    operationId: "WorkspaceCollections_getAccessKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}/regenerateKey",
    operationId: "WorkspaceCollections_regenerateKey",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}/workspaces",
    operationId: "Workspaces_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** SKU name of a Power BI Embedded capacity. */
export type AzureSkuName = "S1";

/** SKU tier of a Power BI Embedded capacity. */
export type AzureSkuTier = "Standard";

/** Represents the SKU name and Azure pricing tier for a Power BI resource. */
export interface AzureSku {
  readonly name: AzureSkuName;
  readonly tier: AzureSkuTier;
}

/** Request body for a workspace collection name availability check. */
export interface CheckNameRequest {
  readonly name?: string;
  readonly type?: string;
}

/** Reason why a workspace collection name cannot be used. */
export type CheckNameReason = "Unavailable" | "Invalid";

/** Response of a workspace collection name availability check. */
export interface CheckNameResponse {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: CheckNameReason;
}

/** Request body for creating a workspace collection. */
export interface CreateWorkspaceCollectionRequest {
  readonly location?: string;
  readonly sku?: AzureSku;
  readonly tags?: Record<string, string>;
}

/** Localized display information for an operation. */
export interface Display {
  readonly description?: string;
  readonly operation?: string;
  readonly origin?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation available on the Power BI resource provider. */
export interface Operation {
  readonly display?: Display;
  readonly name?: string;
}

/** List of operations available on the Power BI resource provider. */
export interface OperationList {
  readonly value?: readonly Operation[];
}

/** Nested error detail. */
export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Describes the format of an error response. */
export interface Error {
  readonly code?: string;
  readonly details?: readonly ErrorDetail[];
  readonly message?: string;
  readonly target?: string;
}

/** Request body for migrating workspace collections. */
export interface MigrateWorkspaceCollectionRequest {
  readonly resources?: readonly string[];
  readonly targetResourceGroup?: string;
}

/** Request body for updating a workspace collection. */
export interface UpdateWorkspaceCollectionRequest {
  readonly sku?: AzureSku;
  readonly tags?: Record<string, string>;
}

/** One Power BI workspace. */
export interface Workspace {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: Record<string, unknown>;
  readonly type?: string;
}

/** An existing Power BI workspace collection. */
export interface WorkspaceCollection {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: Record<string, unknown>;
  readonly sku?: AzureSku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Access key descriptor used when regenerating a key. */
export interface WorkspaceCollectionAccessKey {
  readonly keyName?: "key1" | "key2";
}

/** Primary and secondary access keys of a workspace collection. */
export interface WorkspaceCollectionAccessKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** List of workspace collections. */
export interface WorkspaceCollectionList {
  readonly value?: readonly WorkspaceCollection[];
}

/** List of workspaces inside one workspace collection. */
export interface WorkspaceList {
  readonly value?: readonly Workspace[];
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

/** Parameters identifying one workspace collection. */
export interface CollectionParams {
  readonly resourceGroupName: string;
  readonly workspaceCollectionName: string;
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
const DEFAULT_API_VERSION = "2016-01-29";
const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections/{workspaceCollectionName}";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBI/workspaceCollections";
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
 * Typed client for the Power BI Embedded Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const collections = await client.listCollectionsBySubscription();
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
      const value =
        key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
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

  /** `GET /providers/Microsoft.PowerBI/operations` — operations the provider supports. */
  async getAvailableOperations(options: RequestOptions = {}): Promise<OperationList> {
    return this.request<OperationList>("GET", "/providers/Microsoft.PowerBI/operations", {}, undefined, options);
  }

  /** `POST .../locations/{location}/checkNameAvailability` — validate a collection name. */
  async checkNameAvailability(
    location: string,
    body: CheckNameRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameResponse> {
    return this.request<CheckNameResponse>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.PowerBI/locations/{location}/checkNameAvailability",
      { location },
      body,
      options
    );
  }

  /** `GET .../providers/Microsoft.PowerBI/workspaceCollections` — collections in the subscription. */
  async listCollectionsBySubscription(options: RequestOptions = {}): Promise<WorkspaceCollectionList> {
    return this.request<WorkspaceCollectionList>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.PowerBI/workspaceCollections",
      {},
      undefined,
      options
    );
  }

  /** `POST .../resourceGroups/{resourceGroupName}/moveResources` — migrate collections. */
  async migrate(
    resourceGroupName: string,
    body: MigrateWorkspaceCollectionRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
      { resourceGroupName },
      body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../workspaceCollections` — collections in a group. */
  async listCollectionsByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<WorkspaceCollectionList> {
    return this.request<WorkspaceCollectionList>("GET", GROUP_PATH, { resourceGroupName }, undefined, options);
  }

  /** `DELETE .../workspaceCollections/{workspaceCollectionName}` — delete a collection. */
  async deleteCollection(params: CollectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", COLLECTION_PATH, { ...params }, undefined, options);
  }

  /** `GET .../workspaceCollections/{workspaceCollectionName}` — get one collection. */
  async getCollectionByName(params: CollectionParams, options: RequestOptions = {}): Promise<WorkspaceCollection> {
    return this.request<WorkspaceCollection>("GET", COLLECTION_PATH, { ...params }, undefined, options);
  }

  /** `PATCH .../workspaceCollections/{workspaceCollectionName}` — update a collection. */
  async updateCollection(
    params: CollectionParams,
    body: UpdateWorkspaceCollectionRequest,
    options: RequestOptions = {}
  ): Promise<WorkspaceCollection> {
    return this.request<WorkspaceCollection>("PATCH", COLLECTION_PATH, { ...params }, body, options);
  }

  /** `PUT .../workspaceCollections/{workspaceCollectionName}` — create a collection. */
  async createCollection(
    params: CollectionParams,
    body: CreateWorkspaceCollectionRequest,
    options: RequestOptions = {}
  ): Promise<WorkspaceCollection> {
    return this.request<WorkspaceCollection>("PUT", COLLECTION_PATH, { ...params }, body, options);
  }

  /** `POST .../workspaceCollections/{workspaceCollectionName}/listKeys` — access keys. */
  async getAccessKeys(params: CollectionParams, options: RequestOptions = {}): Promise<WorkspaceCollectionAccessKeys> {
    return this.request<WorkspaceCollectionAccessKeys>(
      "POST",
      `${COLLECTION_PATH}/listKeys`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../workspaceCollections/{workspaceCollectionName}/regenerateKey` — regenerate a key. */
  async regenerateKey(
    params: CollectionParams,
    body: WorkspaceCollectionAccessKey,
    options: RequestOptions = {}
  ): Promise<WorkspaceCollectionAccessKeys> {
    return this.request<WorkspaceCollectionAccessKeys>(
      "POST",
      `${COLLECTION_PATH}/regenerateKey`,
      { ...params },
      body,
      options
    );
  }

  /** `GET .../workspaceCollections/{workspaceCollectionName}/workspaces` — workspaces in a collection. */
  async listWorkspaces(params: CollectionParams, options: RequestOptions = {}): Promise<WorkspaceList> {
    return this.request<WorkspaceList>("GET", `${COLLECTION_PATH}/workspaces`, { ...params }, undefined, options);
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
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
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
