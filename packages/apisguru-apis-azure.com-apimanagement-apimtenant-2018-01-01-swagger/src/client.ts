/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Tenant" API
 * (`apisguru-apis-azure.com-apimanagement-apimtenant-2018-01-01-swagger`).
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
const ACCESS_GIT_PATH = `${ACCESS_PATH}/git`;
const CONFIGURATION_PATH = `${TENANT_PATH}/{configurationName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ACCESS_PATH, operationId: "TenantAccess_Get" },
  { method: "PATCH", path: ACCESS_PATH, operationId: "TenantAccess_Update" },
  { method: "GET", path: ACCESS_GIT_PATH, operationId: "TenantAccessGit_Get" },
  { method: "POST", path: `${ACCESS_GIT_PATH}/regeneratePrimaryKey`, operationId: "TenantAccessGit_RegeneratePrimaryKey" },
  { method: "POST", path: `${ACCESS_GIT_PATH}/regenerateSecondaryKey`, operationId: "TenantAccessGit_RegenerateSecondaryKey" },
  { method: "POST", path: `${ACCESS_PATH}/regeneratePrimaryKey`, operationId: "TenantAccess_RegeneratePrimaryKey" },
  { method: "POST", path: `${ACCESS_PATH}/regenerateSecondaryKey`, operationId: "TenantAccess_RegenerateSecondaryKey" },
  { method: "POST", path: `${CONFIGURATION_PATH}/deploy`, operationId: "TenantConfiguration_Deploy" },
  { method: "POST", path: `${CONFIGURATION_PATH}/save`, operationId: "TenantConfiguration_Save" },
  { method: "GET", path: `${CONFIGURATION_PATH}/syncState`, operationId: "TenantConfiguration_GetSyncState" },
  { method: "POST", path: `${CONFIGURATION_PATH}/validate`, operationId: "TenantConfiguration_Validate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tenant access information contract of the API Management service. */
export interface AccessInformationContract {
  /** Tenant access information of the API Management service. */
  readonly enabled?: boolean;
  /** Identifier. */
  readonly id?: string;
  /** Primary access key. */
  readonly primaryKey?: string;
  /** Secondary access key. */
  readonly secondaryKey?: string;
}

/** Tenant access information update parameters of the API Management service. */
export interface AccessInformationUpdateParameters {
  /** Tenant access information of the API Management service. */
  readonly enabled?: boolean;
}

/** Parameters supplied to the Deploy Configuration operation. */
export interface DeployConfigurationParameters {
  /** The name of the Git branch from which the configuration is to be deployed. */
  readonly branch: string;
  /** Enforce deleting subscriptions to products that are deleted in this update. */
  readonly force?: boolean;
}

/** Parameters supplied to the Save Tenant Configuration operation. */
export interface SaveConfigurationParameter {
  /** The name of the Git branch in which to commit the current configuration snapshot. */
  readonly branch: string;
  /** Commit the current configuration even if the Git repository has newer changes. */
  readonly force?: boolean;
}

/** Log of the entity being created, updated or deleted. */
export interface OperationResultLogItemContract {
  /** Action like create/update/delete. */
  readonly action?: string;
  /** Identifier of the entity being created/updated/deleted. */
  readonly objectKey?: string;
  /** The type of entity contract. */
  readonly objectType?: string;
}

/** Error field contract. */
export interface ErrorFieldContract {
  /** Property level error code. */
  readonly code?: string;
  /** Human-readable representation of property-level error. */
  readonly message?: string;
  /** Property name. */
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  /** Service-defined error code. */
  readonly code?: string;
  /** The list of invalid fields sent in the request, in case of validation error. */
  readonly details?: readonly ErrorFieldContract[];
  /** Human-readable representation of the error. */
  readonly message?: string;
}

/** Operation Result. */
export interface OperationResultContract {
  /** Log of the entities which will be updated/created/deleted. */
  readonly actionLog?: readonly OperationResultLogItemContract[];
  /** Error Body contract. */
  readonly error?: ErrorBodyContract;
  /** Operation result identifier. */
  readonly id?: string;
  /** Optional result info. */
  readonly resultInfo?: string;
  /** Start time of an async operation. */
  readonly started?: string;
  /** Status of an async operation. */
  readonly status?: "Started" | "InProgress" | "Succeeded" | "Failed";
  /** Last update time of an async operation. */
  readonly updated?: string;
}

/** Tenant Configuration Synchronization State. */
export interface TenantConfigurationSyncStateContract {
  /** The name of Git branch. */
  readonly branch?: string;
  /** The latest commit Id. */
  readonly commitId?: string;
  /** The date of the latest configuration change. */
  readonly configurationChangeDate?: string;
  /** Whether the last sync was a save (true) or deploy (false) operation. */
  readonly isExport?: boolean;
  /** Whether Git configuration access is enabled. */
  readonly isGitEnabled?: boolean;
  /** Whether the last synchronization was later than the configuration change. */
  readonly isSynced?: boolean;
  /** The date of the latest synchronization. */
  readonly syncDate?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2018-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying the tenant access configuration. */
export interface TenantAccessParams extends ServiceParams {
  /** The identifier of the Access configuration (only `access` is defined). */
  readonly accessName: "access";
}

/** Parameters of the tenant access update operation. */
export interface UpdateTenantAccessParams extends TenantAccessParams {
  /** `If-Match` entity tag (required). */
  readonly etag: string;
}

/** Parameters identifying the tenant Git configuration operation. */
export interface TenantConfigurationParams extends ServiceParams {
  /** The identifier of the Git Configuration Operation (only `configuration`). */
  readonly configurationName: "configuration";
}

/** Entity tag returned by a `HEAD` request. */
export interface EntityTag {
  readonly etag: string | null;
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
const DEFAULT_API_VERSION = "2018-01-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  if (value.length === 0 || value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return segment(value, "serviceName");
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
 * Typed client for the Azure API Management "Tenant" API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const access = await client.getTenantAccess({ subscriptionId, resourceGroupName, serviceName, accessName: "access" });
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

  /** Build a URL for a known endpoint path, rejecting cross-origin results (SSRF). */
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

  /** Concrete path of the tenant root of the service instance. */
  tenantPath(params: ServiceParams): string {
    return TENANT_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete path of the tenant access configuration. */
  accessPath(params: TenantAccessParams): string {
    return `${this.tenantPath(params)}/${segment(params.accessName, "accessName")}`;
  }

  /** Concrete path of the tenant Git access configuration. */
  accessGitPath(params: TenantAccessParams): string {
    return `${this.accessPath(params)}/git`;
  }

  /** Concrete path of the tenant Git configuration operation. */
  configurationPath(params: TenantConfigurationParams): string {
    return `${this.tenantPath(params)}/${segment(params.configurationName, "configurationName")}`;
  }

  /** `GET .../tenant/{accessName}` — gets tenant access information details. */
  async getTenantAccess(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>("GET", this.accessPath(params), {}, options);
  }

  /** `PATCH .../tenant/{accessName}` — updates tenant access information details. */
  async updateTenantAccess(
    params: UpdateTenantAccessParams,
    body: AccessInformationUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", this.accessPath(params), {}, options, body, {
      "If-Match": sanitizeHeaderValue(params.etag),
    });
  }

  /** `GET .../tenant/{accessName}/git` — gets the Git access configuration for the tenant. */
  async getTenantAccessGit(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>("GET", this.accessGitPath(params), {}, options);
  }

  /** `POST .../tenant/{accessName}/git/regeneratePrimaryKey` — regenerates the Git primary key. */
  async regenerateGitPrimaryKey(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.accessGitPath(params)}/regeneratePrimaryKey`,
      {},
      options
    );
  }

  /** `POST .../tenant/{accessName}/git/regenerateSecondaryKey` — regenerates the Git secondary key. */
  async regenerateGitSecondaryKey(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.accessGitPath(params)}/regenerateSecondaryKey`,
      {},
      options
    );
  }

  /** `POST .../tenant/{accessName}/regeneratePrimaryKey` — regenerates the primary access key. */
  async regeneratePrimaryKey(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.accessPath(params)}/regeneratePrimaryKey`,
      {},
      options
    );
  }

  /** `POST .../tenant/{accessName}/regenerateSecondaryKey` — regenerates the secondary access key. */
  async regenerateSecondaryKey(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.accessPath(params)}/regenerateSecondaryKey`,
      {},
      options
    );
  }

  /** `POST .../tenant/{configurationName}/deploy` — applies Git changes to the configuration database. */
  async deployConfiguration(
    params: TenantConfigurationParams,
    body: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${this.configurationPath(params)}/deploy`,
      {},
      options,
      body
    );
  }

  /** `POST .../tenant/{configurationName}/save` — commits the current configuration snapshot to Git. */
  async saveConfiguration(
    params: TenantConfigurationParams,
    body: SaveConfigurationParameter,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${this.configurationPath(params)}/save`,
      {},
      options,
      body
    );
  }

  /** `GET .../tenant/{configurationName}/syncState` — gets the latest Git synchronization status. */
  async getSyncState(
    params: TenantConfigurationParams,
    options: RequestOptions = {}
  ): Promise<TenantConfigurationSyncStateContract> {
    return this.request<TenantConfigurationSyncStateContract>(
      "GET",
      `${this.configurationPath(params)}/syncState`,
      {},
      options
    );
  }

  /** `POST .../tenant/{configurationName}/validate` — validates the changes in the Git branch. */
  async validateConfiguration(
    params: TenantConfigurationParams,
    body: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${this.configurationPath(params)}/validate`,
      {},
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);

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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          if (method === "HEAD") {
            return { etag: response.headers.get("ETag") } as T;
          }
          if (parsed === undefined) {
            return undefined as T;
          }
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
