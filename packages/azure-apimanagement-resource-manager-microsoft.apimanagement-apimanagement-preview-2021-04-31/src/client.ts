/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * `2021-04-01-preview` tenant access & configuration API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TENANT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant";
const ACCESS = `${TENANT}/{accessName}`;
const CONFIGURATION = `${TENANT}/{configurationName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TENANT, operationId: "TenantAccess_ListByService" },
  { method: "HEAD", path: ACCESS, operationId: "TenantAccess_GetEntityTag" },
  { method: "GET", path: ACCESS, operationId: "TenantAccess_Get" },
  { method: "PUT", path: ACCESS, operationId: "TenantAccess_Create" },
  { method: "PATCH", path: ACCESS, operationId: "TenantAccess_Update" },
  { method: "POST", path: `${ACCESS}/regeneratePrimaryKey`, operationId: "TenantAccess_RegeneratePrimaryKey" },
  { method: "POST", path: `${ACCESS}/regenerateSecondaryKey`, operationId: "TenantAccess_RegenerateSecondaryKey" },
  { method: "POST", path: `${ACCESS}/listSecrets`, operationId: "TenantAccess_ListSecrets" },
  { method: "POST", path: `${ACCESS}/git/regeneratePrimaryKey`, operationId: "TenantAccessGit_RegeneratePrimaryKey" },
  {
    method: "POST",
    path: `${ACCESS}/git/regenerateSecondaryKey`,
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
  },
  { method: "POST", path: `${CONFIGURATION}/deploy`, operationId: "TenantConfiguration_Deploy" },
  { method: "POST", path: `${CONFIGURATION}/save`, operationId: "TenantConfiguration_Save" },
  { method: "POST", path: `${CONFIGURATION}/validate`, operationId: "TenantConfiguration_Validate" },
  { method: "GET", path: `${CONFIGURATION}/syncState`, operationId: "TenantConfiguration_GetSyncState" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tenant access information without secrets. */
export interface AccessInformationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly id?: string;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly enabled?: boolean;
  };
}

/** Tenant access information including secrets. */
export type AccessInformationSecretsContract = AccessInformationContract;

/** Paged collection of tenant access entities. */
export interface AccessInformationCollection {
  readonly value?: readonly AccessInformationContract[];
  readonly nextLink?: string;
}

/** Result of a long running tenant configuration operation. */
export interface OperationResultContract {
  readonly id?: string;
  readonly status?: string;
  readonly started?: string;
  readonly updated?: string;
  readonly resultInfo?: { readonly message?: string; readonly code?: string; readonly details?: string };
  readonly error?: { readonly code?: string; readonly message?: string };
}

/** Most recent synchronisation state between the database and the Git repository. */
export interface TenantConfigurationSyncStateContract {
  readonly branch?: string;
  readonly commitId?: string;
  readonly isExport?: boolean;
  readonly isSynced?: boolean;
  readonly syncDate?: string;
  readonly configurationChangeDate?: string;
}

/** Body of `PUT .../tenant/{accessName}`. */
export interface AccessInformationCreateParameters {
  readonly properties?: {
    readonly enabled?: boolean;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
  };
}

/** Body of `PATCH .../tenant/{accessName}`. */
export interface AccessInformationUpdateParameters {
  readonly properties?: { readonly enabled?: boolean };
}

/** Body of `POST .../tenant/{configurationName}/deploy` and `/validate`. */
export interface DeployConfigurationParameters {
  readonly branch: string;
  readonly force?: boolean;
}

/** Body of `POST .../tenant/{configurationName}/save`. */
export interface SaveConfigurationParameter {
  readonly branch: string;
  readonly force?: boolean;
}

/** Path parameters shared by every operation. */
export type ServicePathParams = {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
};

/** Path parameters for the tenant access operations. */
export type AccessPathParams = ServicePathParams & { accessName: string };

/** Path parameters for the tenant configuration operations. */
export type ConfigurationPathParams = ServicePathParams & { configurationName: string };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization`. */
  accessToken?: string;
  /** API version query value (default `2021-04-01-preview`). */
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

interface CallSpec {
  readonly method: string;
  readonly path: string;
  readonly pathParams: object;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly accept?: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: object): string {
  const map = params as Record<string, string | undefined>;
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = map[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (/[/\\]/.test(value) || value.includes("..")) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Azure API Management tenant API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const tenant = await client.tenantAccessGet({ subscriptionId, resourceGroupName, serviceName, accessName: "access" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** `GET .../tenant` — list tenant access infos for Git and Management endpoints. */
  async tenantAccessListByService(
    params: ServicePathParams,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<AccessInformationCollection> {
    return this.call<AccessInformationCollection>(
      { method: "GET", path: TENANT, pathParams: params, query: { $filter: filter }, accept: "application/json" },
      options
    );
  }

  /** `HEAD .../tenant/{accessName}` — tenant access metadata (ETag). */
  async tenantAccessGetEntityTag(params: AccessPathParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>({ method: "HEAD", path: ACCESS, pathParams: params }, options);
  }

  /** `GET .../tenant/{accessName}` — tenant access details without secrets. */
  async tenantAccessGet(
    params: AccessPathParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    return this.call<AccessInformationContract>(
      { method: "GET", path: ACCESS, pathParams: params, accept: "application/json" },
      options
    );
  }

  /** `PUT .../tenant/{accessName}` — create/update tenant access information. */
  async tenantAccessCreate(
    params: AccessPathParams,
    ifMatch: string,
    body: AccessInformationCreateParameters,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    return this.call<AccessInformationContract>(
      {
        method: "PUT",
        path: ACCESS,
        pathParams: params,
        body,
        headers: { "If-Match": ifMatch },
        accept: "application/json",
      },
      options
    );
  }

  /** `PATCH .../tenant/{accessName}` — update tenant access information. */
  async tenantAccessUpdate(
    params: AccessPathParams,
    ifMatch: string,
    body: AccessInformationUpdateParameters,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    return this.call<AccessInformationContract>(
      {
        method: "PATCH",
        path: ACCESS,
        pathParams: params,
        body,
        headers: { "If-Match": ifMatch },
        accept: "application/json",
      },
      options
    );
  }

  /** `POST .../tenant/{accessName}/regeneratePrimaryKey` — regenerate primary key. */
  async tenantAccessRegeneratePrimaryKey(params: AccessPathParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>(
      { method: "POST", path: `${ACCESS}/regeneratePrimaryKey`, pathParams: params },
      options
    );
  }

  /** `POST .../tenant/{accessName}/regenerateSecondaryKey` — regenerate secondary key. */
  async tenantAccessRegenerateSecondaryKey(params: AccessPathParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>(
      { method: "POST", path: `${ACCESS}/regenerateSecondaryKey`, pathParams: params },
      options
    );
  }

  /** `POST .../tenant/{accessName}/listSecrets` — tenant access details including secrets. */
  async tenantAccessListSecrets(
    params: AccessPathParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationSecretsContract> {
    return this.call<AccessInformationSecretsContract>(
      { method: "POST", path: `${ACCESS}/listSecrets`, pathParams: params, accept: "application/json" },
      options
    );
  }

  /** `POST .../tenant/{accessName}/git/regeneratePrimaryKey` — regenerate primary Git key. */
  async tenantAccessGitRegeneratePrimaryKey(
    params: AccessPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      { method: "POST", path: `${ACCESS}/git/regeneratePrimaryKey`, pathParams: params },
      options
    );
  }

  /** `POST .../tenant/{accessName}/git/regenerateSecondaryKey` — regenerate secondary Git key. */
  async tenantAccessGitRegenerateSecondaryKey(
    params: AccessPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      { method: "POST", path: `${ACCESS}/git/regenerateSecondaryKey`, pathParams: params },
      options
    );
  }

  /** `POST .../tenant/{configurationName}/deploy` — apply Git branch changes to the database. */
  async tenantConfigurationDeploy(
    params: ConfigurationPathParams,
    body: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.call<OperationResultContract>(
      { method: "POST", path: `${CONFIGURATION}/deploy`, pathParams: params, body, accept: "application/json" },
      options
    );
  }

  /** `POST .../tenant/{configurationName}/save` — commit the configuration snapshot to Git. */
  async tenantConfigurationSave(
    params: ConfigurationPathParams,
    body: SaveConfigurationParameter,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.call<OperationResultContract>(
      { method: "POST", path: `${CONFIGURATION}/save`, pathParams: params, body, accept: "application/json" },
      options
    );
  }

  /** `POST .../tenant/{configurationName}/validate` — validate Git branch changes. */
  async tenantConfigurationValidate(
    params: ConfigurationPathParams,
    body: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return this.call<OperationResultContract>(
      { method: "POST", path: `${CONFIGURATION}/validate`, pathParams: params, body, accept: "application/json" },
      options
    );
  }

  /** `GET .../tenant/{configurationName}/syncState` — latest database/Git sync status. */
  async tenantConfigurationGetSyncState(
    params: ConfigurationPathParams,
    options: RequestOptions = {}
  ): Promise<TenantConfigurationSyncStateContract> {
    return this.call<TenantConfigurationSyncStateContract>(
      { method: "GET", path: `${CONFIGURATION}/syncState`, pathParams: params, accept: "application/json" },
      options
    );
  }

  private async call<T>(spec: CallSpec, options: RequestOptions): Promise<T> {
    const path = fillPath(spec.path, spec.pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...(spec.query ?? {}) });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (spec.accept !== undefined) {
          headers.set("Accept", spec.accept);
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(spec.body);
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
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${spec.method} ${path}`);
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
