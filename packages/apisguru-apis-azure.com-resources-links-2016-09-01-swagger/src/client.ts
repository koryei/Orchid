/**
 * Zero-dependency TypeScript SDK for the Azure Resource Links management API
 * (`apisguru-apis-azure.com-resources-links-2016-09-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Resources/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/links",
    operationId: "ResourceLinks_ListAtSubscription",
  },
  { method: "DELETE", path: "/{linkId}", operationId: "ResourceLinks_Delete" },
  { method: "GET", path: "/{linkId}", operationId: "ResourceLinks_Get" },
  { method: "PUT", path: "/{linkId}", operationId: "ResourceLinks_CreateOrUpdate" },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Resources/links",
    operationId: "ResourceLinks_ListAtSourceScope",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Display metadata of one Microsoft.Resources operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Microsoft.Resources operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list Microsoft.Resources operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The resource link properties. */
export interface ResourceLinkProperties {
  readonly notes?: string;
  readonly sourceId?: string;
  readonly targetId: string;
}

/** The resource link. */
export interface ResourceLink {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ResourceLinkProperties;
  readonly type?: unknown;
}

/** List of resource links. */
export interface ResourceLinkResult {
  readonly nextLink?: string;
  readonly value: readonly ResourceLink[];
}

/** Resource link filter. */
export interface ResourceLinkFilter {
  readonly targetId: string;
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

/** Options accepted by `ResourceLinks_ListAtSubscription`. */
export interface ResourceLinksListAtSubscriptionParams {
  subscriptionId: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by the per-link operations. */
export interface ResourceLinkParams {
  linkId: string;
  apiVersion?: string;
}

/** Options accepted by `ResourceLinks_CreateOrUpdate`. */
export interface ResourceLinkCreateOrUpdateParams extends ResourceLinkParams {
  body: ResourceLink;
}

/** Options accepted by `ResourceLinks_ListAtSourceScope`. */
export interface ResourceLinksListAtSourceScopeParams {
  scope: string;
  filter?: string;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2016-09-01";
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

/**
 * The Azure ARM `linkId`/`scope` parameters are declared with
 * `x-ms-skip-url-encoding`, so their slashes stay literal. Normalise the value
 * to a single leading slash and reject traversal segments.
 */
function normalizeArmPath(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${label}`);
  }
  const trimmed = value.replace(/\/+$/, "");
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  for (const segment of withSlash.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error(`Invalid path traversal segment in ${label}`);
    }
  }
  return withSlash;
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
 * Typed client for the Azure Resource Links management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const links = await client.resourceLinksListAtSubscription({ subscriptionId: sub });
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

  /** `GET /providers/Microsoft.Resources/operations` — list available Microsoft.Resources operations. */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Resources/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/links` — all links for a subscription. */
  async resourceLinksListAtSubscription(
    params: ResourceLinksListAtSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ResourceLinkResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Resources/links`;
    return this.request<ResourceLinkResult>(
      "GET",
      path,
      { "$filter": params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{linkId}` — get a resource link by its fully qualified ID. */
  async resourceLinksGet(params: ResourceLinkParams, options: RequestOptions = {}): Promise<ResourceLink> {
    return this.request<ResourceLink>(
      "GET",
      normalizeArmPath(params.linkId, "linkId"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /{linkId}` — create or update a resource link between two resources. */
  async resourceLinksCreateOrUpdate(
    params: ResourceLinkCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ResourceLink> {
    return this.request<ResourceLink>(
      "PUT",
      normalizeArmPath(params.linkId, "linkId"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE /{linkId}` — delete a resource link. */
  async resourceLinksDelete(params: ResourceLinkParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      normalizeArmPath(params.linkId, "linkId"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Resources/links` — links at and below a source scope. */
  async resourceLinksListAtSourceScope(
    params: ResourceLinksListAtSourceScopeParams,
    options: RequestOptions = {}
  ): Promise<ResourceLinkResult> {
    const path = `${normalizeArmPath(params.scope, "scope")}/providers/Microsoft.Resources/links`;
    return this.request<ResourceLinkResult>(
      "GET",
      path,
      { "$filter": params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
