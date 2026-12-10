/**
 * Zero-dependency TypeScript SDK for the Azure API Management tenant API
 * (`apisguru-apis-azure.com-apimanagement-apimtenant-2018-06-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}",
    operationId: "TenantAccess_Get",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}",
    operationId: "TenantAccess_GetEntityTag",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}",
    operationId: "TenantAccess_Update",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/git",
    operationId: "TenantAccessGit_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/git/regeneratePrimaryKey",
    operationId: "TenantAccessGit_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/git/regenerateSecondaryKey",
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/regeneratePrimaryKey",
    operationId: "TenantAccess_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/regenerateSecondaryKey",
    operationId: "TenantAccess_RegenerateSecondaryKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/deploy",
    operationId: "TenantConfiguration_Deploy",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/save",
    operationId: "TenantConfiguration_Save",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/syncState",
    operationId: "TenantConfiguration_GetSyncState",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/validate",
    operationId: "TenantConfiguration_Validate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Identifier of the tenant access configuration. */
export type AccessIdName = "access";

/** Identifier of the tenant Git configuration operation. */
export type ConfigurationIdName = "configuration";

/** Status of an asynchronous operation. */
export type AsyncOperationStatus = "Started" | "InProgress" | "Succeeded" | "Failed";

/** Tenant access information contract. */
export interface AccessInformationContract {
  readonly id?: string;
  readonly enabled?: boolean;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Tenant access information update parameters. */
export interface AccessInformationUpdateParameters {
  readonly enabled?: boolean;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Log of an entity created, updated or deleted by a configuration operation. */
export interface OperationEntityContract {
  readonly objectType?: string;
  readonly objectKey?: string;
  readonly action?: string;
}

/** Result of a long running tenant configuration operation. */
export interface OperationResultContract {
  readonly id?: string;
  readonly status?: AsyncOperationStatus;
  readonly started?: string;
  readonly updated?: string;
  readonly resultInfo?: string;
  readonly error?: ErrorBodyContract;
  readonly actionLog?: readonly OperationEntityContract[];
}

/** Tenant configuration synchronization state. */
export interface TenantConfigurationSyncStateContract {
  readonly branch?: string;
  readonly commitId?: string;
  readonly isExport?: boolean;
  readonly isSynced?: boolean;
  readonly isGitEnabled?: boolean;
  readonly syncDate?: string;
  readonly configurationChangeDate?: string;
}

/** Parameters supplied to the deploy, save and validate operations. */
export interface ConfigurationParameters {
  /** The name of the Git branch. */
  readonly branch: string;
  /** Force the operation even when the repository has newer changes. */
  readonly force?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2018-06-01-preview`). */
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

/** Parameters common to every tenant access operation. */
export interface TenantAccessParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** The identifier of the Access configuration. */
  accessName: AccessIdName;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters common to every tenant configuration operation. */
export interface TenantConfigurationParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** The identifier of the Git Configuration Operation. */
  configurationName: ConfigurationIdName;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Result of a HEAD request: the opaque entity tag of the resource. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** Raw outcome of one HTTP exchange. */
export interface RawResponse {
  readonly status: number;
  readonly etag: string | null;
  readonly data: unknown;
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
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const ACCESS_PATH = `${SERVICE_PATH}/tenant/{accessName}`;
const GIT_PATH = `${ACCESS_PATH}/git`;
const CONFIGURATION_PATH = `${SERVICE_PATH}/tenant/{configurationName}`;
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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure API Management tenant API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const access = await client.tenantAccessGet({
 *   resourceGroupName: "rg1",
 *   serviceName: "apimService1",
 *   accessName: "access",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  /** `GET .../tenant/{accessName}` (`TenantAccess_Get`). */
  async tenantAccessGet(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    const res = await this.request("GET", this.accessPath(params), params.apiVersion, options);
    return res.data as AccessInformationContract;
  }

  /** `HEAD .../tenant/{accessName}` (`TenantAccess_GetEntityTag`). */
  async tenantAccessGetEntityTag(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const res = await this.request("HEAD", this.accessPath(params), params.apiVersion, options);
    return { etag: res.etag };
  }

  /** `PATCH .../tenant/{accessName}` (`TenantAccess_Update`). */
  async tenantAccessUpdate(
    params: TenantAccessParams & { ifMatch: string; body: AccessInformationUpdateParameters },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("PATCH", this.accessPath(params), params.apiVersion, options, {
      body: params.body,
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `GET .../tenant/{accessName}/git` (`TenantAccessGit_Get`). */
  async tenantAccessGitGet(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    const res = await this.request("GET", `${this.accessPath(params)}/git`, params.apiVersion, options);
    return res.data as AccessInformationContract;
  }

  /** `POST .../tenant/{accessName}/git/regeneratePrimaryKey` (`TenantAccessGit_RegeneratePrimaryKey`). */
  async tenantAccessGitRegeneratePrimaryKey(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "POST",
      `${this.accessPath(params)}/git/regeneratePrimaryKey`,
      params.apiVersion,
      options
    );
  }

  /** `POST .../tenant/{accessName}/git/regenerateSecondaryKey` (`TenantAccessGit_RegenerateSecondaryKey`). */
  async tenantAccessGitRegenerateSecondaryKey(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "POST",
      `${this.accessPath(params)}/git/regenerateSecondaryKey`,
      params.apiVersion,
      options
    );
  }

  /** `POST .../tenant/{accessName}/regeneratePrimaryKey` (`TenantAccess_RegeneratePrimaryKey`). */
  async tenantAccessRegeneratePrimaryKey(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("POST", `${this.accessPath(params)}/regeneratePrimaryKey`, params.apiVersion, options);
  }

  /** `POST .../tenant/{accessName}/regenerateSecondaryKey` (`TenantAccess_RegenerateSecondaryKey`). */
  async tenantAccessRegenerateSecondaryKey(
    params: TenantAccessParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "POST",
      `${this.accessPath(params)}/regenerateSecondaryKey`,
      params.apiVersion,
      options
    );
  }

  /** `POST .../tenant/{configurationName}/deploy` (`TenantConfiguration_Deploy`). */
  async tenantConfigurationDeploy(
    params: TenantConfigurationParams & { body: ConfigurationParameters },
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    const res = await this.request(
      "POST",
      `${this.configurationPath(params)}/deploy`,
      params.apiVersion,
      options,
      { body: params.body }
    );
    return res.data as OperationResultContract;
  }

  /** `POST .../tenant/{configurationName}/save` (`TenantConfiguration_Save`). */
  async tenantConfigurationSave(
    params: TenantConfigurationParams & { body: ConfigurationParameters },
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    const res = await this.request(
      "POST",
      `${this.configurationPath(params)}/save`,
      params.apiVersion,
      options,
      { body: params.body }
    );
    return res.data as OperationResultContract;
  }

  /** `GET .../tenant/{configurationName}/syncState` (`TenantConfiguration_GetSyncState`). */
  async tenantConfigurationGetSyncState(
    params: TenantConfigurationParams,
    options: RequestOptions = {}
  ): Promise<TenantConfigurationSyncStateContract> {
    const res = await this.request(
      "GET",
      `${this.configurationPath(params)}/syncState`,
      params.apiVersion,
      options
    );
    return res.data as TenantConfigurationSyncStateContract;
  }

  /** `POST .../tenant/{configurationName}/validate` (`TenantConfiguration_Validate`). */
  async tenantConfigurationValidate(
    params: TenantConfigurationParams & { body: ConfigurationParameters },
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    const res = await this.request(
      "POST",
      `${this.configurationPath(params)}/validate`,
      params.apiVersion,
      options,
      { body: params.body }
    );
    return res.data as OperationResultContract;
  }

  private accessPath(params: TenantAccessParams): string {
    return this.resolvePath(ACCESS_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      accessName: params.accessName,
    });
  }

  private configurationPath(params: TenantConfigurationParams): string {
    return this.resolvePath(CONFIGURATION_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      configurationName: params.configurationName,
    });
  }

  private async request(
    method: string,
    path: string,
    apiVersion: string | undefined,
    options: RequestOptions,
    extra: { body?: unknown; headers?: Record<string, string> } = {}
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, { "api-version": apiVersion ?? this.apiVersion });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extra.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (extra.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: extra.body === undefined ? undefined : JSON.stringify(extra.body),
        });
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag"), data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
