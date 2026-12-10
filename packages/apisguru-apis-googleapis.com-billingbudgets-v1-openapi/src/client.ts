/**
 * Zero-dependency TypeScript SDK for the Cloud Billing Budget API
 * (`apisguru-apis-googleapis.com-billingbudgets-v1-openapi`, version v1).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "billingbudgets.billingAccounts.budgets.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "billingbudgets.billingAccounts.budgets.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "billingbudgets.billingAccounts.budgets.patch" },
  { method: "GET", path: "/v1/{parent}/budgets", operationId: "billingbudgets.billingAccounts.budgets.list" },
  { method: "POST", path: "/v1/{parent}/budgets", operationId: "billingbudgets.billingAccounts.budgets.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error format selector for `$.xgafv`. */
export type XgafvFormat = "1" | "2";

/** Response data format selector for `alt`. */
export type AltFormat = "json" | "media" | "proto";

/**
 * System parameters shared by every Cloud Billing Budget API operation.
 * They mirror the parameters declared on each OpenAPI path item.
 */
export interface CommonParams {
  /** V1 error format. */
  dollarXgafv?: XgafvFormat;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: AltFormat;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string used for quota purposes (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** The three-letter currency code plus whole and nano units of an amount. */
export interface Money {
  /** The three-letter currency code defined in ISO 4217. */
  currencyCode?: string;
  /** Number of nano (10^-9) units of the amount. */
  nanos?: number;
  /** The whole units of the amount, as an int64 string. */
  units?: string;
}

/** A whole or partial calendar date. */
export interface DateValue {
  /** Day of a month (1-31), or 0 when not significant. */
  day?: number;
  /** Month of a year (1-12), or 0 when not significant. */
  month?: number;
  /** Year of the date (1-9999), or 0 when not significant. */
  year?: number;
}

/** Target amount equal to the last calendar period's spend. */
export type LastPeriodAmount = Record<string, never>;

/** A static custom time period with an optional end date. */
export interface CustomPeriod {
  /** Optional end date; unset tracks all usage since the start date. */
  endDate?: DateValue;
  /** Required start date, after January 1, 2017. */
  startDate?: DateValue;
}

/** The budgeted amount for each usage period. */
export interface BudgetAmount {
  /** Use the last period's actual spend as the budget for this period. */
  lastPeriodAmount?: LastPeriodAmount;
  /** A specified amount to use as the budget. */
  specifiedAmount?: Money;
}

/** Recurring calendar period tracked by a budget filter. */
export type CalendarPeriod = "CALENDAR_PERIOD_UNSPECIFIED" | "MONTH" | "QUARTER" | "YEAR";

/** Treatment of credits when computing spend. */
export type CreditTypesTreatment =
  | "CREDIT_TYPES_TREATMENT_UNSPECIFIED"
  | "INCLUDE_ALL_CREDITS"
  | "EXCLUDE_ALL_CREDITS"
  | "INCLUDE_SPECIFIED_CREDITS";

/** A filter for a budget, limiting the scope of the cost to calculate. */
export interface BudgetFilter {
  /** Track usage for a recurring calendar period. */
  calendarPeriod?: CalendarPeriod;
  /** Credit types subtracted from gross cost when using INCLUDE_SPECIFIED_CREDITS. */
  creditTypes?: string[];
  /** How credits are treated; defaults to INCLUDE_ALL_CREDITS. */
  creditTypesTreatment?: CreditTypesTreatment;
  /** Track usage from any start date to any end date (static, non-recurring). */
  customPeriod?: CustomPeriod;
  /** A single label and value pair limiting usage to labelled resources. */
  labels?: Record<string, string[]>;
  /** Projects of the form `projects/{project}` to include. */
  projects?: string[];
  /** Folders and organizations of the form `folders/{id}` or `organizations/{id}`. */
  resourceAncestors?: string[];
  /** Services of the form `services/{service_id}` to include. */
  services?: string[];
  /** Subaccounts of the form `billingAccounts/{account_id}` to include. */
  subaccounts?: string[];
}

/** Rules applied to notifications based on budget spend and thresholds. */
export interface NotificationsRule {
  /** Disables default IAM recipient notifications when true. */
  disableDefaultIamRecipients?: boolean;
  /** Sends notifications to project-level recipients when true. */
  enableProjectLevelRecipients?: boolean;
  /** Cloud Monitoring email notification channel resource names. */
  monitoringNotificationChannels?: string[];
  /** Pub/Sub topic receiving budget messages. */
  pubsubTopic?: string;
  /** Schema version of the Pub/Sub notification, required with `pubsubTopic`. */
  schemaVersion?: string;
}

/** Basis used to decide whether spend passed a threshold. */
export type SpendBasis = "BASIS_UNSPECIFIED" | "CURRENT_SPEND" | "FORECASTED_SPEND";

/** A single alert threshold definition. */
export interface ThresholdRule {
  /** Basis for the threshold; defaults to CURRENT_SPEND. */
  spendBasis?: SpendBasis;
  /** Required 1.0-based percentage, so 0.5 means 50%. */
  thresholdPercent?: number;
}

/** Ownership scope of a budget. */
export type OwnershipScope = "OWNERSHIP_SCOPE_UNSPECIFIED" | "ALL_USERS" | "BILLING_ACCOUNT";

/** A budget: an expected spend plus rules executed as spend is tracked. */
export interface Budget {
  /** Required budgeted amount. */
  amount?: BudgetAmount;
  /** Optional filters defining which resources count against the budget. */
  budgetFilter?: BudgetFilter;
  /** User-facing display name, at most 60 characters. */
  displayName?: string;
  /** Etag validating that the object is unchanged for read-modify-write. */
  etag?: string;
  /** Output only resource name of the budget. */
  name?: string;
  /** Optional notification rules. */
  notificationsRule?: NotificationsRule;
  /** Ownership scope of the budget. */
  ownershipScope?: OwnershipScope;
  /** Optional alert threshold rules. */
  thresholdRules?: ThresholdRule[];
}

/** Response for listing budgets. */
export interface ListBudgetsResponse {
  /** Budgets owned by the requested billing account. */
  budgets?: Budget[];
  /** Token passed to a new list call to fetch the next page. */
  nextPageToken?: string;
}

/** Generic empty message returned by delete operations. */
export type Empty = Record<string, never>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.getBudget} and {@link OrchidClient.deleteBudget}. */
export type BudgetNameParams = CommonParams;

/** Parameters accepted by {@link OrchidClient.createBudget}. */
export type CreateBudgetParams = CommonParams;

/** Parameters accepted by {@link OrchidClient.updateBudget}. */
export interface UpdateBudgetParams extends CommonParams {
  /** Fields of the provided budget to update; defaults to non-default fields. */
  updateMask?: string;
}

/** Parameters accepted by {@link OrchidClient.listBudgets}. */
export interface ListBudgetsParams extends CommonParams {
  /** Maximum number of budgets to return per page (default and maximum 100). */
  pageSize?: number;
  /** Continuation token returned by a previous list call. */
  pageToken?: string;
  /** Scope of the budgets to return, such as `projects/project-id`. */
  scope?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional access token sent as the `Authorization: Bearer` header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://billingbudgets.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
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
 * Typed client for the Cloud Billing Budget API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_ACCESS_TOKEN });
 * const page = await client.listBudgets("billingAccounts/012345-6789AB-CDEF01");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative path blocked (SSRF)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` - deletes a budget, succeeding when already deleted. */
  async deleteBudget(
    name: string,
    params: BudgetNameParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      expandPath("/v1/{name}", { name }),
      { ...commonQuery(params), key: params.key ?? this.apiKey },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` - returns a single budget. */
  async getBudget(
    name: string,
    params: BudgetNameParams = {},
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.request<Budget>(
      "GET",
      expandPath("/v1/{name}", { name }),
      { ...commonQuery(params), key: params.key ?? this.apiKey },
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` - updates a budget and returns the updated budget. */
  async updateBudget(
    name: string,
    budget: Budget,
    params: UpdateBudgetParams = {},
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.request<Budget>(
      "PATCH",
      expandPath("/v1/{name}", { name }),
      { ...commonQuery(params), key: params.key ?? this.apiKey, updateMask: params.updateMask },
      budget,
      options
    );
  }

  /** `GET /v1/{parent}/budgets` - lists budgets for a billing account. */
  async listBudgets(
    parent: string,
    params: ListBudgetsParams = {},
    options: RequestOptions = {}
  ): Promise<ListBudgetsResponse> {
    return this.request<ListBudgetsResponse>(
      "GET",
      expandPath("/v1/{parent}/budgets", { parent }),
      {
        ...commonQuery(params),
        key: params.key ?? this.apiKey,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        scope: params.scope,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/budgets` - creates a budget under a billing account. */
  async createBudget(
    parent: string,
    budget: Budget,
    params: CreateBudgetParams = {},
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.request<Budget>(
      "POST",
      expandPath("/v1/{parent}/budgets", { parent }),
      { ...commonQuery(params), key: params.key ?? this.apiKey },
      budget,
      options
    );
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
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          payload = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
