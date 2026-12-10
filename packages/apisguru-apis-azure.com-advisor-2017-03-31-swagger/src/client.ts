/**
 * Zero-dependency TypeScript SDK for the Azure Advisor REST API (2017-03-31).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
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

export interface ShortDescription {
  problem?: string;
  solution?: string;
}

export type RecommendationCategory =
  | "HighAvailability"
  | "Security"
  | "Performance"
  | "Cost"
  | "OperationalExcellence";

export type RecommendationImpact = "High" | "Medium" | "Low";

export type RecommendationRisk = "Error" | "Warning" | "None";

export interface RecommendationProperties {
  category?: RecommendationCategory;
  impact?: RecommendationImpact;
  impactedField?: string;
  impactedValue?: string;
  lastUpdated?: string;
  metadata?: Record<string, object>;
  recommendationTypeId?: string;
  risk?: RecommendationRisk;
  shortDescription?: ShortDescription;
  suppressionIds?: string[];
}

export interface ResourceRecommendationBase extends Resource {
  properties?: RecommendationProperties;
}

export interface ResourceRecommendationBaseListResult {
  nextLink?: string;
  value?: ResourceRecommendationBase[];
}

export interface SuppressionProperties {
  suppressionId?: string;
  ttl?: string;
}

export interface SuppressionContract extends Resource {
  properties?: SuppressionProperties;
}

export interface OperationDisplayInfo {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface OperationEntity {
  display?: OperationDisplayInfo;
  name?: string;
}

export interface OperationEntityListResult {
  nextLink?: string;
  value?: OperationEntity[];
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

export interface RecommendationScope {
  resourceUri: string;
  recommendationId: string;
}

export interface SuppressionScope extends RecommendationScope {
  name: string;
}

export interface ListRecommendationsParams extends SubscriptionScope {
  filter?: string;
  top?: number;
  skipToken?: string;
}

export interface GenerateStatusParams extends SubscriptionScope {
  operationId: string;
}

export interface CreateSuppressionParams extends SuppressionScope {
  body: SuppressionContract;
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
  { method: "GET", path: "/providers/Microsoft.Advisor/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations",
    operationId: "Recommendations_Generate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}",
    operationId: "Recommendations_GetGenerateStatus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations",
    operationId: "Recommendations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions",
    operationId: "Suppressions_List",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}",
    operationId: "Recommendations_Get",
  },
  {
    method: "DELETE",
    path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
    operationId: "Suppressions_Delete",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
    operationId: "Suppressions_Get",
  },
  {
    method: "PUT",
    path: "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
    operationId: "Suppressions_Create",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-31";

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

export class AdvisorClient {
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

  /** Lists all the available Advisor REST API operations. */
  async listOperations(): Promise<OperationEntityListResult | undefined> {
    return this.request<OperationEntityListResult | undefined>(
      "GET",
      "/providers/Microsoft.Advisor/operations",
      {}
    );
  }

  /** Initiates the recommendation generation process for a subscription. */
  async generateRecommendations(params: SubscriptionScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    await this.request<undefined>(
      "POST",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations", {
        subscriptionId,
      }),
      {}
    );
  }

  /** Retrieves the status of the recommendation computation process. */
  async getGenerateStatus(params: GenerateStatusParams): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const operationId = requireValue("operationId", params.operationId);
    await this.request<undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/generateRecommendations/{operationId}",
        { subscriptionId, operationId }
      ),
      {}
    );
  }

  /** Obtains cached recommendations for a subscription. */
  async listRecommendations(
    params: ListRecommendationsParams
  ): Promise<ResourceRecommendationBaseListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ResourceRecommendationBaseListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/recommendations", { subscriptionId }),
      { $filter: params.filter, $top: params.top, $skipToken: params.skipToken }
    );
  }

  /** Retrieves the list of snoozed or dismissed suppressions for a subscription. */
  async listSuppressions(params: SubscriptionScope): Promise<SuppressionContract[] | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<SuppressionContract[] | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Advisor/suppressions", { subscriptionId }),
      {}
    );
  }

  /** Obtains details of a cached recommendation. */
  async getRecommendation(params: RecommendationScope): Promise<ResourceRecommendationBase | undefined> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    const recommendationId = requireValue("recommendationId", params.recommendationId);
    return this.request<ResourceRecommendationBase | undefined>(
      "GET",
      buildPath("/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}", {
        resourceUri,
        recommendationId,
      }),
      {}
    );
  }

  /** Activates a snoozed or dismissed recommendation. */
  async deleteSuppression(params: SuppressionScope): Promise<void> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    const recommendationId = requireValue("recommendationId", params.recommendationId);
    const name = requireValue("name", params.name);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
        { resourceUri, recommendationId, name }
      ),
      {}
    );
  }

  /** Obtains the details of a suppression. */
  async getSuppression(params: SuppressionScope): Promise<SuppressionContract | undefined> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    const recommendationId = requireValue("recommendationId", params.recommendationId);
    const name = requireValue("name", params.name);
    return this.request<SuppressionContract | undefined>(
      "GET",
      buildPath(
        "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
        { resourceUri, recommendationId, name }
      ),
      {}
    );
  }

  /** Creates or updates the snoozed or dismissed status of a recommendation. */
  async createSuppression(params: CreateSuppressionParams): Promise<SuppressionContract | undefined> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    const recommendationId = requireValue("recommendationId", params.recommendationId);
    const name = requireValue("name", params.name);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<SuppressionContract | undefined>(
      "PUT",
      buildPath(
        "/{resourceUri}/providers/Microsoft.Advisor/recommendations/{recommendationId}/suppressions/{name}",
        { resourceUri, recommendationId, name }
      ),
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): AdvisorClient {
  return new AdvisorClient(options);
}
