/**
 * Zero-dependency TypeScript SDK for the Azure Traffic Manager analytics API
 * (`apisguru-apis-azure.com-trafficmanager-trafficmanageranalytics-2017-09-01-preview-swagger`).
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
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys",
    operationId: "TrafficManagerUserMetricsKeys_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys",
    operationId: "TrafficManagerUserMetricsKeys_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys",
    operationId: "TrafficManagerUserMetricsKeys_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}",
    operationId: "HeatMap_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The core properties of an ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An error returned by the Azure Resource Manager. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** The ARM error envelope. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** The result of a delete operation. */
export interface DeleteOperationResult {
  readonly boolean?: boolean;
}

/** Class representing a Traffic Manager Real User Metrics key response. */
export interface TrafficManagerUserMetricsKeyModel extends Resource {
  readonly key?: string;
}

/** A sparse representation of a Traffic Manager endpoint inside a HeatMap. */
export interface HeatMapEndpoint {
  readonly endpointId?: number;
  readonly resourceId?: string;
}

/** Query experience properties of a HeatMap. */
export interface QueryExperience {
  readonly endpointId: number;
  readonly queryCount: number;
  readonly latency?: number;
}

/** Traffic flow properties of a HeatMap. */
export interface TrafficFlow {
  readonly latitude?: number;
  readonly longitude?: number;
  readonly sourceIp?: string;
  readonly queryExperiences?: readonly QueryExperience[];
}

/** Class representing Traffic Manager HeatMap properties. */
export interface HeatMapProperties {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly endpoints?: readonly HeatMapEndpoint[];
  readonly trafficFlows?: readonly TrafficFlow[];
}

/** Class representing a Traffic Manager HeatMap. */
export interface HeatMapModel extends Resource {
  readonly properties?: HeatMapProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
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
  /** The Azure subscription identifier (path parameter). */
  subscriptionId: string;
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of `HeatMap_Get`. */
export interface HeatMapParams extends CommonParams {
  /** The name of the resource group containing the Traffic Manager profile. */
  resourceGroupName: string;
  /** The name of the Traffic Manager profile. */
  profileName: string;
  /** The type of HeatMap for the Traffic Manager profile. */
  heatMapType: string;
  /** The top left latitude,longitude pair of the rectangular viewport to query for. */
  topLeft?: readonly number[];
  /** The bottom right latitude,longitude pair of the rectangular viewport to query for. */
  botRight?: readonly number[];
}

/** Error thrown for non-2xx responses. */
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
const DEFAULT_API_VERSION = "2017-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const USER_METRICS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys";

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

function pair(value: readonly number[] | undefined): string | undefined {
  if (value === undefined || value.length === 0) {
    return undefined;
  }
  return value.join(",");
}

/**
 * Typed client for Azure Traffic Manager analytics.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const heatMap = await client.heatMapGet({ subscriptionId: sub, resourceGroupName: rg, profileName: p, heatMapType: "default" });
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

  /** `DELETE` the subscription-level Real User Metrics key. */
  async trafficManagerUserMetricsKeysDelete(
    params: CommonParams
  ): Promise<DeleteOperationResult | undefined> {
    return this.json<DeleteOperationResult | undefined>(
      "DELETE",
      this.userMetricsPath(params.subscriptionId),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET` the subscription-level Real User Metrics key. */
  async trafficManagerUserMetricsKeysGet(
    params: CommonParams
  ): Promise<TrafficManagerUserMetricsKeyModel> {
    return this.json<TrafficManagerUserMetricsKeyModel>(
      "GET",
      this.userMetricsPath(params.subscriptionId),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT` (create or update) the subscription-level Real User Metrics key. */
  async trafficManagerUserMetricsKeysCreateOrUpdate(
    params: CommonParams
  ): Promise<TrafficManagerUserMetricsKeyModel> {
    return this.json<TrafficManagerUserMetricsKeyModel>(
      "PUT",
      this.userMetricsPath(params.subscriptionId),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET` the latest HeatMap of a Traffic Manager profile. */
  async heatMapGet(params: HeatMapParams): Promise<HeatMapModel> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Network/trafficmanagerprofiles/${encodeSegment(params.profileName, "profileName")}` +
      `/heatMaps/${encodeSegment(params.heatMapType, "heatMapType")}`;
    return this.json<HeatMapModel>(
      "GET",
      path,
      { ...this.query(params), topLeft: pair(params.topLeft), botRight: pair(params.botRight) },
      undefined,
      params.signal
    );
  }

  private userMetricsPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/trafficManagerUserMetricsKeys";
  }

  private query(params: CommonParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, query, body, signal);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Path template of the subscription-level Real User Metrics key operations. */
export const USER_METRICS_KEYS_PATH = USER_METRICS_PATH;
