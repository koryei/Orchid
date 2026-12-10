/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Datastore
 * Management Client (`apisguru-apis-azure.com-machinelearningservices-datastore-2019-09-30-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WORKSPACE_PATH =
  "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: `${WORKSPACE_PATH}/datastores`, operationId: "DataStores_DeleteAll" },
  { method: "GET", path: `${WORKSPACE_PATH}/datastores`, operationId: "DataStores_List" },
  { method: "POST", path: `${WORKSPACE_PATH}/datastores`, operationId: "DataStores_Create" },
  { method: "DELETE", path: `${WORKSPACE_PATH}/datastores/{name}`, operationId: "DataStores_Delete" },
  { method: "GET", path: `${WORKSPACE_PATH}/datastores/{name}`, operationId: "DataStores_Get" },
  { method: "PUT", path: `${WORKSPACE_PATH}/datastores/{name}`, operationId: "DataStores_Update" },
  { method: "GET", path: `${WORKSPACE_PATH}/default`, operationId: "DataStores_GetDefault" },
  { method: "PUT", path: `${WORKSPACE_PATH}/default/{name}`, operationId: "DataStores_SetDefault" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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

/** The credential type used by an Azure storage datastore. */
export type AzureStorageCredentialType = "None" | "Sas" | "AccountKey" | "ClientCredentials";

/** Service principal credentials shared by several datastore sections. */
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
export interface AzureDataLake {
  readonly authorityUrl?: string;
  readonly certificate?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly isCertAuth?: boolean;
  readonly resourceGroup?: string;
  readonly resourceUri?: string;
  readonly storeName?: string;
  readonly subscriptionId?: string;
  readonly tenantId?: string;
  readonly thumbprint?: string;
}

/** Azure PostgreSQL section of a datastore. */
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

/** Azure SQL database section of a datastore. */
export interface AzureSqlDatabase {
  readonly authorityUrl?: string;
  readonly certificate?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly databaseName?: string;
  readonly endpoint?: string;
  readonly isCertAuth?: boolean;
  readonly resourceGroup?: string;
  readonly resourceUri?: string;
  readonly serverName?: string;
  readonly subscriptionId?: string;
  readonly tenantId?: string;
  readonly thumbprint?: string;
}

/** Azure storage (blob/file) section of a datastore. */
export interface AzureStorage {
  readonly accountKey?: string;
  readonly accountName?: string;
  readonly areWorkspaceManagedIdentitiesAllowed?: boolean;
  readonly blobCacheTimeout?: number;
  readonly clientCredentials?: ClientCredentials;
  readonly containerName?: string;
  readonly credential?: string;
  readonly credentialType?: AzureStorageCredentialType;
  readonly endpoint?: string;
  readonly isSas?: boolean;
  readonly protocol?: string;
  readonly resourceGroup?: string;
  readonly sasToken?: string;
  readonly subscriptionId?: string;
}

/** GlusterFS section of a datastore. */
export interface GlusterFs {
  readonly serverAddress?: string;
  readonly volumeName?: string;
}

/** A datastore attached to a machine learning workspace. */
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

/** The error details of a failed operation. */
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

/** The root error of an error response. */
export interface RootError {
  readonly code?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innerError?: InnerErrorResponse;
  readonly message?: string;
  readonly target?: string;
}

/** The error response returned for failed operations. */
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

/** Path parameters identifying a machine learning workspace. */
export interface WorkspaceParams {
  subscriptionId: string;
  resourceGroupName: string;
  workspaceName: string;
}

/** Parameters accepted by `DataStores_List`. */
export interface ListDatastoresParams extends WorkspaceParams {
  /** List of datastore names to filter on. */
  dataStoreNames?: readonly string[];
  /** The continuation token. */
  continuationToken?: string;
  /** Count of datastores to be returned (default 30). */
  count?: number;
  /** Whether to include the datastore secret in the response (default true). */
  includeSecret?: boolean;
}

/** Parameters accepted by `DataStores_Create` and `DataStores_Update`. */
export interface CreateDatastoreParams extends WorkspaceParams {
  /** Create the datastore when it does not exist (default false). */
  createIfNotExists?: boolean;
  /** Skip datastore validation (default false). */
  skipValidation?: boolean;
}

/** Parameters accepted by `DataStores_Update`. */
export interface UpdateDatastoreParams extends CreateDatastoreParams {
  name: string;
}

/** Parameters accepted by `DataStores_Delete`, `DataStores_Get` and `DataStores_SetDefault`. */
export interface NamedDatastoreParams extends WorkspaceParams {
  name: string;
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

function workspacePath(params: WorkspaceParams): string {
  return (
    `/datastore/v1.0/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    "/providers/Microsoft.MachineLearningServices" +
    `/workspaces/${encodeSegment(params.workspaceName, "workspaceName")}`
  );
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
 * Typed client for the Azure Machine Learning Datastore Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const datastores = await client.listDatastores({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   workspaceName: "ws",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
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

  /** `DELETE .../datastores` — delete all datastores in the workspace. */
  async deleteAllDatastores(
    params: WorkspaceParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("DELETE", `${workspacePath(params)}/datastores`, {}, undefined, options);
  }

  /** `GET .../datastores` — list the datastores attached to the workspace. */
  async listDatastores(
    params: ListDatastoresParams,
    options: RequestOptions = {}
  ): Promise<PaginatedDataStoreList> {
    const query: Record<string, QueryValue> = {
      continuationToken: params.continuationToken,
      count: params.count,
      includeSecret: params.includeSecret,
    };
    const names = params.dataStoreNames ?? [];
    const url = this.buildUrl(
      `${workspacePath(params)}/datastores`,
      query
    );
    for (const name of names) {
      url.searchParams.append("dataStoreNames", name);
    }
    return this.send<PaginatedDataStoreList>("GET", url, undefined, options);
  }

  /** `POST .../datastores` — create or update a datastore in the workspace. */
  async createDatastore(
    params: CreateDatastoreParams,
    body: DataStore,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `${workspacePath(params)}/datastores`,
      { createIfNotExists: params.createIfNotExists, skipValidation: params.skipValidation },
      body,
      options
    );
  }

  /** `DELETE .../datastores/{name}` — delete a datastore with a specific name. */
  async deleteDatastore(params: NamedDatastoreParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      `${workspacePath(params)}/datastores/${encodeSegment(params.name, "name")}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../datastores/{name}` — get details of a datastore with a specific name. */
  async getDatastore(params: NamedDatastoreParams, options: RequestOptions = {}): Promise<DataStore> {
    return this.request<DataStore>(
      "GET",
      `${workspacePath(params)}/datastores/${encodeSegment(params.name, "name")}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT .../datastores/{name}` — update or create a datastore in the workspace. */
  async updateDatastore(
    params: UpdateDatastoreParams,
    body: DataStore,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "PUT",
      `${workspacePath(params)}/datastores/${encodeSegment(params.name, "name")}`,
      { createIfNotExists: params.createIfNotExists, skipValidation: params.skipValidation },
      body,
      options
    );
  }

  /** `GET .../default` — get the default datastore in the workspace. */
  async getDefaultDatastore(params: WorkspaceParams, options: RequestOptions = {}): Promise<DataStore> {
    return this.request<DataStore>("GET", `${workspacePath(params)}/default`, {}, undefined, options);
  }

  /** `PUT .../default/{name}` — set a default datastore in the workspace. */
  async setDefaultDatastore(
    params: NamedDatastoreParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "PUT",
      `${workspacePath(params)}/default/${encodeSegment(params.name, "name")}`,
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    return this.send<T>(method, this.buildUrl(path, query), body, options);
  }

  private async send<T>(
    method: string,
    url: URL,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = url.pathname;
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
