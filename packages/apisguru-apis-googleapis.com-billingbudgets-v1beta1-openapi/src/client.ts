/**
 * Zero-dependency TypeScript SDK for the Cloud Billing Budget API v1beta1
 * (`apisguru-apis-googleapis.com-billingbudgets-v1beta1-openapi`).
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
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "billingbudgets.billingAccounts.budgets.delete",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "billingbudgets.billingAccounts.budgets.get",
  },
  {
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "billingbudgets.billingAccounts.budgets.patch",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/budgets",
    operationId: "billingbudgets.billingAccounts.budgets.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/budgets",
    operationId: "billingbudgets.billingAccounts.budgets.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An amount of money with its currency type. */
export interface Money {
  readonly currencyCode?: string;
  readonly nanos?: number;
  readonly units?: string;
}

/** Describes a budget amount targeted to the last calendar period spend. */
export type LastPeriodAmount = Record<string, never>;

/** The budgeted amount for each usage period. */
export interface BudgetAmount {
  readonly lastPeriodAmount?: LastPeriodAmount;
  readonly specifiedAmount?: Money;
}

/** A whole or partial calendar date. */
export interface CalendarDate {
  readonly day?: number;
  readonly month?: number;
  readonly year?: number;
}

/** A static, non-recurring time period. */
export interface CustomPeriod {
  readonly endDate?: CalendarDate;
  readonly startDate?: CalendarDate;
}

/** A filter for a budget, limiting the scope of the cost to calculate. */
export interface BudgetFilter {
  readonly calendarPeriod?: string;
  readonly creditTypes?: readonly string[];
  readonly creditTypesTreatment?: string;
  readonly customPeriod?: CustomPeriod;
  readonly labels?: Readonly<Record<string, readonly string[]>>;
  readonly projects?: readonly string[];
  readonly resourceAncestors?: readonly string[];
  readonly services?: readonly string[];
  readonly subaccounts?: readonly string[];
}

/** Notifications sent based on budget spend and thresholds. */
export interface AllUpdatesRule {
  readonly disableDefaultIamRecipients?: boolean;
  readonly enableProjectLevelRecipients?: boolean;
  readonly monitoringNotificationChannels?: readonly string[];
  readonly pubsubTopic?: string;
  readonly schemaVersion?: string;
}

/** A rule that triggers an alert when a threshold is crossed. */
export interface ThresholdRule {
  readonly spendBasis?: string;
  readonly thresholdPercent?: number;
}

/** A budget plan plus the rules executed as spend is tracked against it. */
export interface Budget {
  readonly allUpdatesRule?: AllUpdatesRule;
  readonly amount?: BudgetAmount;
  readonly budgetFilter?: BudgetFilter;
  readonly displayName?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly ownershipScope?: string;
  readonly thresholdRules?: readonly ThresholdRule[];
}

/** Request body for `POST /v1beta1/{parent}/budgets`. */
export interface CreateBudgetRequest {
  readonly budget?: Budget;
}

/** Request body for `PATCH /v1beta1/{name}`. */
export interface UpdateBudgetRequest {
  readonly budget?: Budget;
  readonly updateMask?: string;
}

/** Response body for `GET /v1beta1/{parent}/budgets`. */
export interface ListBudgetsResponse {
  readonly budgets?: readonly Budget[];
  readonly nextPageToken?: string;
}

/** Generic empty response body. */
export type Empty = Record<string, never>;

/** Google API system query parameters shared by every operation. */
export interface CommonQueryParams {
  readonly xgafv?: "1" | "2";
  readonly accessToken?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

/** Parameters accepted by {@link OrchidClient.listBudgets}. */
export interface ListBudgetsParams extends CommonQueryParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly scope?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return {};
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

function encodePathValue(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function commonQuery(params: CommonQueryParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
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

/**
 * Typed client for the Cloud Billing Budget API v1beta1.
 *
 * @example
 * const client = new OrchidClient();
 * const budgets = await client.listBudgets("billingAccounts/012345-6789AB-CDEF01");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand an OpenAPI path template such as `/v1beta1/{name}`. */
  buildPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(key, value);
    });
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

  /** `GET /v1beta1/{name}` — returns a budget. */
  async getBudget(
    name: string,
    params: CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.request<Budget>("GET", this.buildPath("/v1beta1/{name}", { name }), commonQuery(params), undefined, options);
  }

  /** `DELETE /v1beta1/{name}` — deletes a budget. */
  async deleteBudget(
    name: string,
    params: CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      this.buildPath("/v1beta1/{name}", { name }),
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH /v1beta1/{name}` — updates a budget and returns it. */
  async patchBudget(
    name: string,
    body: UpdateBudgetRequest,
    params: CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.request<Budget>(
      "PATCH",
      this.buildPath("/v1beta1/{name}", { name }),
      commonQuery(params),
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/budgets` — lists budgets of a billing account. */
  async listBudgets(
    parent: string,
    params: ListBudgetsParams = {},
    options: RequestOptions = {}
  ): Promise<ListBudgetsResponse> {
    return this.request<ListBudgetsResponse>(
      "GET",
      this.buildPath("/v1beta1/{parent}/budgets", { parent }),
      {
        ...commonQuery(params),
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        scope: params.scope,
      },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/budgets` — creates a budget. */
  async createBudget(
    parent: string,
    body: CreateBudgetRequest,
    params: CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.request<Budget>(
      "POST",
      this.buildPath("/v1beta1/{parent}/budgets", { parent }),
      commonQuery(params),
      body,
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
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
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
