/**
 * Zero-dependency TypeScript SDK for the Azure Billing Management API
 * (`apisguru-apis-azure.com-billing-2018-03-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Billing/enrollmentAccounts", operationId: "EnrollmentAccounts_List" },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/enrollmentAccounts/{name}",
    operationId: "EnrollmentAccounts_Get",
  },
  { method: "GET", path: "/providers/Microsoft.Billing/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods",
    operationId: "BillingPeriods_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}",
    operationId: "BillingPeriods_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices",
    operationId: "Invoices_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/latest",
    operationId: "Invoices_GetLatest",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/{invoiceName}",
    operationId: "Invoices_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Resource model definition shared by every billing resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The properties of the billing period. */
export interface BillingPeriodProperties {
  readonly billingPeriodEndDate?: string;
  readonly billingPeriodStartDate?: string;
  readonly invoiceIds?: readonly string[];
}

/** A billing period resource. */
export interface BillingPeriod extends Resource {
  readonly properties?: BillingPeriodProperties;
}

/** Result of listing billing periods in reverse chronological order. */
export interface BillingPeriodsListResult {
  readonly nextLink?: string;
  readonly value?: readonly BillingPeriod[];
}

/** A secure URL that can be used to download a PDF invoice until the URL expires. */
export interface DownloadUrl {
  readonly expiryTime?: string;
  readonly url?: string;
}

/** The properties of the enrollment account. */
export interface EnrollmentAccountProperties {
  readonly principalName?: string;
}

/** An enrollment account resource. */
export interface EnrollmentAccount extends Resource {
  readonly properties?: EnrollmentAccountProperties;
}

/** Result of listing enrollment accounts. */
export interface EnrollmentAccountListResult {
  readonly nextLink?: string;
  readonly value?: readonly EnrollmentAccount[];
}

/** The details of the error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error response indicating the service could not process the request. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** The properties of the invoice. */
export interface InvoiceProperties {
  readonly billingPeriodIds?: readonly string[];
  readonly downloadUrl?: DownloadUrl;
  readonly invoicePeriodEndDate?: string;
  readonly invoicePeriodStartDate?: string;
}

/** An invoice resource that can be used to download a PDF version of an invoice. */
export interface Invoice extends Resource {
  readonly properties?: InvoiceProperties;
}

/** Result of listing invoices in reverse chronological order. */
export interface InvoicesListResult {
  readonly nextLink?: string;
  readonly value?: readonly Invoice[];
}

/** The object that represents the operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A Billing REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result listing billing operations with a URL link to the next set of results. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Options accepted by `EnrollmentAccounts_List`. */
export interface EnrollmentAccountsListParams {
  apiVersion?: string;
}

/** Options accepted by `EnrollmentAccounts_Get`. */
export interface EnrollmentAccountsGetParams {
  name: string;
  apiVersion?: string;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by `BillingPeriods_List`. */
export interface BillingPeriodsListParams {
  subscriptionId: string;
  filter?: string;
  skiptoken?: string;
  top?: number;
  apiVersion?: string;
}

/** Options accepted by `BillingPeriods_Get`. */
export interface BillingPeriodsGetParams {
  subscriptionId: string;
  billingPeriodName: string;
  apiVersion?: string;
}

/** Options accepted by `Invoices_List`. */
export interface InvoicesListParams {
  subscriptionId: string;
  expand?: string;
  filter?: string;
  skiptoken?: string;
  top?: number;
  apiVersion?: string;
}

/** Options accepted by `Invoices_GetLatest`. */
export interface InvoicesGetLatestParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `Invoices_Get`. */
export interface InvoicesGetParams {
  subscriptionId: string;
  invoiceName: string;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-03-01-preview";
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
 * Typed client for the Azure Billing Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const invoices = await client.invoicesList({ subscriptionId: "sub" });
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

  /** `GET /providers/Microsoft.Billing/enrollmentAccounts` — lists accessible enrollment accounts. */
  async enrollmentAccountsList(
    params: EnrollmentAccountsListParams = {},
    options: RequestOptions = {}
  ): Promise<EnrollmentAccountListResult> {
    return this.request<EnrollmentAccountListResult>(
      "GET",
      "/providers/Microsoft.Billing/enrollmentAccounts",
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /providers/Microsoft.Billing/enrollmentAccounts/{name}` — gets an enrollment account by name. */
  async enrollmentAccountsGet(
    params: EnrollmentAccountsGetParams,
    options: RequestOptions = {}
  ): Promise<EnrollmentAccount> {
    return this.request<EnrollmentAccount>(
      "GET",
      `/providers/Microsoft.Billing/enrollmentAccounts/${encodeSegment(params.name, "name")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /providers/Microsoft.Billing/operations` — lists available billing REST API operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Billing/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods` — lists billing periods. */
  async billingPeriodsList(
    params: BillingPeriodsListParams,
    options: RequestOptions = {}
  ): Promise<BillingPeriodsListResult> {
    return this.request<BillingPeriodsListResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/billingPeriods`,
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $filter: params.filter,
        $skiptoken: params.skiptoken,
        $top: params.top,
      },
      options
    );
  }

  /** `GET .../billingPeriods/{billingPeriodName}` — gets a named billing period. */
  async billingPeriodsGet(
    params: BillingPeriodsGetParams,
    options: RequestOptions = {}
  ): Promise<BillingPeriod> {
    return this.request<BillingPeriod>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/billingPeriods/${encodeSegment(
        params.billingPeriodName,
        "billingPeriodName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices` — lists invoices. */
  async invoicesList(params: InvoicesListParams, options: RequestOptions = {}): Promise<InvoicesListResult> {
    return this.request<InvoicesListResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/invoices`,
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $expand: params.expand,
        $filter: params.filter,
        $skiptoken: params.skiptoken,
        $top: params.top,
      },
      options
    );
  }

  /** `GET .../invoices/latest` — gets the most recent invoice with an expanded download URL. */
  async invoicesGetLatest(
    params: InvoicesGetLatestParams,
    options: RequestOptions = {}
  ): Promise<Invoice> {
    return this.request<Invoice>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/invoices/latest`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../invoices/{invoiceName}` — gets a named invoice resource. */
  async invoicesGet(params: InvoicesGetParams, options: RequestOptions = {}): Promise<Invoice> {
    return this.request<Invoice>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/invoices/${encodeSegment(params.invoiceName, "invoiceName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.Billing`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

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
