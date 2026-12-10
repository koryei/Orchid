/**
 * Zero-dependency TypeScript SDK for the Azure Healthcare APIs management API
 * (`apisguru-apis-azure.com-healthcareapis-healthcare-apis-2019-09-16-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the HealthcareApis OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.HealthcareApis/operations", operationId: "Operations_List" },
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

/** The object that represents the operation. */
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

/** Input values for a name-availability check. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** The properties indicating whether a given service name is available. */
export interface ServicesNameAvailabilityInfo {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** The properties indicating the operation result of an operation on a service. */
export interface OperationResultsDescription {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: unknown;
  readonly startTime?: string;
  readonly status?: "Canceled" | "Succeeded" | "Failed" | "Requested" | "Running";
}

/** An access policy entry. */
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

/** The provisioning state of a service instance. */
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

/** The properties of a service instance. */
export interface ServicesProperties {
  readonly accessPolicies: ServiceAccessPoliciesInfo;
  readonly authenticationConfiguration?: ServiceAuthenticationConfigurationInfo;
  readonly corsConfiguration?: ServiceCorsConfigurationInfo;
  readonly cosmosDbConfiguration?: ServiceCosmosDbConfigurationInfo;
  readonly provisioningState?: ProvisioningState;
}

/** The kind of the service. */
export type ServiceKind = "fhir" | "fhir-Stu3" | "fhir-R4";

/** The common properties of a service. */
export interface Resource {
  readonly etag?: string;
  readonly id?: string;
  readonly kind: ServiceKind;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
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

/** The description of the service patch payload. */
export interface ServicesPatchDescription {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link HealthcareApisClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-09-16`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2019-09-16";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Healthcare APIs management API.
 *
 * @example
 * const client = new HealthcareApisClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class HealthcareApisClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.HealthcareApis/operations` - list every REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.HealthcareApis/operations", {
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/checkNameAvailability`. */
  async checkNameAvailability(
    subscriptionId: string,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<ServicesNameAvailabilityInfo> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/checkNameAvailability",
      { subscriptionId }
    );
    return this.send<ServicesNameAvailabilityInfo>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/locations/{locationName}/operationresults/{operationResultId}`. */
  async getOperationResult(
    subscriptionId: string,
    locationName: string,
    operationResultId: string,
    options: RequestOptions = {}
  ): Promise<OperationResultsDescription> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/locations/{locationName}/operationresults/{operationResultId}",
      { subscriptionId, locationName, operationResultId }
    );
    return this.send<OperationResultsDescription>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/services`. */
  async listServices(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ServicesDescriptionListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.HealthcareApis/services", {
      subscriptionId,
    });
    return this.send<ServicesDescriptionListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services`. */
  async listServicesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServicesDescriptionListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ServicesDescriptionListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}`. */
  async getService(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<ServicesDescription> {
    const path = this.servicePath(subscriptionId, resourceGroupName, resourceName);
    return this.send<ServicesDescription>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}`. */
  async createOrUpdateService(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: ServicesDescription,
    options: RequestOptions = {}
  ): Promise<ServicesDescription> {
    const path = this.servicePath(subscriptionId, resourceGroupName, resourceName);
    return this.send<ServicesDescription>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}`. */
  async updateService(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: ServicesPatchDescription,
    options: RequestOptions = {}
  ): Promise<ServicesDescription> {
    const path = this.servicePath(subscriptionId, resourceGroupName, resourceName);
    return this.send<ServicesDescription>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}`. */
  async deleteService(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.servicePath(subscriptionId, resourceGroupName, resourceName);
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  private servicePath(subscriptionId: string, resourceGroupName: string, resourceName: string): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HealthcareApis/services/{resourceName}",
      { subscriptionId, resourceGroupName, resourceName }
    );
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);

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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new HealthcareApisClient(options)`. */
export function createClient(options: ClientOptions = {}): HealthcareApisClient {
  return new HealthcareApisClient(options);
}
