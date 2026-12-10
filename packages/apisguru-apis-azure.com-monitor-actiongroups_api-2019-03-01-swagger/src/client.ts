/**
 * Zero-dependency TypeScript SDK for the Azure Action Groups API
 * (`apisguru-apis-azure.com-monitor-actiongroups_api-2019-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Action Groups OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Indicates the status of a receiver. */
export type ReceiverStatus = "NotSpecified" | "Enabled" | "Disabled";

/** An arm role receiver. */
export interface ArmRoleReceiver {
  readonly name: string;
  readonly roleId: string;
  readonly useCommonAlertSchema: boolean;
}

/** The Azure Automation Runbook notification receiver. */
export interface AutomationRunbookReceiver {
  readonly automationAccountId: string;
  readonly isGlobalRunbook: boolean;
  readonly name?: string;
  readonly runbookName: string;
  readonly serviceUri?: string;
  readonly useCommonAlertSchema: boolean;
  readonly webhookResourceId: string;
}

/** The Azure mobile App push notification receiver. */
export interface AzureAppPushReceiver {
  readonly emailAddress: string;
  readonly name: string;
}

/** An azure function receiver. */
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

/** An Itsm receiver. */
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
  readonly name: string;
  readonly serviceUri: string;
  readonly useCommonAlertSchema: boolean;
}

/** An Azure action group. */
export interface ActionGroup {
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

/** An azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** An action group resource. */
export interface ActionGroupResource extends Resource {
  readonly properties?: ActionGroup;
}

/** A list of action groups. */
export interface ActionGroupList {
  readonly nextLink?: string;
  readonly value?: readonly ActionGroupResource[];
}

/** An Azure action group for patch operations. */
export interface ActionGroupPatch {
  readonly enabled?: boolean;
}

/** An action group object for the body of patch operations. */
export interface ActionGroupPatchBody {
  readonly properties?: ActionGroupPatch;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Describes a receiver that should be resubscribed. */
export interface EnableRequest {
  readonly receiverName: string;
}

/** Describes the format of Error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link ActionGroupsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-03-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2019-03-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Action Groups management API.
 *
 * @example
 * const client = new ActionGroupsClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listBySubscriptionId(subscriptionId);
 */
export class ActionGroupsClient {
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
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

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups`. */
  async listBySubscriptionId(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ActionGroupList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups", {
      subscriptionId,
    });
    return this.send<ActionGroupList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups`. */
  async listByResourceGroup(
    resourceGroupName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ActionGroupList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ActionGroupList>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}`. */
  async delete(
    resourceGroupName: string,
    actionGroupName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      { subscriptionId, resourceGroupName, actionGroupName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}`. */
  async get(
    resourceGroupName: string,
    actionGroupName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ActionGroupResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      { subscriptionId, resourceGroupName, actionGroupName }
    );
    return this.send<ActionGroupResource>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}`. */
  async update(
    subscriptionId: string,
    resourceGroupName: string,
    actionGroupName: string,
    body: ActionGroupPatchBody,
    options: RequestOptions = {}
  ): Promise<ActionGroupResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      { subscriptionId, resourceGroupName, actionGroupName }
    );
    return this.send<ActionGroupResource>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}`. */
  async createOrUpdate(
    resourceGroupName: string,
    actionGroupName: string,
    subscriptionId: string,
    body: ActionGroupResource,
    options: RequestOptions = {}
  ): Promise<ActionGroupResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      { subscriptionId, resourceGroupName, actionGroupName }
    );
    return this.send<ActionGroupResource>("PUT", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe`. */
  async enableReceiver(
    resourceGroupName: string,
    actionGroupName: string,
    subscriptionId: string,
    body: EnableRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe",
      { subscriptionId, resourceGroupName, actionGroupName }
    );
    await this.sendRaw("POST", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new ActionGroupsClient(options)`. */
export function createClient(options: ClientOptions = {}): ActionGroupsClient {
  return new ActionGroupsClient(options);
}
