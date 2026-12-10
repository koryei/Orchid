/**
 * Zero-dependency TypeScript SDK for the Azure MySQL PerformanceRecommendations
 * REST API (2018-06-01). Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

export type AdvisorProperties = Record<string, unknown>;

export interface Advisor extends Resource {
  properties?: AdvisorProperties;
}

export interface AdvisorsResultList {
  nextLink?: string;
  value?: Advisor[];
}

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

export interface RecommendationAction extends Resource {
  properties?: RecommendationActionProperties;
}

export interface RecommendationActionsResultList {
  nextLink?: string;
  value?: RecommendationAction[];
}

export interface RecommendedActionSessionsOperationStatus {
  name?: string;
  startTime?: string;
  status?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface LocationOperationScope extends SubscriptionScope {
  locationName: string;
  operationId: string;
}

export interface ServerScope extends SubscriptionScope {
  resourceGroupName: string;
  serverName: string;
}

export interface AdvisorScope extends ServerScope {
  advisorName: string;
}

export interface RecommendedActionScope extends AdvisorScope {
  recommendedActionName: string;
}

export interface ListRecommendedActionsParams extends AdvisorScope {
  sessionId?: string;
}

export interface CreateRecommendedActionSessionParams extends AdvisorScope {
  databaseName: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}",
    operationId: "LocationBasedRecommendedActionSessionsOperationStatus_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}",
    operationId: "LocationBasedRecommendedActionSessionsResult_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors",
    operationId: "Advisors_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}",
    operationId: "Advisors_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/createRecommendedActionSession",
    operationId: "CreateRecommendedActionSession",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/recommendedActions",
    operationId: "RecommendedActions_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}",
    operationId: "RecommendedActions_Get",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MySQLPerformanceRecommendationsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Recommendation action session operation status. */
  async getRecommendedActionSessionsOperationStatus(
    params: LocationOperationScope
  ): Promise<RecommendedActionSessionsOperationStatus | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const locationName = requireValue("locationName", params.locationName);
    const operationId = requireValue("operationId", params.operationId);
    return this.request<RecommendedActionSessionsOperationStatus | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}",
        { subscriptionId, locationName, operationId }
      ),
      {}
    );
  }

  /** Recommendation action session operation result. */
  async listRecommendedActionSessionsResults(
    params: LocationOperationScope
  ): Promise<RecommendationActionsResultList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const locationName = requireValue("locationName", params.locationName);
    const operationId = requireValue("operationId", params.operationId);
    return this.request<RecommendationActionsResultList | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}",
        { subscriptionId, locationName, operationId }
      ),
      {}
    );
  }

  /** List recommendation action advisors. */
  async listAdvisorsByServer(params: ServerScope): Promise<AdvisorsResultList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    return this.request<AdvisorsResultList | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors",
        { subscriptionId, resourceGroupName, serverName }
      ),
      {}
    );
  }

  /** Get a recommendation action advisor. */
  async getAdvisor(params: AdvisorScope): Promise<Advisor | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    const advisorName = requireValue("advisorName", params.advisorName);
    return this.request<Advisor | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}",
        { subscriptionId, resourceGroupName, serverName, advisorName }
      ),
      {}
    );
  }

  /** Create recommendation action session for the advisor. */
  async createRecommendedActionSession(params: CreateRecommendedActionSessionParams): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    const advisorName = requireValue("advisorName", params.advisorName);
    const databaseName = requireValue("databaseName", params.databaseName);
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/createRecommendedActionSession",
        { subscriptionId, resourceGroupName, serverName, advisorName }
      ),
      { databaseName }
    );
  }

  /** Retrieve recommended actions from the advisor. */
  async listRecommendedActionsByServer(
    params: ListRecommendedActionsParams
  ): Promise<RecommendationActionsResultList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    const advisorName = requireValue("advisorName", params.advisorName);
    return this.request<RecommendationActionsResultList | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/recommendedActions",
        { subscriptionId, resourceGroupName, serverName, advisorName }
      ),
      { sessionId: params.sessionId }
    );
  }

  /** Retrieve a recommended action from the advisor. */
  async getRecommendedAction(params: RecommendedActionScope): Promise<RecommendationAction | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    const advisorName = requireValue("advisorName", params.advisorName);
    const recommendedActionName = requireValue("recommendedActionName", params.recommendedActionName);
    return this.request<RecommendationAction | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}",
        { subscriptionId, resourceGroupName, serverName, advisorName, recommendedActionName }
      ),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): MySQLPerformanceRecommendationsClient {
  return new MySQLPerformanceRecommendationsClient(options);
}
