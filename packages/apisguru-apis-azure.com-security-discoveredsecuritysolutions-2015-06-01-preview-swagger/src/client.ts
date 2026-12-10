/**
 * Zero-dependency TypeScript SDK for the Azure Security Center
 * discovered security solutions API
 * (`apisguru-apis-azure.com-security-discoveredsecuritysolutions-2015-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path of the subscription-wide discovered security solutions collection. */
export const DISCOVERED_SECURITY_SOLUTIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Security/discoveredSecuritySolutions";

/** Path of the location-scoped discovered security solutions collection. */
export const DISCOVERED_SECURITY_SOLUTIONS_BY_HOME_REGION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions";

/** Path of a single discovered security solution. */
export const DISCOVERED_SECURITY_SOLUTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions/{discoveredSecuritySolutionName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: DISCOVERED_SECURITY_SOLUTIONS_PATH, operationId: "DiscoveredSecuritySolutions_List" },
  {
    method: "GET",
    path: DISCOVERED_SECURITY_SOLUTIONS_BY_HOME_REGION_PATH,
    operationId: "DiscoveredSecuritySolutions_ListByHomeRegion",
  },
  { method: "GET", path: DISCOVERED_SECURITY_SOLUTION_PATH, operationId: "DiscoveredSecuritySolutions_Get" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Security family of a discovered solution. */
export type SecurityFamily = "Waf" | "Ngfw" | "SaasWaf" | "Va";

/** Describes an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Describes an Azure resource with a location. */
export interface TrackedResource extends Resource {
  readonly location?: string;
}

/** Properties of a discovered security solution. */
export interface DiscoveredSecuritySolutionProperties {
  /** The security solutions' image offer. */
  readonly offer: string;
  /** The security solutions' image publisher. */
  readonly publisher: string;
  /** The security family of the discovered solution. */
  readonly securityFamily: SecurityFamily;
  /** The security solutions' image sku. */
  readonly sku: string;
}

/** A discovered security solution. */
export interface DiscoveredSecuritySolution extends TrackedResource {
  readonly properties: DiscoveredSecuritySolutionProperties;
}

/** Pageable list of discovered security solutions. */
export interface DiscoveredSecuritySolutionList {
  /** The URI to fetch the next page. */
  readonly nextLink?: string;
  readonly value?: readonly DiscoveredSecuritySolution[];
}

/** Error details returned by the service. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response structure. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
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

/** Parameters of `DiscoveredSecuritySolutions_List`. */
export interface DiscoveredSecuritySolutionsListParams {
  /** Azure subscription ID. */
  readonly subscriptionId: string;
  /** API version for the operation. */
  readonly apiVersion?: string;
}

/** Parameters of `DiscoveredSecuritySolutions_ListByHomeRegion`. */
export interface DiscoveredSecuritySolutionsListByHomeRegionParams {
  /** Azure subscription ID. */
  readonly subscriptionId: string;
  /** The location where ASC stores the data of the subscription. */
  readonly ascLocation: string;
  /** API version for the operation. */
  readonly apiVersion?: string;
}

/** Parameters of `DiscoveredSecuritySolutions_Get`. */
export interface DiscoveredSecuritySolutionsGetParams {
  /** Azure subscription ID. */
  readonly subscriptionId: string;
  /** The name of the resource group within the user's subscription. */
  readonly resourceGroupName: string;
  /** The location where ASC stores the data of the subscription. */
  readonly ascLocation: string;
  /** Name of a discovered security solution. */
  readonly discoveredSecuritySolutionName: string;
  /** API version for the operation. */
  readonly apiVersion?: string;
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
const DEFAULT_API_VERSION = "2015-06-01-preview";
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
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure Security Center discovered security solutions API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.discoveredSecuritySolutionsList({
 *   subscriptionId: "20ff7fc3-e762-44dd-bd96-b71116dcdc23",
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/discoveredSecuritySolutions`
   * (DiscoveredSecuritySolutions_List) — gets discovered security solutions for the subscription.
   */
  async discoveredSecuritySolutionsList(
    params: DiscoveredSecuritySolutionsListParams,
    options: RequestOptions = {}
  ): Promise<DiscoveredSecuritySolutionList> {
    const response = await this.request<DiscoveredSecuritySolutionList>(
      "GET",
      DISCOVERED_SECURITY_SOLUTIONS_PATH,
      {
        pathParams: { subscriptionId: params.subscriptionId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        options,
      }
    );
    return response.data;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions`
   * (DiscoveredSecuritySolutions_ListByHomeRegion) — gets discovered security solutions for the
   * subscription and location.
   */
  async discoveredSecuritySolutionsListByHomeRegion(
    params: DiscoveredSecuritySolutionsListByHomeRegionParams,
    options: RequestOptions = {}
  ): Promise<DiscoveredSecuritySolutionList> {
    const response = await this.request<DiscoveredSecuritySolutionList>(
      "GET",
      DISCOVERED_SECURITY_SOLUTIONS_BY_HOME_REGION_PATH,
      {
        pathParams: { subscriptionId: params.subscriptionId, ascLocation: params.ascLocation },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        options,
      }
    );
    return response.data;
  }

  /**
   * `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions/{discoveredSecuritySolutionName}`
   * (DiscoveredSecuritySolutions_Get) — gets a specific discovered security solution.
   */
  async discoveredSecuritySolutionsGet(
    params: DiscoveredSecuritySolutionsGetParams,
    options: RequestOptions = {}
  ): Promise<DiscoveredSecuritySolution> {
    const response = await this.request<DiscoveredSecuritySolution>("GET", DISCOVERED_SECURITY_SOLUTION_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        ascLocation: params.ascLocation,
        discoveredSecuritySolutionName: params.discoveredSecuritySolutionName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  private prepareHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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

  private async request<T>(method: string, pathTemplate: string, spec: RequestSpec): Promise<ApiResponse<T>> {
    const path = this.buildPath(pathTemplate, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders();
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
