/**
 * Zero-dependency TypeScript SDK for the Azure Security Center external
 * security solutions API
 * (`apisguru-apis-azure.com-security-externalsecuritysolutions-2015-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions";
const LIST_BY_HOME_REGION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions";
const GET_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions/{externalSecuritySolutionsName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIST_PATH, operationId: "ExternalSecuritySolutions_List" },
  { method: "GET", path: LIST_BY_HOME_REGION_PATH, operationId: "ExternalSecuritySolutions_ListByHomeRegion" },
  { method: "GET", path: GET_PATH, operationId: "ExternalSecuritySolutions_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The kind of the external solution. */
export type ExternalSecuritySolutionKind = "CEF" | "ATA" | "AAD";

/** The connectivity state of an external AAD solution. */
export type AadConnectivityState = "Discovered" | "NotLicensed" | "Connected";

/** Represents an OMS workspace to which the solution is connected. */
export interface ConnectedWorkspace {
  readonly id?: string;
}

/** The solution properties (correspond to the solution kind). */
export interface ExternalSecuritySolutionProperties {
  readonly deviceType?: string;
  readonly deviceVendor?: string;
  readonly workspace?: ConnectedWorkspace;
  readonly connectivityState?: AadConnectivityState;
  readonly lastEventReceived?: string;
  readonly agent?: string;
  readonly hostname?: string;
  readonly [key: string]: unknown;
}

/** Represents a security solution external to Azure Security Center. */
export interface ExternalSecuritySolution {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly kind?: ExternalSecuritySolutionKind;
  readonly properties?: ExternalSecuritySolutionProperties;
}

/** A page of external security solutions. */
export interface ExternalSecuritySolutionList {
  readonly value?: readonly ExternalSecuritySolution[];
  readonly nextLink?: string;
}

/** Parameters shared by every operation of this API. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Parameters of the subscription-and-location listing operation. */
export interface HomeRegionParams extends SubscriptionParams {
  readonly ascLocation: string;
}

/** Parameters of the single-solution lookup operation. */
export interface GetParams extends HomeRegionParams {
  readonly resourceGroupName: string;
  readonly externalSecuritySolutionsName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2015-06-01-preview`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as an `Authorization` header. */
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
const UNSAFE_SEGMENT = /[\u0000-\u001f\u007f/\\]/;

function pathSegment(value: string | undefined, name: string): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (UNSAFE_SEGMENT.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return value;
}

function expandPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z]+)\}/g, (_match: string, key: string): string =>
    encodeURIComponent(pathSegment(params[key], key))
  );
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
 * Typed client for the Azure Security Center external security solutions API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listExternalSecuritySolutions({ subscriptionId: "20ff7fc3-e762-44dd-bd96-b71116dcdc23" });
 */
export class OrchidClient {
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
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = expandPath(pathTemplate, pathParams);
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions` */
  async listExternalSecuritySolutions(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ExternalSecuritySolutionList> {
    return this.request<ExternalSecuritySolutionList>(
      "GET",
      LIST_PATH,
      { subscriptionId: params.subscriptionId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions` */
  async listExternalSecuritySolutionsByHomeRegion(
    params: HomeRegionParams,
    options: RequestOptions = {}
  ): Promise<ExternalSecuritySolutionList> {
    return this.request<ExternalSecuritySolutionList>(
      "GET",
      LIST_BY_HOME_REGION_PATH,
      { subscriptionId: params.subscriptionId, ascLocation: params.ascLocation },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions/{externalSecuritySolutionsName}` */
  async getExternalSecuritySolution(
    params: GetParams,
    options: RequestOptions = {}
  ): Promise<ExternalSecuritySolution> {
    return this.request<ExternalSecuritySolution>(
      "GET",
      GET_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        ascLocation: params.ascLocation,
        externalSecuritySolutionsName: params.externalSecuritySolutionsName,
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
