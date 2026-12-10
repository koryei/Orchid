/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Action Groups API
 * (api-version 2019-06-01).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_GROUPS =
  "/subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups";
const GROUP_GROUPS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups";
const GROUP_PATH = `${GROUP_GROUPS}/{actionGroupName}`;
const SUBSCRIBE_PATH = `${GROUP_PATH}/subscribe`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_GROUPS, operationId: "ActionGroups_ListBySubscriptionId" },
  { method: "GET", path: GROUP_GROUPS, operationId: "ActionGroups_ListByResourceGroup" },
  { method: "DELETE", path: GROUP_PATH, operationId: "ActionGroups_Delete" },
  { method: "GET", path: GROUP_PATH, operationId: "ActionGroups_Get" },
  { method: "PATCH", path: GROUP_PATH, operationId: "ActionGroups_Update" },
  { method: "PUT", path: GROUP_PATH, operationId: "ActionGroups_CreateOrUpdate" },
  { method: "POST", path: SUBSCRIBE_PATH, operationId: "ActionGroups_EnableReceiver" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by templated routes. */
export type PathValue = string | number | boolean;

/** Indicates the status of a receiver. */
export type ReceiverStatus = "NotSpecified" | "Enabled" | "Disabled";

/** An ARM role receiver. */
export interface ArmRoleReceiver {
  readonly name: string;
  readonly roleId: string;
  readonly useCommonAlertSchema: boolean;
}

/** An Azure Automation runbook receiver. */
export interface AutomationRunbookReceiver {
  readonly automationAccountId: string;
  readonly isGlobalRunbook: boolean;
  readonly name?: string;
  readonly runbookName: string;
  readonly serviceUri?: string;
  readonly useCommonAlertSchema: boolean;
  readonly webhookResourceId: string;
}

/** An Azure mobile App push receiver. */
export interface AzureAppPushReceiver {
  readonly emailAddress: string;
  readonly name: string;
}

/** An Azure function receiver. */
export interface AzureFunctionReceiver {
  readonly functionAppResourceId: string;
  readonly functionName: string;
  readonly httpTriggerUrl: string;
  readonly name: string;
  readonly useCommonAlertSchema: boolean;
}

/** An email receiver. */
export interface EmailReceiver {
  readonly emailAddress: string;
  readonly name: string;
  readonly status?: ReceiverStatus;
  readonly useCommonAlertSchema: boolean;
}

/** An ITSM receiver. */
export interface ItsmReceiver {
  readonly connectionId: string;
  readonly name: string;
  readonly region: string;
  readonly ticketConfiguration: string;
  readonly workspaceId: string;
}

/** A logic app receiver. */
export interface LogicAppReceiver {
  readonly callbackUrl: string;
  readonly name: string;
  readonly resourceId: string;
  readonly useCommonAlertSchema: boolean;
}

/** An SMS receiver. */
export interface SmsReceiver {
  readonly countryCode: string;
  readonly name: string;
  readonly phoneNumber: string;
  readonly status?: ReceiverStatus;
}

/** A voice receiver. */
export interface VoiceReceiver {
  readonly countryCode: string;
  readonly name: string;
  readonly phoneNumber: string;
}

/** A webhook receiver. */
export interface WebhookReceiver {
  readonly identifierUri?: string;
  readonly name: string;
  readonly objectId?: string;
  readonly serviceUri: string;
  readonly tenantId?: string;
  readonly useAadAuth?: boolean;
  readonly useCommonAlertSchema: boolean;
}

/** The properties of an action group. */
export interface ActionGroupProperties {
  readonly armRoleReceivers?: readonly ArmRoleReceiver[];
  readonly automationRunbookReceivers?: readonly AutomationRunbookReceiver[];
  readonly azureAppPushReceivers?: readonly AzureAppPushReceiver[];
  readonly azureFunctionReceivers?: readonly AzureFunctionReceiver[];
  readonly emailReceivers?: readonly EmailReceiver[];
  readonly enabled: boolean;
  readonly groupShortName: string;
  readonly itsmReceivers?: readonly ItsmReceiver[];
  readonly logicAppReceivers?: readonly LogicAppReceiver[];
  readonly smsReceivers?: readonly SmsReceiver[];
  readonly voiceReceivers?: readonly VoiceReceiver[];
  readonly webhookReceivers?: readonly WebhookReceiver[];
}

/** An Azure resource object. */
export interface AzureResource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** An action group resource. */
export interface ActionGroupResource extends AzureResource {
  readonly properties?: ActionGroupProperties;
}

/** A list of action groups. */
export interface ActionGroupList {
  readonly nextLink?: string;
  readonly value?: readonly ActionGroupResource[];
}

/** Patch properties of an action group. */
export interface ActionGroupPatch {
  readonly enabled?: boolean;
}

/** Body of patch operations on an action group. */
export interface ActionGroupPatchBody {
  readonly properties?: ActionGroupPatch;
  readonly tags?: Record<string, string>;
}

/** Describes a receiver that should be resubscribed. */
export interface EnableRequest {
  readonly receiverName: string;
}

/** The Azure Monitor error response format. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token, or a (possibly async) token provider. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Path parameters identifying one action group. */
export interface ActionGroupParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly actionGroupName: string;
}

/** Path parameters for the resource-group scoped list route. */
export interface ResourceGroupParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Monitor Action Groups API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const groups = await client.listBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups`. */
  async listBySubscriptionId(subscriptionId: string, options: RequestOptions = {}): Promise<ActionGroupList> {
    return this.request<ActionGroupList>("GET", SUBSCRIPTION_GROUPS, { subscriptionId }, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups`. */
  async listByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ActionGroupList> {
    return this.request<ActionGroupList>(
      "GET",
      GROUP_GROUPS,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      options
    );
  }

  /** `DELETE .../actionGroups/{actionGroupName}`. */
  async deleteActionGroup(params: ActionGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", GROUP_PATH, groupPathParams(params), options);
  }

  /** `GET .../actionGroups/{actionGroupName}`. */
  async getActionGroup(params: ActionGroupParams, options: RequestOptions = {}): Promise<ActionGroupResource> {
    return this.request<ActionGroupResource>("GET", GROUP_PATH, groupPathParams(params), options);
  }

  /** `PATCH .../actionGroups/{actionGroupName}`. */
  async updateActionGroup(
    params: ActionGroupParams,
    body: ActionGroupPatchBody,
    options: RequestOptions = {}
  ): Promise<ActionGroupResource> {
    return this.request<ActionGroupResource>("PATCH", GROUP_PATH, groupPathParams(params), options, body);
  }

  /** `PUT .../actionGroups/{actionGroupName}`. */
  async createOrUpdateActionGroup(
    params: ActionGroupParams,
    body: ActionGroupResource,
    options: RequestOptions = {}
  ): Promise<ActionGroupResource> {
    return this.request<ActionGroupResource>("PUT", GROUP_PATH, groupPathParams(params), options, body);
  }

  /** `POST .../actionGroups/{actionGroupName}/subscribe`. */
  async enableReceiver(
    params: ActionGroupParams,
    body: EnableRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("POST", SUBSCRIBE_PATH, groupPathParams(params), options, body);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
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
        const parsed = parseBody(text, response.ok, response.status);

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

function groupPathParams(params: ActionGroupParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    actionGroupName: params.actionGroupName,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
