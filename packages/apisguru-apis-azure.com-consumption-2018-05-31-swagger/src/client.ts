/**
 * Zero-dependency TypeScript SDK for the Azure Consumption management API
 * (`apisguru-apis-azure.com-consumption-2018-05-31-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Consumption OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_ListForBillingPeriodByBillingAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_ListByBillingAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_ListForBillingPeriodByDepartment",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_ListByDepartment",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_ListForBillingPeriodByEnrollmentAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_ListByEnrollmentAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Consumption/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
    operationId: "PriceSheet_GetByBillingPeriod",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_ListByBillingPeriod",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
    operationId: "Forecasts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default",
    operationId: "PriceSheet_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** OData paging / projection options shared by the list operations. */
export interface ListQueryOptions {
  /** `$expand` - expands `properties/additionalProperties` or `properties/meterDetails`. */
  readonly expand?: string;
  /** `$filter` - OData filter expression. */
  readonly filter?: string;
  /** `$apply` - OData aggregation expression. */
  readonly apply?: string;
  /** `$skiptoken` - continuation token taken from a previous `nextLink`. */
  readonly skiptoken?: string;
  /** `$top` - maximum number of results (1-1000). */
  readonly top?: number;
}

/** Error details returned by the service. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response envelope. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Base Azure resource shape. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Meter details for a usage detail or price sheet row. */
export interface MeterDetails {
  readonly meterCategory?: string;
  readonly meterLocation?: string;
  readonly meterName?: string;
  readonly meterSubCategory?: string;
  readonly pretaxStandardRate?: number;
  readonly totalIncludedQuantity?: number;
  readonly unit?: string;
}

/** Properties of a single usage detail. */
export interface UsageDetailProperties {
  readonly accountName?: string;
  readonly additionalProperties?: string;
  readonly billableQuantity?: number;
  readonly billingPeriodId?: string;
  readonly chargesBilledSeparately?: boolean;
  readonly consumedService?: string;
  readonly costCenter?: string;
  readonly currency?: string;
  readonly departmentName?: string;
  readonly instanceId?: string;
  readonly instanceLocation?: string;
  readonly instanceName?: string;
  readonly invoiceId?: string;
  readonly isEstimated?: boolean;
  readonly meterDetails?: MeterDetails;
  readonly meterId?: string;
  readonly offerId?: string;
  readonly partNumber?: string;
  readonly pretaxCost?: number;
  readonly product?: string;
  readonly resourceGuid?: string;
  readonly subscriptionGuid?: string;
  readonly subscriptionName?: string;
  readonly usageEnd?: string;
  readonly usageQuantity?: number;
  readonly usageStart?: string;
}

/** A usage detail resource. */
export interface UsageDetail extends Resource {
  readonly properties?: UsageDetailProperties;
}

/** Result of listing usage details. */
export interface UsageDetailsListResult {
  readonly nextLink?: string;
  readonly value?: readonly UsageDetail[];
}

/** Properties of one price sheet row. */
export interface PriceSheetProperties {
  readonly billingPeriodId?: string;
  readonly currencyCode?: string;
  readonly includedQuantity?: number;
  readonly meterDetails?: MeterDetails;
  readonly meterId?: string;
  readonly offerId?: string;
  readonly partNumber?: string;
  readonly unitOfMeasure?: string;
  readonly unitPrice?: number;
}

/** Price sheet model. */
export interface PriceSheetModel {
  readonly nextLink?: string;
  readonly pricesheets?: readonly PriceSheetProperties[];
}

/** A price sheet resource. */
export interface PriceSheetResult extends Resource {
  readonly properties?: PriceSheetModel;
}

/** A forecast charge. */
export interface ForecastProperties {
  readonly charge?: number;
  readonly chargeType?: string;
  readonly confidenceLevels?: readonly {
    readonly bound?: string;
    readonly percentage?: number;
    readonly value?: number;
  }[];
  readonly currency?: string;
  readonly grain?: string;
  readonly usageDate?: string;
}

/** A forecast resource. */
export interface Forecast extends Resource {
  readonly properties?: ForecastProperties;
}

/** Result of listing forecasts. */
export interface ForecastsListResult {
  readonly value?: readonly Forecast[];
}

/** A Consumption REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Result of listing Consumption operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link ConsumptionClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-05-31`. */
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
const DEFAULT_API_VERSION = "2018-05-31";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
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

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === "..") {
      throw new Error("Path traversal segment rejected");
    }
    const encoded = encodeURIComponent(value);
    if (encoded.includes("%2F")) {
      throw new Error(`Path parameter must not contain '/': ${key}`);
    }
    return encoded;
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Consumption management API.
 *
 * @example
 * const client = new ConsumptionClient({ token: process.env.AZURE_TOKEN });
 * const details = await client.listUsageDetails(subscriptionId, { top: 10 });
 */
export class ConsumptionClient {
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

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`. */
  async listUsageDetailsForBillingPeriodByBillingAccount(
    billingAccountId: string,
    billingPeriodName: string,
    query: ListQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(
      "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      { billingAccountId, billingPeriodName }
    );
    return this.send<UsageDetailsListResult>(path, { query: toQuery(query), signal: options.signal });
  }

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails`. */
  async listUsageDetailsByBillingAccount(
    billingAccountId: string,
    query: ListQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(
      "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails",
      { billingAccountId }
    );
    return this.send<UsageDetailsListResult>(path, { query: toQuery(query), signal: options.signal });
  }

  /** `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`. */
  async listUsageDetailsForBillingPeriodByDepartment(
    departmentId: string,
    billingPeriodName: string,
    query: ListQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(
      "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      { departmentId, billingPeriodName }
    );
    return this.send<UsageDetailsListResult>(path, { query: toQuery(query), signal: options.signal });
  }

  /** `GET /providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails`. */
  async listUsageDetailsByDepartment(
    departmentId: string,
    query: ListQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(
      "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails",
      { departmentId }
    );
    return this.send<UsageDetailsListResult>(path, { query: toQuery(query), signal: options.signal });
  }

  /** `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`. */
  async listUsageDetailsForBillingPeriodByEnrollmentAccount(
    enrollmentAccountId: string,
    billingPeriodName: string,
    query: ListQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(
      "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      { enrollmentAccountId, billingPeriodName }
    );
    return this.send<UsageDetailsListResult>(path, { query: toQuery(query), signal: options.signal });
  }

  /** `GET /providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails`. */
  async listUsageDetailsByEnrollmentAccount(
    enrollmentAccountId: string,
    query: ListQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(
      "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails",
      { enrollmentAccountId }
    );
    return this.send<UsageDetailsListResult>(path, { query: toQuery(query), signal: options.signal });
  }

  /** `GET /providers/Microsoft.Consumption/operations` - lists the available Consumption operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("/providers/Microsoft.Consumption/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default`. */
  async getPriceSheetByBillingPeriod(
    subscriptionId: string,
    billingPeriodName: string,
    query: ListQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
      { subscriptionId, billingPeriodName }
    );
    return this.send<PriceSheetResult>(path, { query: toQuery(query), signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails`. */
  async listUsageDetailsByBillingPeriod(
    subscriptionId: string,
    billingPeriodName: string,
    query: ListQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
      { subscriptionId, billingPeriodName }
    );
    return this.send<UsageDetailsListResult>(path, { query: toQuery(query), signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts` - lists forecast charges. */
  async listForecasts(
    subscriptionId: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ForecastsListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts", {
      subscriptionId,
    });
    return this.send<ForecastsListResult>(path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default`. */
  async getPriceSheet(
    subscriptionId: string,
    query: ListQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default", {
      subscriptionId,
    });
    return this.send<PriceSheetResult>(path, { query: toQuery(query), signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails`. */
  async listUsageDetails(
    subscriptionId: string,
    query: ListQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails", {
      subscriptionId,
    });
    return this.send<UsageDetailsListResult>(path, { query: toQuery(query), signal: options.signal });
  }

  private async send<T>(path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(path, options);
    return result.data as T;
  }

  private async sendRaw(path: string, options: SendOptions): Promise<{ data: unknown }> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function toQuery(query: ListQueryOptions): Record<string, QueryValue> {
  return {
    "$expand": query.expand,
    "$filter": query.filter,
    "$apply": query.apply,
    "$skiptoken": query.skiptoken,
    "$top": query.top,
  };
}

/** Convenience factory mirroring `new ConsumptionClient(options)`. */
export function createClient(options: ClientOptions = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
