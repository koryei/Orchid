/**
 * Zero-dependency TypeScript SDK for the Azure Consumption API
 * (`apisguru-apis-azure.com-consumption-2018-11-01-preview-swagger`).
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
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/charges",
    operationId: "ChargesByBillingProfile_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/credits/balanceSummary",
    operationId: "CreditSummaryByBillingProfile_Get",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/events",
    operationId: "EventsByBillingProfile_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/lots",
    operationId: "LotsByBillingProfile_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/invoiceSections/{invoiceSectionId}/providers/Microsoft.Consumption/charges",
    operationId: "ChargesByInvoiceSection_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/charges",
    operationId: "ChargesByBillingAccount_List",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Consumption/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/pricesheet/default/download",
    operationId: "BillingProfilePricesheet_Download",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Consumption/billingAccounts/{billingAccountId}/invoices/{invoiceName}/pricesheet/default/download",
    operationId: "InvoicePricesheet_Download",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Consumption/operations",
    operationId: "Operations_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Object to represent monetary quantities. */
export interface Amount {
  readonly currency?: string;
  readonly value?: number;
}

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The details of an error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response returned by Azure Consumption. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** The properties of a charge summary. */
export interface ChargeSummaryProperties {
  readonly azureCharges?: Amount;
  readonly billingAccountId?: string;
  readonly billingPeriodId?: string;
  readonly billingProfileId?: string;
  readonly chargesBilledSeparately?: Amount;
  readonly invoiceSectionId?: string;
  readonly marketplaceCharges?: Amount;
  readonly usageEnd?: string;
  readonly usageStart?: string;
}

/** A charge summary resource by billing account. */
export interface ChargeSummaryByBillingAccount extends Resource {
  readonly properties?: ChargeSummaryProperties;
}

/** A charge summary resource by billing profile. */
export interface ChargeSummaryByBillingProfile extends Resource {
  readonly properties?: ChargeSummaryProperties;
}

/** A charge summary resource by invoice section. */
export interface ChargeSummaryByInvoiceSection extends Resource {
  readonly properties?: ChargeSummaryProperties;
}

/** Result of listing charge summaries by billing account. */
export interface ChargesListByBillingAccount {
  readonly value?: readonly ChargeSummaryByBillingAccount[];
}

/** Result of listing charge summaries by billing profile. */
export interface ChargesListByBillingProfile {
  readonly value?: readonly ChargeSummaryByBillingProfile[];
}

/** Result of listing charge summaries by invoice section. */
export interface ChargesListByInvoiceSection {
  readonly value?: readonly ChargeSummaryByInvoiceSection[];
}

/** Summary of credit balances. */
export interface CreditBalanceSummary {
  readonly currentBalance?: Amount;
  readonly estimatedBalance?: Amount;
}

/** The properties of a credit summary. */
export interface CreditSummaryProperties {
  readonly balanceSummary?: CreditBalanceSummary;
  readonly expiredCredit?: Amount;
  readonly pendingCreditAdjustments?: Amount;
  readonly pendingEligibleCharges?: Amount;
}

/** A credit summary resource. */
export interface CreditSummary extends Resource {
  readonly properties?: CreditSummaryProperties;
}

/** The event properties. */
export interface EventProperties {
  readonly adjustments?: Amount;
  readonly charges?: Amount;
  readonly closedBalance?: Amount;
  readonly creditExpired?: Amount;
  readonly description?: string;
  readonly eventType?: "NewCredit" | "ExpiredCredit" | "SettledCharges" | string;
  readonly invoiceNumber?: string;
  readonly newCredit?: Amount;
  readonly transactionDate?: string;
}

/** An event summary resource. */
export interface EventSummary extends Resource {
  readonly properties?: EventProperties;
}

/** Result of listing event summaries. */
export interface Events {
  readonly value?: readonly EventSummary[];
}

/** The lot properties. */
export interface LotProperties {
  readonly closedBalance?: Amount;
  readonly expirationDate?: string;
  readonly originalAmount?: Amount;
  readonly poNumber?: string;
  readonly source?: "PurchasedCredit" | "PromotionalCredit" | string;
  readonly startDate?: string;
}

/** A lot summary resource. */
export interface LotSummary extends Resource {
  readonly properties?: LotProperties;
}

/** Result of listing lot summaries. */
export interface Lots {
  readonly value?: readonly LotSummary[];
}

/** A secure URL that can be used to download an entity until the URL expires. */
export interface DownloadUrl {
  readonly downloadUrl?: string;
  readonly expiryTime?: string;
}

/** Download response of pricesheets. */
export interface PricesheetDownloadResponse extends Resource {
  readonly properties?: DownloadUrl;
}

/** A Consumption REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of listing consumption operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters shared by the date-ranged list operations. */
export interface DateRangeParams extends CommonParams {
  /** Start date of the billing period, e.g. `2019-02-01`. */
  startDate?: string;
  /** End date of the billing period, e.g. `2019-02-28`. */
  endDate?: string;
}

/** Parameters addressing a billing account and billing profile. */
export interface BillingProfileParams extends DateRangeParams {
  /** Billing account id. */
  billingAccountId: string;
  /** Billing profile id. */
  billingProfileId: string;
}

/** Parameters of the invoice-section charges operation. */
export interface InvoiceSectionParams extends DateRangeParams {
  /** Billing account id. */
  billingAccountId: string;
  /** Invoice section id. */
  invoiceSectionId: string;
  /** Groups charges by a property, e.g. `properties/productName`. */
  apply?: string;
}

/** Parameters of the billing-account charges operation. */
export interface BillingAccountParams extends DateRangeParams {
  /** Billing account id. */
  billingAccountId: string;
  /** Groups charges by `properties/billingProfileId` or `properties/invoiceSectionId`. */
  apply?: string;
}

/** Parameters of the pricesheet download operations. */
export interface PricesheetDownloadParams extends CommonParams {
  /** Billing account id. */
  billingAccountId: string;
}

/** Parameters of the billing-profile pricesheet download operation. */
export interface BillingProfilePricesheetParams extends PricesheetDownloadParams {
  /** Billing profile id. */
  billingProfileId: string;
}

/** Parameters of the invoice pricesheet download operation. */
export interface InvoicePricesheetParams extends PricesheetDownloadParams {
  /** The name of an invoice resource. */
  invoiceName: string;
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
const DEFAULT_API_VERSION = "2018-11-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BILLING_BASE = "/providers/Microsoft.Billing/billingAccounts";
const CONSUMPTION_BASE = "/providers/Microsoft.Consumption";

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

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Consumption API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const charges = await client.chargesByBillingProfile({
 *   billingAccountId: "95b221a7-a3a2-5808-d690-659c180e8ccf",
 *   billingProfileId: "f30c32de-fba9-4cf1-a146-2ff60881e0fe",
 *   startDate: "2019-02-01",
 *   endDate: "2019-02-28",
 * });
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

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/charges` */
  async chargesByBillingProfile(
    params: BillingProfileParams
  ): Promise<ChargesListByBillingProfile> {
    return this.get<ChargesListByBillingProfile>(
      `${this.billingProfilePath(params)}/providers/Microsoft.Consumption/charges`,
      this.dateQuery(params),
      params.signal
    );
  }

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/credits/balanceSummary` */
  async creditSummaryByBillingProfile(params: BillingProfileParams): Promise<CreditSummary> {
    return this.get<CreditSummary>(
      `${this.billingProfilePath(params)}/providers/Microsoft.Consumption/credits/balanceSummary`,
      this.dateQuery(params),
      params.signal
    );
  }

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/events` */
  async eventsByBillingProfile(params: BillingProfileParams): Promise<Events> {
    return this.get<Events>(
      `${this.billingProfilePath(params)}/providers/Microsoft.Consumption/events`,
      this.dateQuery(params),
      params.signal
    );
  }

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/lots` */
  async lotsByBillingProfile(params: BillingProfileParams): Promise<Lots> {
    return this.get<Lots>(
      `${this.billingProfilePath(params)}/providers/Microsoft.Consumption/lots`,
      this.dateQuery(params),
      params.signal
    );
  }

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/invoiceSections/{invoiceSectionId}/providers/Microsoft.Consumption/charges` */
  async chargesByInvoiceSection(
    params: InvoiceSectionParams
  ): Promise<ChargesListByInvoiceSection> {
    const section = encodeSegment(params.invoiceSectionId, "invoiceSectionId");
    return this.get<ChargesListByInvoiceSection>(
      `${BILLING_BASE}/${encodeSegment(params.billingAccountId, "billingAccountId")}/invoiceSections/${section}/providers/Microsoft.Consumption/charges`,
      { ...this.dateQuery(params), $apply: params.apply },
      params.signal
    );
  }

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/charges` */
  async chargesByBillingAccount(
    params: BillingAccountParams
  ): Promise<ChargesListByBillingAccount> {
    return this.get<ChargesListByBillingAccount>(
      `${BILLING_BASE}/${encodeSegment(params.billingAccountId, "billingAccountId")}/providers/Microsoft.Consumption/charges`,
      { ...this.dateQuery(params), $apply: params.apply },
      params.signal
    );
  }

  /** `POST /providers/Microsoft.Consumption/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/pricesheet/default/download` */
  async billingProfilePricesheetDownload(
    params: BillingProfilePricesheetParams
  ): Promise<PricesheetDownloadResponse> {
    const account = encodeSegment(params.billingAccountId, "billingAccountId");
    const profile = encodeSegment(params.billingProfileId, "billingProfileId");
    return this.send<PricesheetDownloadResponse>(
      "POST",
      `${CONSUMPTION_BASE}/billingAccounts/${account}/billingProfiles/${profile}/pricesheet/default/download`,
      this.versionQuery(params),
      params.signal
    );
  }

  /** `POST /providers/Microsoft.Consumption/billingAccounts/{billingAccountId}/invoices/{invoiceName}/pricesheet/default/download` */
  async invoicePricesheetDownload(
    params: InvoicePricesheetParams
  ): Promise<PricesheetDownloadResponse> {
    const account = encodeSegment(params.billingAccountId, "billingAccountId");
    const invoice = encodeSegment(params.invoiceName, "invoiceName");
    return this.send<PricesheetDownloadResponse>(
      "POST",
      `${CONSUMPTION_BASE}/billingAccounts/${account}/invoices/${invoice}/pricesheet/default/download`,
      this.versionQuery(params),
      params.signal
    );
  }

  /** `GET /providers/Microsoft.Consumption/operations` */
  async operationsList(params: CommonParams = {}): Promise<OperationListResult> {
    return this.get<OperationListResult>(
      `${CONSUMPTION_BASE}/operations`,
      this.versionQuery(params),
      params.signal
    );
  }

  private billingProfilePath(params: BillingProfileParams): string {
    const account = encodeSegment(params.billingAccountId, "billingAccountId");
    const profile = encodeSegment(params.billingProfileId, "billingProfileId");
    return `${BILLING_BASE}/${account}/billingProfiles/${profile}`;
  }

  private versionQuery(params: CommonParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private dateQuery(params: DateRangeParams): Record<string, QueryValue> {
    return { ...this.versionQuery(params), startDate: params.startDate, endDate: params.endDate };
  }

  private async get<T>(
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined
  ): Promise<T> {
    return this.send<T>("GET", path, query, signal);
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return decode<T>(await response.text());
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
