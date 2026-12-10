/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Action Groups REST API
 * (2018-09-01). Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type ReceiverStatus = "NotSpecified" | "Enabled" | "Disabled";

export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface ArmRoleReceiver {
  name: string;
  roleId: string;
}

export interface AutomationRunbookReceiver {
  automationAccountId: string;
  isGlobalRunbook: boolean;
  name?: string;
  runbookName: string;
  serviceUri?: string;
  webhookResourceId: string;
}

export interface AzureAppPushReceiver {
  emailAddress: string;
  name: string;
}

export interface AzureFunctionReceiver {
  functionAppResourceId: string;
  functionName: string;
  httpTriggerUrl: string;
  name: string;
}

export interface EmailReceiver {
  emailAddress: string;
  name: string;
  status?: ReceiverStatus;
}

export interface ItsmReceiver {
  connectionId: string;
  name: string;
  region: string;
  ticketConfiguration: string;
  workspaceId: string;
}

export interface LogicAppReceiver {
  callbackUrl: string;
  name: string;
  resourceId: string;
}

export interface SmsReceiver {
  countryCode: string;
  name: string;
  phoneNumber: string;
  status?: ReceiverStatus;
}

export interface VoiceReceiver {
  countryCode: string;
  name: string;
  phoneNumber: string;
}

export interface WebhookReceiver {
  name: string;
  serviceUri: string;
}

export interface ActionGroup {
  armRoleReceivers?: ArmRoleReceiver[];
  automationRunbookReceivers?: AutomationRunbookReceiver[];
  azureAppPushReceivers?: AzureAppPushReceiver[];
  azureFunctionReceivers?: AzureFunctionReceiver[];
  emailReceivers?: EmailReceiver[];
  enabled: boolean;
  groupShortName: string;
  itsmReceivers?: ItsmReceiver[];
  logicAppReceivers?: LogicAppReceiver[];
  smsReceivers?: SmsReceiver[];
  voiceReceivers?: VoiceReceiver[];
  webhookReceivers?: WebhookReceiver[];
}

export interface ActionGroupResource extends Resource {
  properties?: ActionGroup;
}

export interface ActionGroupList {
  nextLink?: string;
  value?: ActionGroupResource[];
}

export interface ActionGroupPatch {
  enabled?: boolean;
}

export interface ActionGroupPatchBody {
  properties?: ActionGroupPatch;
  tags?: Record<string, string>;
}

export interface EnableRequest {
  receiverName: string;
}

export interface ErrorResponse {
  code?: string;
  message?: string;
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

export interface ActionGroupScope extends ResourceGroupScope {
  actionGroupName: string;
}

export interface ListByResourceGroupParams extends ResourceGroupScope {}

export interface UpdateActionGroupParams extends ActionGroupScope {
  body: ActionGroupPatchBody;
}

export interface CreateOrUpdateActionGroupParams extends ActionGroupScope {
  body: ActionGroupResource;
}

export interface EnableReceiverParams extends ActionGroupScope {
  body: EnableRequest;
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
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups",
    operationId: "ActionGroups_ListBySubscriptionId",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups",
    operationId: "ActionGroups_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
    operationId: "ActionGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
    operationId: "ActionGroups_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
    operationId: "ActionGroups_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
    operationId: "ActionGroups_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe",
    operationId: "ActionGroups_EnableReceiver",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-09-01";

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

export class ActionGroupsClient {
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

  /** Get a list of all action groups in a subscription. */
  async listBySubscriptionId(params: SubscriptionScope): Promise<ActionGroupList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ActionGroupList | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups", { subscriptionId }),
      {}
    );
  }

  /** Get a list of all action groups in a resource group. */
  async listByResourceGroup(params: ListByResourceGroupParams): Promise<ActionGroupList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ActionGroupList | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups",
        { subscriptionId, resourceGroupName }
      ),
      {}
    );
  }

  /** Delete an action group. */
  async delete(params: ActionGroupScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const actionGroupName = requireValue("actionGroupName", params.actionGroupName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
        { subscriptionId, resourceGroupName, actionGroupName }
      ),
      {}
    );
  }

  /** Get an action group. */
  async get(params: ActionGroupScope): Promise<ActionGroupResource | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const actionGroupName = requireValue("actionGroupName", params.actionGroupName);
    return this.request<ActionGroupResource | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
        { subscriptionId, resourceGroupName, actionGroupName }
      ),
      {}
    );
  }

  /** Updates an existing action group's tags. */
  async update(params: UpdateActionGroupParams): Promise<ActionGroupResource | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const actionGroupName = requireValue("actionGroupName", params.actionGroupName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ActionGroupResource | undefined>(
      "PATCH",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
        { subscriptionId, resourceGroupName, actionGroupName }
      ),
      {},
      params.body
    );
  }

  /** Create a new action group or update an existing one. */
  async createOrUpdate(params: CreateOrUpdateActionGroupParams): Promise<ActionGroupResource | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const actionGroupName = requireValue("actionGroupName", params.actionGroupName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ActionGroupResource | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
        { subscriptionId, resourceGroupName, actionGroupName }
      ),
      {},
      params.body
    );
  }

  /** Enable a receiver in an action group. */
  async enableReceiver(params: EnableReceiverParams): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const actionGroupName = requireValue("actionGroupName", params.actionGroupName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe",
        { subscriptionId, resourceGroupName, actionGroupName }
      ),
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): ActionGroupsClient {
  return new ActionGroupsClient(options);
}
