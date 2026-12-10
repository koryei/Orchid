/**
 * Zero-dependency TypeScript SDK for the Azure Maintenance Management API
 * (Microsoft.Maintenance, 2018-06-01-preview).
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

export type MaintenanceScope = "All" | "Host" | "Resource" | "InResource";

export type UpdateStatus = "Pending" | "InProgress" | "Completed" | "RetryNow" | "RetryLater";

export type ImpactType = "None" | "Freeze" | "Restart" | "Redeploy";

export interface MaintenanceConfigurationProperties {
  extensionProperties?: Record<string, string>;
  maintenanceScope?: MaintenanceScope;
  namespace?: string;
}

export interface MaintenanceConfiguration extends Resource {
  location?: string;
  properties?: MaintenanceConfigurationProperties;
  tags?: Record<string, string>;
}

export interface ConfigurationAssignmentProperties {
  maintenanceConfigurationId?: string;
  resourceId?: string;
}

export interface ConfigurationAssignment extends Resource {
  location?: string;
  properties?: ConfigurationAssignmentProperties;
}

export interface ApplyUpdateProperties {
  lastUpdateTime?: string;
  resourceId?: string;
  status?: UpdateStatus;
}

export interface ApplyUpdate extends Resource {
  properties?: ApplyUpdateProperties;
}

export interface UpdateProperties {
  resourceId?: string;
}

export interface Update {
  impactDurationInSec?: number;
  impactType?: ImpactType;
  maintenanceScope?: MaintenanceScope;
  notBefore?: string;
  properties?: UpdateProperties;
  status?: UpdateStatus;
}

export interface ListUpdatesResult {
  value?: Update[];
}

export interface ListConfigurationAssignmentsResult {
  value?: ConfigurationAssignment[];
}

export interface ListMaintenanceConfigurationsResult {
  value?: MaintenanceConfiguration[];
}

export interface OperationInfo {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationInfo;
  name?: string;
  origin?: string;
  properties?: Record<string, unknown>;
}

export interface OperationsListResult {
  value?: Operation[];
}

export interface ErrorDetails {
  code?: string;
  message?: string;
}

export interface MaintenanceError {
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

export interface MaintenanceConfigurationScope extends SubscriptionScope {
  resourceGroupName: string;
  resourceName: string;
}

export interface ParentResourceScope extends SubscriptionScope {
  resourceGroupName: string;
  providerName: string;
  resourceParentType: string;
  resourceParentName: string;
  resourceType: string;
  resourceName: string;
}

export interface ResourceScope extends SubscriptionScope {
  resourceGroupName: string;
  providerName: string;
  resourceType: string;
  resourceName: string;
}

export interface ApplyUpdateScope extends ResourceScope {
  applyUpdateName: string;
}

export interface ApplyUpdateParentScope extends ParentResourceScope {
  applyUpdateName: string;
}

export interface ConfigurationAssignmentScope extends ResourceScope {
  configurationAssignmentName: string;
}

export interface ConfigurationAssignmentParentScope extends ParentResourceScope {
  configurationAssignmentName: string;
}

export interface MaintenanceConfigurationBodyParams extends MaintenanceConfigurationScope {
  body: MaintenanceConfiguration;
}

export interface ConfigurationAssignmentBodyParams extends ConfigurationAssignmentScope {
  body: ConfigurationAssignment;
}

export interface ConfigurationAssignmentParentBodyParams extends ConfigurationAssignmentParentScope {
  body: ConfigurationAssignment;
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

const CONFIGURATION_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Maintenance/maintenanceConfigurations/{resourceName}";

const PARENT_PREFIX =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceParentType}/{resourceParentName}/{resourceType}/{resourceName}";

const RESOURCE_PREFIX =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/providers/Microsoft.Maintenance/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Maintenance/maintenanceConfigurations",
    operationId: "MaintenanceConfigurations_List",
  },
  { method: "DELETE", path: CONFIGURATION_PATH, operationId: "MaintenanceConfigurations_Delete" },
  { method: "GET", path: CONFIGURATION_PATH, operationId: "MaintenanceConfigurations_Get" },
  { method: "PATCH", path: CONFIGURATION_PATH, operationId: "MaintenanceConfigurations_Update" },
  { method: "PUT", path: CONFIGURATION_PATH, operationId: "MaintenanceConfigurations_CreateOrUpdate" },
  {
    method: "PUT",
    path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/default`,
    operationId: "ApplyUpdates_CreateOrUpdateParent",
  },
  {
    method: "GET",
    path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/{applyUpdateName}`,
    operationId: "ApplyUpdates_GetParent",
  },
  {
    method: "GET",
    path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments`,
    operationId: "ConfigurationAssignments_ListParent",
  },
  {
    method: "DELETE",
    path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
    operationId: "ConfigurationAssignments_DeleteParent",
  },
  {
    method: "PUT",
    path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
    operationId: "ConfigurationAssignments_CreateOrUpdateParent",
  },
  {
    method: "GET",
    path: `${PARENT_PREFIX}/providers/Microsoft.Maintenance/updates`,
    operationId: "Updates_ListParent",
  },
  {
    method: "PUT",
    path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/default`,
    operationId: "ApplyUpdates_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/{applyUpdateName}`,
    operationId: "ApplyUpdates_Get",
  },
  {
    method: "GET",
    path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments`,
    operationId: "ConfigurationAssignments_List",
  },
  {
    method: "DELETE",
    path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
    operationId: "ConfigurationAssignments_Delete",
  },
  {
    method: "PUT",
    path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
    operationId: "ConfigurationAssignments_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/updates`,
    operationId: "Updates_List",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";

/** Rejects traversal, encoded dots, CRLF and NUL bytes, then encodes each segment. */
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

/** Substitutes `{name}` placeholders in an OpenAPI path template. */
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

export class MaintenanceClient {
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
      if (value !== undefined && value !== "") {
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
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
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

  private static parentPath(scope: ParentResourceScope): Record<string, string> {
    return {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      providerName: requireValue("providerName", scope.providerName),
      resourceParentType: requireValue("resourceParentType", scope.resourceParentType),
      resourceParentName: requireValue("resourceParentName", scope.resourceParentName),
      resourceType: requireValue("resourceType", scope.resourceType),
      resourceName: requireValue("resourceName", scope.resourceName),
    };
  }

  private static resourcePath(scope: ResourceScope): Record<string, string> {
    return {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      providerName: requireValue("providerName", scope.providerName),
      resourceType: requireValue("resourceType", scope.resourceType),
      resourceName: requireValue("resourceName", scope.resourceName),
    };
  }

  /** List the available operations supported by the Microsoft.Maintenance resource provider. */
  async listOperations(): Promise<OperationsListResult | undefined> {
    return this.request<OperationsListResult | undefined>("GET", "/providers/Microsoft.Maintenance/operations", {});
  }

  /** Get configuration records within a subscription. */
  async listMaintenanceConfigurations(
    params: SubscriptionScope
  ): Promise<ListMaintenanceConfigurationsResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ListMaintenanceConfigurationsResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Maintenance/maintenanceConfigurations", {
        subscriptionId,
      }),
      {}
    );
  }

  /** Get a configuration record. */
  async getMaintenanceConfiguration(
    params: MaintenanceConfigurationScope
  ): Promise<MaintenanceConfiguration | undefined> {
    const pathParams = this.configurationPath(params);
    return this.request<MaintenanceConfiguration | undefined>("GET", buildPath(CONFIGURATION_PATH, pathParams), {});
  }

  /** Create or update a configuration record. */
  async createOrUpdateMaintenanceConfiguration(
    params: MaintenanceConfigurationBodyParams
  ): Promise<MaintenanceConfiguration | undefined> {
    const pathParams = this.configurationPath(params);
    this.requireBody(params.body);
    return this.request<MaintenanceConfiguration | undefined>(
      "PUT",
      buildPath(CONFIGURATION_PATH, pathParams),
      {},
      params.body
    );
  }

  /** Patch a configuration record. */
  async updateMaintenanceConfiguration(
    params: MaintenanceConfigurationBodyParams
  ): Promise<MaintenanceConfiguration | undefined> {
    const pathParams = this.configurationPath(params);
    this.requireBody(params.body);
    return this.request<MaintenanceConfiguration | undefined>(
      "PATCH",
      buildPath(CONFIGURATION_PATH, pathParams),
      {},
      params.body
    );
  }

  /** Delete a configuration record. */
  async deleteMaintenanceConfiguration(params: MaintenanceConfigurationScope): Promise<MaintenanceConfiguration | undefined> {
    const pathParams = this.configurationPath(params);
    return this.request<MaintenanceConfiguration | undefined>("DELETE", buildPath(CONFIGURATION_PATH, pathParams), {});
  }

  /** Apply maintenance updates to a resource with a parent. */
  async createOrUpdateApplyUpdateParent(params: ParentResourceScope): Promise<ApplyUpdate | undefined> {
    const pathParams = MaintenanceClient.parentPath(params);
    return this.request<ApplyUpdate | undefined>(
      "PUT",
      buildPath(`${PARENT_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/default`, pathParams),
      {}
    );
  }

  /** Track maintenance updates to a resource with a parent. */
  async getApplyUpdateParent(params: ApplyUpdateParentScope): Promise<ApplyUpdate | undefined> {
    const pathParams = MaintenanceClient.parentPath(params);
    pathParams.applyUpdateName = requireValue("applyUpdateName", params.applyUpdateName);
    return this.request<ApplyUpdate | undefined>(
      "GET",
      buildPath(`${PARENT_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/{applyUpdateName}`, pathParams),
      {}
    );
  }

  /** List configuration assignments for a resource with a parent. */
  async listConfigurationAssignmentsParent(
    params: ParentResourceScope
  ): Promise<ListConfigurationAssignmentsResult | undefined> {
    const pathParams = MaintenanceClient.parentPath(params);
    return this.request<ListConfigurationAssignmentsResult | undefined>(
      "GET",
      buildPath(`${PARENT_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments`, pathParams),
      {}
    );
  }

  /** Register a configuration for a resource with a parent. */
  async createOrUpdateConfigurationAssignmentParent(
    params: ConfigurationAssignmentParentBodyParams
  ): Promise<ConfigurationAssignment | undefined> {
    const pathParams = MaintenanceClient.parentPath(params);
    pathParams.configurationAssignmentName = requireValue(
      "configurationAssignmentName",
      params.configurationAssignmentName
    );
    this.requireBody(params.body);
    return this.request<ConfigurationAssignment | undefined>(
      "PUT",
      buildPath(
        `${PARENT_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
        pathParams
      ),
      {},
      params.body
    );
  }

  /** Unregister a configuration for a resource with a parent. */
  async deleteConfigurationAssignmentParent(
    params: ConfigurationAssignmentParentScope
  ): Promise<ConfigurationAssignment | undefined> {
    const pathParams = MaintenanceClient.parentPath(params);
    pathParams.configurationAssignmentName = requireValue(
      "configurationAssignmentName",
      params.configurationAssignmentName
    );
    return this.request<ConfigurationAssignment | undefined>(
      "DELETE",
      buildPath(
        `${PARENT_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
        pathParams
      ),
      {}
    );
  }

  /** Get updates to a resource with a parent. */
  async listUpdatesParent(params: ParentResourceScope): Promise<ListUpdatesResult | undefined> {
    const pathParams = MaintenanceClient.parentPath(params);
    return this.request<ListUpdatesResult | undefined>(
      "GET",
      buildPath(`${PARENT_PREFIX}/providers/Microsoft.Maintenance/updates`, pathParams),
      {}
    );
  }

  /** Apply maintenance updates to a resource. */
  async createOrUpdateApplyUpdate(params: ResourceScope): Promise<ApplyUpdate | undefined> {
    const pathParams = MaintenanceClient.resourcePath(params);
    return this.request<ApplyUpdate | undefined>(
      "PUT",
      buildPath(`${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/default`, pathParams),
      {}
    );
  }

  /** Track maintenance updates to a resource. */
  async getApplyUpdate(params: ApplyUpdateScope): Promise<ApplyUpdate | undefined> {
    const pathParams = MaintenanceClient.resourcePath(params);
    pathParams.applyUpdateName = requireValue("applyUpdateName", params.applyUpdateName);
    return this.request<ApplyUpdate | undefined>(
      "GET",
      buildPath(`${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/applyUpdates/{applyUpdateName}`, pathParams),
      {}
    );
  }

  /** List configuration assignments for a resource. */
  async listConfigurationAssignments(
    params: ResourceScope
  ): Promise<ListConfigurationAssignmentsResult | undefined> {
    const pathParams = MaintenanceClient.resourcePath(params);
    return this.request<ListConfigurationAssignmentsResult | undefined>(
      "GET",
      buildPath(`${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments`, pathParams),
      {}
    );
  }

  /** Register a configuration for a resource. */
  async createOrUpdateConfigurationAssignment(
    params: ConfigurationAssignmentBodyParams
  ): Promise<ConfigurationAssignment | undefined> {
    const pathParams = MaintenanceClient.resourcePath(params);
    pathParams.configurationAssignmentName = requireValue(
      "configurationAssignmentName",
      params.configurationAssignmentName
    );
    this.requireBody(params.body);
    return this.request<ConfigurationAssignment | undefined>(
      "PUT",
      buildPath(
        `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
        pathParams
      ),
      {},
      params.body
    );
  }

  /** Unregister a configuration for a resource. */
  async deleteConfigurationAssignment(
    params: ConfigurationAssignmentScope
  ): Promise<ConfigurationAssignment | undefined> {
    const pathParams = MaintenanceClient.resourcePath(params);
    pathParams.configurationAssignmentName = requireValue(
      "configurationAssignmentName",
      params.configurationAssignmentName
    );
    return this.request<ConfigurationAssignment | undefined>(
      "DELETE",
      buildPath(
        `${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/configurationAssignments/{configurationAssignmentName}`,
        pathParams
      ),
      {}
    );
  }

  /** Get updates to a resource. */
  async listUpdates(params: ResourceScope): Promise<ListUpdatesResult | undefined> {
    const pathParams = MaintenanceClient.resourcePath(params);
    return this.request<ListUpdatesResult | undefined>(
      "GET",
      buildPath(`${RESOURCE_PREFIX}/providers/Microsoft.Maintenance/updates`, pathParams),
      {}
    );
  }

  private configurationPath(params: MaintenanceConfigurationScope): Record<string, string> {
    return {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      resourceName: requireValue("resourceName", params.resourceName),
    };
  }

  private requireBody(body: unknown): void {
    if (body === undefined || body === null) {
      throw new Error("body is required");
    }
  }
}

export function createClient(options: ClientOptions = {}): MaintenanceClient {
  return new MaintenanceClient(options);
}
