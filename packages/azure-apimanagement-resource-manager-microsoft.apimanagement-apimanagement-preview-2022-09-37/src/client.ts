/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tenant API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-37`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TENANT_PATH = `${SERVICE_PATH}/tenant`;
const ACCESS_PATH = `${TENANT_PATH}/{accessName}`;
const CONFIG_PATH = `${TENANT_PATH}/{configurationName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TENANT_PATH, operationId: "TenantAccess_ListByService" },
  { method: "HEAD", path: ACCESS_PATH, operationId: "TenantAccess_GetEntityTag" },
  { method: "GET", path: ACCESS_PATH, operationId: "TenantAccess_Get" },
  { method: "PUT", path: ACCESS_PATH, operationId: "TenantAccess_Create" },
  { method: "PATCH", path: ACCESS_PATH, operationId: "TenantAccess_Update" },
  { method: "POST", path: `${ACCESS_PATH}/regeneratePrimaryKey`, operationId: "TenantAccess_RegeneratePrimaryKey" },
  { method: "POST", path: `${ACCESS_PATH}/regenerateSecondaryKey`, operationId: "TenantAccess_RegenerateSecondaryKey" },
  { method: "POST", path: `${ACCESS_PATH}/listSecrets`, operationId: "TenantAccess_ListSecrets" },
  {
    method: "POST",
    path: `${ACCESS_PATH}/git/regeneratePrimaryKey`,
    operationId: "TenantAccessGit_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: `${ACCESS_PATH}/git/regenerateSecondaryKey`,
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
  },
  { method: "POST", path: `${CONFIG_PATH}/deploy`, operationId: "TenantConfiguration_Deploy" },
  { method: "POST", path: `${CONFIG_PATH}/save`, operationId: "TenantConfiguration_Save" },
  { method: "POST", path: `${CONFIG_PATH}/validate`, operationId: "TenantConfiguration_Validate" },
  { method: "GET", path: `${CONFIG_PATH}/syncState`, operationId: "TenantConfiguration_GetSyncState" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tenant access information contract (secrets omitted). */
export interface AccessInformationContract {
  readonly id?: string;
  readonly properties?: AccessInformationContractProperties;
}

/** Properties of a tenant access information contract. */
export interface AccessInformationContractProperties {
  readonly enabled?: boolean;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly tenantAccessId?: string;
}

/** Tenant access information including secrets. */
export interface AccessInformationSecretsContract {
  readonly id?: string;
  readonly enabled?: boolean;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly tenantAccessId?: string;
}

/** Paged collection of tenant access information contracts. */
export interface AccessInformationCollection {
  readonly value?: readonly AccessInformationContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Body for `TenantAccess_Create`. */
export interface AccessInformationCreateParameters {
  readonly properties?: { enabled?: boolean; primaryKey?: string; secondaryKey?: string };
}

/** Body for `TenantAccess_Update`. */
export interface AccessInformationUpdateParameters {
  readonly properties?: { enabled?: boolean };
}

/** Log entry of an entity created, updated or deleted by a configuration operation. */
export interface OperationResultLogItemContract {
  readonly objectType?: string;
  readonly action?: string;
  readonly objectKey?: string;
}

/** Result of a long running tenant configuration operation. */
export interface OperationResultContract {
  readonly id?: string;
  readonly status?: "Started" | "InProgress" | "Succeeded" | "Failed";
  readonly started?: string;
  readonly updated?: string;
  readonly resultInfo?: string;
  readonly error?: ErrorResponseBody;
  readonly actionLog?: readonly OperationResultLogItemContract[];
}

/** Error body contract returned by the service. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly { code?: string; message?: string; target?: string }[];
}

/** Error response envelope returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Tenant configuration synchronization state. */
export interface TenantConfigurationSyncStateContract {
  readonly id?: string;
  readonly branch?: string;
  readonly commitId?: string;
  readonly configurationChangeDate?: string;
  readonly isExport?: boolean;
  readonly isGitEnabled?: boolean;
  readonly isSynced?: boolean;
  readonly syncDate?: string;
  readonly isConfigurationBlobAvailable?: boolean;
}

/** Path parameters shared by every tenant operation. */
export interface TenantScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  /** Overrides the client-wide `api-version` query parameter. */
  apiVersion?: string;
}

/** Path parameters for the tenant access operations. */
export interface TenantAccessScope extends TenantScope {
  /** The identifier of the Access configuration (usually `access`). */
  accessName: string;
}

/** Path parameters for the tenant configuration operations. */
export interface TenantConfigurationScope extends TenantScope {
  /** The identifier of the Git configuration operation. */
  configurationName: string;
}

/** Body for `TenantConfiguration_Deploy` and `TenantConfiguration_Validate`. */
export interface DeployConfigurationParameters {
  readonly properties: { branch: string; force?: boolean };
}

/** Body for `TenantConfiguration_Save`. */
export interface SaveConfigurationParameter {
  readonly properties: { branch: string; force?: boolean };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter value. */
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestConfig {
  method: string;
  path: string;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  options: RequestOptions;
}

function expandPath(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Azure API Management Tenant API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const tenant = await client.getTenantAccess({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim", accessName: "access" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET /tenant` list access infos for the Git and Management endpoints. */
  async listTenantAccess(
    scope: TenantScope,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<AccessInformationCollection> {
    return this.request<AccessInformationCollection>({
      method: "GET",
      path: expandPath(TENANT_PATH, { ...scope }),
      query: { $filter: filter, "api-version": scope.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `HEAD /tenant/{accessName}` tenant access metadata, returning the opaque `ETag`. */
  async getTenantAccessEntityTag(
    scope: TenantAccessScope,
    options: RequestOptions = {}
  ): Promise<{ etag: string | null }> {
    const response = await this.send({
      method: "HEAD",
      path: expandPath(ACCESS_PATH, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
    });
    return { etag: response.headers.get("ETag") };
  }

  /** `GET /tenant/{accessName}` tenant access information without secrets. */
  async getTenantAccess(
    scope: TenantAccessScope,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>({
      method: "GET",
      path: expandPath(ACCESS_PATH, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PUT /tenant/{accessName}` create or replace tenant access information. */
  async createTenantAccess(
    scope: TenantAccessScope,
    parameters: AccessInformationCreateParameters,
    etag: string,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>({
      method: "PUT",
      path: expandPath(ACCESS_PATH, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      headers: { "If-Match": etag, "Content-Type": "application/json" },
      body: parameters,
      options,
    });
  }

  /** `PATCH /tenant/{accessName}` update tenant access information. */
  async updateTenantAccess(
    scope: TenantAccessScope,
    parameters: AccessInformationUpdateParameters,
    etag: string,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>({
      method: "PATCH",
      path: expandPath(ACCESS_PATH, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      headers: { "If-Match": etag, "Content-Type": "application/json" },
      body: parameters,
      options,
    });
  }

  /** `POST /tenant/{accessName}/regeneratePrimaryKey` regenerate the primary access key. */
  async regenerateTenantAccessPrimaryKey(scope: TenantAccessScope, options: RequestOptions = {}): Promise<void> {
    await this.request<void>({
      method: "POST",
      path: expandPath(`${ACCESS_PATH}/regeneratePrimaryKey`, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `POST /tenant/{accessName}/regenerateSecondaryKey` regenerate the secondary access key. */
  async regenerateTenantAccessSecondaryKey(scope: TenantAccessScope, options: RequestOptions = {}): Promise<void> {
    await this.request<void>({
      method: "POST",
      path: expandPath(`${ACCESS_PATH}/regenerateSecondaryKey`, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `POST /tenant/{accessName}/listSecrets` tenant access information including secrets. */
  async listTenantAccessSecrets(
    scope: TenantAccessScope,
    options: RequestOptions = {}
  ): Promise<AccessInformationSecretsContract> {
    return this.request<AccessInformationSecretsContract>({
      method: "POST",
      path: expandPath(`${ACCESS_PATH}/listSecrets`, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `POST /tenant/{accessName}/git/regeneratePrimaryKey` regenerate the primary Git access key. */
  async regenerateTenantAccessGitPrimaryKey(scope: TenantAccessScope, options: RequestOptions = {}): Promise<void> {
    await this.request<void>({
      method: "POST",
      path: expandPath(`${ACCESS_PATH}/git/regeneratePrimaryKey`, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `POST /tenant/{accessName}/git/regenerateSecondaryKey` regenerate the secondary Git access key. */
  async regenerateTenantAccessGitSecondaryKey(scope: TenantAccessScope, options: RequestOptions = {}): Promise<void> {
    await this.request<void>({
      method: "POST",
      path: expandPath(`${ACCESS_PATH}/git/regenerateSecondaryKey`, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `POST /tenant/{configurationName}/deploy` apply Git branch changes to the configuration database. */
  async deployTenantConfiguration(
    scope: TenantConfigurationScope,
    parameters: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>({
      method: "POST",
      path: expandPath(`${CONFIG_PATH}/deploy`, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      headers: { "Content-Type": "application/json" },
      body: parameters,
      options,
    });
  }

  /** `POST /tenant/{configurationName}/save` commit the current configuration snapshot to a Git branch. */
  async saveTenantConfiguration(
    scope: TenantConfigurationScope,
    parameters: SaveConfigurationParameter,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>({
      method: "POST",
      path: expandPath(`${CONFIG_PATH}/save`, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      headers: { "Content-Type": "application/json" },
      body: parameters,
      options,
    });
  }

  /** `POST /tenant/{configurationName}/validate` validate the changes in a Git branch. */
  async validateTenantConfiguration(
    scope: TenantConfigurationScope,
    parameters: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>({
      method: "POST",
      path: expandPath(`${CONFIG_PATH}/validate`, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      headers: { "Content-Type": "application/json" },
      body: parameters,
      options,
    });
  }

  /** `GET /tenant/{configurationName}/syncState` most recent configuration/database synchronization status. */
  async getTenantConfigurationSyncState(
    scope: TenantConfigurationScope,
    options: RequestOptions = {}
  ): Promise<TenantConfigurationSyncStateContract> {
    return this.request<TenantConfigurationSyncStateContract>({
      method: "GET",
      path: expandPath(`${CONFIG_PATH}/syncState`, { ...scope }),
      query: { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
    });
  }

  private async request<T>(config: RequestConfig): Promise<T> {
    const response = await this.send(config);
    if (response.status === 204) {
      return undefined as T;
    }
    const text = await response.text();
    const parsed = parseBody(text, true);
    return parsed as T;
  }

  private async send(config: RequestConfig): Promise<Response> {
    const url = this.buildUrl(config.path, config.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method: config.method, headers, signal: controller.signal };
        if (config.body !== undefined) {
          init.body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${config.method} ${config.path}`, response.status, parsed);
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
        config.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${config.method} ${config.path}`);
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
