/**
 * Zero-dependency TypeScript SDK for the Azure Security Center automations
 * REST API (Microsoft.Security, 2019-01-01-preview).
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

export type AutomationActionType = "LogicApp" | "EventHub" | "Workspace";

export interface AutomationAction {
  actionType: AutomationActionType;
}

export interface AutomationActionEventHub extends AutomationAction {
  connectionString?: string;
  eventHubResourceId?: string;
  sasPolicyName?: string;
}

export interface AutomationActionLogicApp extends AutomationAction {
  logicAppResourceId?: string;
  uri?: string;
}

export interface AutomationActionWorkspace extends AutomationAction {
  workspaceResourceId?: string;
}

export type EventSource = "Assessments" | "Alerts";

export type AutomationTriggeringRuleOperator =
  | "Equals"
  | "GreaterThan"
  | "GreaterThanOrEqualTo"
  | "LesserThan"
  | "LesserThanOrEqualTo"
  | "NotEquals"
  | "Contains"
  | "StartsWith"
  | "EndsWith";

export type AutomationTriggeringRulePropertyType = "String" | "Integer" | "Number" | "Boolean";

export interface AutomationTriggeringRule {
  expectedValue?: string;
  operator?: AutomationTriggeringRuleOperator;
  propertyJPath?: string;
  propertyType?: AutomationTriggeringRulePropertyType;
}

export interface AutomationRuleSet {
  rules?: AutomationTriggeringRule[];
}

export interface AutomationSource {
  eventSource?: EventSource;
  ruleSets?: AutomationRuleSet[];
}

export interface AutomationScope {
  description?: string;
  scopePath?: string;
}

export interface AutomationProperties {
  actions?: AutomationAction[];
  description?: string;
  isEnabled?: boolean;
  scopes?: AutomationScope[];
  sources?: AutomationSource[];
}

export interface Automation extends AzureResource {
  location?: string;
  kind?: string;
  etag?: string;
  tags?: Record<string, string>;
  properties?: AutomationProperties;
}

export interface AutomationList {
  value: Automation[];
  nextLink?: string;
}

export interface AutomationValidationStatus {
  isValid?: boolean;
  message?: string;
}

export interface ErrorDetail {
  code?: string;
  message?: string;
}

export interface ErrorResponse {
  error?: ErrorDetail;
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

export interface AutomationScopeParams extends ResourceGroupScope {
  automationName: string;
}

export interface SaveAutomationParams extends AutomationScopeParams {
  body: Automation;
}

export interface ListAutomationsParams extends SubscriptionScope {
  nextLink?: string;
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/automations",
    operationId: "Automations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations",
    operationId: "Automations_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}",
    operationId: "Automations_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}",
    operationId: "Automations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}",
    operationId: "Automations_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}/validate",
    operationId: "Automations_Validate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-01-01-preview";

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

export class SecurityAutomationsClient {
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

  /** Lists all the security automations in the specified subscription. */
  async list(params: SubscriptionScope): Promise<AutomationList> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<AutomationList>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/automations", { subscriptionId }),
      {}
    );
  }

  /** Lists all the security automations in the specified resource group. */
  async listByResourceGroup(params: ResourceGroupScope): Promise<AutomationList> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<AutomationList>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations",
        { subscriptionId, resourceGroupName }
      ),
      {}
    );
  }

  /** Deletes a security automation. */
  async delete(params: AutomationScopeParams): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const automationName = requireValue("automationName", params.automationName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}",
        { subscriptionId, resourceGroupName, automationName }
      ),
      {}
    );
  }

  /** Retrieves information about the model of a security automation. */
  async get(params: AutomationScopeParams): Promise<Automation> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const automationName = requireValue("automationName", params.automationName);
    return this.request<Automation>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}",
        { subscriptionId, resourceGroupName, automationName }
      ),
      {}
    );
  }

  /** Creates or updates a security automation. */
  async createOrUpdate(params: SaveAutomationParams): Promise<Automation> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const automationName = requireValue("automationName", params.automationName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Automation>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}",
        { subscriptionId, resourceGroupName, automationName }
      ),
      {},
      params.body
    );
  }

  /** Validates the security automation model before create or update. */
  async validate(params: SaveAutomationParams): Promise<AutomationValidationStatus> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const automationName = requireValue("automationName", params.automationName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<AutomationValidationStatus>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/automations/{automationName}/validate",
        { subscriptionId, resourceGroupName, automationName }
      ),
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): SecurityAutomationsClient {
  return new SecurityAutomationsClient(options);
}
