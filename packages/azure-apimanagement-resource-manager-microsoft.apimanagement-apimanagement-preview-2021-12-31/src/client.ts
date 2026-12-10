/**
 * Zero-dependency TypeScript SDK for the Azure API Management tenant entity
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-31`).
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
const TENANT_BASE = `${SERVICE_BASE}/tenant`;
const ACCESS_BASE = `${TENANT_BASE}/{accessName}`;
const CONFIG_BASE = `${TENANT_BASE}/{configurationName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TENANT_BASE, operationId: "TenantAccess_ListByService" },
  { method: "HEAD", path: ACCESS_BASE, operationId: "TenantAccess_GetEntityTag" },
  { method: "GET", path: ACCESS_BASE, operationId: "TenantAccess_Get" },
  { method: "PUT", path: ACCESS_BASE, operationId: "TenantAccess_Create" },
  { method: "PATCH", path: ACCESS_BASE, operationId: "TenantAccess_Update" },
  { method: "POST", path: `${ACCESS_BASE}/regeneratePrimaryKey`, operationId: "TenantAccess_RegeneratePrimaryKey" },
  { method: "POST", path: `${ACCESS_BASE}/regenerateSecondaryKey`, operationId: "TenantAccess_RegenerateSecondaryKey" },
  { method: "POST", path: `${ACCESS_BASE}/listSecrets`, operationId: "TenantAccess_ListSecrets" },
  { method: "POST", path: `${ACCESS_BASE}/git/regeneratePrimaryKey`, operationId: "TenantAccessGit_RegeneratePrimaryKey" },
  {
    method: "POST",
    path: `${ACCESS_BASE}/git/regenerateSecondaryKey`,
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
  },
  { method: "POST", path: `${CONFIG_BASE}/deploy`, operationId: "TenantConfiguration_Deploy" },
  { method: "POST", path: `${CONFIG_BASE}/save`, operationId: "TenantConfiguration_Save" },
  { method: "POST", path: `${CONFIG_BASE}/validate`, operationId: "TenantConfiguration_Validate" },
  { method: "GET", path: `${CONFIG_BASE}/syncState`, operationId: "TenantConfiguration_GetSyncState" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated tenant routes. */
export type PathValue = string | number | boolean;

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters identifying one tenant access entity. */
export interface AccessParams extends ServiceParams {
  accessName: string;
}

/** Parameters identifying one tenant configuration entity. */
export interface ConfigParams extends ServiceParams {
  configurationName: string;
}

/** Tenant access information without secrets. */
export interface AccessInformationContract {
  readonly enabled?: boolean;
  readonly id?: string;
  readonly name?: string;
  readonly primaryKey?: string;
  readonly principalId?: string;
  readonly secondaryKey?: string;
  readonly type?: string;
}

/** Tenant access information including secrets. */
export interface AccessInformationSecretsContract {
  readonly enabled?: boolean;
  readonly id?: string;
  readonly primaryKey?: string;
  readonly principalId?: string;
  readonly secondaryKey?: string;
}

/** Paged collection of tenant access entities. */
export interface AccessInformationCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly AccessInformationContract[];
}

/** Parameters supplied when creating tenant access information. */
export interface AccessInformationCreateParameters {
  readonly enabled?: boolean;
  readonly primaryKey?: string;
  readonly principalKey?: string;
  readonly principalId?: string;
  readonly secondaryKey?: string;
}

/** Parameters supplied when updating tenant access information. */
export interface AccessInformationUpdateParameters {
  readonly enabled?: boolean;
}

/** Parameters supplied to deploy configuration changes. */
export interface DeployConfigurationParameters {
  readonly branch: string;
  readonly force?: boolean;
}

/** Parameters supplied to save the configuration snapshot. */
export interface SaveConfigurationParameter {
  readonly branch: string;
  readonly force?: boolean;
}

/** Long-running operation status details. */
export interface OperationResultLogItemContract {
  readonly action?: string;
  readonly objectKey?: string;
  readonly objectType?: string;
}

/** Result of a tenant configuration long-running operation. */
export interface OperationResultContract {
  readonly actionLog?: readonly OperationResultLogItemContract[];
  readonly error?: { readonly code?: string; readonly message?: string };
  readonly id?: string;
  readonly resultInfo?: string;
  readonly started?: string;
  readonly status?: string;
  readonly updated?: string;
}

/** Status of the most recent configuration/database synchronization. */
export interface TenantConfigurationSyncStateContract {
  readonly branch?: string;
  readonly commitId?: string;
  readonly configurationChangeDate?: string;
  readonly isExport?: boolean;
  readonly isGitEnabled?: boolean;
  readonly isSynced?: boolean;
  readonly lastOperationId?: string;
  readonly syncDate?: string;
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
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
  signal?: AbortSignal;
  apiVersion?: string;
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

interface ResponseMeta {
  readonly status: number;
  readonly etag: string | undefined;
  readonly data: unknown;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure API Management tenant entity.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const access = await client.tenantAccessGet({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 *   accessName: "access",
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

  /** `GET .../tenant` — lists tenant access information for Git and Management endpoints. */
  async tenantAccessListByService(
    params: ServiceParams & { filter?: string },
    options: RequestOptions = {}
  ): Promise<AccessInformationCollection> {
    const meta = await this.send("GET", TENANT_BASE, servicePathParams(params), { $filter: params.filter }, undefined, options);
    return meta.data as AccessInformationCollection;
  }

  /** `HEAD .../tenant/{accessName}` — returns the current entity tag of the access entity. */
  async tenantAccessGetEntityTag(params: AccessParams, options: RequestOptions = {}): Promise<string | undefined> {
    const meta = await this.send("HEAD", ACCESS_BASE, accessPathParams(params), {}, undefined, options);
    return meta.etag;
  }

  /** `GET .../tenant/{accessName}` — tenant access information details without secrets. */
  async tenantAccessGet(params: AccessParams, options: RequestOptions = {}): Promise<AccessInformationContract> {
    const meta = await this.send("GET", ACCESS_BASE, accessPathParams(params), {}, undefined, options);
    return meta.data as AccessInformationContract;
  }

  /** `PUT .../tenant/{accessName}` — creates or updates tenant access information. */
  async tenantAccessCreate(
    params: AccessParams & { ifMatch: string; body: AccessInformationCreateParameters },
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    const meta = await this.send(
      "PUT",
      ACCESS_BASE,
      accessPathParams(params),
      {},
      params.body,
      options,
      params.ifMatch
    );
    return meta.data as AccessInformationContract;
  }

  /** `PATCH .../tenant/{accessName}` — updates tenant access information. */
  async tenantAccessUpdate(
    params: AccessParams & { ifMatch: string; body: AccessInformationUpdateParameters },
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    const meta = await this.send(
      "PATCH",
      ACCESS_BASE,
      accessPathParams(params),
      {},
      params.body,
      options,
      params.ifMatch
    );
    return meta.data as AccessInformationContract;
  }

  /** `POST .../tenant/{accessName}/regeneratePrimaryKey` — regenerates the primary access key. */
  async tenantAccessRegeneratePrimaryKey(params: AccessParams, options: RequestOptions = {}): Promise<void> {
    await this.send("POST", `${ACCESS_BASE}/regeneratePrimaryKey`, accessPathParams(params), {}, undefined, options);
  }

  /** `POST .../tenant/{accessName}/regenerateSecondaryKey` — regenerates the secondary access key. */
  async tenantAccessRegenerateSecondaryKey(params: AccessParams, options: RequestOptions = {}): Promise<void> {
    await this.send("POST", `${ACCESS_BASE}/regenerateSecondaryKey`, accessPathParams(params), {}, undefined, options);
  }

  /** `POST .../tenant/{accessName}/listSecrets` — tenant access information details including secrets. */
  async tenantAccessListSecrets(
    params: AccessParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationSecretsContract> {
    const meta = await this.send("POST", `${ACCESS_BASE}/listSecrets`, accessPathParams(params), {}, undefined, options);
    return meta.data as AccessInformationSecretsContract;
  }

  /** `POST .../tenant/{accessName}/git/regeneratePrimaryKey` — regenerates the Git primary access key. */
  async tenantAccessGitRegeneratePrimaryKey(params: AccessParams, options: RequestOptions = {}): Promise<void> {
    await this.send(
      "POST",
      `${ACCESS_BASE}/git/regeneratePrimaryKey`,
      accessPathParams(params),
      {},
      undefined,
      options
    );
  }

  /** `POST .../tenant/{accessName}/git/regenerateSecondaryKey` — regenerates the Git secondary access key. */
  async tenantAccessGitRegenerateSecondaryKey(params: AccessParams, options: RequestOptions = {}): Promise<void> {
    await this.send(
      "POST",
      `${ACCESS_BASE}/git/regenerateSecondaryKey`,
      accessPathParams(params),
      {},
      undefined,
      options
    );
  }

  /** `POST .../tenant/{configurationName}/deploy` — applies Git branch changes to the configuration database. */
  async tenantConfigurationDeploy(
    params: ConfigParams & { body: DeployConfigurationParameters },
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    const meta = await this.send(
      "POST",
      `${CONFIG_BASE}/deploy`,
      configPathParams(params),
      {},
      params.body,
      options
    );
    return meta.data as OperationResultContract;
  }

  /** `POST .../tenant/{configurationName}/save` — commits the current configuration snapshot. */
  async tenantConfigurationSave(
    params: ConfigParams & { body: SaveConfigurationParameter },
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    const meta = await this.send("POST", `${CONFIG_BASE}/save`, configPathParams(params), {}, params.body, options);
    return meta.data as OperationResultContract;
  }

  /** `POST .../tenant/{configurationName}/validate` — validates the changes in the specified Git branch. */
  async tenantConfigurationValidate(
    params: ConfigParams & { body: DeployConfigurationParameters },
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    const meta = await this.send(
      "POST",
      `${CONFIG_BASE}/validate`,
      configPathParams(params),
      {},
      params.body,
      options
    );
    return meta.data as OperationResultContract;
  }

  /** `GET .../tenant/{configurationName}/syncState` — most recent database/Git synchronization status. */
  async tenantConfigurationGetSyncState(
    params: ConfigParams,
    options: RequestOptions = {}
  ): Promise<TenantConfigurationSyncStateContract> {
    const meta = await this.send("GET", `${CONFIG_BASE}/syncState`, configPathParams(params), {}, undefined, options);
    return meta.data as TenantConfigurationSyncStateContract;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    ifMatch?: string
  ): Promise<ResponseMeta> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag") ?? undefined, data: parsed };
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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function accessPathParams(params: AccessParams): Record<string, PathValue> {
  return { ...servicePathParams(params), accessName: params.accessName };
}

function configPathParams(params: ConfigParams): Record<string, PathValue> {
  return { ...servicePathParams(params), configurationName: params.configurationName };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
