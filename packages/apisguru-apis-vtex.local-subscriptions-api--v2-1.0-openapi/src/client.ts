/**
 * Zero-dependency TypeScript SDK for the VTEX Subscriptions API (v2).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `[method, path, operationId]` for every operation of the OpenAPI document. */
const ENDPOINT_TABLE: readonly (readonly [string, string, string])[] = [
  ["GET", "/report/reportStatus/{reportId}", "GetreportstatusbyID"],
  ["GET", "/report/subscriptionsByDate", "Requestreportbydate"],
  ["GET", "/report/subscriptionsByStatus", "RequestreportbyStatus"],
  ["GET", "/report/subscriptionsOrderByDate", "Requestreportbyorderdate"],
  ["GET", "/report/subscriptionsScheduled", "Requestreportbyschedule"],
  ["GET", "/report/subscriptionsUpdated", "Requestreportbyupdate"],
  ["GET", "/settings", "GetSettings"],
  ["POST", "/settings", "EditSettings"],
  ["GET", "/subscriptions", "Getsubscriptionstocustomer"],
  ["GET", "/subscriptions-group", "GetAllsubscriptiongroup"],
  ["GET", "/subscriptions-group/list", "Getsubscriptiongrouplist"],
  ["GET", "/subscriptions-group/nextPurchase/{dateStr}", "GetNextpurchase"],
  ["GET", "/subscriptions-group/simulate/{groupId}", "GetSimulatebysubscription-group"],
  ["GET", "/subscriptions-group/{groupId}", "GetSubscriptionbygroupId"],
  ["PATCH", "/subscriptions-group/{groupId}", "UpdateSubscriptionbygroupId"],
  ["POST", "/subscriptions-group/{groupId}/additem", "Additemsubscription-groupId"],
  ["GET", "/subscriptions-group/{groupId}/addresses", "GetaddressesbygroupId"],
  ["POST", "/subscriptions-group/{groupId}/addresses", "InsertAddressesbygroupId"],
  ["PATCH", "/subscriptions-group/{groupId}/cancel", "CancelSubscriptionbygroupId"],
  ["GET", "/subscriptions-group/{groupId}/config", "GetConfigsubscriptionsgroup"],
  ["GET", "/subscriptions-group/{groupId}/conversation-message", "GetConversationMessagebygroupId"],
  ["GET", "/subscriptions-group/{groupId}/frequency-options", "GetfrequencyoptionsbygroupId"],
  ["GET", "/subscriptions-group/{groupId}/payment-systems", "GetpaymentSystembygroupId"],
  ["GET", "/subscriptions-group/{groupId}/will-create", "GetwillcreatebygroupId"],
  ["POST", "/subscriptions-group/{groupid}/instances/{instanceId}/retry", "RetrysubscriptionbygroupId"],
  ["GET", "/subscriptions/list", "GetSubscriptionList"],
  ["GET", "/subscriptions/{subscriptionId}", "GetsubscriptionbyId"],
  ["PATCH", "/subscriptions/{subscriptionId}", "UpdateSubscriptionsbySubscriptionId"],
  ["POST", "/subscriptions/{subscriptionId}/addresses", "InsertAddressesforSubscription"],
  ["PATCH", "/subscriptions/{subscriptionId}/cancel", "CancelSubscriptionsbySubscriptionId"],
  ["GET", "/subscriptions/{subscriptionId}/frequency-options", "GetfrequencyoptionsbysubscriptionId"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

/** JSON value returned by the API. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** Loosely typed JSON object accepted or returned by the API. */
export type JsonObject = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Subscriptions settings payload of `GET /settings` and `POST /settings`. */
export interface Settings {
  slaOption: string;
  defaultSla: string | null;
  isUsingV3: boolean;
  onMigrationProcess: boolean;
  executionHourInUtc: number;
  workflowVersion: string;
  deliveryChannels: string[];
  randomIdGeneration: boolean;
  isMultipleInstallmentsEnabledOnCreation: boolean;
  isMultipleInstallmentsEnabledOnUpdate: boolean;
  orderCustomDataAppId: string | null;
  postponeExpiration: boolean;
  manualPriceAllowed: boolean;
  useItemPriceFromOriginalOrder: boolean;
}

/** Query parameters of the report endpoints filtered by date interval. */
export interface ReportDateQuery {
  requesterEmail: string;
  beginDate: number;
  endDate: number;
}

/** Query parameters of `GET /report/subscriptionsByStatus`. */
export interface ReportStatusQuery {
  requesterEmail: string;
  status: number;
}

/** Constructor options for {@link SubscriptionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** VTEX application key sent as `X-VTEX-API-AppKey`. */
  appKey?: string;
  /** VTEX application token sent as `X-VTEX-API-AppToken`. */
  appToken?: string;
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
  headers?: Record<string, string>;
}

/** Low-level request description accepted by {@link SubscriptionsClient.request}. */
export interface CallInit {
  path?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;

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
 * Typed client for the VTEX Subscriptions API.
 *
 * @example
 * const client = new SubscriptionsClient({ appKey: key, appToken: token });
 * const settings = await client.getSettings();
 */
export class SubscriptionsClient {
  readonly baseUrl: string;
  private readonly appKey: string | undefined;
  private readonly appToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.appToken = options.appToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    template: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const relative = template.replace(PLACEHOLDER, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(String(value));
    });
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Execute one OpenAPI operation.
   *
   * Retries 429/502/503/504 responses honouring `Retry-After`, and rejects
   * cross-origin URLs, CRLF header values and malformed success payloads.
   */
  async request(method: string, template: string, init: CallInit = {}): Promise<JsonValue> {
    const url = this.buildUrl(template, init.path, init.query);
    const upper = method.toUpperCase();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
        if (payload !== undefined && !headers.has("Content-Type")) {
          headers.set("Content-Type", "application/json");
        }
        if (this.appKey) {
          headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(this.appKey));
        }
        if (this.appToken) {
          headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(this.appToken));
        }

        const response = await this.fetchFn(url, {
          method: upper,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as JsonValue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${template}`, response.status, parsed);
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
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${upper} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private op(method: string, template: string, init: CallInit, options?: RequestOptions): Promise<JsonValue> {
    return this.request(method, template, {
      ...init,
      signal: options?.signal,
      headers: { ...(init.headers ?? {}), ...(options?.headers ?? {}) },
    });
  }

  /** `GET /report/reportStatus/{reportId}` - report status by report id. */
  getReportStatusById(params: { reportId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/report/reportStatus/{reportId}", { path: { reportId: params.reportId } }, options);
  }

  /** `GET /report/subscriptionsByDate` - report of subscriptions created in a date interval. */
  requestReportByDate(query: ReportDateQuery, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/report/subscriptionsByDate", { query: { ...query } }, options);
  }

  /** `GET /report/subscriptionsByStatus` - report of subscriptions filtered by status bitmask. */
  requestReportByStatus(query: ReportStatusQuery, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/report/subscriptionsByStatus", { query: { ...query } }, options);
  }

  /** `GET /report/subscriptionsOrderByDate` - report by order date interval. */
  requestReportByOrderDate(query: ReportDateQuery, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/report/subscriptionsOrderByDate", { query: { ...query } }, options);
  }

  /** `GET /report/subscriptionsScheduled` - report of scheduled subscriptions. */
  requestReportBySchedule(query: ReportDateQuery, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/report/subscriptionsScheduled", { query: { ...query } }, options);
  }

  /** `GET /report/subscriptionsUpdated` - report of updated subscriptions. */
  requestReportByUpdate(query: ReportDateQuery, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/report/subscriptionsUpdated", { query: { ...query } }, options);
  }

  /** `GET /settings` - current Subscriptions settings. */
  getSettings(options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/settings", {}, options);
  }

  /** `POST /settings` - edit Subscriptions settings. */
  editSettings(body: Settings, options?: RequestOptions): Promise<JsonValue> {
    return this.op("POST", "/settings", { body }, options);
  }

  /** `GET /subscriptions` - subscriptions of a customer. */
  getSubscriptionsToCustomer(query: { customerId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/subscriptions", { query: { customerId: query.customerId } }, options);
  }

  /** `GET /subscriptions-group` - all subscription groups of the store. */
  getAllSubscriptionGroups(options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/subscriptions-group", {}, options);
  }

  /** `GET /subscriptions-group/list` - subscription group list. */
  getSubscriptionGroupList(options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/subscriptions-group/list", {}, options);
  }

  /** `GET /subscriptions-group/nextPurchase/{dateStr}` - next purchases from a reference date. */
  getNextPurchase(params: { dateStr: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/subscriptions-group/nextPurchase/{dateStr}", { path: { dateStr: params.dateStr } }, options);
  }

  /** `GET /subscriptions-group/simulate/{groupId}` - simulation of a subscription group. */
  getSimulateByGroupId(params: { groupId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/subscriptions-group/simulate/{groupId}", { path: { groupId: params.groupId } }, options);
  }

  /** `GET /subscriptions-group/{groupId}` - subscription details by group id. */
  getSubscriptionByGroupId(params: { groupId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/subscriptions-group/{groupId}", { path: { groupId: params.groupId } }, options);
  }

  /** `PATCH /subscriptions-group/{groupId}` - update a subscription by group id. */
  updateSubscriptionByGroupId(
    params: { groupId: string },
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonValue> {
    return this.op("PATCH", "/subscriptions-group/{groupId}", { path: { groupId: params.groupId }, body }, options);
  }

  /** `POST /subscriptions-group/{groupId}/additem` - add an SKU to a subscription group. */
  addItemToSubscriptionGroup(
    params: { groupId: string },
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonValue> {
    return this.op(
      "POST",
      "/subscriptions-group/{groupId}/additem",
      { path: { groupId: params.groupId }, body },
      options
    );
  }

  /** `GET /subscriptions-group/{groupId}/addresses` - addresses of a subscription group. */
  getAddressesByGroupId(params: { groupId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/subscriptions-group/{groupId}/addresses", { path: { groupId: params.groupId } }, options);
  }

  /** `POST /subscriptions-group/{groupId}/addresses` - insert addresses of a subscription group. */
  insertAddressesByGroupId(
    params: { groupId: string },
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonValue> {
    return this.op(
      "POST",
      "/subscriptions-group/{groupId}/addresses",
      { path: { groupId: params.groupId }, body },
      options
    );
  }

  /** `PATCH /subscriptions-group/{groupId}/cancel` - cancel a subscription group. */
  cancelSubscriptionByGroupId(params: { groupId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op("PATCH", "/subscriptions-group/{groupId}/cancel", { path: { groupId: params.groupId } }, options);
  }

  /** `GET /subscriptions-group/{groupId}/config` - configuration of a subscription group. */
  getConfigByGroupId(params: { groupId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/subscriptions-group/{groupId}/config", { path: { groupId: params.groupId } }, options);
  }

  /** `GET /subscriptions-group/{groupId}/conversation-message` - conversation of a subscription group. */
  getConversationMessageByGroupId(params: { groupId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op(
      "GET",
      "/subscriptions-group/{groupId}/conversation-message",
      { path: { groupId: params.groupId } },
      options
    );
  }

  /** `GET /subscriptions-group/{groupId}/frequency-options` - frequency options by group id. */
  getFrequencyOptionsByGroupId(params: { groupId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op(
      "GET",
      "/subscriptions-group/{groupId}/frequency-options",
      { path: { groupId: params.groupId } },
      options
    );
  }

  /** `GET /subscriptions-group/{groupId}/payment-systems` - payment systems by group id. */
  getPaymentSystemsByGroupId(params: { groupId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op(
      "GET",
      "/subscriptions-group/{groupId}/payment-systems",
      { path: { groupId: params.groupId } },
      options
    );
  }

  /** `GET /subscriptions-group/{groupId}/will-create` - groups listed as "will create". */
  getWillCreateByGroupId(params: { groupId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/subscriptions-group/{groupId}/will-create", { path: { groupId: params.groupId } }, options);
  }

  /** `POST /subscriptions-group/{groupid}/instances/{instanceId}/retry` - retry a subscription instance. */
  retrySubscriptionByGroupId(
    params: { groupId: string; instanceId: string },
    options?: RequestOptions
  ): Promise<JsonValue> {
    return this.op(
      "POST",
      "/subscriptions-group/{groupid}/instances/{instanceId}/retry",
      { path: { groupid: params.groupId, instanceId: params.instanceId } },
      options
    );
  }

  /** `GET /subscriptions/list` - list subscriptions of the store. */
  getSubscriptionList(options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/subscriptions/list", {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}` - subscription details by id. */
  getSubscriptionById(params: { subscriptionId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op("GET", "/subscriptions/{subscriptionId}", { path: { subscriptionId: params.subscriptionId } }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}` - update a subscription by id. */
  updateSubscriptionBySubscriptionId(
    params: { subscriptionId: string },
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonValue> {
    return this.op(
      "PATCH",
      "/subscriptions/{subscriptionId}",
      { path: { subscriptionId: params.subscriptionId }, body },
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/addresses` - insert addresses for a subscription. */
  insertAddressesForSubscription(
    params: { subscriptionId: string },
    body: JsonObject[],
    options?: RequestOptions
  ): Promise<JsonValue> {
    return this.op(
      "POST",
      "/subscriptions/{subscriptionId}/addresses",
      { path: { subscriptionId: params.subscriptionId }, body },
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/cancel` - cancel every subscription of a group. */
  cancelSubscriptionsBySubscriptionId(params: { subscriptionId: string }, options?: RequestOptions): Promise<JsonValue> {
    return this.op(
      "PATCH",
      "/subscriptions/{subscriptionId}/cancel",
      { path: { subscriptionId: params.subscriptionId } },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/frequency-options` - frequency options by subscription id. */
  getFrequencyOptionsBySubscriptionId(
    params: { subscriptionId: string },
    options?: RequestOptions
  ): Promise<JsonValue> {
    return this.op(
      "GET",
      "/subscriptions/{subscriptionId}/frequency-options",
      { path: { subscriptionId: params.subscriptionId } },
      options
    );
  }
}

/** Convenience factory mirroring `new SubscriptionsClient(options)`. */
export function createClient(options: ClientOptions = {}): SubscriptionsClient {
  return new SubscriptionsClient(options);
}
