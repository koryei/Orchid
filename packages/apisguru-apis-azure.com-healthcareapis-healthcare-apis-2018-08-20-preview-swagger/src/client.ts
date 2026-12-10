/**
 * Zero-dependency TypeScript SDK for the Azure Healthcare APIs management API
 * (`apisguru-apis-azure.com-healthcareapis-healthcare-apis-2018-08-20-preview-swagger`).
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
    path: "/providers/Microsoft.HealthcareApis/operations",
    operationId: "Operations_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/checkNameAvailability",
    operationId: "Services_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/locations/{locationName}/operationresults/{operationResultId}",
    operationId: "OperationResults_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/services",
    operationId: "Services_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services",
    operationId: "Services_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
    operationId: "Services_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
    operationId: "Services_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
    operationId: "Services_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
    operationId: "Services_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The kind of the Healthcare service. */
export type Kind = "fhir" | "fhir-Stu3" | "fhir-R4";

/** Provisioning state of a Healthcare service instance. */
export type ProvisioningState =
  | "Deleting"
  | "Succeeded"
  | "Creating"
  | "Accepted"
  | "Verifying"
  | "Updating"
  | "Failed"
  | "Canceled"
  | "Deprovisioned";

/** Reason a service name is unavailable. */
export type ServiceNameUnavailabilityReason = "Invalid" | "AlreadyExists";

/** The common properties of a service resource. */
export interface Resource {
  readonly etag?: string;
  readonly id?: string;
  readonly kind: Kind;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** An access policy entry granting an object access to the FHIR service. */
export interface ServiceAccessPolicyEntry {
  readonly objectId: string;
}

/** The access policies of the service instance. */
export type ServiceAccessPoliciesInfo = readonly ServiceAccessPolicyEntry[];

/** Authentication configuration information. */
export interface ServiceAuthenticationConfigurationInfo {
  readonly audience?: string;
  readonly authority?: string;
  readonly smartProxyEnabled?: boolean;
}

/** The settings for the CORS configuration of the service instance. */
export interface ServiceCorsConfigurationInfo {
  readonly allowCredentials?: boolean;
  readonly headers?: readonly string[];
  readonly maxAge?: number;
  readonly methods?: readonly string[];
  readonly origins?: readonly string[];
}

/** The settings for the Cosmos DB database backing the service. */
export interface ServiceCosmosDbConfigurationInfo {
  readonly offerThroughput?: number;
}

/** The properties of a service instance. */
export interface ServicesProperties {
  readonly accessPolicies: ServiceAccessPoliciesInfo;
  readonly authenticationConfiguration?: ServiceAuthenticationConfigurationInfo;
  readonly corsConfiguration?: ServiceCorsConfigurationInfo;
  readonly cosmosDbConfiguration?: ServiceCosmosDbConfigurationInfo;
  readonly provisioningState?: ProvisioningState;
}

/** The description of the service. */
export interface ServicesDescription extends Resource {
  readonly properties?: ServicesProperties;
}

/** A list of service description objects with a next link. */
export interface ServicesDescriptionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServicesDescription[];
}

/** The properties indicating whether a given service name is available. */
export interface ServicesNameAvailabilityInfo {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: ServiceNameUnavailabilityReason;
}

/** The description of a service used by PATCH. */
export interface ServicesPatchDescription {
  readonly tags?: Record<string, string>;
}

/** Input values for a name availability check. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** Service REST API operation display metadata. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Service REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** A list of service operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The properties indicating the operation result of an operation on a service. */
export interface OperationResultsDescription {
  readonly id?: string;
  readonly name?: string;
  readonly status?: "Canceled" | "Succeeded" | "Failed" | "Requested" | "Running";
  readonly startTime?: string;
}

/** Error details. */
export interface ErrorDetailsInternal {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error details envelope. */
export interface ErrorDetails {
  readonly error?: ErrorDetailsInternal;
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

/** Parameters identifying one Healthcare service instance. */
export interface ServiceParams {
  readonly resourceGroupName: string;
  readonly resourceName: string;
}

/** Parameters identifying one long-running operation result. */
export interface OperationResultParams {
  readonly locationName: string;
  readonly operationResultId: string;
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
const DEFAULT_API_VERSION = "2018-08-20-preview";
const PROVIDER_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}";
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Healthcare APIs management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const services = await client.listServices();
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

  /** `GET /providers/Microsoft.HealthcareApis/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.HealthcareApis/operations",
      {},
      undefined,
      options
    );
  }

  /** `POST .../checkNameAvailability` — check whether a service instance name is free. */
  async checkNameAvailability(
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<ServicesNameAvailabilityInfo> {
    return this.request<ServicesNameAvailabilityInfo>(
      "POST",
      `${PROVIDER_PATH}/checkNameAvailability`,
      {},
      body,
      options
    );
  }

  /** `GET .../locations/{locationName}/operationresults/{operationResultId}` — long-running operation result. */
  async getOperationResult(
    params: OperationResultParams,
    options: RequestOptions = {}
  ): Promise<OperationResultsDescription> {
    return this.request<OperationResultsDescription>(
      "GET",
      `${PROVIDER_PATH}/locations/{locationName}/operationresults/{operationResultId}`,
      { locationName: params.locationName, operationResultId: params.operationResultId },
      undefined,
      options
    );
  }

  /** `GET .../Microsoft.HealthcareApis/services` — all service instances in a subscription. */
  async listServices(options: RequestOptions = {}): Promise<ServicesDescriptionListResult> {
    return this.request<ServicesDescriptionListResult>("GET", `${PROVIDER_PATH}/services`, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../services` — service instances in a resource group. */
  async listByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServicesDescriptionListResult> {
    return this.request<ServicesDescriptionListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services",
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../services/{resourceName}` — metadata of one service instance. */
  async getService(params: ServiceParams, options: RequestOptions = {}): Promise<ServicesDescription> {
    return this.request<ServicesDescription>("GET", SERVICE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../services/{resourceName}` — create or update one service instance (long running). */
  async createOrUpdateService(
    params: ServiceParams,
    body: ServicesDescription,
    options: RequestOptions = {}
  ): Promise<ServicesDescription> {
    return this.request<ServicesDescription>("PUT", SERVICE_PATH, { ...params }, body, options);
  }

  /** `PATCH .../services/{resourceName}` — update metadata of one service instance (long running). */
  async updateService(
    params: ServiceParams,
    body: ServicesPatchDescription,
    options: RequestOptions = {}
  ): Promise<ServicesDescription> {
    return this.request<ServicesDescription>("PATCH", SERVICE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../services/{resourceName}` — delete one service instance (long running). */
  async deleteService(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", SERVICE_PATH, { ...params }, undefined, options);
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
