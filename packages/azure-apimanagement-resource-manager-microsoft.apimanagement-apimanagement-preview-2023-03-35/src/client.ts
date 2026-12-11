/**
 * Zero-dependency TypeScript SDK for the Azure API Management tenant access API
 * (`Microsoft.ApiManagement` 2023-03-01-preview).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every `(METHOD, path)` pair of the OpenAPI document is implemented and
 * declared in {@link SDK_ENDPOINTS}.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Access information contract returned by the tenant access endpoints. */
export interface AccessInformationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AccessInformationProperties;
}

/** Mutable properties of a tenant access entry. */
export interface AccessInformationProperties {
  readonly tenantAccessId?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly enabled?: boolean;
}

/** Access information including the secret keys. */
export interface AccessInformationSecretsContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AccessInformationProperties;
}

/** Paged collection of access information entries. */
export interface AccessInformationCollection {
  readonly value?: AccessInformationContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Parameters supplied to create or update the tenant access information. */
export interface AccessInformationCreateParameters {
  readonly properties?: {
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly enabled?: boolean;
  };
}

/** Parameters supplied to patch the tenant access information. */
export interface AccessInformationUpdateParameters {
  readonly properties?: {
    readonly enabled?: boolean;
  };
}

/** Parameters supplied to the deploy/validate tenant configuration calls. */
export interface DeployConfigurationParameters {
  readonly branch: string;
  readonly force?: boolean;
}

/** Parameters supplied to save the tenant configuration. */
export interface SaveConfigurationParameter {
  readonly branch: string;
  readonly force?: boolean;
}

/** Long-running operation result contract. */
export interface OperationResultContract {
  readonly id?: string;
  readonly status?: string;
  readonly started?: string;
  readonly updated?: string;
  readonly resultInfo?: {
    readonly message?: string;
    readonly error?: {
      readonly code?: string;
      readonly message?: string;
      readonly details?: string;
    };
    readonly details?: string;
  };
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly details?: string;
  };
}

/** Status of the most recent configuration database to Git synchronization. */
export interface TenantConfigurationSyncStateContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly branch?: string;
    readonly commitId?: string;
    readonly isExport?: boolean;
    readonly isSynced?: boolean;
    readonly isGitEnabled?: boolean;
    readonly syncDate?: string;
    readonly configurationChangeDate?: string;
    readonly latestCommitId?: string;
    readonly lastCommitId?: string;
  };
}

/** Error payload returned by the management API. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly details?: ReadonlyArray<{ readonly code?: string; readonly message?: string }>;
  };
}

/** The identifiers that address a tenant access resource. */
export interface TenantResourcePath {
  /** Subscription identifier. */
  subscriptionId: string;
  /** Resource group name. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

/** Options accepted by {@link TenantAccessClient}. */
export interface TenantAccessClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Api version query value, defaults to `2023-03-01-preview`. */
  apiVersion?: string;
  /** Static bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 100. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TENANT_PREFIX = `${SERVICE_PREFIX}/tenant`;
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-03-01-preview";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Azure API Management tenant access API. */
export class TenantAccessClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: TenantAccessClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: Record<string, string | number | boolean | undefined> = {
      "api-version": this.apiVersion,
      ...opts.query,
    };
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Path parameters shared by every tenant resource operation. */
  private serviceParams(path: TenantResourcePath): Record<string, string> {
    return {
      subscriptionId: path.subscriptionId,
      resourceGroupName: path.resourceGroupName,
      serviceName: path.serviceName,
    };
  }

  // ---- tenant access ------------------------------------------------------

  /** `GET .../tenant` - Lists tenant access entries (Git and Management). */
  listTenantAccess(path: TenantResourcePath, filter?: string): Promise<AccessInformationCollection> {
    return this.request<AccessInformationCollection>("GET", TENANT_PREFIX, {
      pathParams: this.serviceParams(path),
      query: { $filter: filter },
    });
  }

  /** `HEAD .../tenant/{accessName}` - Retrieves the tenant access entity tag. */
  async getTenantAccessEntityTag(path: TenantResourcePath, accessName: string): Promise<Headers> {
    const url = buildUrl(
      this.baseUrl,
      `${TENANT_PREFIX}/{accessName}`,
      { ...this.serviceParams(path), accessName },
      { "api-version": this.apiVersion }
    );
    const headers = new Headers();
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    const response = await this.fetchFn(url, { method: "HEAD", headers });
    if (!response.ok) {
      throw new ApiManagementError(`HTTP ${response.status} for HEAD ${url}`, response.status, undefined);
    }
    return response.headers;
  }

  /** `GET .../tenant/{accessName}` - Gets tenant access details without secrets. */
  getTenantAccess(path: TenantResourcePath, accessName: string): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>("GET", `${TENANT_PREFIX}/{accessName}`, {
      pathParams: { ...this.serviceParams(path), accessName },
    });
  }

  /** `PUT .../tenant/{accessName}` - Creates or replaces tenant access information. */
  createTenantAccess(
    path: TenantResourcePath,
    accessName: string,
    body: AccessInformationCreateParameters,
    ifMatch: string
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>("PUT", `${TENANT_PREFIX}/{accessName}`, {
      pathParams: { ...this.serviceParams(path), accessName },
      headers: { "If-Match": ifMatch },
      body,
    });
  }

  /** `PATCH .../tenant/{accessName}` - Updates tenant access information. */
  updateTenantAccess(
    path: TenantResourcePath,
    accessName: string,
    body: AccessInformationUpdateParameters,
    ifMatch: string
  ): Promise<AccessInformationContract> {
    return this.request<AccessInformationContract>("PATCH", `${TENANT_PREFIX}/{accessName}`, {
      pathParams: { ...this.serviceParams(path), accessName },
      headers: { "If-Match": ifMatch },
      body,
    });
  }

  /** `POST .../tenant/{accessName}/regeneratePrimaryKey` - Regenerates the primary key. */
  async regeneratePrimaryKey(path: TenantResourcePath, accessName: string): Promise<void> {
    await this.request<void>("POST", `${TENANT_PREFIX}/{accessName}/regeneratePrimaryKey`, {
      pathParams: { ...this.serviceParams(path), accessName },
    });
  }

  /** `POST .../tenant/{accessName}/regenerateSecondaryKey` - Regenerates the secondary key. */
  async regenerateSecondaryKey(path: TenantResourcePath, accessName: string): Promise<void> {
    await this.request<void>("POST", `${TENANT_PREFIX}/{accessName}/regenerateSecondaryKey`, {
      pathParams: { ...this.serviceParams(path), accessName },
    });
  }

  /** `POST .../tenant/{accessName}/listSecrets` - Returns tenant access secrets. */
  listTenantAccessSecrets(path: TenantResourcePath, accessName: string): Promise<AccessInformationSecretsContract> {
    return this.request<AccessInformationSecretsContract>(
      "POST",
      `${TENANT_PREFIX}/{accessName}/listSecrets`,
      { pathParams: { ...this.serviceParams(path), accessName } }
    );
  }

  /** `POST .../tenant/{accessName}/git/regeneratePrimaryKey` - Regenerates the Git primary key. */
  async regenerateGitPrimaryKey(path: TenantResourcePath, accessName: string): Promise<void> {
    await this.request<void>("POST", `${TENANT_PREFIX}/{accessName}/git/regeneratePrimaryKey`, {
      pathParams: { ...this.serviceParams(path), accessName },
    });
  }

  /** `POST .../tenant/{accessName}/git/regenerateSecondaryKey` - Regenerates the Git secondary key. */
  async regenerateGitSecondaryKey(path: TenantResourcePath, accessName: string): Promise<void> {
    await this.request<void>("POST", `${TENANT_PREFIX}/{accessName}/git/regenerateSecondaryKey`, {
      pathParams: { ...this.serviceParams(path), accessName },
    });
  }

  // ---- tenant configuration ----------------------------------------------

  /** `POST .../tenant/{configurationName}/deploy` - Applies a Git branch to the database. */
  deployTenantConfiguration(
    path: TenantResourcePath,
    configurationName: string,
    body: DeployConfigurationParameters
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${TENANT_PREFIX}/{configurationName}/deploy`,
      { pathParams: { ...this.serviceParams(path), configurationName }, body }
    );
  }

  /** `POST .../tenant/{configurationName}/save` - Commits the current configuration snapshot. */
  saveTenantConfiguration(
    path: TenantResourcePath,
    configurationName: string,
    body: SaveConfigurationParameter
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${TENANT_PREFIX}/{configurationName}/save`,
      { pathParams: { ...this.serviceParams(path), configurationName }, body }
    );
  }

  /** `POST .../tenant/{configurationName}/validate` - Validates a Git branch. */
  validateTenantConfiguration(
    path: TenantResourcePath,
    configurationName: string,
    body: DeployConfigurationParameters
  ): Promise<OperationResultContract> {
    return this.request<OperationResultContract>(
      "POST",
      `${TENANT_PREFIX}/{configurationName}/validate`,
      { pathParams: { ...this.serviceParams(path), configurationName }, body }
    );
  }

  /** `GET .../tenant/{configurationName}/syncState` - Gets the last sync status. */
  getTenantConfigurationSyncState(
    path: TenantResourcePath,
    configurationName: string
  ): Promise<TenantConfigurationSyncStateContract> {
    return this.request<TenantConfigurationSyncStateContract>(
      "GET",
      `${TENANT_PREFIX}/{configurationName}/syncState`,
      { pathParams: { ...this.serviceParams(path), configurationName } }
    );
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: TENANT_PREFIX, operationId: "TenantAccess_ListByService" },
  { method: "HEAD", path: `${TENANT_PREFIX}/{accessName}`, operationId: "TenantAccess_GetEntityTag" },
  { method: "GET", path: `${TENANT_PREFIX}/{accessName}`, operationId: "TenantAccess_Get" },
  { method: "PUT", path: `${TENANT_PREFIX}/{accessName}`, operationId: "TenantAccess_Create" },
  { method: "PATCH", path: `${TENANT_PREFIX}/{accessName}`, operationId: "TenantAccess_Update" },
  {
    method: "POST",
    path: `${TENANT_PREFIX}/{accessName}/regeneratePrimaryKey`,
    operationId: "TenantAccess_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: `${TENANT_PREFIX}/{accessName}/regenerateSecondaryKey`,
    operationId: "TenantAccess_RegenerateSecondaryKey",
  },
  { method: "POST", path: `${TENANT_PREFIX}/{accessName}/listSecrets`, operationId: "TenantAccess_ListSecrets" },
  {
    method: "POST",
    path: `${TENANT_PREFIX}/{accessName}/git/regeneratePrimaryKey`,
    operationId: "TenantAccessGit_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: `${TENANT_PREFIX}/{accessName}/git/regenerateSecondaryKey`,
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
  },
  { method: "POST", path: `${TENANT_PREFIX}/{configurationName}/deploy`, operationId: "TenantConfiguration_Deploy" },
  { method: "POST", path: `${TENANT_PREFIX}/{configurationName}/save`, operationId: "TenantConfiguration_Save" },
  {
    method: "POST",
    path: `${TENANT_PREFIX}/{configurationName}/validate`,
    operationId: "TenantConfiguration_Validate",
  },
  {
    method: "GET",
    path: `${TENANT_PREFIX}/{configurationName}/syncState`,
    operationId: "TenantConfiguration_GetSyncState",
  },
];
