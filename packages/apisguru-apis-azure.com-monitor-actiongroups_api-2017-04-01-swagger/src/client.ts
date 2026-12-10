/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Action Groups
 * resource provider (`apisguru-apis-azure.com-monitor-actiongroups_api-2017-04-01-swagger`).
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

/** Tag map applied to an Azure resource. */
export type TagsObject = Record<string, string>;

/** An email receiver. */
export interface EmailReceiver {
  readonly name: string;
  readonly emailAddress: string;
  readonly status?: ReceiverStatus;
}

/** An SMS receiver. */
export interface SmsReceiver {
  readonly name: string;
  readonly countryCode: string;
  readonly phoneNumber: string;
  readonly status?: ReceiverStatus;
}

/** A webhook receiver. */
export interface WebhookReceiver {
  readonly name: string;
  readonly serviceUri: string;
}

/** The Azure mobile App push notification receiver. */
export interface AzureAppPushReceiver {
  readonly name: string;
  readonly emailAddress: string;
}

/** The Azure Automation Runbook notification receiver. */
export interface AutomationRunbookReceiver {
  readonly automationAccountId: string;
  readonly isGlobalRunbook: boolean;
  readonly name?: string;
  readonly runbookName: string;
  readonly serviceUri?: string;
  readonly webhookResourceId: string;
}

/** An Itsm receiver. */
export interface ItsmReceiver {
  readonly name: string;
  readonly workspaceId: string;
  readonly connectionId: string;
  readonly ticketConfiguration: string;
  readonly region: string;
}

/** An Azure action group. */
export interface ActionGroup {
  readonly automationRunbookReceivers?: readonly AutomationRunbookReceiver[];
  readonly azureAppPushReceivers?: readonly AzureAppPushReceiver[];
  readonly emailReceivers?: readonly EmailReceiver[];
  readonly enabled: boolean;
  readonly groupShortName: string;
  readonly itsmReceivers?: readonly ItsmReceiver[];
  readonly smsReceivers?: readonly SmsReceiver[];
  readonly webhookReceivers?: readonly WebhookReceiver[];
}

/** An azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: TagsObject;
  readonly type?: string;
}

/** An action group resource. */
export interface ActionGroupResource extends Resource {
  readonly properties?: ActionGroup;
}

/** An Azure action group for patch operations. */
export interface ActionGroupPatch {
  readonly enabled?: boolean;
}

/** An action group object for the body of patch operations. */
export interface ActionGroupPatchBody {
  readonly properties?: ActionGroupPatch;
  readonly tags?: TagsObject;
}

/** A list of action groups. */
export interface ActionGroupList {
  readonly nextLink?: string;
  readonly value?: readonly ActionGroupResource[];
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options accepted by `ActionGroups_ListBySubscriptionId`. */
export interface ListBySubscriptionIdParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `ActionGroups_ListByResourceGroup`. */
export interface ListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the per-action-group operations. */
export interface ActionGroupNameParams {
  subscriptionId: string;
  resourceGroupName: string;
  actionGroupName: string;
  apiVersion?: string;
}

/** Options accepted by `ActionGroups_Update`. */
export interface UpdateParams extends ActionGroupNameParams {
  body: ActionGroupPatchBody;
}

/** Options accepted by `ActionGroups_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends ActionGroupNameParams {
  body: ActionGroupResource;
}

/** Options accepted by `ActionGroups_EnableReceiver`. */
export interface EnableReceiverParams extends ActionGroupNameParams {
  body: EnableRequest;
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
const DEFAULT_API_VERSION = "2017-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Monitor Action Groups resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const groups = await client.listBySubscriptionId({ subscriptionId: sub });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups` */
  async listBySubscriptionId(
    params: ListBySubscriptionIdParams,
    options: RequestOptions = {}
  ): Promise<ActionGroupList> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/microsoft.insights/actionGroups`;
    return this.request<ActionGroupList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups` */
  async listByResourceGroup(
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ActionGroupList> {
    const path = this.collectionPath(params);
    return this.request<ActionGroupList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../actionGroups/{actionGroupName}` */
  async get(params: ActionGroupNameParams, options: RequestOptions = {}): Promise<ActionGroupResource> {
    return this.request<ActionGroupResource>(
      "GET",
      this.resourcePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../actionGroups/{actionGroupName}` */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ActionGroupResource> {
    return this.request<ActionGroupResource>(
      "PUT",
      this.resourcePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../actionGroups/{actionGroupName}` */
  async update(params: UpdateParams, options: RequestOptions = {}): Promise<ActionGroupResource> {
    return this.request<ActionGroupResource>(
      "PATCH",
      this.resourcePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../actionGroups/{actionGroupName}` */
  async delete(params: ActionGroupNameParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.resourcePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../actionGroups/{actionGroupName}/subscribe` */
  async enableReceiver(params: EnableReceiverParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.resourcePath(params)}/subscribe`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private collectionPath(params: ListByResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/microsoft.insights/actionGroups"
    );
  }

  private resourcePath(params: ActionGroupNameParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.actionGroupName, "actionGroupName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
