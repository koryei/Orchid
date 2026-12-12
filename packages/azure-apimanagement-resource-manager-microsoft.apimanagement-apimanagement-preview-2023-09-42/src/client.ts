/**
 * Zero-dependency TypeScript SDK for the Azure API Management tenant resource
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-42`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TENANT_PATH = `${SERVICE_ROOT}/tenant`;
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
  { method: "POST", path: `${ACCESS_PATH}/git/regeneratePrimaryKey`, operationId: "TenantAccessGit_RegeneratePrimaryKey" },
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

/** Value accepted in a URL path segment. */
export type PathValue = string | number;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Subscription, resource group and API Management service coordinates. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** {@link ServiceScope} plus a tenant access name (`access` or `git`). */
export interface AccessScope extends ServiceScope {
  readonly accessName: string;
}

/** {@link ServiceScope} plus a tenant configuration name. */
export interface ConfigurationScope extends ServiceScope {
  readonly configurationName: string;
}

/** Properties of a tenant access contract. */
export interface AccessInformationProperties {
  readonly enabled?: boolean;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly tenantAccess?: Record<string, unknown>;
}

/** Tenant access contract returned by the read operations. */
export interface AccessInformationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AccessInformationProperties;
}

/** Page of tenant access contracts returned by the list operation. */
export interface AccessInformationCollection {
  readonly value?: readonly AccessInformationContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Tenant access contract including the secret keys. */
export interface AccessInformationSecretsContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AccessInformationProperties;
}

/** Body accepted by the create (PUT) operation. */
export interface AccessInformationCreateParameters {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AccessInformationProperties;
}

/** Body accepted by the update (PATCH) operation. */
export interface AccessInformationUpdateParameters {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AccessInformationProperties;
}

/** Body accepted by the deploy and validate configuration operations. */
export interface DeployConfigurationParameters {
  readonly branch: string;
  readonly force?: boolean;
}

/** Body accepted by the save configuration operation. */
export interface SaveConfigurationParameter {
  readonly branch: string;
  readonly force?: boolean;
}

/** One logged step of a long-running tenant configuration operation. */
export interface OperationLogItem {
  readonly timestamp?: string;
  readonly step?: string;
  readonly message?: string;
}

/** Result of a tenant configuration operation. */
export interface OperationResultContract {
  readonly id?: string;
  readonly status?: string;
  readonly actionLog?: readonly OperationLogItem[];
  readonly error?: { readonly code?: string; readonly message?: string };
  readonly started?: string;
  readonly updated?: string;
  readonly resultInfo?: string;
}

/** Sync state between the configuration database and the Git repository. */
export interface TenantConfigurationSyncStateContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly branch?: string;
    readonly commitId?: string;
    readonly isExport?: boolean;
    readonly isSynced?: boolean;
    readonly syncDate?: string;
    readonly configurationChangeDate?: string;
  };
}

/** Entity tag returned by the HEAD operation. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure management API version (default `2023-09-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
}

/** Low-level request description accepted by {@link OrchidClient.request}. */
export interface RequestSpec extends RequestOptions {
  readonly pathParams?: Record<string, PathValue>;
}

/** Data plus response metadata returned by the low-level request helper. */
export interface ApiResponse<T> {
  readonly data: T;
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
const DEFAULT_API_VERSION = "2023-09-01-preview";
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

function encodeSegment(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Fill `{name}` placeholders of an OpenAPI path template. */
export function expandPath(template: string, params: Record<string, PathValue>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(name, value);
  });
}

/**
 * Typed client for the Azure API Management tenant resource.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.tenantAccessListByService({ subscriptionId, resourceGroupName, serviceName });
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one operation with full control over params, query, headers and body. */
  async request<T>(method: string, pathTemplate: string, spec: RequestSpec = {}): Promise<ApiResponse<T>> {
    const path = expandPath(pathTemplate, spec.pathParams ?? {});
    const query: Record<string, QueryValue> = {
      "api-version": this.apiVersion,
      ...(spec.query ?? {}),
    };
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { data: parsed as T, etag };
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
        spec.signal?.removeEventListener("abort", forwardAbort);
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

  /** `GET /tenant` — list tenant access infos for Git and Management endpoints. */
  async tenantAccessListByService(
    scope: ServiceScope,
    options: RequestOptions & { readonly filter?: string } = {}
  ): Promise<AccessInformationCollection> {
    const { filter, ...rest } = options;
    return (
      await this.request<AccessInformationCollection>("GET", TENANT_PATH, {
        ...rest,
        pathParams: { ...scope },
        query: { ...(rest.query ?? {}), $filter: filter },
      })
    ).data;
  }

  /** `HEAD /tenant/{accessName}` — tenant access metadata (entity tag). */
  async tenantAccessGetEntityTag(scope: AccessScope, options: RequestOptions = {}): Promise<EntityTagResult> {
    const response = await this.request<undefined>("HEAD", ACCESS_PATH, {
      ...options,
      pathParams: { ...scope },
    });
    return { etag: response.etag };
  }

  /** `GET /tenant/{accessName}` — tenant access information without secrets. */
  async tenantAccessGet(scope: AccessScope, options: RequestOptions = {}): Promise<AccessInformationContract> {
    return (
      await this.request<AccessInformationContract>("GET", ACCESS_PATH, {
        ...options,
        pathParams: { ...scope },
      })
    ).data;
  }

  /** `PUT /tenant/{accessName}` — create or replace tenant access information. */
  async tenantAccessCreate(
    scope: AccessScope,
    body: AccessInformationCreateParameters,
    options: RequestOptions & { readonly ifMatch?: string } = {}
  ): Promise<AccessInformationContract> {
    const { ifMatch, ...rest } = options;
    const headers: Record<string, string> = { ...(rest.headers ?? {}) };
    if (ifMatch !== undefined) {
      headers["If-Match"] = ifMatch;
    }
    return (
      await this.request<AccessInformationContract>("PUT", ACCESS_PATH, {
        ...rest,
        headers,
        body,
        pathParams: { ...scope },
      })
    ).data;
  }

  /** `PATCH /tenant/{accessName}` — update tenant access information. */
  async tenantAccessUpdate(
    scope: AccessScope,
    body: AccessInformationUpdateParameters,
    options: RequestOptions & { readonly ifMatch?: string } = {}
  ): Promise<AccessInformationContract> {
    const { ifMatch, ...rest } = options;
    const headers: Record<string, string> = { ...(rest.headers ?? {}) };
    if (ifMatch !== undefined) {
      headers["If-Match"] = ifMatch;
    }
    return (
      await this.request<AccessInformationContract>("PATCH", ACCESS_PATH, {
        ...rest,
        headers,
        body,
        pathParams: { ...scope },
      })
    ).data;
  }

  /** `POST /tenant/{accessName}/regeneratePrimaryKey` — regenerate the primary access key. */
  async tenantAccessRegeneratePrimaryKey(scope: AccessScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("POST", `${ACCESS_PATH}/regeneratePrimaryKey`, {
      ...options,
      pathParams: { ...scope },
    });
  }

  /** `POST /tenant/{accessName}/regenerateSecondaryKey` — regenerate the secondary access key. */
  async tenantAccessRegenerateSecondaryKey(scope: AccessScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("POST", `${ACCESS_PATH}/regenerateSecondaryKey`, {
      ...options,
      pathParams: { ...scope },
    });
  }

  /** `POST /tenant/{accessName}/listSecrets` — tenant access information including secrets. */
  async tenantAccessListSecrets(
    scope: AccessScope,
    options: RequestOptions = {}
  ): Promise<AccessInformationSecretsContract> {
    return (
      await this.request<AccessInformationSecretsContract>("POST", `${ACCESS_PATH}/listSecrets`, {
        ...options,
        pathParams: { ...scope },
      })
    ).data;
  }

  /** `POST /tenant/{accessName}/git/regeneratePrimaryKey` — regenerate the primary Git access key. */
  async tenantAccessGitRegeneratePrimaryKey(scope: AccessScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("POST", `${ACCESS_PATH}/git/regeneratePrimaryKey`, {
      ...options,
      pathParams: { ...scope },
    });
  }

  /** `POST /tenant/{accessName}/git/regenerateSecondaryKey` — regenerate the secondary Git access key. */
  async tenantAccessGitRegenerateSecondaryKey(scope: AccessScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("POST", `${ACCESS_PATH}/git/regenerateSecondaryKey`, {
      ...options,
      pathParams: { ...scope },
    });
  }

  /** `POST /tenant/{configurationName}/deploy` — apply Git branch changes to the configuration database. */
  async tenantConfigurationDeploy(
    scope: ConfigurationScope,
    body: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return (
      await this.request<OperationResultContract>("POST", `${CONFIG_PATH}/deploy`, {
        ...options,
        body,
        pathParams: { ...scope },
      })
    ).data;
  }

  /** `POST /tenant/{configurationName}/save` — commit the configuration snapshot to a Git branch. */
  async tenantConfigurationSave(
    scope: ConfigurationScope,
    body: SaveConfigurationParameter,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return (
      await this.request<OperationResultContract>("POST", `${CONFIG_PATH}/save`, {
        ...options,
        body,
        pathParams: { ...scope },
      })
    ).data;
  }

  /** `POST /tenant/{configurationName}/validate` — validate the changes in a Git branch. */
  async tenantConfigurationValidate(
    scope: ConfigurationScope,
    body: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    return (
      await this.request<OperationResultContract>("POST", `${CONFIG_PATH}/validate`, {
        ...options,
        body,
        pathParams: { ...scope },
      })
    ).data;
  }

  /** `GET /tenant/{configurationName}/syncState` — status of the last configuration/Git synchronization. */
  async tenantConfigurationGetSyncState(
    scope: ConfigurationScope,
    options: RequestOptions = {}
  ): Promise<TenantConfigurationSyncStateContract> {
    return (
      await this.request<TenantConfigurationSyncStateContract>("GET", `${CONFIG_PATH}/syncState`, {
        ...options,
        pathParams: { ...scope },
      })
    ).data;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
