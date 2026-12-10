/**
 * Zero-dependency TypeScript SDK for the Windows IoT Device Services API
 * (`apisguru-apis-azure.com-windowsiot-windowsiotservices-2019-06-01-swagger`).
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

/** Resource metadata shared by ARM resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked top-level resource. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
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

/** The JSON-serialized array of DeviceService objects with a next link. */
export interface DeviceServiceDescriptionListResult {
  readonly nextLink?: string;
  readonly value?: readonly DeviceService[];
}

/** Input values for the name availability check. */
export interface DeviceServiceCheckNameAvailabilityParameters {
  readonly name: string;
}

/** The reason for name unavailability. */
export type ServiceNameUnavailabilityReason = "Invalid" | "AlreadyExists";

/** The properties indicating whether a device service name is available. */
export interface DeviceServiceNameAvailabilityInfo {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: ServiceNameUnavailabilityReason;
}

/** Display metadata of one Windows IoT operation. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation supported by the Microsoft.WindowsIoT resource provider. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
}

/** Result of a request to list Windows IoT operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
}

/** The details of an error returned by the service. */
export interface ErrorDetails {
  readonly code?: string;
  readonly details?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepting only the subscription identifier. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the check-name-availability operation. */
export interface CheckNameAvailabilityParams extends SubscriptionParams {
  body: DeviceServiceCheckNameAvailabilityParameters;
}

/** Options accepted by `Services_ListByResourceGroup`. */
export interface ListByResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by the per-device read/delete operations. */
export interface DeviceServiceParams extends ListByResourceGroupParams {
  deviceName: string;
  /** ETag of the device service, sent as `If-Match` when provided. */
  ifMatch?: string;
}

/** Options accepted by the create/update operations (they carry a body). */
export interface DeviceServiceWriteParams extends DeviceServiceParams {
  body: DeviceServiceProperties;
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEVICE_SERVICES = "/providers/Microsoft.WindowsIoT/deviceServices";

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
 * Typed client for the Windows IoT Device Services API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.operationsList();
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

  /** `GET /providers/Microsoft.WindowsIoT/operations` — list available REST API operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.WindowsIoT/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      undefined,
      options
    );
  }

  /**
   * `POST /subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/checkDeviceServiceNameAvailability`
   * — check whether a Windows IoT Device Service name is available.
   */
  async checkDeviceServiceNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<DeviceServiceNameAvailabilityInfo> {
    return this.request<DeviceServiceNameAvailabilityInfo>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.WindowsIoT/checkDeviceServiceNameAvailability",
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.WindowsIoT/deviceServices`. */
  async servicesList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<DeviceServiceDescriptionListResult> {
    return this.request<DeviceServiceDescriptionListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${DEVICE_SERVICES}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsIoT/deviceServices`. */
  async servicesListByResourceGroup(
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<DeviceServiceDescriptionListResult> {
    return this.request<DeviceServiceDescriptionListResult>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      undefined,
      options
    );
  }

  /** `DELETE .../deviceServices/{deviceName}` — delete a Windows IoT Device Service. */
  async servicesDelete(
    params: DeviceServiceParams,
    options: RequestOptions = {}
  ): Promise<DeviceService | undefined> {
    return this.request<DeviceService | undefined>(
      "DELETE",
      this.devicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      params.ifMatch,
      options
    );
  }

  /** `GET .../deviceServices/{deviceName}` — non-security metadata of a device service. */
  async servicesGet(
    params: DeviceServiceParams,
    options: RequestOptions = {}
  ): Promise<DeviceService> {
    return this.request<DeviceService>(
      "GET",
      this.devicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      undefined,
      options
    );
  }

  /** `PATCH .../deviceServices/{deviceName}` — update the metadata of a device service. */
  async servicesUpdate(
    params: DeviceServiceWriteParams,
    options: RequestOptions = {}
  ): Promise<DeviceService> {
    return this.request<DeviceService>(
      "PATCH",
      this.devicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      params.ifMatch,
      options
    );
  }

  /** `PUT .../deviceServices/{deviceName}` — create or update a device service. */
  async servicesCreateOrUpdate(
    params: DeviceServiceWriteParams,
    options: RequestOptions = {}
  ): Promise<DeviceService> {
    return this.request<DeviceService>(
      "PUT",
      this.devicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      params.ifMatch,
      options
    );
  }

  private groupPath(params: ListByResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}${DEVICE_SERVICES}`
    );
  }

  private devicePath(params: DeviceServiceParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.deviceName, "deviceName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    ifMatch: string | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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
