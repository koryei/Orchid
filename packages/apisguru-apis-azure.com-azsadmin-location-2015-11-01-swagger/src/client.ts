/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Subscriptions
 * Management location resource
 * (`apisguru-apis-azure.com-azsadmin-location-2015-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Collection path of the AzureStack locations of one subscription. */
export const LOCATIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/locations";

/** Item path of a single AzureStack location. */
export const LOCATION_PATH = `${LOCATIONS_PATH}/{location}`;

/** Path of the long running operation status of a location. */
export const OPERATIONS_STATUS_PATH = `${LOCATION_PATH}/operationsStatus/{operationsStatusName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LOCATIONS_PATH, operationId: "Locations_List" },
  { method: "GET", path: LOCATION_PATH, operationId: "Locations_Get" },
  { method: "PUT", path: LOCATION_PATH, operationId: "Locations_CreateOrUpdate" },
  { method: "GET", path: OPERATIONS_STATUS_PATH, operationId: "Locations_GetOperationsStatus" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Contains information about a geographical location where resource providers can be deployed. */
export interface Location {
  /** Display name of the location. */
  readonly displayName?: string;
  /** Location identifier. */
  readonly id?: string;
  /** Latitude of the location. */
  readonly latitude?: string;
  /** Longitude of the location. */
  readonly longitude?: string;
  /** Location name. */
  readonly name?: string;
}

/** List of locations. */
export interface LocationList {
  /** URI to next page. */
  readonly nextLink?: string;
  /** List of locations. */
  readonly value?: readonly Location[];
}

/** The extended error information. */
export interface ExtendedErrorInfo {
  /** The error code. */
  readonly code?: string;
  /** Nested error details. */
  readonly details?: ExtendedErrorInfoList;
  /** The error message. */
  readonly message?: string;
}

/** List of the extended error information. */
export interface ExtendedErrorInfoList {
  /** URI to next page. */
  readonly nextLink?: string;
  /** List of the extended error information. */
  readonly value?: readonly ExtendedErrorInfo[];
}

/** The admin offer identifier for the location wide operations status resource type. */
export interface OperationsStatusIdentifier {
  /** The location of the operations status. */
  readonly location?: string;
  /** The name of the operations status. */
  readonly name?: string;
  /** The subscription identifier. */
  readonly subscriptionId?: string;
}

/** A long running operation status. */
export interface OperationsStatus {
  /** The end time of the operation. */
  readonly endTime?: string;
  /** The extended error information. */
  readonly error?: ExtendedErrorInfo;
  /** The operations status identifier. */
  readonly id?: OperationsStatusIdentifier;
  /** The completion percentage of the operation. */
  readonly percentComplete?: number;
  /** The internal operation properties. */
  readonly properties?: Record<string, unknown>;
  /** The content of the response. */
  readonly responseContent?: Record<string, unknown>;
  /** The amount of time clients should wait. */
  readonly retryAfter?: string;
  /** The start time of the operation. */
  readonly startTime?: string;
  /** The status of the operation. */
  readonly status?: string;
  /** The terminal http status code for the operation. */
  readonly terminalHttpStatusCode?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  readonly signal?: AbortSignal;
}

/** Parameters shared by every location operation. */
export interface LocationParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** Client Api Version. */
  readonly apiVersion?: string;
}

/** Parameters identifying a single AzureStack location. */
export interface LocationGetParams extends LocationParams {
  /** The AzureStack location, for example `local`. */
  readonly location: string;
}

/** Parameters for creating or updating an AzureStack location. */
export interface LocationCreateOrUpdateParams extends LocationGetParams {
  /** The new location. */
  readonly body: Location;
}

/** Parameters identifying the operation status of a location. */
export interface OperationsStatusParams extends LocationGetParams {
  /** The operation status name. */
  readonly operationsStatusName: string;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2015-11-01";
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
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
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

interface ApiResponse<T> {
  readonly data: T;
  readonly headers: Headers;
  readonly status: number;
}

interface RequestSpec {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure Stack Admin Subscriptions Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const locations = await client.locationsList({ subscriptionId: "subid" });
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

  /** Build a same-origin URL for a concrete endpoint path. */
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

  /** Interpolate `{name}` placeholders of a path template with encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
  }

  /** `GET ${LOCATIONS_PATH}` (Locations_List) — get a list of all AzureStack locations. */
  async locationsList(params: LocationParams, options: RequestOptions = {}): Promise<LocationList> {
    const response = await this.request<LocationList>("GET", LOCATIONS_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /** `GET ${LOCATION_PATH}` (Locations_Get) — get the specified location. */
  async locationsGet(params: LocationGetParams, options: RequestOptions = {}): Promise<Location> {
    const response = await this.request<Location>("GET", LOCATION_PATH, {
      pathParams: { subscriptionId: params.subscriptionId, location: params.location },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /** `PUT ${LOCATION_PATH}` (Locations_CreateOrUpdate) — updates the specified location. */
  async locationsCreateOrUpdate(
    params: LocationCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Location> {
    const response = await this.request<Location>("PUT", LOCATION_PATH, {
      pathParams: { subscriptionId: params.subscriptionId, location: params.location },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
    return response.data;
  }

  /** `GET ${OPERATIONS_STATUS_PATH}` (Locations_GetOperationsStatus) — get the operation status. */
  async locationsGetOperationsStatus(
    params: OperationsStatusParams,
    options: RequestOptions = {}
  ): Promise<OperationsStatus> {
    const response = await this.request<OperationsStatus>("GET", OPERATIONS_STATUS_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        location: params.location,
        operationsStatusName: params.operationsStatusName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  private prepareHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    spec: RequestSpec
  ): Promise<ApiResponse<T>> {
    const path = this.buildPath(pathTemplate, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders(spec.headers);
    let bodyStr: string | undefined;
    if (spec.body !== undefined) {
      preparedHeaders.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(spec.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(preparedHeaders);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyStr !== undefined) {
          init.body = bodyStr;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { data: parsed as T, headers: response.headers, status: response.status };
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
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
