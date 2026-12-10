/**
 * Zero-dependency TypeScript SDK for the Azure Analysis Services Web API
 * (`apisguru-apis-azure.com-analysisservices-2016-05-16-swagger`).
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
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/checkNameAvailability",
    operationId: "Servers_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/operationresults/{operationId}",
    operationId: "Servers_ListOperationResults",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/operationstatuses/{operationId}",
    operationId: "Servers_ListOperationStatuses",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/servers",
    operationId: "Servers_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/skus",
    operationId: "Servers_ListSkusForNew",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers",
    operationId: "Servers_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
    operationId: "Servers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
    operationId: "Servers_GetDetails",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
    operationId: "Servers_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
    operationId: "Servers_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/resume",
    operationId: "Servers_Resume",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/skus",
    operationId: "Servers_ListSkusForExisting",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/suspend",
    operationId: "Servers_Suspend",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Lifecycle state reported by the Analysis Services resource provider. */
export type ProvisioningState =
  | "Deleting"
  | "Succeeded"
  | "Failed"
  | "Paused"
  | "Suspended"
  | "Provisioning"
  | "Updating"
  | "Suspending"
  | "Pausing"
  | "Resuming"
  | "Preparing"
  | "Scaling";

/** Azure pricing tier of a SKU. */
export type SkuTier = "Development" | "Basic" | "Standard";

/** Represents the SKU name and Azure pricing tier for an Analysis Services resource. */
export interface ResourceSku {
  readonly name: string;
  readonly tier?: SkuTier;
}

/** An array of administrator user identities. */
export interface ServerAdministrators {
  readonly members?: readonly string[];
}

/** A set of mutable Analysis Services resource properties. */
export interface AnalysisServicesServerMutableProperties {
  readonly asAdministrators?: ServerAdministrators;
  readonly backupBlobContainerUri?: string;
}

/** Properties of an Analysis Services resource. */
export interface AnalysisServicesServerProperties extends AnalysisServicesServerMutableProperties {
  readonly provisioningState?: ProvisioningState;
  readonly serverFullName?: string;
  readonly state?: ProvisioningState;
}

/** Represents an instance of an Analysis Services resource. */
export interface AnalysisServicesServer {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly sku: ResourceSku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: AnalysisServicesServerProperties;
}

/** Provision request specification used by PATCH. */
export interface AnalysisServicesServerUpdateParameters {
  readonly properties?: AnalysisServicesServerMutableProperties;
  readonly sku?: ResourceSku;
  readonly tags?: Record<string, string>;
}

/** An array of Analysis Services resources. */
export interface AnalysisServicesServers {
  readonly value: readonly AnalysisServicesServer[];
}

/** Details of a server name availability request body. */
export interface CheckServerNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** The checking result of server name availability. */
export interface CheckServerNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** The status of an operation. */
export interface OperationStatus {
  readonly endTime?: string;
  readonly error?: ErrorResponse;
  readonly id?: string;
  readonly name?: string;
  readonly startTime?: string;
  readonly status?: string;
}

/** An object that represents SKU details for existing resources. */
export interface SkuDetailsForExistingResource {
  readonly sku?: ResourceSku;
}

/** An object that represents enumerating SKUs for existing resources. */
export interface SkuEnumerationForExistingResourceResult {
  readonly value?: readonly SkuDetailsForExistingResource[];
}

/** An object that represents enumerating SKUs for new resources. */
export interface SkuEnumerationForNewResourceResult {
  readonly value?: readonly ResourceSku[];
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

/** Parameters identifying one Analysis Services server. */
export interface ServerParams {
  readonly resourceGroupName: string;
  readonly serverName: string;
}

/** Parameters identifying one long-running operation. */
export interface OperationParams {
  readonly location: string;
  readonly operationId: string;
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
const DEFAULT_API_VERSION = "2016-05-16";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices";
const SERVER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}";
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
 * Typed client for the Azure Analysis Services Web API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const servers = await client.listServers();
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

  /** `POST .../locations/{location}/checkNameAvailability` — check server name availability. */
  async checkNameAvailability(
    location: string,
    body: CheckServerNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckServerNameAvailabilityResult> {
    return this.request<CheckServerNameAvailabilityResult>(
      "POST",
      `${SUBSCRIPTION_PATH}/locations/{location}/checkNameAvailability`,
      { location },
      body,
      options
    );
  }

  /** `GET .../locations/{location}/operationresults/{operationId}` — operation result. */
  async listOperationResults(params: OperationParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      `${SUBSCRIPTION_PATH}/locations/{location}/operationresults/{operationId}`,
      { location: params.location, operationId: params.operationId },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/operationstatuses/{operationId}` — operation status. */
  async listOperationStatuses(params: OperationParams, options: RequestOptions = {}): Promise<OperationStatus> {
    return this.request<OperationStatus>(
      "GET",
      `${SUBSCRIPTION_PATH}/locations/{location}/operationstatuses/{operationId}`,
      { location: params.location, operationId: params.operationId },
      undefined,
      options
    );
  }

  /** `GET .../Microsoft.AnalysisServices/servers` — list all servers for the subscription. */
  async listServers(options: RequestOptions = {}): Promise<AnalysisServicesServers> {
    return this.request<AnalysisServicesServers>("GET", `${SUBSCRIPTION_PATH}/servers`, {}, undefined, options);
  }

  /** `GET .../Microsoft.AnalysisServices/skus` — eligible SKUs for a new resource. */
  async listSkusForNew(options: RequestOptions = {}): Promise<SkuEnumerationForNewResourceResult> {
    return this.request<SkuEnumerationForNewResourceResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/skus`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../servers` — servers in a resource group. */
  async listByResourceGroup(resourceGroupName: string, options: RequestOptions = {}): Promise<AnalysisServicesServers> {
    return this.request<AnalysisServicesServers>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers",
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../servers/{serverName}` — details about one server. */
  async getDetails(params: ServerParams, options: RequestOptions = {}): Promise<AnalysisServicesServer> {
    return this.request<AnalysisServicesServer>("GET", SERVER_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../servers/{serverName}` — provision one server (long running). */
  async create(
    params: ServerParams,
    body: AnalysisServicesServer,
    options: RequestOptions = {}
  ): Promise<AnalysisServicesServer> {
    return this.request<AnalysisServicesServer>("PUT", SERVER_PATH, { ...params }, body, options);
  }

  /** `PATCH .../servers/{serverName}` — update one server (long running). */
  async update(
    params: ServerParams,
    body: AnalysisServicesServerUpdateParameters,
    options: RequestOptions = {}
  ): Promise<AnalysisServicesServer> {
    return this.request<AnalysisServicesServer>("PATCH", SERVER_PATH, { ...params }, body, options);
  }

  /** `DELETE .../servers/{serverName}` — delete one server (long running). */
  async deleteServer(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", SERVER_PATH, { ...params }, undefined, options);
  }

  /** `POST .../servers/{serverName}/resume` — resume one server (long running). */
  async resume(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${SERVER_PATH}/resume`, { ...params }, undefined, options);
  }

  /** `POST .../servers/{serverName}/suspend` — suspend one server (long running). */
  async suspend(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${SERVER_PATH}/suspend`, { ...params }, undefined, options);
  }

  /** `GET .../servers/{serverName}/skus` — eligible SKUs for an existing resource. */
  async listSkusForExisting(
    params: ServerParams,
    options: RequestOptions = {}
  ): Promise<SkuEnumerationForExistingResourceResult> {
    return this.request<SkuEnumerationForExistingResourceResult>(
      "GET",
      `${SERVER_PATH}/skus`,
      { ...params },
      undefined,
      options
    );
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
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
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
