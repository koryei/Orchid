/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Datastore
 * Management Client (`2019-08-01`).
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
    path: "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores",
    operationId: "DeleteAll",
  },
  {
    method: "GET",
    path: "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores",
    operationId: "List",
  },
  {
    method: "POST",
    path: "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores",
    operationId: "Create",
  },
  {
    method: "DELETE",
    path: "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores/{name}",
    operationId: "Delete",
  },
  {
    method: "GET",
    path: "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores/{name}",
    operationId: "Get",
  },
  {
    method: "PUT",
    path: "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/datastores/{name}",
    operationId: "Update",
  },
  {
    method: "GET",
    path: "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/default",
    operationId: "GetDefault",
  },
  {
    method: "PUT",
    path: "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/default/{name}",
    operationId: "SetDefault",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The Azure storage service a datastore points to. */
export type DataStoreType =
  | "AzureBlob"
  | "AzureFile"
  | "AzureDataLake"
  | "AzureSqlDatabase"
  | "AzurePostgreSql"
  | "DBFS"
  | "AzureDataLakeGen2"
  | "GlusterFs";

/** Credential flavours accepted by an Azure storage datastore. */
export type AzureStorageCredentialTypes = "None" | "Sas" | "AccountKey" | "ClientCredentials";

/** Service-principal style credentials shared by several datastore flavours. */
export interface ClientCredentials {
  readonly authorityUrl?: string;
  readonly certificate?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly isCertAuth?: boolean;
  readonly resourceGroup?: string;
  readonly resourceUri?: string;
  readonly subscriptionId?: string;
  readonly tenantId?: string;
  readonly thumbprint?: string;
}

/** Azure Data Lake storage section of a datastore. */
export interface AzureDataLake extends ClientCredentials {
  readonly storeName?: string;
}

/** Azure PostgreSQL storage section of a datastore. */
export interface AzurePostgreSql {
  readonly databaseName?: string;
  readonly endpoint?: string;
  readonly portNumber?: string;
  readonly resourceGroup?: string;
  readonly serverName?: string;
  readonly subscriptionId?: string;
  readonly userId?: string;
  readonly userPassword?: string;
}

/** Azure SQL database storage section of a datastore. */
export interface AzureSqlDatabase extends ClientCredentials {
  readonly databaseName?: string;
  readonly endpoint?: string;
  readonly serverName?: string;
}

/** Azure storage section of a datastore. */
export interface AzureStorage {
  readonly accountKey?: string;
  readonly accountName?: string;
  readonly areWorkspaceManagedIdentitiesAllowed?: boolean;
  readonly blobCacheTimeout?: number;
  readonly clientCredentials?: ClientCredentials;
  readonly containerName?: string;
  readonly credential?: string;
  readonly credentialType?: AzureStorageCredentialTypes;
  readonly endpoint?: string;
  readonly isSas?: boolean;
  readonly protocol?: string;
  readonly resourceGroup?: string;
  readonly sasToken?: string;
  readonly subscriptionId?: string;
}

/** GlusterFS storage section of a datastore. */
export interface GlusterFs {
  readonly serverAddress?: string;
  readonly volumeName?: string;
}

/** A datastore definition. */
export interface DataStore {
  readonly azureDataLakeSection?: AzureDataLake;
  readonly azurePostgreSqlSection?: AzurePostgreSql;
  readonly azureSqlDatabaseSection?: AzureSqlDatabase;
  readonly azureStorageSection?: AzureStorage;
  readonly dataStoreType?: DataStoreType;
  readonly glusterFsSection?: GlusterFs;
  readonly hasBeenValidated?: boolean;
  readonly name?: string;
  readonly tags?: Record<string, string>;
}

/** A paginated list of datastores. */
export interface PaginatedDataStoreList {
  readonly continuationToken?: string;
  readonly nextLink?: string;
  readonly value?: readonly DataStore[];
}

/** The error details. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** A nested structure of errors. */
export interface InnerErrorResponse {
  readonly code?: string;
  readonly innerError?: InnerErrorResponse;
}

/** The root error. */
export interface RootError {
  readonly code?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innerError?: InnerErrorResponse;
  readonly message?: string;
  readonly target?: string;
}

/** The error response. */
export interface ErrorResponse {
  readonly correlation?: Record<string, string>;
  readonly environment?: string;
  readonly error?: RootError;
  readonly location?: string;
  readonly time?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
}

/** Parameters identifying one workspace. */
export interface WorkspaceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly workspaceName: string;
}

/** Parameters identifying one datastore inside a workspace. */
export interface DataStoreParams extends WorkspaceParams {
  readonly name: string;
}

/** Query options accepted by the datastore listing operation. */
export interface ListDataStoresOptions extends RequestOptions {
  readonly dataStoreNames?: readonly string[];
  readonly continuationToken?: string;
  readonly count?: number;
  readonly includeSecret?: boolean;
}

/** Query options accepted by the create/update operations. */
export interface UpsertDataStoreOptions extends RequestOptions {
  readonly createIfNotExists?: boolean;
  readonly skipValidation?: boolean;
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

const DEFAULT_BASE_URL = "https://azure.local";
const WORKSPACE_PATH =
  "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
const DATASTORES_PATH = `${WORKSPACE_PATH}/datastores`;
const DATASTORE_PATH = `${DATASTORES_PATH}/{name}`;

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
 * Typed client for the Azure Machine Learning Datastore Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const datastores = await client.list({ subscriptionId, resourceGroupName, workspaceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
      const value = pathParams[key];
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

  /** `DELETE .../datastores` — delete all datastores in the workspace. */
  async deleteAll(params: WorkspaceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", DATASTORES_PATH, { ...params }, undefined, options);
  }

  /** `GET .../datastores` — list the datastores attached to the workspace. */
  async list(params: WorkspaceParams, options: ListDataStoresOptions = {}): Promise<PaginatedDataStoreList> {
    const url = this.buildUrl(DATASTORES_PATH, { ...params }, {
      continuationToken: options.continuationToken,
      count: options.count,
      includeSecret: options.includeSecret,
    });
    if (options.dataStoreNames && options.dataStoreNames.length > 0) {
      for (const entry of options.dataStoreNames) {
        url.searchParams.append("dataStoreNames", entry);
      }
    }
    return this.execute<PaginatedDataStoreList>("GET", url, undefined, options);
  }

  /** `POST .../datastores` — create or update a datastore in the workspace. */
  async create(
    params: WorkspaceParams,
    body: DataStore,
    options: UpsertDataStoreOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      DATASTORES_PATH,
      { ...params },
      body,
      options,
      { createIfNotExists: options.createIfNotExists, skipValidation: options.skipValidation }
    );
  }

  /** `DELETE .../datastores/{name}` — delete one datastore. */
  async delete(params: DataStoreParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", DATASTORE_PATH, { ...params }, undefined, options);
  }

  /** `GET .../datastores/{name}` — get details of one datastore. */
  async get(params: DataStoreParams, options: RequestOptions = {}): Promise<DataStore> {
    return this.request<DataStore>("GET", DATASTORE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../datastores/{name}` — update or create one datastore. */
  async update(
    params: DataStoreParams,
    body: DataStore,
    options: UpsertDataStoreOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "PUT",
      DATASTORE_PATH,
      { ...params },
      body,
      options,
      { createIfNotExists: options.createIfNotExists, skipValidation: options.skipValidation }
    );
  }

  /** `GET .../default` — get the default datastore of the workspace. */
  async getDefault(params: WorkspaceParams, options: RequestOptions = {}): Promise<DataStore> {
    return this.request<DataStore>("GET", `${WORKSPACE_PATH}/default`, { ...params }, undefined, options);
  }

  /** `PUT .../default/{name}` — set the default datastore of the workspace. */
  async setDefault(params: DataStoreParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("PUT", `${WORKSPACE_PATH}/default/{name}`, { ...params }, undefined, options);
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
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    return this.execute<T>(method, url, body, options);
  }

  private async execute<T>(
    method: string,
    url: URL,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
