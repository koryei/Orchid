/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Tap API
 * (`apisguru-apis-azure.com-network-virtualnetworktap-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TAPS_BY_SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps";
const TAPS_BY_RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps";
const TAP_PATH = `${TAPS_BY_RESOURCE_GROUP_PATH}/{tapName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TAPS_BY_SUBSCRIPTION_PATH, operationId: "VirtualNetworkTaps_ListAll" },
  { method: "GET", path: TAPS_BY_RESOURCE_GROUP_PATH, operationId: "VirtualNetworkTaps_ListByResourceGroup" },
  { method: "DELETE", path: TAP_PATH, operationId: "VirtualNetworkTaps_Delete" },
  { method: "GET", path: TAP_PATH, operationId: "VirtualNetworkTaps_Get" },
  { method: "PATCH", path: TAP_PATH, operationId: "VirtualNetworkTaps_UpdateTags" },
  { method: "PUT", path: TAP_PATH, operationId: "VirtualNetworkTaps_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another ARM resource by id (sub-resource shape). */
export interface SubResource {
  readonly id?: string;
}

/** Properties of a virtual network tap. */
export interface VirtualNetworkTapPropertiesFormat {
  readonly destinationLoadBalancerFrontEndIPConfiguration?: SubResource;
  readonly destinationNetworkInterfaceIPConfiguration?: SubResource;
  /** The VXLAN destination port that will receive the tapped traffic. */
  readonly destinationPort?: number;
  /** Resource ids of the tapped network interface IP configurations (read-only). */
  readonly networkInterfaceTapConfigurations?: readonly SubResource[];
  /** Possible values are: 'Updating', 'Deleting' and 'Failed'. */
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** Virtual Network Tap resource. */
export interface VirtualNetworkTap {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: VirtualNetworkTapPropertiesFormat;
}

/** Response for the ListVirtualNetworkTap API service call. */
export interface VirtualNetworkTapListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkTap[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Options accepted by subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by single-tap operations. */
export interface TapParams extends ResourceGroupParams {
  tapName: string;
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
 * Typed client for the Azure Virtual Network Tap API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const taps = await client.virtualNetworkTapsListAll({ subscriptionId: "sub" });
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

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The path is always resolved from the root of the API origin, so a hostile
   * value such as `//evil.test/steal` can never retarget the request.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(relative, base);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps`
   * — gets all the VirtualNetworkTaps in a subscription.
   */
  async virtualNetworkTapsListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTapListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/virtualNetworkTaps";
    return this.request<VirtualNetworkTapListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps`
   * — gets all the VirtualNetworkTaps in a resource group.
   */
  async virtualNetworkTapsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTapListResult> {
    return this.request<VirtualNetworkTapListResult>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../virtualNetworkTaps/{tapName}` — gets information about the
   * specified virtual network tap.
   */
  async virtualNetworkTapsGet(
    params: TapParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTap> {
    return this.request<VirtualNetworkTap>(
      "GET",
      this.tapPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT .../virtualNetworkTaps/{tapName}` — creates or updates a Virtual
   * Network Tap (long-running operation).
   */
  async virtualNetworkTapsCreateOrUpdate(
    params: TapParams,
    body: VirtualNetworkTap,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTap> {
    return this.request<VirtualNetworkTap>(
      "PUT",
      this.tapPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /**
   * `PATCH .../virtualNetworkTaps/{tapName}` — updates the tags of a Virtual
   * Network Tap (long-running operation).
   */
  async virtualNetworkTapsUpdateTags(
    params: TapParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkTap> {
    return this.request<VirtualNetworkTap>(
      "PATCH",
      this.tapPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /**
   * `DELETE .../virtualNetworkTaps/{tapName}` — deletes the specified virtual
   * network tap. A 200/202/204 response resolves to `undefined`.
   */
  async virtualNetworkTapsDelete(
    params: TapParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.tapPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/virtualNetworkTaps"
    );
  }

  private tapPath(params: TapParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.tapName, "tapName")}`;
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
