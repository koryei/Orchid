/**
 * Zero-dependency TypeScript SDK for the Azure Private Endpoints resource
 * provider (`apisguru-apis-azure.com-network-privateendpoint-2019-07-01-swagger`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
    operationId: "AvailablePrivateEndpointTypes_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateEndpoints",
    operationId: "PrivateEndpoints_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes",
    operationId: "AvailablePrivateEndpointTypes_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints",
    operationId: "PrivateEndpoints_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
    operationId: "PrivateEndpoints_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
    operationId: "PrivateEndpoints_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}",
    operationId: "PrivateEndpoints_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of a private endpoint. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Resource tags. */
export type Tags = Readonly<Record<string, string>>;

/** Sub-resource reference. */
export interface SubResource {
  readonly id?: string;
}

/** Connection state between service consumer and provider. */
export interface PrivateLinkServiceConnectionState {
  readonly actionsRequired?: string;
  readonly description?: string;
  readonly status?: string;
}

/** Properties of a PrivateLinkServiceConnection. */
export interface PrivateLinkServiceConnectionProperties {
  readonly groupIds?: readonly string[];
  readonly privateLinkServiceConnectionState?: PrivateLinkServiceConnectionState;
  readonly privateLinkServiceId?: string;
  readonly provisioningState?: ProvisioningState;
  readonly requestMessage?: string;
}

/** PrivateLinkServiceConnection resource. */
export interface PrivateLinkServiceConnection extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: PrivateLinkServiceConnectionProperties;
  readonly type?: string;
}

/** Properties of the private endpoint. */
export interface PrivateEndpointProperties {
  readonly manualPrivateLinkServiceConnections?: readonly PrivateLinkServiceConnection[];
  readonly networkInterfaces?: readonly SubResource[];
  readonly privateLinkServiceConnections?: readonly PrivateLinkServiceConnection[];
  readonly provisioningState?: ProvisioningState;
  readonly subnet?: SubResource;
}

/** Private endpoint resource. */
export interface PrivateEndpoint extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PrivateEndpointProperties;
  readonly tags?: Tags;
  readonly type?: string;
}

/** Response for the list private endpoints API call. */
export interface PrivateEndpointListResult {
  readonly nextLink?: string;
  readonly value?: readonly PrivateEndpoint[];
}

/** The information of an available private endpoint type. */
export interface AvailablePrivateEndpointType {
  readonly id?: string;
  readonly name?: string;
  readonly resourceName?: string;
  readonly type?: string;
}

/** An array of available PrivateEndpoint types. */
export interface AvailablePrivateEndpointTypesResult {
  readonly nextLink?: string;
  readonly value?: readonly AvailablePrivateEndpointType[];
}

/** Common error details representation. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Common error representation. */
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innerError?: string;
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

/** Options accepted by the available-private-endpoint-types operations. */
export interface AvailablePrivateEndpointTypesParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group scoped available types operation. */
export interface AvailablePrivateEndpointTypesByResourceGroupParams extends AvailablePrivateEndpointTypesParams {
  resourceGroupName: string;
}

/** Options accepted by subscription-level private endpoint listing. */
export interface PrivateEndpointsListBySubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group scoped private endpoint listing. */
export interface PrivateEndpointsListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by single private endpoint operations. */
export interface PrivateEndpointParams {
  subscriptionId: string;
  resourceGroupName: string;
  privateEndpointName: string;
  apiVersion?: string;
}

/** Options accepted by `PrivateEndpoints_Get`. */
export interface PrivateEndpointGetParams extends PrivateEndpointParams {
  expand?: string;
}

/** Options accepted by `PrivateEndpoints_CreateOrUpdate`. */
export interface PrivateEndpointCreateOrUpdateParams extends PrivateEndpointParams {
  body: PrivateEndpoint;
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
const DEFAULT_API_VERSION = "2019-07-01";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}";
const RG_BASE = `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}`;
const NETWORK = "/providers/Microsoft.Network";
const AVAILABLE_TYPES = "/locations/{location}/availablePrivateEndpointTypes";
const PRIVATE_ENDPOINTS = "/privateEndpoints";
const PRIVATE_ENDPOINT = "/privateEndpoints/{privateEndpointName}";

/** Path templates of every operation, keyed by operation id. */
export const ENDPOINT_PATHS = {
  availablePrivateEndpointTypesList: `${SUBSCRIPTION_BASE}${NETWORK}${AVAILABLE_TYPES}`,
  privateEndpointsListBySubscription: `${SUBSCRIPTION_BASE}${NETWORK}${PRIVATE_ENDPOINTS}`,
  availablePrivateEndpointTypesListByResourceGroup: `${RG_BASE}${NETWORK}${AVAILABLE_TYPES}`,
  privateEndpointsList: `${RG_BASE}${NETWORK}${PRIVATE_ENDPOINTS}`,
  privateEndpointsDelete: `${RG_BASE}${NETWORK}${PRIVATE_ENDPOINT}`,
  privateEndpointsGet: `${RG_BASE}${NETWORK}${PRIVATE_ENDPOINT}`,
  privateEndpointsCreateOrUpdate: `${RG_BASE}${NETWORK}${PRIVATE_ENDPOINT}`,
} as const;

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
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
 * Typed client for the Azure Private Endpoints resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const endpoints = await client.privateEndpointsList({ subscriptionId, resourceGroupName });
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

  /** `GET .../locations/{location}/availablePrivateEndpointTypes` for a subscription. */
  async availablePrivateEndpointTypesList(
    params: AvailablePrivateEndpointTypesParams,
    options: RequestOptions = {}
  ): Promise<AvailablePrivateEndpointTypesResult> {
    return this.request<AvailablePrivateEndpointTypesResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}${NETWORK}/locations/${encodeSegment(
        params.location,
        "location"
      )}/availablePrivateEndpointTypes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../privateEndpoints` for a subscription. */
  async privateEndpointsListBySubscription(
    params: PrivateEndpointsListBySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointListResult> {
    return this.request<PrivateEndpointListResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}${NETWORK}/privateEndpoints`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../availablePrivateEndpointTypes`. */
  async availablePrivateEndpointTypesListByResourceGroup(
    params: AvailablePrivateEndpointTypesByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AvailablePrivateEndpointTypesResult> {
    return this.request<AvailablePrivateEndpointTypesResult>(
      "GET",
      `${this.resourceGroupPath(params.subscriptionId, params.resourceGroupName)}${NETWORK}/locations/${encodeSegment(
        params.location,
        "location"
      )}/availablePrivateEndpointTypes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints`. */
  async privateEndpointsList(
    params: PrivateEndpointsListParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointListResult> {
    return this.request<PrivateEndpointListResult>(
      "GET",
      `${this.resourceGroupPath(params.subscriptionId, params.resourceGroupName)}${NETWORK}/privateEndpoints`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../privateEndpoints/{privateEndpointName}`. */
  async privateEndpointsGet(
    params: PrivateEndpointGetParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpoint> {
    return this.request<PrivateEndpoint>(
      "GET",
      this.privateEndpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../privateEndpoints/{privateEndpointName}`. */
  async privateEndpointsCreateOrUpdate(
    params: PrivateEndpointCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpoint> {
    return this.request<PrivateEndpoint>(
      "PUT",
      this.privateEndpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../privateEndpoints/{privateEndpointName}` (202 accepted returns `undefined`). */
  async privateEndpointsDelete(
    params: PrivateEndpointParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    await this.request<unknown>(
      "DELETE",
      this.privateEndpointPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return undefined;
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  private resourceGroupPath(subscriptionId: string, resourceGroupName: string): string {
    return `${this.subscriptionPath(subscriptionId)}/resourceGroups/${encodeSegment(
      resourceGroupName,
      "resourceGroupName"
    )}`;
  }

  private privateEndpointPath(params: PrivateEndpointParams): string {
    return `${this.resourceGroupPath(params.subscriptionId, params.resourceGroupName)}${NETWORK}/privateEndpoints/${encodeSegment(
      params.privateEndpointName,
      "privateEndpointName"
    )}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
