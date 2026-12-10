/**
 * Zero-dependency TypeScript SDK for the Azure Resource Health management API
 * (`apisguru-apis-azure.com-resourcehealth-2015-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Resource Health OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ResourceHealth/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses",
    operationId: "AvailabilityStatuses_ListBySubscriptionId",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses",
    operationId: "AvailabilityStatuses_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses",
    operationId: "AvailabilityStatuses_List",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current",
    operationId: "AvailabilityStatuses_GetByResource",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses",
    operationId: "ChildAvailabilityStatuses_List",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses/current",
    operationId: "ChildAvailabilityStatuses_GetByResource",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childResources",
    operationId: "ChildResources_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Recommended action for the current availability state. */
export interface RecommendedAction {
  readonly action?: string;
  readonly actionUrl?: string;
  readonly actionUrlText?: string;
}

/** Annotation describing a change from Unavailable to Available. */
export interface RecentlyResolvedState {
  readonly resolvedTime?: string;
  readonly unavailabilitySummary?: string;
  readonly unavailableOccurredTime?: string;
}

/** Properties of a service impacting event. */
export interface ServiceImpactingEventIncidentProperties {
  readonly incidentType?: string;
  readonly region?: string;
  readonly service?: string;
  readonly title?: string;
}

/** Status of a service impacting event. */
export interface ServiceImpactingEventStatus {
  readonly value?: string;
}

/** A service impacting event that may affect resource health. */
export interface ServiceImpactingEvent {
  readonly correlationId?: string;
  readonly eventStartTime?: string;
  readonly eventStatusLastModifiedTime?: string;
  readonly incidentProperties?: ServiceImpactingEventIncidentProperties;
  readonly status?: ServiceImpactingEventStatus;
}

/** Properties of an availability state. */
export interface AvailabilityStatusProperties {
  readonly availabilityState?: "Available" | "Unavailable" | "Unknown";
  readonly detailedStatus?: string;
  readonly isArmResource?: boolean;
  readonly occuredTime?: string;
  readonly reasonChronicity?: "Transient" | "Persistent";
  readonly reasonType?: string;
  readonly recentlyResolvedState?: RecentlyResolvedState;
  readonly recommendedActions?: readonly RecommendedAction[];
  readonly reportedTime?: string;
  readonly resolutionETA?: string;
  readonly rootCauseAttributionTime?: string;
  readonly serviceImpactingEvents?: readonly ServiceImpactingEvent[];
  readonly summary?: string;
}

/** Availability status of a resource. */
export interface AvailabilityStatus {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: AvailabilityStatusProperties;
  readonly type?: string;
}

/** The list availabilityStatus operation response. */
export interface AvailabilityStatusListResult {
  readonly nextLink?: string;
  readonly value: readonly AvailabilityStatus[];
}

/** Display properties of an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Operation available in the resourcehealth resource provider. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Lists the operations response. */
export interface OperationListResult {
  readonly value: readonly Operation[];
}

/** Error details returned by the service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: string;
  readonly message?: string;
}

/** Constructor options for {@link ResourceHealthClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-01-01`. */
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

/** Optional OData query parameters shared by the availability status operations. */
export interface HealthQuery {
  /** OData filter applied to the operation. */
  readonly filter?: string;
  /** `$expand=recommendedactions` expands recommended actions in the response. */
  readonly expand?: string;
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
const DEFAULT_API_VERSION = "2015-01-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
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

/**
 * `resourceUri` is a fully qualified Azure resource ID with
 * `x-ms-skip-url-encoding: true`: slashes stay structural while every
 * segment is still validated and percent-encoded.
 */
function encodeResourceUri(key: string, value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    segments.push(encodeSegment(key, part));
  }
  if (segments.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return segments.join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(PATH_PARAM, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return key === "resourceUri" ? encodeResourceUri(key, value) : encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Resource Health management API.
 *
 * @example
 * const client = new ResourceHealthClient({ token: process.env.AZURE_TOKEN });
 * const statuses = await client.listAvailabilityStatusesBySubscription(subscriptionId);
 */
export class ResourceHealthClient {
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

  /** `GET /providers/Microsoft.ResourceHealth/operations` - lists available provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.ResourceHealth/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses`. */
  async listAvailabilityStatusesBySubscription(
    subscriptionId: string,
    query: HealthQuery = {},
    options: RequestOptions = {}
  ): Promise<AvailabilityStatusListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      { subscriptionId }
    );
    return this.send<AvailabilityStatusListResult>("GET", path, {
      query: { "$filter": query.filter, "$expand": query.expand },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses`. */
  async listAvailabilityStatusesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    query: HealthQuery = {},
    options: RequestOptions = {}
  ): Promise<AvailabilityStatusListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses",
      { subscriptionId, resourceGroupName }
    );
    return this.send<AvailabilityStatusListResult>("GET", path, {
      query: { "$filter": query.filter, "$expand": query.expand },
      signal: options.signal,
    });
  }

  /** `GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses` - historical statuses. */
  async listAvailabilityStatuses(
    resourceUri: string,
    query: HealthQuery = {},
    options: RequestOptions = {}
  ): Promise<AvailabilityStatusListResult> {
    const path = fillPath("/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses", { resourceUri });
    return this.send<AvailabilityStatusListResult>("GET", path, {
      query: { "$filter": query.filter, "$expand": query.expand },
      signal: options.signal,
    });
  }

  /** `GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current`. */
  async getAvailabilityStatus(
    resourceUri: string,
    query: HealthQuery = {},
    options: RequestOptions = {}
  ): Promise<AvailabilityStatus> {
    const path = fillPath("/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current", {
      resourceUri,
    });
    return this.send<AvailabilityStatus>("GET", path, {
      query: { "$filter": query.filter, "$expand": query.expand },
      signal: options.signal,
    });
  }

  /** `GET /{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses`. */
  async listChildAvailabilityStatuses(
    resourceUri: string,
    query: HealthQuery = {},
    options: RequestOptions = {}
  ): Promise<AvailabilityStatusListResult> {
    const path = fillPath("/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses", {
      resourceUri,
    });
    return this.send<AvailabilityStatusListResult>("GET", path, {
      query: { "$filter": query.filter, "$expand": query.expand },
      signal: options.signal,
    });
  }

  /** `GET /{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses/current`. */
  async getChildAvailabilityStatus(
    resourceUri: string,
    query: HealthQuery = {},
    options: RequestOptions = {}
  ): Promise<AvailabilityStatus> {
    const path = fillPath("/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses/current", {
      resourceUri,
    });
    return this.send<AvailabilityStatus>("GET", path, {
      query: { "$filter": query.filter, "$expand": query.expand },
      signal: options.signal,
    });
  }

  /** `GET /{resourceUri}/providers/Microsoft.ResourceHealth/childResources` - children current health. */
  async listChildResources(
    resourceUri: string,
    query: HealthQuery = {},
    options: RequestOptions = {}
  ): Promise<AvailabilityStatusListResult> {
    const path = fillPath("/{resourceUri}/providers/Microsoft.ResourceHealth/childResources", { resourceUri });
    return this.send<AvailabilityStatusListResult>("GET", path, {
      query: { "$filter": query.filter, "$expand": query.expand },
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...options.query });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return { status: response.status, data: parsed };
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

/** Convenience factory mirroring `new ResourceHealthClient(options)`. */
export function createClient(options: ClientOptions = {}): ResourceHealthClient {
  return new ResourceHealthClient(options);
}
