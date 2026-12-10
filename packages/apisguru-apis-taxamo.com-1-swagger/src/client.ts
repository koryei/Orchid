/**
 * Zero-dependency TypeScript SDK for the Taxamo API
 * (`apisguru-apis-taxamo.com-1-swagger`).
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
  { method: "GET", path: "/api/v1/dictionaries/countries", operationId: "getCountriesDict" },
  { method: "GET", path: "/api/v1/dictionaries/currencies", operationId: "getCurrenciesDict" },
  { method: "GET", path: "/api/v1/dictionaries/product_types", operationId: "getProductTypesDict" },
  { method: "GET", path: "/api/v1/geoip", operationId: "locateMyIP" },
  { method: "GET", path: "/api/v1/geoip/{ip}", operationId: "locateGivenIP" },
  { method: "GET", path: "/api/v1/reports/domestic/summary", operationId: "getDomesticSummaryReport" },
  { method: "GET", path: "/api/v1/reports/eu/vies", operationId: "getEuViesReport" },
  { method: "GET", path: "/api/v1/settlement/detailed_refunds", operationId: "getDetailedRefunds" },
  { method: "GET", path: "/api/v1/settlement/refunds", operationId: "getRefunds" },
  { method: "GET", path: "/api/v1/settlement/summary/{quarter}", operationId: "getSettlementSummary" },
  { method: "GET", path: "/api/v1/settlement/{quarter}", operationId: "getSettlement" },
  { method: "GET", path: "/api/v1/stats/settlement/by_country", operationId: "getSettlementStatsByCountry" },
  { method: "GET", path: "/api/v1/stats/settlement/by_taxation_type", operationId: "getSettlementStatsByTaxationType" },
  { method: "GET", path: "/api/v1/stats/settlement/daily", operationId: "getDailySettlementStats" },
  { method: "GET", path: "/api/v1/stats/transactions", operationId: "getTransactionsStats" },
  { method: "GET", path: "/api/v1/stats/transactions/by_country", operationId: "getTransactionsStatsByCountry" },
  { method: "GET", path: "/api/v1/tax/calculate", operationId: "calculateSimpleTax" },
  { method: "POST", path: "/api/v1/tax/calculate", operationId: "calculateTax" },
  { method: "GET", path: "/api/v1/tax/location/calculate", operationId: "calculateTaxLocation" },
  { method: "GET", path: "/api/v1/tax/vat_numbers/{tax_number}/validate", operationId: "validateTaxNumber" },
  { method: "GET", path: "/api/v1/transactions", operationId: "listTransactions" },
  { method: "POST", path: "/api/v1/transactions", operationId: "createTransaction" },
  { method: "DELETE", path: "/api/v1/transactions/{key}", operationId: "cancelTransaction" },
  { method: "GET", path: "/api/v1/transactions/{key}", operationId: "getTransaction" },
  { method: "PUT", path: "/api/v1/transactions/{key}", operationId: "updateTransaction" },
  { method: "POST", path: "/api/v1/transactions/{key}/confirm", operationId: "confirmTransaction" },
  {
    method: "POST",
    path: "/api/v1/transactions/{key}/invoice/refunds/{refund_note_number}/send_email",
    operationId: "emailRefund",
  },
  { method: "POST", path: "/api/v1/transactions/{key}/invoice/send_email", operationId: "emailInvoice" },
  { method: "GET", path: "/api/v1/transactions/{key}/payments", operationId: "listPayments" },
  { method: "POST", path: "/api/v1/transactions/{key}/payments", operationId: "createPayment" },
  { method: "POST", path: "/api/v1/transactions/{key}/payments/capture", operationId: "capturePayment" },
  { method: "GET", path: "/api/v1/transactions/{key}/refunds", operationId: "listRefunds" },
  { method: "POST", path: "/api/v1/transactions/{key}/refunds", operationId: "createRefund" },
  { method: "POST", path: "/api/v1/transactions/{key}/unconfirm", operationId: "unconfirmTransaction" },
  { method: "POST", path: "/api/v1/verification/sms", operationId: "createSMSToken" },
  { method: "GET", path: "/api/v1/verification/sms/{token}", operationId: "verifySMSToken" },
];

/** JSON value tree returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object returned by the API. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters keyed by OpenAPI parameter name. */
export type Query = Record<string, QueryValue>;

/** Constructor options for {@link TaxamoClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.taxamo.com`. */
  baseUrl?: string;
  /** Private or public API token sent in the `Token` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call arguments of {@link TaxamoClient.call}. */
export interface CallArgs {
  /** Values for `{placeholder}` segments of the endpoint path. */
  path?: Record<string, string>;
  /** Query-string parameters. */
  query?: Query;
  /** JSON request body for POST/PUT operations. */
  body?: unknown;
  /** Caller abort signal. */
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

const DEFAULT_BASE_URL = "https://api.taxamo.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ENDPOINT_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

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

function fillPath(template: string, params: Record<string, string> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Taxamo API.
 *
 * @example
 * const client = new TaxamoClient({ token: process.env.TAXAMO_TOKEN });
 * const countries = await client.getCountriesDict({ tax_supported: true });
 */
export class TaxamoClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Query): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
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

  /** Execute any operation of the API by its OpenAPI `operationId`. */
  async call<T = JsonObject>(operationId: string, args: CallArgs = {}): Promise<T> {
    const endpoint = ENDPOINT_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const path = fillPath(endpoint.path, args.path);
    return this.request<T>(endpoint.method, path, args);
  }

  getCountriesDict(query: Query = {}, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getCountriesDict", { query, signal });
  }

  getCurrenciesDict(signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getCurrenciesDict", { signal });
  }

  getProductTypesDict(signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getProductTypesDict", { signal });
  }

  locateMyIP(signal?: AbortSignal): Promise<JsonObject> {
    return this.call("locateMyIP", { signal });
  }

  locateGivenIP(ip: string, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("locateGivenIP", { path: { ip }, signal });
  }

  getDomesticSummaryReport(query: Query, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getDomesticSummaryReport", { query, signal });
  }

  getEuViesReport(query: Query, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getEuViesReport", { query, signal });
  }

  getDetailedRefunds(query: Query = {}, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getDetailedRefunds", { query, signal });
  }

  getRefunds(query: Query, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getRefunds", { query, signal });
  }

  getSettlementSummary(quarter: string, query: Query = {}, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getSettlementSummary", { path: { quarter }, query, signal });
  }

  getSettlement(quarter: string, query: Query = {}, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getSettlement", { path: { quarter }, query, signal });
  }

  getSettlementStatsByCountry(query: Query, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getSettlementStatsByCountry", { query, signal });
  }

  getSettlementStatsByTaxationType(query: Query, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getSettlementStatsByTaxationType", { query, signal });
  }

  getDailySettlementStats(query: Query, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getDailySettlementStats", { query, signal });
  }

  getTransactionsStats(query: Query, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getTransactionsStats", { query, signal });
  }

  getTransactionsStatsByCountry(query: Query, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getTransactionsStatsByCountry", { query, signal });
  }

  calculateSimpleTax(query: Query, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("calculateSimpleTax", { query, signal });
  }

  calculateTax(body: unknown, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("calculateTax", { body, signal });
  }

  calculateTaxLocation(query: Query = {}, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("calculateTaxLocation", { query, signal });
  }

  validateTaxNumber(taxNumber: string, query: Query = {}, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("validateTaxNumber", { path: { tax_number: taxNumber }, query, signal });
  }

  listTransactions(query: Query = {}, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("listTransactions", { query, signal });
  }

  createTransaction(body: unknown, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("createTransaction", { body, signal });
  }

  cancelTransaction(key: string, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("cancelTransaction", { path: { key }, signal });
  }

  getTransaction(key: string, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("getTransaction", { path: { key }, signal });
  }

  updateTransaction(key: string, body: unknown, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("updateTransaction", { path: { key }, body, signal });
  }

  confirmTransaction(key: string, body: unknown, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("confirmTransaction", { path: { key }, body, signal });
  }

  emailRefund(key: string, refundNoteNumber: string, body: unknown, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("emailRefund", {
      path: { key, refund_note_number: refundNoteNumber },
      body,
      signal,
    });
  }

  emailInvoice(key: string, body: unknown, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("emailInvoice", { path: { key }, body, signal });
  }

  listPayments(key: string, query: Query = {}, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("listPayments", { path: { key }, query, signal });
  }

  createPayment(key: string, body: unknown, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("createPayment", { path: { key }, body, signal });
  }

  capturePayment(key: string, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("capturePayment", { path: { key }, signal });
  }

  listRefunds(key: string, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("listRefunds", { path: { key }, signal });
  }

  createRefund(key: string, body: unknown, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("createRefund", { path: { key }, body, signal });
  }

  unconfirmTransaction(key: string, body: unknown, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("unconfirmTransaction", { path: { key }, body, signal });
  }

  createSMSToken(body: unknown, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("createSMSToken", { body, signal });
  }

  verifySMSToken(token: string, signal?: AbortSignal): Promise<JsonObject> {
    return this.call("verifySMSToken", { path: { token }, signal });
  }

  private async request<T>(method: string, path: string, args: CallArgs): Promise<T> {
    const url = this.buildUrl(path, args.query);
    const payload = args.body === undefined ? undefined : JSON.stringify(args.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Token", sanitizeHeaderValue(this.token));
        }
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
        args.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new TaxamoClient(options)`. */
export function createClient(options: ClientOptions = {}): TaxamoClient {
  return new TaxamoClient(options);
}
