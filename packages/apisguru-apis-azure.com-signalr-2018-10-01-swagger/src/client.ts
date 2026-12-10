/**
 * Zero-dependency TypeScript SDK for the Azure SignalR management plane
 * (`apisguru-apis-azure.com-signalr-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (12 endpoints). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.SignalRService/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/SignalR",
    operationId: "SignalR_ListBySubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/checkNameAvailability",
    operationId: "SignalR_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/usages",
    operationId: "Usages_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR",
    operationId: "SignalR_ListByResourceGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/listKeys",
    operationId: "SignalR_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/regenerateKey",
    operationId: "SignalR_RegenerateKey",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}",
    operationId: "SignalR_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}",
    operationId: "SignalR_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}",
    operationId: "SignalR_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}",
    operationId: "SignalR_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/signalR/{resourceName}/restart",
    operationId: "SignalR_Restart",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error body returned by Azure Resource Manager. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ErrorResponseBody[];
}

/** Envelope of an Azure Resource Manager error. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Display metadata of a REST operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** Extra properties of a REST operation. */
export interface OperationProperties {
  readonly serviceSpecification?: {
    readonly logSpecifications?: readonly { readonly name?: string; readonly displayName?: string }[];
    readonly metricSpecifications?: readonly {
      readonly name?: string;
      readonly displayName?: string;
      readonly displayDescription?: string;
      readonly unit?: string;
      readonly aggregationType?: string;
      readonly fillGapWithZero?: string;
      readonly category?: string;
      readonly dimensions?: readonly {
        readonly name?: string;
        readonly displayName?: string;
        readonly internalName?: string;
        readonly toBeExportedForShoebox?: boolean;
      }[];
    }[];
  };
}

/** REST API operation supported by the SignalR resource provider. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: OperationDisplay;
  readonly properties?: OperationProperties;
}

/** Result of the request to list REST API operations. */
export interface OperationList {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** The billing information of the SignalR resource. */
export interface ResourceSku {
  readonly name: string;
  readonly tier?: "Free" | "Basic" | "Standard" | "Premium";
  readonly size?: string;
  readonly family?: string;
  readonly capacity?: number;
}

/** Cross-Origin Resource Sharing (CORS) settings. */
export interface SignalRCorsSettings {
  readonly allowedOrigins?: readonly string[];
}

/** Feature flag of a SignalR resource. */
export interface SignalRFeature {
  readonly flag: "ServiceMode" | "EnableConnectivityLogs";
  readonly value: string;
  readonly properties?: Record<string, string>;
}

/** Settings used to provision or configure the resource. */
export interface SignalRCreateOrUpdateProperties {
  readonly hostNamePrefix?: string;
  readonly cors?: SignalRCorsSettings;
  readonly features?: readonly SignalRFeature[];
}

/** Properties of the SignalR service including read-only fields. */
export interface SignalRProperties extends SignalRCreateOrUpdateProperties {
  readonly provisioningState?:
    | "Unknown"
    | "Succeeded"
    | "Failed"
    | "Canceled"
    | "Running"
    | "Creating"
    | "Updating"
    | "Deleting"
    | "Moving";
  readonly externalIP?: string;
  readonly hostName?: string;
  readonly publicPort?: number;
  readonly serverPort?: number;
  readonly version?: string;
}

/** A SignalR service resource. */
export interface SignalRResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: ResourceSku;
  readonly properties?: SignalRProperties;
}

/** Object that includes an array of SignalR services and a possible next link. */
export interface SignalRResourceList {
  readonly value?: readonly SignalRResource[];
  readonly nextLink?: string;
}

/** Parameters for the SignalR service update operation. */
export interface SignalRUpdateParameters {
  readonly tags?: Record<string, string>;
  readonly sku?: ResourceSku;
  readonly properties?: SignalRCreateOrUpdateProperties;
}

/** Parameters for the SignalR service create or update operation. */
export interface SignalRCreateParameters extends SignalRUpdateParameters {
  readonly location: string;
}

/** The access keys of a SignalR service. */
export interface SignalRKeys {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly primaryConnectionString?: string;
  readonly secondaryConnectionString?: string;
}

/** Parameters describing the request to regenerate access keys. */
export interface RegenerateKeyParameters {
  readonly keyType?: "Primary" | "Secondary";
}

/** Data POST-ed to the nameAvailability action. */
export interface NameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** Result of the request to check name availability. */
export interface NameAvailability {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Localizable name of a usage. */
export interface SignalRUsageName {
  readonly value?: string;
  readonly localizedValue?: string;
}

/** Object describing a specific usage of SignalR resources. */
export interface SignalRUsage {
  readonly id?: string;
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: SignalRUsageName;
  readonly unit?: string;
}

/** Object that includes an array of SignalR usages and a possible next link. */
export interface SignalRUsageList {
  readonly value?: readonly SignalRUsage[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2018-10-01`). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters carrying the mandatory `subscriptionId` path parameter. */
export interface SubscriptionParams extends CommonParams {
  /** Gets subscription Id which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
}

/** Parameters of the location scoped operations. */
export interface LocationParams extends SubscriptionParams {
  /** The region, e.g. `eastus`. */
  location: string;
}

/** Parameters of the resource group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group that contains the resource. */
  resourceGroupName: string;
}

/** Parameters of the SignalR resource scoped operations. */
export interface SignalRServiceParams extends ResourceGroupParams {
  /** The name of the SignalR resource. */
  resourceName: string;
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
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure SignalR management plane.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const keys = await client.listKeys({
 *   subscriptionId: sub,
 *   resourceGroupName: "rg",
 *   resourceName: "signalr",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** `GET /providers/Microsoft.SignalRService/operations` — lists available operations. */
  async listOperations(params: CommonParams = {}): Promise<OperationList> {
    return this.sendJson<OperationList>(
      "GET",
      "/providers/Microsoft.SignalRService/operations",
      params,
      undefined,
      undefined
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/SignalR` — lists all resources in a subscription. */
  async listBySubscription(params: SubscriptionParams): Promise<SignalRResourceList> {
    return this.sendJson<SignalRResourceList>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.SignalRService/SignalR`,
      params,
      undefined,
      undefined
    );
  }

  /** `POST .../locations/{location}/checkNameAvailability` — checks that a name is valid and unused. */
  async checkNameAvailability(
    params: LocationParams & { body: NameAvailabilityParameters }
  ): Promise<NameAvailability> {
    return this.sendJson<NameAvailability>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.SignalRService/locations/${encodeSegment(params.location, "location")}/checkNameAvailability`,
      params,
      undefined,
      params.body
    );
  }

  /** `GET .../locations/{location}/usages` — lists usage quotas by location. */
  async listUsages(params: LocationParams): Promise<SignalRUsageList> {
    return this.sendJson<SignalRUsageList>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.SignalRService/locations/${encodeSegment(params.location, "location")}/usages`,
      params,
      undefined,
      undefined
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR` — lists resources in a resource group. */
  async listByResourceGroup(params: ResourceGroupParams): Promise<SignalRResourceList> {
    return this.sendJson<SignalRResourceList>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.SignalRService/SignalR`,
      params,
      undefined,
      undefined
    );
  }

  /** `POST .../SignalR/{resourceName}/listKeys` — gets the access keys of the resource. */
  async listKeys(params: SignalRServiceParams): Promise<SignalRKeys> {
    return this.sendJson<SignalRKeys>(
      "POST",
      this.servicePath(params, "/listKeys", "SignalR"),
      params,
      undefined,
      undefined
    );
  }

  /** `POST .../SignalR/{resourceName}/regenerateKey` — regenerates an access key. */
  async regenerateKey(
    params: SignalRServiceParams & { body?: RegenerateKeyParameters }
  ): Promise<SignalRKeys> {
    return this.sendJson<SignalRKeys>(
      "POST",
      this.servicePath(params, "/regenerateKey", "SignalR"),
      params,
      undefined,
      params.body
    );
  }

  /** `DELETE .../signalR/{resourceName}` — deletes a SignalR service. */
  async deleteResource(params: SignalRServiceParams): Promise<void> {
    const response = await this.send(
      "DELETE",
      this.servicePath(params, "", "signalR"),
      params,
      undefined,
      undefined
    );
    await response.text();
  }

  /** `GET .../signalR/{resourceName}` — gets the SignalR service and its properties. */
  async getResource(params: SignalRServiceParams): Promise<SignalRResource> {
    return this.sendJson<SignalRResource>(
      "GET",
      this.servicePath(params, "", "signalR"),
      params,
      undefined,
      undefined
    );
  }

  /** `PATCH .../signalR/{resourceName}` — updates an existing SignalR service. */
  async updateResource(
    params: SignalRServiceParams & { body?: SignalRUpdateParameters }
  ): Promise<SignalRResource> {
    return this.sendJson<SignalRResource>(
      "PATCH",
      this.servicePath(params, "", "signalR"),
      params,
      undefined,
      params.body
    );
  }

  /** `PUT .../signalR/{resourceName}` — creates or updates a SignalR service. */
  async createOrUpdate(
    params: SignalRServiceParams & { body: SignalRCreateParameters }
  ): Promise<SignalRResource> {
    return this.sendJson<SignalRResource>(
      "PUT",
      this.servicePath(params, "", "signalR"),
      params,
      undefined,
      params.body
    );
  }

  /** `POST .../signalR/{resourceName}/restart` — restarts a SignalR service. */
  async restart(params: SignalRServiceParams): Promise<void> {
    const response = await this.send(
      "POST",
      this.servicePath(params, "/restart", "signalR"),
      params,
      undefined,
      undefined
    );
    await response.text();
  }

  private servicePath(
    params: SignalRServiceParams,
    suffix: string,
    collection: string
  ): string {
    const subscription = encodeSegment(params.subscriptionId, "subscriptionId");
    const group = encodeSegment(params.resourceGroupName, "resourceGroupName");
    const name = encodeSegment(params.resourceName, "resourceName");
    return `/subscriptions/${subscription}/resourceGroups/${group}/providers/Microsoft.SignalRService/${collection}/${name}${suffix}`;
  }

  private async sendJson<T>(
    method: string,
    path: string,
    params: CommonParams,
    headers: Record<string, string | undefined> | undefined,
    body: unknown
  ): Promise<T> {
    const response = await this.send(method, path, params, headers, body);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    params: CommonParams,
    queryHeaders: Record<string, string | undefined> | undefined,
    body: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.apiVersion });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(queryHeaders ?? {})) {
          if (value !== undefined && value !== "") {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
