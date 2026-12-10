/**
 * Zero-dependency TypeScript SDK for the Azure Data Management API
 * (`apisguru-apis-azure.com-azuredata-2017-03-01-preview-swagger`).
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
    path: "/providers/Microsoft.AzureData/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AzureData/sqlServerRegistrations",
    operationId: "SqlServerRegistrations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations",
    operationId: "SqlServerRegistrations_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}",
    operationId: "SqlServerRegistrations_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}",
    operationId: "SqlServerRegistrations_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}",
    operationId: "SqlServerRegistrations_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}",
    operationId: "SqlServerRegistrations_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}/sqlServers",
    operationId: "SqlServers_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}/sqlServers/{sqlServerName}",
    operationId: "SqlServers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}/sqlServers/{sqlServerName}",
    operationId: "SqlServers_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations/{sqlServerRegistrationName}/sqlServers/{sqlServerName}",
    operationId: "SqlServers_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Display metadata associated with an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** SQL REST API operation definition. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: "user" | "system";
  readonly properties?: Record<string, unknown>;
}

/** Result of the request to list operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** ARM proxy resource. */
export interface ProxyResource extends Resource {}

/** The SQL server registration properties. */
export interface SqlServerRegistrationProperties {
  readonly propertyBag?: string;
  readonly resourceGroup?: string;
  readonly subscriptionId?: string;
}

/** A SQL server registration. */
export interface SqlServerRegistration extends TrackedResource {
  readonly properties?: SqlServerRegistrationProperties;
}

/** Server registration list result. */
export interface SqlServerRegistrationListResult {
  readonly nextLink?: string;
  readonly value?: readonly SqlServerRegistration[];
}

/** An update to a SQL Server Registration. */
export interface SqlServerRegistrationUpdate {
  readonly tags?: Record<string, string>;
}

/** The SQL server properties. */
export interface SqlServerProperties {
  readonly cores?: number;
  readonly edition?: string;
  readonly propertyBag?: string;
  readonly registrationID?: string;
  readonly version?: string;
}

/** A SQL server. */
export interface SqlServer extends ProxyResource {
  readonly properties?: SqlServerProperties;
}

/** A list of SQL servers. */
export interface SqlServerListResult {
  readonly nextLink?: string;
  readonly value?: readonly SqlServer[];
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

/** Parameters identifying one SQL server registration. */
export interface RegistrationParams {
  readonly resourceGroupName: string;
  readonly sqlServerRegistrationName: string;
}

/** Parameters identifying one SQL server inside a registration. */
export interface SqlServerParams extends RegistrationParams {
  readonly sqlServerName: string;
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
const DEFAULT_API_VERSION = "2017-03-01-preview";
const REGISTRATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AzureData/sqlServerRegistrations";
const REGISTRATION_PATH = `${REGISTRATIONS_PATH}/{sqlServerRegistrationName}`;
const SQL_SERVER_PATH = `${REGISTRATION_PATH}/sqlServers/{sqlServerName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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
 * Typed client for the Azure Data Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const registrations = await client.listRegistrations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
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

  /** `GET /providers/Microsoft.AzureData/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.AzureData/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET .../sqlServerRegistrations` — registrations in a subscription. */
  async listRegistrations(options: RequestOptions = {}): Promise<SqlServerRegistrationListResult> {
    return this.request<SqlServerRegistrationListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AzureData/sqlServerRegistrations",
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../sqlServerRegistrations` — registrations in a resource group. */
  async listRegistrationsByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<SqlServerRegistrationListResult> {
    return this.request<SqlServerRegistrationListResult>("GET", REGISTRATIONS_PATH, { resourceGroupName }, undefined, options);
  }

  /** `GET .../sqlServerRegistrations/{name}` — one SQL Server registration. */
  async getRegistration(
    params: RegistrationParams,
    options: RequestOptions = {}
  ): Promise<SqlServerRegistration> {
    return this.request<SqlServerRegistration>("GET", REGISTRATION_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../sqlServerRegistrations/{name}` — create or update a registration. */
  async createOrUpdateRegistration(
    params: RegistrationParams,
    body: SqlServerRegistration,
    options: RequestOptions = {}
  ): Promise<SqlServerRegistration> {
    return this.request<SqlServerRegistration>("PUT", REGISTRATION_PATH, { ...params }, body, options);
  }

  /** `PATCH .../sqlServerRegistrations/{name}` — update registration tags. */
  async updateRegistration(
    params: RegistrationParams,
    body: SqlServerRegistrationUpdate,
    options: RequestOptions = {}
  ): Promise<SqlServerRegistration> {
    return this.request<SqlServerRegistration>("PATCH", REGISTRATION_PATH, { ...params }, body, options);
  }

  /** `DELETE .../sqlServerRegistrations/{name}` — delete a registration. */
  async deleteRegistration(params: RegistrationParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", REGISTRATION_PATH, { ...params }, undefined, options);
  }

  /** `GET .../sqlServerRegistrations/{name}/sqlServers` — SQL servers in a registration. */
  async listSqlServers(
    params: RegistrationParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<SqlServerListResult> {
    return this.request<SqlServerListResult>(
      "GET",
      `${REGISTRATION_PATH}/sqlServers`,
      { resourceGroupName: params.resourceGroupName, sqlServerRegistrationName: params.sqlServerRegistrationName },
      undefined,
      options,
      { $expand: params.expand }
    );
  }

  /** `GET .../sqlServers/{sqlServerName}` — one SQL server. */
  async getSqlServer(
    params: SqlServerParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<SqlServer> {
    return this.request<SqlServer>(
      "GET",
      SQL_SERVER_PATH,
      { ...params },
      undefined,
      options,
      { $expand: params.expand }
    );
  }

  /** `PUT .../sqlServers/{sqlServerName}` — create or update a SQL server. */
  async createOrUpdateSqlServer(
    params: SqlServerParams,
    body: SqlServer,
    options: RequestOptions = {}
  ): Promise<SqlServer> {
    return this.request<SqlServer>("PUT", SQL_SERVER_PATH, { ...params }, body, options);
  }

  /** `DELETE .../sqlServers/{sqlServerName}` — delete a SQL server. */
  async deleteSqlServer(params: SqlServerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", SQL_SERVER_PATH, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...extraQuery,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
