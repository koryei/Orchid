/**
 * Zero-dependency TypeScript SDK for the Azure Security Center alerts API (2019-01-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface AzureResource {
  id?: string;
  name?: string;
  type?: string;
}

export interface AlertConfidenceReason {
  reason?: string;
  type?: string;
}

export interface AlertEntity {
  type?: string;
  [key: string]: unknown;
}

export type AlertExtendedProperties = Record<string, unknown>;

export type ReportedSeverity = "Informational" | "Low" | "Medium" | "High";

export interface AlertProperties {
  actionTaken?: string;
  alertDisplayName?: string;
  alertName?: string;
  associatedResource?: string;
  canBeInvestigated?: boolean;
  compromisedEntity?: string;
  confidenceReasons?: AlertConfidenceReason[];
  confidenceScore?: number;
  correlationKey?: string;
  description?: string;
  detectedTimeUtc?: string;
  entities?: AlertEntity[];
  extendedProperties?: AlertExtendedProperties;
  instanceId?: string;
  isIncident?: boolean;
  remediationSteps?: string;
  reportedSeverity?: ReportedSeverity;
  reportedTimeUtc?: string;
  state?: string;
  subscriptionId?: string;
  systemSource?: string;
  vendorName?: string;
  workspaceArmId?: string;
}

export interface Alert extends AzureResource {
  properties?: AlertProperties;
}

export interface AlertList {
  nextLink?: string;
  value?: Alert[];
}

export interface ErrorDetails {
  code?: string;
  message?: string;
}

export interface ErrorResponse {
  error?: ErrorDetails;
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

export interface ODataParams {
  filter?: string;
  select?: string;
  expand?: string;
}

export interface ListAlertsParams extends SubscriptionScope, ODataParams {}

export interface ListAlertsByRegionParams extends SubscriptionScope, ODataParams {
  ascLocation: string;
}

export interface AlertScope extends ListAlertsByRegionParams {
  alertName: string;
}

export interface ResourceGroupAlertsParams extends ListAlertsParams {
  resourceGroupName: string;
}

export interface ResourceGroupAlertsByRegionParams extends ListAlertsByRegionParams {
  resourceGroupName: string;
}

export interface ResourceGroupAlertScope extends AlertScope {
  resourceGroupName: string;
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts",
    operationId: "Alerts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
    operationId: "Alerts_ListSubscriptionLevelAlertsByRegion",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
    operationId: "Alerts_GetSubscriptionLevelAlert",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
    operationId: "Alerts_UpdateSubscriptionLevelAlertStateToDismiss",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
    operationId: "Alerts_UpdateSubscriptionLevelAlertStateToReactivate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts",
    operationId: "Alerts_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
    operationId: "Alerts_ListResourceGroupLevelAlertsByRegion",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
    operationId: "Alerts_GetResourceGroupLevelAlerts",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
    operationId: "Alerts_UpdateResourceGroupLevelAlertStateToDismiss",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
    operationId: "Alerts_UpdateResourceGroupLevelAlertStateToReactivate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-01-01";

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

export class SecurityAlertsClient {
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
    query: Record<string, string | number | undefined>
  ): Promise<T> {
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
      headers.set("Accept", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

  private static odata(params: ODataParams): Record<string, string | undefined> {
    return { $filter: params.filter, $select: params.select, $expand: params.expand };
  }

  /** List all the alerts that are associated with the subscription. */
  async listAlerts(params: ListAlertsParams): Promise<AlertList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<AlertList | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts", { subscriptionId }),
      SecurityAlertsClient.odata(params)
    );
  }

  /** List all the alerts in a specific location for the subscription. */
  async listSubscriptionAlertsByRegion(params: ListAlertsByRegionParams): Promise<AlertList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const ascLocation = requireValue("ascLocation", params.ascLocation);
    return this.request<AlertList | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts", {
        subscriptionId,
        ascLocation,
      }),
      SecurityAlertsClient.odata(params)
    );
  }

  /** Get an alert that is associated with a subscription. */
  async getSubscriptionAlert(params: AlertScope): Promise<Alert | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const ascLocation = requireValue("ascLocation", params.ascLocation);
    const alertName = requireValue("alertName", params.alertName);
    return this.request<Alert | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
        { subscriptionId, ascLocation, alertName }
      ),
      SecurityAlertsClient.odata(params)
    );
  }

  /** Update the alert's state to dismissed for the subscription scope. */
  async dismissSubscriptionAlert(params: AlertScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const ascLocation = requireValue("ascLocation", params.ascLocation);
    const alertName = requireValue("alertName", params.alertName);
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
        { subscriptionId, ascLocation, alertName }
      ),
      SecurityAlertsClient.odata(params)
    );
  }

  /** Update the alert's state to reactivated for the subscription scope. */
  async reactivateSubscriptionAlert(params: AlertScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const ascLocation = requireValue("ascLocation", params.ascLocation);
    const alertName = requireValue("alertName", params.alertName);
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
        { subscriptionId, ascLocation, alertName }
      ),
      SecurityAlertsClient.odata(params)
    );
  }

  /** List all the alerts that are associated with the resource group. */
  async listAlertsByResourceGroup(params: ResourceGroupAlertsParams): Promise<AlertList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<AlertList | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts",
        { subscriptionId, resourceGroupName }
      ),
      SecurityAlertsClient.odata(params)
    );
  }

  /** List all the alerts in a specific location for the resource group. */
  async listResourceGroupAlertsByRegion(
    params: ResourceGroupAlertsByRegionParams
  ): Promise<AlertList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const ascLocation = requireValue("ascLocation", params.ascLocation);
    return this.request<AlertList | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
        { subscriptionId, resourceGroupName, ascLocation }
      ),
      SecurityAlertsClient.odata(params)
    );
  }

  /** Get an alert that is associated with a resource group or a resource in a resource group. */
  async getResourceGroupAlert(params: ResourceGroupAlertScope): Promise<Alert | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const ascLocation = requireValue("ascLocation", params.ascLocation);
    const alertName = requireValue("alertName", params.alertName);
    return this.request<Alert | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
        { subscriptionId, resourceGroupName, ascLocation, alertName }
      ),
      SecurityAlertsClient.odata(params)
    );
  }

  /** Update the alert's state to dismissed for the resource group scope. */
  async dismissResourceGroupAlert(params: ResourceGroupAlertScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const ascLocation = requireValue("ascLocation", params.ascLocation);
    const alertName = requireValue("alertName", params.alertName);
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
        { subscriptionId, resourceGroupName, ascLocation, alertName }
      ),
      SecurityAlertsClient.odata(params)
    );
  }

  /** Update the alert's state to reactivated for the resource group scope. */
  async reactivateResourceGroupAlert(params: ResourceGroupAlertScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const ascLocation = requireValue("ascLocation", params.ascLocation);
    const alertName = requireValue("alertName", params.alertName);
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
        { subscriptionId, resourceGroupName, ascLocation, alertName }
      ),
      SecurityAlertsClient.odata(params)
    );
  }
}

export function createClient(options: ClientOptions = {}): SecurityAlertsClient {
  return new SecurityAlertsClient(options);
}
