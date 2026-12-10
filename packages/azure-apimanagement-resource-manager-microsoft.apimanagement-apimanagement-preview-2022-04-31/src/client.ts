/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager API (`2022-04-01-preview`) generated from
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-31.json`.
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
const TENANT = `${SERVICE_ROOT}/tenant`;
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
  { method: "POST", path: `${ACCESS}/git/regenerateSecondaryKey`, operationId: "TenantAccessGit_RegenerateSecondaryKey" },
  { method: "POST", path: `${CONFIGURATION}/deploy`, operationId: "TenantConfiguration_Deploy" },
  { method: "POST", path: `${CONFIGURATION}/save`, operationId: "TenantConfiguration_Save" },
  { method: "POST", path: `${CONFIGURATION}/validate`, operationId: "TenantConfiguration_Validate" },
  { method: "GET", path: `${CONFIGURATION}/syncState`, operationId: "TenantConfiguration_GetSyncState" },
];

/** Default API version taken from the OpenAPI document. */
export const API_VERSION = "2022-04-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Identifies the API Management service instance. */
export interface ScopeParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Scope plus the tenant access entity name. */
export interface AccessParams extends ScopeParams {
  readonly accessName: string;
}

/** Scope plus the tenant configuration entity name. */
export interface ConfigurationParams extends ScopeParams {
  readonly configurationName: string;
}

/** Tenant access information contract (secrets are omitted). */
export interface AccessInformationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly tenantAccessInformation?: {
      readonly gitAccessName?: string;
      readonly primaryKey?: string;
      readonly secondaryKey?: string;
      readonly enabled?: boolean;
    };
    readonly enabled?: boolean;
  };
}

/** Tenant access information including secrets. */
export interface AccessInformationSecretsContract extends AccessInformationContract {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly enabled?: boolean;
}

/** Paged collection of tenant access entities. */
export interface AccessInformationCollection {
  readonly value?: readonly AccessInformationContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Body accepted when creating tenant access information. */
export interface AccessInformationCreateParameters {
  readonly properties?: {
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly enabled?: boolean;
  };
}

/** Body accepted when updating tenant access information. */
export interface AccessInformationUpdateParameters {
  readonly properties?: {
    readonly enabled?: boolean;
  };
}

/** Parameters used to deploy or validate a tenant configuration. */
export interface DeployConfigurationParameters {
  readonly branch?: string;
  readonly force?: boolean;
}

/** Parameters used to save a tenant configuration. */
export interface SaveConfigurationParameter {
  readonly branch?: string;
  readonly force?: boolean;
}

/** Long running operation result contract. */
export interface OperationResultContract {
  readonly id?: string;
  readonly status?: string;
  readonly started?: string;
  readonly updated?: string;
  readonly resultInfo?: string;
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly details?: string;
  };
}

/** Tenant configuration git sync state contract. */
export interface TenantConfigurationSyncStateContract {
  readonly branch?: string;
  readonly commitId?: string;
  readonly isExport?: boolean;
  readonly isSynced?: boolean;
  readonly isGitEnabled?: boolean;
  readonly syncDate?: string;
  readonly configurationChangeDate?: string;
  readonly lastOperationId?: string;
}

/** Entity tag returned by `HEAD` requests. */
export interface EntityTag {
  readonly etag: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query value, defaults to `2022-04-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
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
  readonly ifMatch?: string;
  readonly apiVersion?: string;
}

/** Options accepted by the paged tenant access listing. */
export interface ListTenantAccessOptions extends RequestOptions {
  readonly filter?: string;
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

function fillPath(template: string, values: Record<string, string>): string {
  const filled = template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
  if (filled.includes("{") || filled.includes("}")) {
    throw new Error(`Unresolved path template: ${template}`);
  }
  return filled;
}

/**
 * Typed client for the Azure API Management resource manager API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const access = await client.listTenantAccess({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.bearerToken = options.bearerToken;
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

  /** `GET /tenant` — list tenant access information for Git and Management endpoints. */
  async listTenantAccess(
    params: ScopeParams,
    options: ListTenantAccessOptions = {}
  ): Promise<AccessInformationCollection> {
    const result = await this.send<AccessInformationCollection>(
      "GET",
      fillPath(TENANT, this.scope(params)),
      { "$filter": options.filter },
      undefined,
      options
    );
    return result.data;
  }

  /** `HEAD /tenant/{accessName}` — tenant access metadata entity tag. */
  async getTenantAccessEntityTag(params: AccessParams, options: RequestOptions = {}): Promise<EntityTag> {
    const result = await this.send<undefined>(
      "HEAD",
      fillPath(ACCESS, this.access(params)),
      {},
      undefined,
      options
    );
    return { etag: result.headers.get("ETag") ?? "" };
  }

  /** `GET /tenant/{accessName}` — tenant access details without secrets. */
  async getTenantAccess(
    params: AccessParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    const result = await this.send<AccessInformationContract>(
      "GET",
      fillPath(ACCESS, this.access(params)),
      {},
      undefined,
      options
    );
    return result.data;
  }

  /** `PUT /tenant/{accessName}` — create or replace tenant access information. */
  async createTenantAccess(
    params: AccessParams,
    body: AccessInformationCreateParameters,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    const result = await this.send<AccessInformationContract>(
      "PUT",
      fillPath(ACCESS, this.access(params)),
      {},
      body,
      options
    );
    return result.data;
  }

  /** `PATCH /tenant/{accessName}` — update tenant access information. */
  async updateTenantAccess(
    params: AccessParams,
    body: AccessInformationUpdateParameters,
    options: RequestOptions = {}
  ): Promise<AccessInformationContract> {
    const result = await this.send<AccessInformationContract>(
      "PATCH",
      fillPath(ACCESS, this.access(params)),
      {},
      body,
      options
    );
    return result.data;
  }

  /** `POST /tenant/{accessName}/regeneratePrimaryKey` — regenerate the primary access key. */
  async regenerateTenantAccessPrimaryKey(params: AccessParams, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "POST",
      fillPath(`${ACCESS}/regeneratePrimaryKey`, this.access(params)),
      {},
      undefined,
      options
    );
  }

  /** `POST /tenant/{accessName}/regenerateSecondaryKey` — regenerate the secondary access key. */
  async regenerateTenantAccessSecondaryKey(params: AccessParams, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "POST",
      fillPath(`${ACCESS}/regenerateSecondaryKey`, this.access(params)),
      {},
      undefined,
      options
    );
  }

  /** `POST /tenant/{accessName}/listSecrets` — tenant access information including secrets. */
  async listTenantAccessSecrets(
    params: AccessParams,
    options: RequestOptions = {}
  ): Promise<AccessInformationSecretsContract> {
    const result = await this.send<AccessInformationSecretsContract>(
      "POST",
      fillPath(`${ACCESS}/listSecrets`, this.access(params)),
      {},
      undefined,
      options
    );
    return result.data;
  }

  /** `POST /tenant/{accessName}/git/regeneratePrimaryKey` — regenerate the Git primary key. */
  async regenerateTenantAccessGitPrimaryKey(params: AccessParams, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "POST",
      fillPath(`${ACCESS}/git/regeneratePrimaryKey`, this.access(params)),
      {},
      undefined,
      options
    );
  }

  /** `POST /tenant/{accessName}/git/regenerateSecondaryKey` — regenerate the Git secondary key. */
  async regenerateTenantAccessGitSecondaryKey(
    params: AccessParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<undefined>(
      "POST",
      fillPath(`${ACCESS}/git/regenerateSecondaryKey`, this.access(params)),
      {},
      undefined,
      options
    );
  }

  /** `POST /tenant/{configurationName}/deploy` — apply Git branch changes to the configuration database. */
  async deployTenantConfiguration(
    params: ConfigurationParams,
    body: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    const result = await this.send<OperationResultContract>(
      "POST",
      fillPath(`${CONFIGURATION}/deploy`, this.configuration(params)),
      {},
      body,
      options
    );
    return result.data;
  }

  /** `POST /tenant/{configurationName}/save` — commit the current configuration snapshot. */
  async saveTenantConfiguration(
    params: ConfigurationParams,
    body: SaveConfigurationParameter,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    const result = await this.send<OperationResultContract>(
      "POST",
      fillPath(`${CONFIGURATION}/save`, this.configuration(params)),
      {},
      body,
      options
    );
    return result.data;
  }

  /** `POST /tenant/{configurationName}/validate` — validate Git branch changes. */
  async validateTenantConfiguration(
    params: ConfigurationParams,
    body: DeployConfigurationParameters,
    options: RequestOptions = {}
  ): Promise<OperationResultContract> {
    const result = await this.send<OperationResultContract>(
      "POST",
      fillPath(`${CONFIGURATION}/validate`, this.configuration(params)),
      {},
      body,
      options
    );
    return result.data;
  }

  /** `GET /tenant/{configurationName}/syncState` — last Git synchronization state. */
  async getTenantConfigurationSyncState(
    params: ConfigurationParams,
    options: RequestOptions = {}
  ): Promise<TenantConfigurationSyncStateContract> {
    const result = await this.send<TenantConfigurationSyncStateContract>(
      "GET",
      fillPath(`${CONFIGURATION}/syncState`, this.configuration(params)),
      {},
      undefined,
      options
    );
    return result.data;
  }

  private scope(params: ScopeParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private access(params: AccessParams): Record<string, string> {
    return { ...this.scope(params), accessName: params.accessName };
  }

  private configuration(params: ConfigurationParams): Record<string, string> {
    return { ...this.scope(params), configurationName: params.configurationName };
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<{ readonly data: T; readonly headers: Headers }> {
    const url = this.buildUrl(path, { ...query, "api-version": options.apiVersion ?? this.apiVersion });
    const hasBody = body !== undefined;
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: hasBody ? JSON.stringify(body) : undefined,
        });
        const text = await response.text();
        const parsed = method === "HEAD" ? undefined : parseBody(text, response.ok);

        if (response.ok) {
          return { data: parsed as T, headers: response.headers };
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
