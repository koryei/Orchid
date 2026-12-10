/**
 * Zero-dependency TypeScript SDK for the Azure MariaDB Performance
 * Recommendations API
 * (`apisguru-apis-azure.com-mariadb-performancerecommendations-2018-06-01-swagger`).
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
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}",
    operationId: "LocationBasedRecommendedActionSessionsOperationStatus_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}",
    operationId: "LocationBasedRecommendedActionSessionsResult_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors",
    operationId: "Advisors_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}",
    operationId: "Advisors_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}/createRecommendedActionSession",
    operationId: "CreateRecommendedActionSession",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}/recommendedActions",
    operationId: "RecommendedActions_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}",
    operationId: "RecommendedActions_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager proxy resource. */
export interface ArmProxyResource {
  id?: string;
  name?: string;
  type?: string;
}

/** The properties of a recommendation action advisor. */
export interface AdvisorProperties {
  [key: string]: unknown;
}

/** Represents a recommendation action advisor. */
export interface Advisor extends ArmProxyResource {
  properties?: AdvisorProperties;
}

/** A list of recommendation action advisors. */
export interface AdvisorsResultList {
  value?: Advisor[];
  nextLink?: string;
}

/** The properties of a recommendation action. */
export interface RecommendationActionProperties {
  actionId?: number;
  advisorName?: string;
  createdTime?: string;
  details?: Record<string, string>;
  expirationTime?: string;
  reason?: string;
  recommendationType?: string;
  sessionId?: string;
}

/** Represents a Recommendation Action. */
export interface RecommendationAction extends ArmProxyResource {
  properties?: RecommendationActionProperties;
}

/** A list of recommendation actions. */
export interface RecommendationActionsResultList {
  value?: RecommendationAction[];
  nextLink?: string;
}

/** Recommendation action session operation status. */
export interface RecommendedActionSessionsOperationStatus {
  name?: string;
  startTime?: string;
  status?: string;
}

/** The ARM error body returned for failed requests. */
export interface ArmErrorResponseBody {
  code?: string;
  message?: string;
}

/** The ARM error envelope returned for failed requests. */
export interface ArmErrorResponse {
  error?: ArmErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2018-06-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Path parameters shared by every server-scoped operation. */
export interface ServerScopedParams {
  subscriptionId?: string;
  resourceGroupName: string;
  serverName: string;
}

/** Options accepted by `RecommendedActions_ListByServer`. */
export interface ListRecommendedActionsParams extends ServerScopedParams {
  advisorName: string;
  sessionId?: string;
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
const DEFAULT_API_VERSION = "2018-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure MariaDB Performance Recommendations API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const advisors = await client.listAdvisors({ resourceGroupName: "rg", serverName: "srv" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private serverBase(params: ServerScopedParams): string {
    const sub = this.subscriptionOf(params.subscriptionId);
    return `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
      params.resourceGroupName
    )}/providers/Microsoft.DBforMariaDB/servers/${encodeSegment(params.serverName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}`. */
  async getRecommendedActionSessionOperationStatus(
    locationName: string,
    operationId: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RecommendedActionSessionsOperationStatus> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<RecommendedActionSessionsOperationStatus>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.DBforMariaDB/locations/${encodeSegment(
        locationName
      )}/recommendedActionSessionsAzureAsyncOperation/${encodeSegment(operationId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}`. */
  async listRecommendedActionSessionResults(
    locationName: string,
    operationId: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RecommendationActionsResultList> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<RecommendationActionsResultList>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.DBforMariaDB/locations/${encodeSegment(
        locationName
      )}/recommendedActionSessionsOperationResults/${encodeSegment(operationId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../servers/{serverName}/advisors` — list recommendation action advisors. */
  async listAdvisors(params: ServerScopedParams, options: RequestOptions = {}): Promise<AdvisorsResultList> {
    return this.request<AdvisorsResultList>("GET", `${this.serverBase(params)}/advisors`, {}, undefined, options);
  }

  /** `GET .../servers/{serverName}/advisors/{advisorName}` — get a recommendation action advisor. */
  async getAdvisor(
    params: ServerScopedParams & { advisorName: string },
    options: RequestOptions = {}
  ): Promise<Advisor> {
    return this.request<Advisor>(
      "GET",
      `${this.serverBase(params)}/advisors/${encodeSegment(params.advisorName)}`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../advisors/{advisorName}/createRecommendedActionSession` — create a recommendation action session. */
  async createRecommendedActionSession(
    params: ServerScopedParams & { advisorName: string; databaseName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.serverBase(params)}/advisors/${encodeSegment(params.advisorName)}/createRecommendedActionSession`,
      { databaseName: params.databaseName },
      undefined,
      options
    );
  }

  /** `GET .../advisors/{advisorName}/recommendedActions` — retrieve recommended actions from the advisor. */
  async listRecommendedActions(
    params: ListRecommendedActionsParams,
    options: RequestOptions = {}
  ): Promise<RecommendationActionsResultList> {
    return this.request<RecommendationActionsResultList>(
      "GET",
      `${this.serverBase(params)}/advisors/${encodeSegment(params.advisorName)}/recommendedActions`,
      { sessionId: params.sessionId },
      undefined,
      options
    );
  }

  /** `GET .../advisors/{advisorName}/recommendedActions/{recommendedActionName}`. */
  async getRecommendedAction(
    params: ServerScopedParams & { advisorName: string; recommendedActionName: string },
    options: RequestOptions = {}
  ): Promise<RecommendationAction> {
    return this.request<RecommendationAction>(
      "GET",
      `${this.serverBase(params)}/advisors/${encodeSegment(params.advisorName)}/recommendedActions/${encodeSegment(
        params.recommendedActionName
      )}`,
      {},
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
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
