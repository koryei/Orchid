/**
 * Zero-dependency TypeScript SDK for the Azure Digital Twins Management API
 * (`apisguru-apis-azure.com-digitaltwins-2020-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.DigitalTwins";
const INSTANCES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DigitalTwins/digitalTwinsInstances";
const INSTANCE = `${INSTANCES}/{resourceName}`;
const ENDPOINT = `${INSTANCE}/endpoints/{endpointName}`;
const INTEGRATION = "/{scope}/providers/Microsoft.DigitalTwins/integrationResources/{integrationResourceName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.DigitalTwins/operations", operationId: "Operations_List" },
  { method: "GET", path: `${SUBSCRIPTION_BASE}/digitalTwinsInstances`, operationId: "DigitalTwins_List" },
  {
    method: "POST",
    path: `${SUBSCRIPTION_BASE}/locations/{location}/checkNameAvailability`,
    operationId: "DigitalTwins_CheckNameAvailability",
  },
  { method: "GET", path: INSTANCES, operationId: "DigitalTwins_ListByResourceGroup" },
  { method: "DELETE", path: INSTANCE, operationId: "DigitalTwins_Delete" },
  { method: "GET", path: INSTANCE, operationId: "DigitalTwins_Get" },
  { method: "PATCH", path: INSTANCE, operationId: "DigitalTwins_Update" },
  { method: "PUT", path: INSTANCE, operationId: "DigitalTwins_CreateOrUpdate" },
  { method: "GET", path: `${INSTANCE}/endpoints`, operationId: "DigitalTwinsEndpoint_List" },
  { method: "DELETE", path: ENDPOINT, operationId: "DigitalTwinsEndpoint_Delete" },
  { method: "GET", path: ENDPOINT, operationId: "DigitalTwinsEndpoint_Get" },
  { method: "PUT", path: ENDPOINT, operationId: "DigitalTwinsEndpoint_CreateOrUpdate" },
  { method: "GET", path: `${INSTANCE}/integrationResources`, operationId: "DigitalTwinsIoTHubs_List" },
  { method: "DELETE", path: INTEGRATION, operationId: "IoTHub_Delete" },
  { method: "GET", path: INTEGRATION, operationId: "IoTHub_Get" },
  { method: "PUT", path: INTEGRATION, operationId: "IoTHub_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Provisioning lifecycle state reported by the Digital Twins resource provider. */
export type ProvisioningState = "Provisioning" | "Deleting" | "Succeeded" | "Failed" | "Canceled";

/** The name of the SKU of a DigitalTwinsInstance. */
export type DigitalTwinsSku = "F1";

/** The type of a Digital Twins endpoint. */
export type EndpointType = "EventHub" | "EventGrid" | "ServiceBus";

/** Information about the SKU of the DigitalTwinsInstance. */
export interface DigitalTwinsSkuInfo {
  readonly name: DigitalTwinsSku;
}

/** The properties of a DigitalTwinsInstance. */
export interface DigitalTwinsProperties {
  readonly createdTime?: string;
  readonly lastUpdatedTime?: string;
  readonly provisioningState?: ProvisioningState;
  readonly hostName?: string;
}

/** The common properties of a DigitalTwinsInstance. */
export interface DigitalTwinsResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly sku?: DigitalTwinsSkuInfo;
}

/** The description of the DigitalTwins service. */
export interface DigitalTwinsDescription extends DigitalTwinsResource {
  readonly sku: DigitalTwinsSkuInfo;
  readonly properties?: DigitalTwinsProperties;
}

/** The description of a DigitalTwins service update. */
export interface DigitalTwinsPatchDescription {
  readonly tags?: Record<string, string>;
}

/** A list of DigitalTwins description objects with a next link. */
export interface DigitalTwinsDescriptionListResult {
  readonly nextLink?: string;
  readonly value?: readonly DigitalTwinsDescription[];
}

/** Definition of a resource. */
export interface ExternalResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties related to a Digital Twins endpoint. */
export interface DigitalTwinsEndpointResourceProperties {
  readonly endpointType: EndpointType;
  readonly provisioningState?: ProvisioningState;
  readonly createdTime?: string;
  readonly tags?: Record<string, string>;
  readonly primaryConnectionString?: string;
  readonly secondaryConnectionString?: string;
  readonly TopicEndpoint?: string;
  readonly accessKey1?: string;
  readonly accessKey2?: string;
  readonly "connectionString-PrimaryKey"?: string;
  readonly "connectionString-SecondaryKey"?: string;
}

/** DigitalTwinsInstance endpoint resource. */
export interface DigitalTwinsEndpointResource extends ExternalResource {
  readonly properties?: DigitalTwinsEndpointResourceProperties;
}

/** A list of DigitalTwinsInstance endpoints with a next link. */
export interface DigitalTwinsEndpointResourceListResult {
  readonly nextLink?: string;
  readonly value?: readonly DigitalTwinsEndpointResource[];
}

/** Properties related to the IoTHub DigitalTwinsInstance integration state. */
export interface IntegrationResourceState {
  readonly provisioningState?: ProvisioningState;
}

/** Properties related to the IoTHub DigitalTwinsInstance integration resource. */
export interface IntegrationResourceProperties extends IntegrationResourceState {
  readonly createdTime?: string;
  readonly resourceId?: string;
}

/** IoTHub integration resource. */
export interface IntegrationResource extends ExternalResource {
  readonly properties?: IntegrationResourceProperties;
}

/** A list of DigitalTwinsInstance IoTHubs with a next link. */
export interface DigitalTwinsIntegrationResourceListResult {
  readonly nextLink?: string;
  readonly value?: readonly IntegrationResource[];
}

/** The result returned from a database check name availability request. */
export interface CheckNameRequest {
  readonly name: string;
  readonly type: "Microsoft.DigitalTwins/digitalTwinsInstances";
}

/** The result returned from a check name availability request. */
export interface CheckNameResult {
  readonly message?: string;
  readonly name?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** The object that represents an operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** DigitalTwins service REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** A list of DigitalTwins service operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Error definition. */
export interface ErrorDefinition {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorDefinition[];
}

/** Error response. */
export interface ErrorResponse {
  readonly error?: ErrorDefinition;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Default subscription identifier used to fill `{subscriptionId}`. */
  subscriptionId?: string;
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
  readonly subscriptionId?: string;
}

/** Parameters identifying one DigitalTwinsInstance. */
export interface InstanceParams {
  readonly resourceGroupName: string;
  readonly resourceName: string;
}

/** Parameters identifying one endpoint of a DigitalTwinsInstance. */
export interface EndpointParams extends InstanceParams {
  readonly endpointName: string;
}

/** Parameters identifying one IoTHub integration resource. */
export interface IntegrationParams {
  readonly scope: string;
  readonly integrationResourceName: string;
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
const DEFAULT_API_VERSION = "2020-03-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(key: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${key}`);
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  const segments = raw.split("/");
  if (segments.some((segment) => segment === "." || segment === "..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const parts = key === "scope" ? segments.filter((segment) => segment.length > 0) : segments;
  if (parts.length === 0 || (key !== "scope" && parts.length > 1)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return parts.map((segment) => encodeURIComponent(segment)).join("/");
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
 * Typed client for the Azure Digital Twins Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const twins = await client.listDigitalTwinsInstances();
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

  constructor(options: ClientOptions = {}) {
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
    pathParams: Record<string, PathValue | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key] ?? (key === "subscriptionId" ? this.subscriptionId : undefined);
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(key, value);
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

  /** `GET /providers/Microsoft.DigitalTwins/operations` — list available REST API operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.DigitalTwins/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DigitalTwins/digitalTwinsInstances` — list by subscription. */
  async listDigitalTwinsInstances(options: RequestOptions = {}): Promise<DigitalTwinsDescriptionListResult> {
    return this.request<DigitalTwinsDescriptionListResult>(
      "GET",
      `${SUBSCRIPTION_BASE}/digitalTwinsInstances`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check instance name availability. */
  async checkNameAvailability(
    location: string,
    body: CheckNameRequest,
    options: RequestOptions = {}
  ): Promise<CheckNameResult> {
    return this.request<CheckNameResult>(
      "POST",
      `${SUBSCRIPTION_BASE}/locations/{location}/checkNameAvailability`,
      { location },
      body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../digitalTwinsInstances` — list by resource group. */
  async listByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<DigitalTwinsDescriptionListResult> {
    return this.request<DigitalTwinsDescriptionListResult>("GET", INSTANCES, { resourceGroupName }, undefined, options);
  }

  /** `GET .../digitalTwinsInstances/{resourceName}` — get a DigitalTwinsInstance. */
  async getDigitalTwinsInstance(
    params: InstanceParams,
    options: RequestOptions = {}
  ): Promise<DigitalTwinsDescription> {
    return this.request<DigitalTwinsDescription>("GET", INSTANCE, { ...params }, undefined, options);
  }

  /** `PUT .../digitalTwinsInstances/{resourceName}` — create or update an instance (long running). */
  async createOrUpdateDigitalTwinsInstance(
    params: InstanceParams,
    body: DigitalTwinsDescription,
    options: RequestOptions = {}
  ): Promise<DigitalTwinsDescription> {
    return this.request<DigitalTwinsDescription>("PUT", INSTANCE, { ...params }, body, options);
  }

  /** `PATCH .../digitalTwinsInstances/{resourceName}` — update instance metadata (long running). */
  async updateDigitalTwinsInstance(
    params: InstanceParams,
    body: DigitalTwinsPatchDescription,
    options: RequestOptions = {}
  ): Promise<DigitalTwinsDescription> {
    return this.request<DigitalTwinsDescription>("PATCH", INSTANCE, { ...params }, body, options);
  }

  /** `DELETE .../digitalTwinsInstances/{resourceName}` — delete an instance (long running). */
  async deleteDigitalTwinsInstance(
    params: InstanceParams,
    options: RequestOptions = {}
  ): Promise<DigitalTwinsDescription | undefined> {
    return this.request<DigitalTwinsDescription | undefined>("DELETE", INSTANCE, { ...params }, undefined, options);
  }

  /** `GET .../digitalTwinsInstances/{resourceName}/endpoints` — list instance endpoints. */
  async listEndpoints(
    params: InstanceParams,
    options: RequestOptions = {}
  ): Promise<DigitalTwinsEndpointResourceListResult> {
    return this.request<DigitalTwinsEndpointResourceListResult>(
      "GET",
      `${INSTANCE}/endpoints`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../endpoints/{endpointName}` — get one endpoint. */
  async getEndpoint(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<DigitalTwinsEndpointResource> {
    return this.request<DigitalTwinsEndpointResource>("GET", ENDPOINT, { ...params }, undefined, options);
  }

  /** `PUT .../endpoints/{endpointName}` — create or update one endpoint (long running). */
  async createOrUpdateEndpoint(
    params: EndpointParams,
    body: DigitalTwinsEndpointResource,
    options: RequestOptions = {}
  ): Promise<DigitalTwinsEndpointResource> {
    return this.request<DigitalTwinsEndpointResource>("PUT", ENDPOINT, { ...params }, body, options);
  }

  /** `DELETE .../endpoints/{endpointName}` — delete one endpoint (long running). */
  async deleteEndpoint(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<DigitalTwinsEndpointResource | undefined> {
    return this.request<DigitalTwinsEndpointResource | undefined>(
      "DELETE",
      ENDPOINT,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../digitalTwinsInstances/{resourceName}/integrationResources` — list IoTHub links. */
  async listIntegrationResources(
    params: InstanceParams,
    options: RequestOptions = {}
  ): Promise<DigitalTwinsIntegrationResourceListResult> {
    return this.request<DigitalTwinsIntegrationResourceListResult>(
      "GET",
      `${INSTANCE}/integrationResources`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.DigitalTwins/integrationResources/{integrationResourceName}`. */
  async getIntegrationResource(
    params: IntegrationParams,
    options: RequestOptions = {}
  ): Promise<IntegrationResource> {
    return this.request<IntegrationResource>("GET", INTEGRATION, { ...params }, undefined, options);
  }

  /** `PUT /{scope}/providers/Microsoft.DigitalTwins/integrationResources/{integrationResourceName}`. */
  async createOrUpdateIntegrationResource(
    params: IntegrationParams,
    body: IntegrationResource,
    options: RequestOptions = {}
  ): Promise<IntegrationResource> {
    return this.request<IntegrationResource>("PUT", INTEGRATION, { ...params }, body, options);
  }

  /** `DELETE /{scope}/providers/Microsoft.DigitalTwins/integrationResources/{integrationResourceName}`. */
  async deleteIntegrationResource(
    params: IntegrationParams,
    options: RequestOptions = {}
  ): Promise<IntegrationResource | undefined> {
    return this.request<IntegrationResource | undefined>("DELETE", INTEGRATION, { ...params }, undefined, options);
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
    pathParams: Record<string, PathValue | undefined>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, { subscriptionId: options.subscriptionId, ...pathParams }, {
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
