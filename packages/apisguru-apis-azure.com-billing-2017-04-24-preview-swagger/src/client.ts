/**
 * Zero-dependency TypeScript SDK for the Azure Billing REST API (2017-04-24-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

export interface BillingPeriodProperties {
  billingPeriodEndDate?: string;
  billingPeriodStartDate?: string;
  invoiceIds?: string[];
}

export interface BillingPeriod extends Resource {
  properties?: BillingPeriodProperties;
}

export interface BillingPeriodsListResult {
  nextLink?: string;
  value?: BillingPeriod[];
}

export interface DownloadUrl {
  expiryTime?: string;
  url?: string;
}

export interface InvoiceProperties {
  billingPeriodIds?: string[];
  downloadUrl?: DownloadUrl;
  invoicePeriodEndDate?: string;
  invoicePeriodStartDate?: string;
}

export interface Invoice extends Resource {
  properties?: InvoiceProperties;
}

export interface InvoicesListResult {
  nextLink?: string;
  value?: Invoice[];
}

export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

export interface ErrorDetails {
  code?: string;
  message?: string;
  target?: string;
}

export interface ErrorResponse {
  error?: ErrorDetails;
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

export interface BillingPeriodScope extends SubscriptionScope {
  billingPeriodName: string;
}

export interface InvoiceScope extends SubscriptionScope {
  invoiceName: string;
}

export interface ListBillingPeriodsParams extends SubscriptionScope {
  filter?: string;
  skipToken?: string;
  top?: number;
}

export interface ListInvoicesParams extends SubscriptionScope {
  expand?: string;
  filter?: string;
  skipToken?: string;
  top?: number;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-04-24-preview";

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

export class BillingClient {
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
    query: Record<string, string | number | undefined>
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      headers.set("Accept", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

  /** Lists all of the available billing REST API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>("GET", "/providers/Microsoft.Billing/operations", {});
  }

  /** Lists the available billing periods for a subscription in reverse chronological order. */
  async listBillingPeriods(params: ListBillingPeriodsParams): Promise<BillingPeriodsListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<BillingPeriodsListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods", { subscriptionId }),
      { $filter: params.filter, $skiptoken: params.skipToken, $top: params.top }
    );
  }

  /** Gets a named billing period. */
  async getBillingPeriod(params: BillingPeriodScope): Promise<BillingPeriod | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const billingPeriodName = requireValue("billingPeriodName", params.billingPeriodName);
    return this.request<BillingPeriod | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}",
        { subscriptionId, billingPeriodName }
      ),
      {}
    );
  }

  /** Lists the available invoices for a subscription in reverse chronological order. */
  async listInvoices(params: ListInvoicesParams): Promise<InvoicesListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<InvoicesListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices", { subscriptionId }),
      { $expand: params.expand, $filter: params.filter, $skiptoken: params.skipToken, $top: params.top }
    );
  }

  /** Gets the most recent invoice. */
  async getLatestInvoice(params: SubscriptionScope): Promise<Invoice | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<Invoice | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/latest", { subscriptionId }),
      {}
    );
  }

  /** Gets a named invoice resource. */
  async getInvoice(params: InvoiceScope): Promise<Invoice | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const invoiceName = requireValue("invoiceName", params.invoiceName);
    return this.request<Invoice | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/{invoiceName}", {
        subscriptionId,
        invoiceName,
      }),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): BillingClient {
  return new BillingClient(options);
}
