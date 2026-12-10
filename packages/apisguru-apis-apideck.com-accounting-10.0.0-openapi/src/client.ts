/**
 * Zero-dependency TypeScript SDK for the Apideck Accounting API
 * (`apisguru-apis-apideck.com-accounting-10.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function endpoint(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

/** 100% of the operations defined in the Accounting OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  endpoint("GET", "/accounting/balance-sheet", "balanceSheetOne"),
  endpoint("GET", "/accounting/bills", "billsAll"),
  endpoint("POST", "/accounting/bills", "billsAdd"),
  endpoint("DELETE", "/accounting/bills/{id}", "billsDelete"),
  endpoint("GET", "/accounting/bills/{id}", "billsOne"),
  endpoint("PATCH", "/accounting/bills/{id}", "billsUpdate"),
  endpoint("GET", "/accounting/company-info", "companyInfoOne"),
  endpoint("GET", "/accounting/credit-notes", "creditNotesAll"),
  endpoint("POST", "/accounting/credit-notes", "creditNotesAdd"),
  endpoint("DELETE", "/accounting/credit-notes/{id}", "creditNotesDelete"),
  endpoint("GET", "/accounting/credit-notes/{id}", "creditNotesOne"),
  endpoint("PATCH", "/accounting/credit-notes/{id}", "creditNotesUpdate"),
  endpoint("GET", "/accounting/customers", "customersAll"),
  endpoint("POST", "/accounting/customers", "customersAdd"),
  endpoint("DELETE", "/accounting/customers/{id}", "customersDelete"),
  endpoint("GET", "/accounting/customers/{id}", "customersOne"),
  endpoint("PATCH", "/accounting/customers/{id}", "customersUpdate"),
  endpoint("GET", "/accounting/invoice-items", "invoiceItemsAll"),
  endpoint("POST", "/accounting/invoice-items", "invoiceItemsAdd"),
  endpoint("DELETE", "/accounting/invoice-items/{id}", "invoiceItemsDelete"),
  endpoint("GET", "/accounting/invoice-items/{id}", "invoiceItemsOne"),
  endpoint("PATCH", "/accounting/invoice-items/{id}", "invoiceItemsUpdate"),
  endpoint("GET", "/accounting/invoices", "invoicesAll"),
  endpoint("POST", "/accounting/invoices", "invoicesAdd"),
  endpoint("DELETE", "/accounting/invoices/{id}", "invoicesDelete"),
  endpoint("GET", "/accounting/invoices/{id}", "invoicesOne"),
  endpoint("PATCH", "/accounting/invoices/{id}", "invoicesUpdate"),
  endpoint("GET", "/accounting/journal-entries", "journalEntriesAll"),
  endpoint("POST", "/accounting/journal-entries", "journalEntriesAdd"),
  endpoint("DELETE", "/accounting/journal-entries/{id}", "journalEntriesDelete"),
  endpoint("GET", "/accounting/journal-entries/{id}", "journalEntriesOne"),
  endpoint("PATCH", "/accounting/journal-entries/{id}", "journalEntriesUpdate"),
  endpoint("GET", "/accounting/ledger-accounts", "ledgerAccountsAll"),
  endpoint("POST", "/accounting/ledger-accounts", "ledgerAccountsAdd"),
  endpoint("DELETE", "/accounting/ledger-accounts/{id}", "ledgerAccountsDelete"),
  endpoint("GET", "/accounting/ledger-accounts/{id}", "ledgerAccountsOne"),
  endpoint("PATCH", "/accounting/ledger-accounts/{id}", "ledgerAccountsUpdate"),
  endpoint("GET", "/accounting/payments", "paymentsAll"),
  endpoint("POST", "/accounting/payments", "paymentsAdd"),
  endpoint("DELETE", "/accounting/payments/{id}", "paymentsDelete"),
  endpoint("GET", "/accounting/payments/{id}", "paymentsOne"),
  endpoint("PATCH", "/accounting/payments/{id}", "paymentsUpdate"),
  endpoint("GET", "/accounting/profit-and-loss", "profitAndLossOne"),
  endpoint("GET", "/accounting/purchase-orders", "purchaseOrdersAll"),
  endpoint("POST", "/accounting/purchase-orders", "purchaseOrdersAdd"),
  endpoint("DELETE", "/accounting/purchase-orders/{id}", "purchaseOrdersDelete"),
  endpoint("GET", "/accounting/purchase-orders/{id}", "purchaseOrdersOne"),
  endpoint("PATCH", "/accounting/purchase-orders/{id}", "purchaseOrdersUpdate"),
  endpoint("GET", "/accounting/suppliers", "suppliersAll"),
  endpoint("POST", "/accounting/suppliers", "suppliersAdd"),
  endpoint("DELETE", "/accounting/suppliers/{id}", "suppliersDelete"),
  endpoint("GET", "/accounting/suppliers/{id}", "suppliersOne"),
  endpoint("PATCH", "/accounting/suppliers/{id}", "suppliersUpdate"),
  endpoint("GET", "/accounting/tax-rates", "taxRatesAll"),
  endpoint("POST", "/accounting/tax-rates", "taxRatesAdd"),
  endpoint("DELETE", "/accounting/tax-rates/{id}", "taxRatesDelete"),
  endpoint("GET", "/accounting/tax-rates/{id}", "taxRatesOne"),
  endpoint("PATCH", "/accounting/tax-rates/{id}", "taxRatesUpdate"),
];

/** Collection paths of every CRUD resource exposed by the Accounting API. */
export const RESOURCE_PATHS = {
  bills: "/accounting/bills",
  creditNotes: "/accounting/credit-notes",
  customers: "/accounting/customers",
  invoiceItems: "/accounting/invoice-items",
  invoices: "/accounting/invoices",
  journalEntries: "/accounting/journal-entries",
  ledgerAccounts: "/accounting/ledger-accounts",
  payments: "/accounting/payments",
  purchaseOrders: "/accounting/purchase-orders",
  suppliers: "/accounting/suppliers",
  taxRates: "/accounting/tax-rates",
} as const;

/** Name of a CRUD resource supported by the Accounting API. */
export type ResourceKey = keyof typeof RESOURCE_PATHS;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query object: plain values plus `deepObject` style nested filters. */
export type QueryParams = Readonly<Record<string, QueryValue | Readonly<Record<string, QueryValue>>>>;

/** Path template values keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** JSON object shape shared by the loosely typed OpenAPI payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Standard Apideck response envelope. */
export interface ApideckResponse<T> extends JsonObject {
  readonly status_code?: number;
  readonly status?: string;
  readonly data?: T;
  readonly meta?: JsonObject;
  readonly links?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://unify.apideck.com`. */
  baseUrl?: string;
  /** Apideck application id sent as `x-apideck-app-id`. */
  appId?: string;
  /** Apideck API key sent as a bearer `Authorization` header. */
  apiKey?: string;
  /** Consumer id sent as `x-apideck-consumer-id`. */
  consumerId?: string;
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

/** Parameters shared by every operation (headers can override the client). */
export interface HeaderParams {
  readonly consumerId?: string;
  readonly serviceId?: string;
}

/** Parameters for list operations (`cursor`, `limit`, `filter`, `sort`, ...). */
export interface ListParams extends HeaderParams {
  readonly raw?: boolean;
  readonly cursor?: string | null;
  readonly limit?: number;
  readonly fields?: string;
  readonly filter?: Readonly<Record<string, QueryValue>>;
  readonly sort?: Readonly<Record<string, QueryValue>>;
  readonly passThrough?: Readonly<Record<string, QueryValue>>;
}

/** Parameters for single-record reads. */
export interface ReadParams extends HeaderParams {
  readonly raw?: boolean;
  readonly fields?: string;
}

/** Parameters for record writes. */
export interface WriteParams extends HeaderParams {
  readonly raw?: boolean;
}

/** Parameters for delete operations. */
export type DeleteParams = WriteParams;

/** Filter accepted by `GET /accounting/balance-sheet`. */
export interface BalanceSheetFilter {
  readonly startDate?: string;
  readonly endDate?: string;
}

/** Filter accepted by `GET /accounting/profit-and-loss`. */
export interface ProfitAndLossFilter {
  readonly startDate?: string;
  readonly endDate?: string;
  readonly customerId?: string;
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

const DEFAULT_BASE_URL = "https://unify.apideck.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface CallParams {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

interface RawResponse {
  readonly text: string;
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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function fillPath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "object") {
      for (const [subKey, subValue] of Object.entries(value)) {
        if (subValue === undefined || subValue === null || subValue === "") {
          continue;
        }
        url.searchParams.set(`${key}[${subKey}]`, String(subValue));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function listQuery(params: ListParams): QueryParams {
  return {
    raw: params.raw,
    cursor: params.cursor,
    limit: params.limit,
    fields: params.fields,
    filter: params.filter,
    sort: params.sort,
    pass_through: params.passThrough,
  };
}

function readQuery(params: ReadParams): QueryParams {
  return { raw: params.raw, fields: params.fields };
}

function headerOverrides(params: HeaderParams): Record<string, string> {
  const headers: Record<string, string> = {};
  if (params.consumerId !== undefined) {
    headers["x-apideck-consumer-id"] = params.consumerId;
  }
  if (params.serviceId !== undefined) {
    headers["x-apideck-service-id"] = params.serviceId;
  }
  return headers;
}

/**
 * Typed client for one CRUD resource (for example `bills` or `invoices`).
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APIDECK_KEY, appId: "app" });
 * const page = await client.resources.bills.all({ limit: 10 });
 */
export class ResourceClient {
  readonly resource: ResourceKey;
  readonly path: string;
  private readonly client: OrchidClient;

  constructor(client: OrchidClient, resource: ResourceKey, path: string) {
    this.client = client;
    this.resource = resource;
    this.path = path;
  }

  /** Collection path with one record id interpolated. */
  itemPath(id: string): string {
    return `${this.path}/${encodeURIComponent(id)}`;
  }

  /** `GET /accounting/<resource>` — list records. */
  all(params: ListParams = {}): Promise<ApideckResponse<readonly JsonObject[]>> {
    return this.client.request<ApideckResponse<readonly JsonObject[]>>("GET", this.path, {
      query: listQuery(params),
      headers: headerOverrides(params),
    });
  }

  /** `POST /accounting/<resource>` — create a record. */
  add(body: JsonObject, params: WriteParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("POST", this.path, {
      query: { raw: params.raw },
      headers: headerOverrides(params),
      body,
    });
  }

  /** `GET /accounting/<resource>/{id}` — read a record. */
  one(id: string, params: ReadParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("GET", this.itemPath(id), {
      query: readQuery(params),
      headers: headerOverrides(params),
    });
  }

  /** `PATCH /accounting/<resource>/{id}` — update a record. */
  update(
    id: string,
    body: JsonObject,
    params: WriteParams = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("PATCH", this.itemPath(id), {
      query: { raw: params.raw },
      headers: headerOverrides(params),
      body,
    });
  }

  /** `DELETE /accounting/<resource>/{id}` — delete a record. */
  remove(id: string, params: DeleteParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.client.request<ApideckResponse<JsonObject>>("DELETE", this.itemPath(id), {
      query: { raw: params.raw },
      headers: headerOverrides(params),
    });
  }
}

/** Typed client for the Apideck Accounting API. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly resources: Readonly<Record<ResourceKey, ResourceClient>>;
  private readonly appId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.apiKey = options.apiKey;
    this.consumerId = options.consumerId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const resources = {} as Record<ResourceKey, ResourceClient>;
    for (const key of Object.keys(RESOURCE_PATHS) as ResourceKey[]) {
      resources[key] = new ResourceClient(this, key, RESOURCE_PATHS[key]);
    }
    this.resources = resources;
  }

  /** `GET /accounting/balance-sheet` — balance sheet report. */
  balanceSheet(
    filter: BalanceSheetFilter = {},
    params: ReadParams & { readonly passThrough?: Readonly<Record<string, QueryValue>> } = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.request<ApideckResponse<JsonObject>>("GET", "/accounting/balance-sheet", {
      query: {
        raw: params.raw,
        pass_through: params.passThrough,
        filter: { start_date: filter.startDate, end_date: filter.endDate },
      },
      headers: headerOverrides(params),
    });
  }

  /** `GET /accounting/company-info` — company information. */
  companyInfo(params: ReadParams = {}): Promise<ApideckResponse<JsonObject>> {
    return this.request<ApideckResponse<JsonObject>>("GET", "/accounting/company-info", {
      query: readQuery(params),
      headers: headerOverrides(params),
    });
  }

  /** `GET /accounting/profit-and-loss` — profit and loss report. */
  profitAndLoss(
    filter: ProfitAndLossFilter = {},
    params: ReadParams & { readonly passThrough?: Readonly<Record<string, QueryValue>> } = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.request<ApideckResponse<JsonObject>>("GET", "/accounting/profit-and-loss", {
      query: {
        raw: params.raw,
        fields: params.fields,
        pass_through: params.passThrough,
        filter: {
          start_date: filter.startDate,
          end_date: filter.endDate,
          customer_id: filter.customerId,
        },
      },
      headers: headerOverrides(params),
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** Execute one HTTP call and parse its JSON envelope. */
  async request<T>(method: string, path: string, params: CallParams = {}): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const response = await this.send(method, url, params, params.signal);
    try {
      const parsed: unknown = response.text.length === 0 ? undefined : JSON.parse(response.text);
      return parsed as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, response.text);
    }
  }

  private buildHeaders(params: CallParams, accept: string): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.appId !== undefined) {
      headers.set("x-apideck-app-id", sanitizeHeaderValue(this.appId));
    }
    if (this.consumerId !== undefined) {
      headers.set("x-apideck-consumer-id", sanitizeHeaderValue(this.consumerId));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
    }
    for (const [key, value] of Object.entries(params.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", accept);
    if (params.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async send(
    method: string,
    url: URL,
    params: CallParams,
    signal: AbortSignal | undefined
  ): Promise<RawResponse> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(params, "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (params.body !== undefined) {
          init.body = JSON.stringify(params.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return { text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text)
        );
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
