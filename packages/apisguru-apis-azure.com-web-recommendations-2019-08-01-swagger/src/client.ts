/**
 * Zero-dependency TypeScript SDK for the Azure Web Apps Recommendations API
 * (Microsoft.Web, api-version 2019-08-01).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface AzureResource {
  id?: string;
  kind?: string;
  name?: string;
  type?: string;
}

export type Channels = "Notification" | "Api" | "Email" | "Webhook" | "All";

export type NotificationLevel = "Critical" | "Warning" | "Information" | "NonUrgentSuggestion";

export type ResourceScopeType = "ServerFarm" | "Subscription" | "WebSite";

export interface RecommendationProperties {
  actionName?: string;
  bladeName?: string;
  categoryTags?: string[];
  channels?: Channels;
  creationTime?: string;
  displayName?: string;
  enabled?: number;
  endTime?: string;
  extensionName?: string;
  forwardLink?: string;
  isDynamic?: boolean;
  level?: NotificationLevel;
  message?: string;
  nextNotificationTime?: string;
  notificationExpirationTime?: string;
  notifiedTime?: string;
  recommendationId?: string;
  resourceId?: string;
  resourceScope?: ResourceScopeType;
  ruleName?: string;
  score?: number;
  startTime?: string;
  states?: string[];
}

export interface Recommendation extends AzureResource {
  properties?: RecommendationProperties;
}

export interface RecommendationCollection {
  nextLink?: string;
  value: Recommendation[];
}

export interface RecommendationRuleProperties {
  actionName?: string;
  bladeName?: string;
  categoryTags?: string[];
  channels?: Channels;
  description?: string;
  displayName?: string;
  extensionName?: string;
  forwardLink?: string;
  isDynamic?: boolean;
  level?: NotificationLevel;
  message?: string;
  recommendationId?: string;
  recommendationName?: string;
}

export interface RecommendationRule extends AzureResource {
  properties?: RecommendationRuleProperties;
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

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface HostingEnvironmentScope extends ResourceGroupScope {
  hostingEnvironmentName: string;
}

export interface SiteScope extends ResourceGroupScope {
  siteName: string;
}

export interface RecommendationNameScope {
  name: string;
}

export interface FilterOptions {
  filter?: string;
  featured?: boolean;
}

export interface SubscriptionListParams extends SubscriptionScope, FilterOptions {}

export interface HistoryParams extends FilterOptions {
  expiredOnly?: boolean;
}

export interface HostingEnvironmentHistoryParams extends HostingEnvironmentScope, HistoryParams {}

export interface HostingEnvironmentListParams extends HostingEnvironmentScope, FilterOptions {}

export interface HostingEnvironmentRuleParams extends HostingEnvironmentScope, RecommendationNameScope {
  updateSeen?: boolean;
  recommendationId?: string;
}

export interface HostingEnvironmentActionParams extends HostingEnvironmentScope {
  environmentName: string;
}

export interface HostingEnvironmentDisableParams extends HostingEnvironmentActionParams, RecommendationNameScope {}

export interface SiteHistoryParams extends SiteScope, HistoryParams {}

export interface SiteListParams extends SiteScope, FilterOptions {}

export interface SiteRuleParams extends SiteScope, RecommendationNameScope {
  updateSeen?: boolean;
  recommendationId?: string;
}

export type QueryValue = string | number | boolean | undefined;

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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations",
    operationId: "Recommendations_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/reset",
    operationId: "Recommendations_ResetAllFilters",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/{name}/disable",
    operationId: "Recommendations_DisableRecommendationForSubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendationHistory",
    operationId: "Recommendations_ListHistoryForHostingEnvironment",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations",
    operationId: "Recommendations_ListRecommendedRulesForHostingEnvironment",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/disable",
    operationId: "Recommendations_DisableAllForHostingEnvironment",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/reset",
    operationId: "Recommendations_ResetAllFiltersForHostingEnvironment",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/{name}",
    operationId: "Recommendations_GetRuleDetailsByHostingEnvironment",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/{name}/disable",
    operationId: "Recommendations_DisableRecommendationForHostingEnvironment",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendationHistory",
    operationId: "Recommendations_ListHistoryForWebApp",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations",
    operationId: "Recommendations_ListRecommendedRulesForWebApp",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/disable",
    operationId: "Recommendations_DisableAllForWebApp",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/reset",
    operationId: "Recommendations_ResetAllFiltersForWebApp",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}",
    operationId: "Recommendations_GetRuleDetailsByWebApp",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}/disable",
    operationId: "Recommendations_DisableRecommendationForSite",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";

/** Rejects path segments that could escape the intended resource path. */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Substitutes `{placeholders}` in an OpenAPI path template. */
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

function parseBody(text: string, status: number, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError(`Malformed JSON response (${status})`, status, text);
    return text;
  }
}

export class WebRecommendationsClient {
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

  private buildUrl(path: string, query: Record<string, QueryValue>): string {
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
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(method: string, path: string, query: Record<string, QueryValue>): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.status, response.ok);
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
          await delay(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1));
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

  /** List all recommendations for a subscription. */
  async listSubscriptionRecommendations(
    params: SubscriptionListParams
  ): Promise<RecommendationCollection | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<RecommendationCollection | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations", { subscriptionId }),
      { featured: params.featured, $filter: params.filter }
    );
  }

  /** Reset all recommendation opt-out settings for a subscription. */
  async resetAllFiltersForSubscription(params: SubscriptionScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    await this.request<undefined>(
      "POST",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/reset", {
        subscriptionId,
      }),
      {}
    );
  }

  /** Disable the specified rule for a subscription. */
  async disableRecommendationForSubscription(params: SubscriptionScope & RecommendationNameScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const name = requireValue("name", params.name);
    await this.request<undefined>(
      "POST",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Web/recommendations/{name}/disable", {
        subscriptionId,
        name,
      }),
      {}
    );
  }

  /** Get past recommendations for a hosting environment, optionally by time range. */
  async listHistoryForHostingEnvironment(
    params: HostingEnvironmentHistoryParams
  ): Promise<RecommendationCollection | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const hostingEnvironmentName = requireValue("hostingEnvironmentName", params.hostingEnvironmentName);
    return this.request<RecommendationCollection | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendationHistory",
        { subscriptionId, resourceGroupName, hostingEnvironmentName }
      ),
      { expiredOnly: params.expiredOnly, $filter: params.filter }
    );
  }

  /** Get all recommendations for a hosting environment. */
  async listRecommendedRulesForHostingEnvironment(
    params: HostingEnvironmentListParams
  ): Promise<RecommendationCollection | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const hostingEnvironmentName = requireValue("hostingEnvironmentName", params.hostingEnvironmentName);
    return this.request<RecommendationCollection | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations",
        { subscriptionId, resourceGroupName, hostingEnvironmentName }
      ),
      { featured: params.featured, $filter: params.filter }
    );
  }

  /** Disable all recommendations for a hosting environment. */
  async disableAllForHostingEnvironment(params: HostingEnvironmentActionParams): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const hostingEnvironmentName = requireValue("hostingEnvironmentName", params.hostingEnvironmentName);
    const environmentName = requireValue("environmentName", params.environmentName);
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/disable",
        { subscriptionId, resourceGroupName, hostingEnvironmentName }
      ),
      { environmentName }
    );
  }

  /** Reset all recommendation opt-out settings for a hosting environment. */
  async resetAllFiltersForHostingEnvironment(params: HostingEnvironmentActionParams): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const hostingEnvironmentName = requireValue("hostingEnvironmentName", params.hostingEnvironmentName);
    const environmentName = requireValue("environmentName", params.environmentName);
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/reset",
        { subscriptionId, resourceGroupName, hostingEnvironmentName }
      ),
      { environmentName }
    );
  }

  /** Get a recommendation rule for a hosting environment. */
  async getRuleDetailsByHostingEnvironment(
    params: HostingEnvironmentRuleParams
  ): Promise<RecommendationRule | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const hostingEnvironmentName = requireValue("hostingEnvironmentName", params.hostingEnvironmentName);
    const name = requireValue("name", params.name);
    return this.request<RecommendationRule | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/{name}",
        { subscriptionId, resourceGroupName, hostingEnvironmentName, name }
      ),
      { updateSeen: params.updateSeen, recommendationId: params.recommendationId }
    );
  }

  /** Disable the specific rule for a hosting environment permanently. */
  async disableRecommendationForHostingEnvironment(params: HostingEnvironmentDisableParams): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const hostingEnvironmentName = requireValue("hostingEnvironmentName", params.hostingEnvironmentName);
    const name = requireValue("name", params.name);
    const environmentName = requireValue("environmentName", params.environmentName);
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{hostingEnvironmentName}/recommendations/{name}/disable",
        { subscriptionId, resourceGroupName, hostingEnvironmentName, name }
      ),
      { environmentName }
    );
  }

  /** Get past recommendations for a web app, optionally by time range. */
  async listHistoryForWebApp(params: SiteHistoryParams): Promise<RecommendationCollection | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const siteName = requireValue("siteName", params.siteName);
    return this.request<RecommendationCollection | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendationHistory",
        { subscriptionId, resourceGroupName, siteName }
      ),
      { expiredOnly: params.expiredOnly, $filter: params.filter }
    );
  }

  /** Get all recommendations for a web app. */
  async listRecommendedRulesForWebApp(params: SiteListParams): Promise<RecommendationCollection | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const siteName = requireValue("siteName", params.siteName);
    return this.request<RecommendationCollection | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations",
        { subscriptionId, resourceGroupName, siteName }
      ),
      { featured: params.featured, $filter: params.filter }
    );
  }

  /** Disable all recommendations for a web app. */
  async disableAllForWebApp(params: SiteScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const siteName = requireValue("siteName", params.siteName);
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/disable",
        { subscriptionId, resourceGroupName, siteName }
      ),
      {}
    );
  }

  /** Reset all recommendation opt-out settings for a web app. */
  async resetAllFiltersForWebApp(params: SiteScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const siteName = requireValue("siteName", params.siteName);
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/reset",
        { subscriptionId, resourceGroupName, siteName }
      ),
      {}
    );
  }

  /** Get a recommendation rule for a web app. */
  async getRuleDetailsByWebApp(params: SiteRuleParams): Promise<RecommendationRule | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const siteName = requireValue("siteName", params.siteName);
    const name = requireValue("name", params.name);
    return this.request<RecommendationRule | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}",
        { subscriptionId, resourceGroupName, siteName, name }
      ),
      { updateSeen: params.updateSeen, recommendationId: params.recommendationId }
    );
  }

  /** Disable the specific rule for a web site permanently. */
  async disableRecommendationForSite(params: SiteScope & RecommendationNameScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const siteName = requireValue("siteName", params.siteName);
    const name = requireValue("name", params.name);
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/recommendations/{name}/disable",
        { subscriptionId, resourceGroupName, siteName, name }
      ),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): WebRecommendationsClient {
  return new WebRecommendationsClient(options);
}
