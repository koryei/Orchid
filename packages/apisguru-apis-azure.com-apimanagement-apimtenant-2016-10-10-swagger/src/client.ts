/**
 * Zero-dependency TypeScript SDK for the Azure API Management tenant service
 * (`apisguru-apis-azure.com-apimanagement-apimtenant-2016-10-10-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TENANT_PATH = `${SERVICE_BASE}/tenant`;
const ACCESS_PATH = `${TENANT_PATH}/access`;
const ACCESS_GIT_PATH = `${ACCESS_PATH}/git`;
const CONFIG_PATH = `${TENANT_PATH}/configuration`;
const POLICY_PATH = `${TENANT_PATH}/policy`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ACCESS_PATH, operationId: "TenantAccess_Get" },
  { method: "PATCH", path: ACCESS_PATH, operationId: "TenantAccess_Update" },
  { method: "GET", path: ACCESS_GIT_PATH, operationId: "TenantAccessGit_Get" },
  {
    method: "POST",
    path: `${ACCESS_GIT_PATH}/regeneratePrimaryKey`,
    operationId: "TenantAccessGit_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: `${ACCESS_GIT_PATH}/regenerateSecondaryKey`,
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
  },
  {
    method: "POST",
    path: `${ACCESS_PATH}/regeneratePrimaryKey`,
    operationId: "TenantAccess_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: `${ACCESS_PATH}/regenerateSecondaryKey`,
    operationId: "TenantAccess_RegenerateSecondaryKey",
  },
  { method: "POST", path: `${CONFIG_PATH}/deploy`, operationId: "TenantConfiguration_Deploy" },
  { method: "POST", path: `${CONFIG_PATH}/save`, operationId: "TenantConfiguration_Save" },
  { method: "GET", path: `${CONFIG_PATH}/syncState`, operationId: "TenantConfigurationSyncState_Get" },
  { method: "POST", path: `${CONFIG_PATH}/validate`, operationId: "TenantConfiguration_Validate" },
  { method: "DELETE", path: POLICY_PATH, operationId: "TenantPolicy_Delete" },
  { method: "GET", path: POLICY_PATH, operationId: "TenantPolicy_Get" },
  { method: "PUT", path: POLICY_PATH, operationId: "TenantPolicy_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Status of an asynchronous operation. */
export type AsyncOperationState = "Started" | "InProgress" | "Succeeded" | "Failed";

/** Tenant access information contract of the API Management service. */
export interface AccessInformationContract {
  readonly enabled?: boolean;
  readonly id?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Tenant access information update parameters of the API Management service. */
export interface AccessInformationUpdateParameters {
  readonly enabled: boolean;
}

/** Parameters supplied to the Deploy Configuration operation. */
export interface DeployConfigurationParameters {
  readonly branch: string;
  readonly force?: boolean;
}

/** Parameters supplied to the Save Tenant Configuration operation. */
export interface SaveConfigurationParameter {
  readonly branch: string;
  readonly force?: boolean;
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Operation Result. */
export interface OperationResultContract {
  readonly error?: ErrorBodyContract;
  readonly id?: string;
  readonly resultInfo?: string;
  readonly started?: string;
  readonly status?: AsyncOperationState;
  readonly updated?: string;
}

/** Tenant Configuration Synchronization State. */
export interface TenantConfigurationSyncStateContract {
  readonly branch?: string;
  readonly commitId?: string;
  readonly configurationChangeDate?: string;
  readonly isExport?: boolean;
  readonly isGitEnabled?: boolean;
  readonly isSynced?: boolean;
  readonly syncDate?: string;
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

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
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
const DEFAULT_API_VERSION = "2016-10-10";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";
const POLICY_CONTENT_TYPE = "application/vnd.ms-azure-apim.policy+xml";

type ResponseType = "json" | "text";

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly contentType?: string;
  readonly responseType?: ResponseType;
  readonly options: RequestOptions;
}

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

function parseBody(text: string, ok: boolean, status: number, responseType: ResponseType): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (responseType === "text") {
    return text;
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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

/**
 * Typed client for the Azure API Management tenant service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const access = await client.tenantAccessGet({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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
      if (value === undefined) {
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

  /** `GET .../tenant/access` — get tenant access information details. */
  async tenantAccessGet(params: ServiceParams, options: RequestOptions = {}): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>("GET", ACCESS_PATH, {
      pathParams: servicePathParams(params),
      options,
    });
  }

  /** `PATCH .../tenant/access` — update tenant access information details. */
  async tenantAccessUpdate(
    params: ServiceParams,
    body: AccessInformationUpdateParameters,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", ACCESS_PATH, {
      pathParams: servicePathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `GET .../tenant/access/git` — get the Git access configuration for the tenant. */
  async tenantAccessGitGet(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>("GET", ACCESS_GIT_PATH, {
      pathParams: servicePathParams(params),
      options,
    });
  }

  /** `POST .../tenant/access/git/regeneratePrimaryKey` — regenerate the primary GIT key. */
  async tenantAccessGitRegeneratePrimaryKey(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${ACCESS_GIT_PATH}/regeneratePrimaryKey`, {
      pathParams: servicePathParams(params),
      options,
    });
  }

  /** `POST .../tenant/access/git/regenerateSecondaryKey` — regenerate the secondary GIT key. */
  async tenantAccessGitRegenerateSecondaryKey(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${ACCESS_GIT_PATH}/regenerateSecondaryKey`, {
      pathParams: servicePathParams(params),
      options,
    });
  }

  /** `POST .../tenant/access/regeneratePrimaryKey` — regenerate the primary access key. */
  async tenantAccessRegeneratePrimaryKey(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ACCESS_PATH}/regeneratePrimaryKey`, {
      pathParams: servicePathParams(params),
      options,
    });
  }

  /** `POST .../tenant/access/regenerateSecondaryKey` — regenerate the secondary access key. */
  async tenantAccessRegenerateSecondaryKey(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ACCESS_PATH}/regenerateSecondaryKey`, {
      pathParams: servicePathParams(params),
      options,
    });
  }

  /** `POST .../tenant/configuration/deploy` — apply Git changes to the configuration database. */
  async tenantConfigurationDeploy(
    params: ServiceParams,
    body: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>("POST", `${CONFIG_PATH}/deploy`, {
      pathParams: servicePathParams(params),
      body,
      options,
    });
  }

  /** `POST .../tenant/configuration/save` — commit the configuration snapshot to Git. */
  async tenantConfigurationSave(
    params: ServiceParams,
    body: SaveConfigurationParameter,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>("POST", `${CONFIG_PATH}/save`, {
      pathParams: servicePathParams(params),
      body,
      options,
    });
  }

  /** `GET .../tenant/configuration/syncState` — latest Git/database synchronization status. */
  async tenantConfigurationSyncStateGet(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<TenantConfigurationSyncStateContract> {
    return this.request<TenantConfigurationSyncStateContract>("GET", `${CONFIG_PATH}/syncState`, {
      pathParams: servicePathParams(params),
      options,
    });
  }

  /** `POST .../tenant/configuration/validate` — validate the changes in a Git branch. */
  async tenantConfigurationValidate(
    params: ServiceParams,
    body: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>("POST", `${CONFIG_PATH}/validate`, {
      pathParams: servicePathParams(params),
      body,
      options,
    });
  }

  /** `DELETE .../tenant/policy` — delete the global tenant policy configuration. */
  async tenantPolicyDelete(params: ServiceParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", POLICY_PATH, {
      pathParams: servicePathParams(params),
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../tenant/policy` — get the global tenant policy configuration. */
  async tenantPolicyGet(params: ServiceParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", POLICY_PATH, {
      pathParams: servicePathParams(params),
      responseType: "text",
      options,
    });
  }

  /** `PUT .../tenant/policy` — create or update the global tenant policy configuration. */
  async tenantPolicyCreateOrUpdate(
    params: ServiceParams,
    policy: string,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", POLICY_PATH, {
      pathParams: servicePathParams(params),
      headers: { "If-Match": ifMatch },
      body: policy,
      contentType: POLICY_CONTENT_TYPE,
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const responseType: ResponseType = config.responseType ?? "json";
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        headers.set("Accept", responseType === "text" ? "*/*" : JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          const contentType = config.contentType ?? JSON_CONTENT_TYPE;
          headers.set("Content-Type", contentType);
          body = contentType === JSON_CONTENT_TYPE ? JSON.stringify(config.body) : String(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status, responseType);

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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
