/**
 * Zero-dependency TypeScript SDK for the Azure Windows IoT Device Services
 * resource provider (`apisguru-apis-azure.com-windowsiot-windowsiotservices-2018-02-16-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.WindowsIoT/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/checkDeviceServiceNameAvailability",
    operationId: "Services_CheckDeviceServiceNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/deviceServices",
    operationId: "Services_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices",
    operationId: "Services_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}",
    operationId: "Services_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}",
    operationId: "Services_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}",
    operationId: "Services_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices/{deviceName}",
    operationId: "Services_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Core properties of an ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Properties of a Windows IoT Device Service. */
export interface DeviceServiceProperties {
  readonly adminDomainName?: string;
  readonly billingDomainName?: string;
  readonly notes?: string;
  readonly quantity?: number;
  readonly startDate?: string;
}

/** The description of a Windows IoT Device Service. */
export interface DeviceService extends TrackedResource {
  readonly etag?: string;
  readonly properties?: DeviceServiceProperties;
}

/** Input values for the name availability check. */
export interface DeviceServiceCheckNameAvailabilityParameters {
  readonly name: string;
}

/** The properties indicating whether a Device Service name is available. */
export interface DeviceServiceNameAvailabilityInfo {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** The JSON-serialized array of DeviceService objects with a next link. */
export interface DeviceServiceDescriptionListResult {
  readonly nextLink?: string;
  readonly value?: readonly DeviceService[];
}

/** Display information of one provider operation. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One provider operation. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
}

/** Result of the request to list Device Service operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
}

/** The details of an ARM error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly details?: string;
  readonly message?: string;
  readonly target?: string;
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Resource manager root, defaults to the first server of the document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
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

/** Parameters carrying the ARM subscription identifier. */
export interface SubscriptionParams extends CommonParams {
  /** The subscription identifier. */
  subscriptionId: string;
}

/** Parameters addressing one Device Service resource. */
export interface DeviceServiceParams extends SubscriptionParams {
  /** The name of the resource group that contains the Device Service. */
  resourceGroupName: string;
  /** The name of the Windows IoT Device Service. */
  deviceName: string;
  /** ETag of the resource, sent as `If-Match` when provided. */
  ifMatch?: string;
}

/** Parameters of `Services_Update` / `Services_CreateOrUpdate`. */
export interface DeviceServiceWriteParams extends DeviceServiceParams {
  /** The Windows IoT Device Service metadata and security metadata. */
  body: DeviceService;
}

/** Parameters of `Services_CheckDeviceServiceNameAvailability`. */
export interface CheckNameAvailabilityParams extends SubscriptionParams {
  /** Set the name field to the Device Service name to check. */
  body: DeviceServiceCheckNameAvailabilityParameters;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-02-16-preview";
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

async function decodeBody<T>(response: Response): Promise<T> {
  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (contentType.includes("octet-stream")) {
    return new Uint8Array(await response.arrayBuffer()) as T;
  }
  const text = await response.text();
  if (text.length === 0) {
    return undefined as T;
  }
  if (contentType.includes("json") || text.startsWith("{") || text.startsWith("[")) {
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }
  return text as T;
}

/**
 * Typed client for the Windows IoT Device Services resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.servicesList({ subscriptionId });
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

  /** `GET /providers/Microsoft.WindowsIoT/operations` - lists available REST API operations. */
  async operationsList(params: CommonParams = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.WindowsIoT/operations",
      params,
      undefined,
      undefined
    );
  }

  /** `POST .../checkDeviceServiceNameAvailability` - checks a Device Service name. */
  async servicesCheckDeviceServiceNameAvailability(
    params: CheckNameAvailabilityParams
  ): Promise<DeviceServiceNameAvailabilityInfo> {
    return this.request<DeviceServiceNameAvailabilityInfo>(
      "POST",
      `/subscriptions/${encodeSegment(
        params.subscriptionId,
        "subscriptionId"
      )}/providers/Microsoft.WindowsIoT/checkDeviceServiceNameAvailability`,
      params,
      undefined,
      params.body
    );
  }

  /** `GET .../providers/Microsoft.WindowsIoT/deviceServices` - lists Device Services in a subscription. */
  async servicesList(params: SubscriptionParams): Promise<DeviceServiceDescriptionListResult> {
    return this.request<DeviceServiceDescriptionListResult>(
      "GET",
      `/subscriptions/${encodeSegment(
        params.subscriptionId,
        "subscriptionId"
      )}/providers/Microsoft.WindowsIoT/deviceServices`,
      params,
      undefined,
      undefined
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices` - lists Device Services in a resource group. */
  async servicesListByResourceGroup(
    params: SubscriptionParams & { resourceGroupName: string }
  ): Promise<DeviceServiceDescriptionListResult> {
    return this.request<DeviceServiceDescriptionListResult>(
      "GET",
      collectionPath(params.subscriptionId, params.resourceGroupName),
      params,
      undefined,
      undefined
    );
  }

  /** `GET .../deviceServices/{deviceName}` - gets the metadata of a Device Service. */
  async servicesGet(params: DeviceServiceParams): Promise<DeviceService> {
    return this.request<DeviceService>(
      "GET",
      itemPath(params),
      params,
      params.ifMatch,
      undefined
    );
  }

  /** `PUT .../deviceServices/{deviceName}` - creates or updates a Device Service. */
  async servicesCreateOrUpdate(params: DeviceServiceWriteParams): Promise<DeviceService> {
    return this.request<DeviceService>(
      "PUT",
      itemPath(params),
      params,
      params.ifMatch,
      params.body
    );
  }

  /** `PATCH .../deviceServices/{deviceName}` - updates the metadata of a Device Service. */
  async servicesUpdate(params: DeviceServiceWriteParams): Promise<DeviceService> {
    return this.request<DeviceService>(
      "PATCH",
      itemPath(params),
      params,
      params.ifMatch,
      params.body
    );
  }

  /** `DELETE .../deviceServices/{deviceName}` - deletes a Device Service. */
  async servicesDelete(params: DeviceServiceParams): Promise<DeviceService | undefined> {
    return this.request<DeviceService | undefined>(
      "DELETE",
      itemPath(params),
      params,
      params.ifMatch,
      undefined
    );
  }

  private query(params: CommonParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async request<T>(
    method: string,
    path: string,
    params: CommonParams,
    ifMatch: string | undefined,
    body: unknown
  ): Promise<T> {
    const response = await this.send(method, path, this.query(params), ifMatch, body, params.signal);
    return decodeBody<T>(response);
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    ifMatch: string | undefined,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (ifMatch !== undefined && ifMatch !== "") {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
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
        signal?.removeEventListener("abort", forwardAbort);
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

function collectionPath(subscriptionId: string, resourceGroupName: string): string {
  return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(
    resourceGroupName,
    "resourceGroupName"
  )}/providers/Microsoft.WindowsIoT/deviceServices`;
}

function itemPath(params: DeviceServiceParams): string {
  return `${collectionPath(params.subscriptionId, params.resourceGroupName)}/${encodeSegment(
    params.deviceName,
    "deviceName"
  )}`;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
