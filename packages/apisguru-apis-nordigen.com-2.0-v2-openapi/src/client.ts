/**
 * Zero-dependency TypeScript SDK for the Nordigen Account Information Services
 * API (`apisguru-apis-nordigen.com-2.0-v2-openapi`).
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
    path: "/api/v2/accounts/premium/{id}/transactions/",
    operationId: "retrieve account transactions v2",
  },
  { method: "GET", path: "/api/v2/accounts/{id}/", operationId: "retrieve account metadata" },
  {
    method: "GET",
    path: "/api/v2/accounts/{id}/balances/",
    operationId: "retrieve account balances v2",
  },
  {
    method: "GET",
    path: "/api/v2/accounts/{id}/details/",
    operationId: "retrieve account details v2",
  },
  {
    method: "GET",
    path: "/api/v2/accounts/{id}/transactions/",
    operationId: "retrieve account transactions v2_2",
  },
  {
    method: "GET",
    path: "/api/v2/agreements/enduser/",
    operationId: "retrieve all EUAs for an end user v2",
  },
  { method: "POST", path: "/api/v2/agreements/enduser/", operationId: "create EUA v2" },
  {
    method: "DELETE",
    path: "/api/v2/agreements/enduser/{id}/",
    operationId: "delete EUA by id v2",
  },
  {
    method: "GET",
    path: "/api/v2/agreements/enduser/{id}/",
    operationId: "retrieve EUA by id v2",
  },
  { method: "PUT", path: "/api/v2/agreements/enduser/{id}/accept/", operationId: "accept EUA" },
  {
    method: "GET",
    path: "/api/v2/institutions/",
    operationId: "retrieve all supported Institutions in a given country",
  },
  { method: "GET", path: "/api/v2/institutions/{id}/", operationId: "retrieve institution" },
  { method: "GET", path: "/api/v2/payments/", operationId: "list payments" },
  { method: "POST", path: "/api/v2/payments/", operationId: "create payment" },
  {
    method: "GET",
    path: "/api/v2/payments/account/",
    operationId: "retrieve all payment creditor accounts",
  },
  { method: "GET", path: "/api/v2/payments/creditors/", operationId: "payments_creditors_list" },
  {
    method: "POST",
    path: "/api/v2/payments/creditors/",
    operationId: "payments_creditors_create",
  },
  {
    method: "DELETE",
    path: "/api/v2/payments/creditors/{id}/",
    operationId: "payments_creditors_destroy",
  },
  {
    method: "GET",
    path: "/api/v2/payments/creditors/{id}/",
    operationId: "payments_creditors_retrieve",
  },
  {
    method: "GET",
    path: "/api/v2/payments/fields/{institution_id}/",
    operationId: "list minimum required fields for institution",
  },
  { method: "DELETE", path: "/api/v2/payments/{id}/", operationId: "delete periodic payment" },
  { method: "GET", path: "/api/v2/payments/{id}/", operationId: "retrieve payment" },
  { method: "POST", path: "/api/v2/payments/{id}/submit/", operationId: "payments_submit_create" },
  { method: "GET", path: "/api/v2/requisitions/", operationId: "retrieve all requisitions" },
  { method: "POST", path: "/api/v2/requisitions/", operationId: "requisition created" },
  {
    method: "DELETE",
    path: "/api/v2/requisitions/{id}/",
    operationId: "delete requisition by id v2",
  },
  { method: "GET", path: "/api/v2/requisitions/{id}/", operationId: "requisition by id" },
  { method: "POST", path: "/api/v2/token/new/", operationId: "JWT Obtain" },
  { method: "POST", path: "/api/v2/token/refresh/", operationId: "JWT Refresh" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters of a call. */
export type QueryParams = Record<string, QueryValue>;

/** Free-form JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Pagination envelope used by list endpoints of the API. */
export interface Paginated<T> {
  readonly count?: number;
  readonly next?: string | null;
  readonly previous?: string | null;
  readonly results?: readonly T[];
}

/** Bank account metadata (`GET /api/v2/accounts/{id}/`). */
export interface Account {
  readonly id?: string;
  readonly created?: string;
  readonly last_accessed?: string | null;
  readonly iban?: string;
  readonly institution_id?: string;
  readonly owner_name?: string;
  readonly status?: string;
}

/** Institution summary returned by `GET /api/v2/institutions/`. */
export interface Institution {
  readonly id?: string;
  readonly name?: string;
  readonly bic?: string;
  readonly logo?: string;
  readonly countries?: readonly string[];
  readonly transaction_total_days?: string;
}

/** Institution details returned by `GET /api/v2/institutions/{id}/`. */
export interface InstitutionDetail extends Institution {
  readonly supported_features?: readonly unknown[];
  readonly supported_payments?: JsonObject;
}

/** End-user agreement resource. */
export interface EndUserAgreement {
  readonly id?: string;
  readonly created?: string;
  readonly accepted?: string | null;
  readonly institution_id?: string;
  readonly access_scope?: readonly unknown[];
  readonly access_valid_for_days?: number;
  readonly max_historical_days?: number;
}

/** Requisition resource. */
export interface Requisition {
  readonly id?: string;
  readonly created?: string | null;
  readonly status?: string;
  readonly agreement?: string;
  readonly accounts?: readonly string[];
  readonly institution_id?: string;
  readonly reference?: string;
  readonly link?: string;
  readonly redirect?: string | null;
}

/** Creditor account resource. */
export interface CreditorAccount {
  readonly id?: string;
  readonly account?: string;
  readonly currency?: string;
  readonly name?: string;
  readonly type?: string;
  readonly address_country?: string;
}

/** Payment resource. */
export interface Payment {
  readonly payment_id?: string;
  readonly payment_status?: string;
  readonly payment_type?: string;
  readonly payment_product?: string;
  readonly creditor_account?: string;
  readonly instructed_amount?: { readonly amount?: string; readonly currency?: string };
  readonly redirect?: string | null;
  readonly link?: string;
}

/** JWT pair returned by `POST /api/v2/token/new/`. */
export interface TokenPair {
  readonly access?: string;
  readonly refresh?: string;
  readonly access_expires?: number;
  readonly refresh_expires?: number;
}

/** Refreshed access token returned by `POST /api/v2/token/refresh/`. */
export interface TokenRefresh {
  readonly access?: string;
  readonly access_expires?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer access token sent as `Authorization: Bearer <token>`. */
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
export interface CallOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Record<string, string>;
}

/** Options shared by every generated method. */
export interface RequestOptions extends CallOptions {
  readonly pathParams?: Record<string, string | number>;
  readonly query?: QueryParams;
  readonly body?: unknown;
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

const DEFAULT_BASE_URL = "https://ob.nordigen.com";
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
 * Substitute `{name}` placeholders of an OpenAPI path template.
 * Rejects empty, traversal and separator-bearing values.
 */
function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const raw = String(value);
    if (raw === "." || raw === ".." || /[\\/]/.test(raw)) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return encodeURIComponent(raw);
  });
}

/**
 * Typed client for the Nordigen Account Information Services API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.NORDIGEN_TOKEN });
 * const institutions = await client.listInstitutions({ country: "GB" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Replace the bearer token used by subsequent calls. */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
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

  /** Dispatch one OpenAPI operation. */
  async request<T>(method: string, template: string, options: RequestOptions = {}): Promise<T> {
    const path = fillPath(template, options.pathParams ?? {});
    const url = this.buildUrl(path, options.query);
    const hasBody = options.body !== undefined;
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined && this.token.length > 0) {
          headers.set("Authorization", `Bearer ${this.token}`);
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(options.body) : undefined,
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

  /** `GET /api/v2/accounts/premium/{id}/transactions/` */
  getPremiumAccountTransactions(
    id: string,
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api/v2/accounts/premium/{id}/transactions/", {
      pathParams: { id },
      query,
      ...options,
    });
  }

  /** `GET /api/v2/accounts/{id}/` */
  getAccount(id: string, options: CallOptions = {}): Promise<Account> {
    return this.request<Account>("GET", "/api/v2/accounts/{id}/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `GET /api/v2/accounts/{id}/balances/` */
  getAccountBalances(id: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api/v2/accounts/{id}/balances/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `GET /api/v2/accounts/{id}/details/` */
  getAccountDetails(id: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api/v2/accounts/{id}/details/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `GET /api/v2/accounts/{id}/transactions/` */
  getAccountTransactions(
    id: string,
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api/v2/accounts/{id}/transactions/", {
      pathParams: { id },
      query,
      ...options,
    });
  }

  /** `GET /api/v2/agreements/enduser/` */
  listEndUserAgreements(
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<Paginated<EndUserAgreement>> {
    return this.request<Paginated<EndUserAgreement>>("GET", "/api/v2/agreements/enduser/", {
      query,
      ...options,
    });
  }

  /** `POST /api/v2/agreements/enduser/` */
  createEndUserAgreement(body: JsonObject, options: CallOptions = {}): Promise<EndUserAgreement> {
    return this.request<EndUserAgreement>("POST", "/api/v2/agreements/enduser/", {
      body,
      ...options,
    });
  }

  /** `DELETE /api/v2/agreements/enduser/{id}/` */
  deleteEndUserAgreement(id: string, options: CallOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/v2/agreements/enduser/{id}/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `GET /api/v2/agreements/enduser/{id}/` */
  getEndUserAgreement(id: string, options: CallOptions = {}): Promise<EndUserAgreement> {
    return this.request<EndUserAgreement>("GET", "/api/v2/agreements/enduser/{id}/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `PUT /api/v2/agreements/enduser/{id}/accept/` */
  acceptEndUserAgreement(
    id: string,
    body: JsonObject,
    options: CallOptions = {}
  ): Promise<EndUserAgreement> {
    return this.request<EndUserAgreement>("PUT", "/api/v2/agreements/enduser/{id}/accept/", {
      pathParams: { id },
      body,
      ...options,
    });
  }

  /** `GET /api/v2/institutions/` */
  listInstitutions(query: QueryParams = {}, options: CallOptions = {}): Promise<Institution[]> {
    return this.request<Institution[]>("GET", "/api/v2/institutions/", { query, ...options });
  }

  /** `GET /api/v2/institutions/{id}/` */
  getInstitution(id: string, options: CallOptions = {}): Promise<InstitutionDetail> {
    return this.request<InstitutionDetail>("GET", "/api/v2/institutions/{id}/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `GET /api/v2/payments/` */
  listPayments(
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<Paginated<Payment>> {
    return this.request<Paginated<Payment>>("GET", "/api/v2/payments/", { query, ...options });
  }

  /** `POST /api/v2/payments/` */
  createPayment(body: JsonObject, options: CallOptions = {}): Promise<Payment> {
    return this.request<Payment>("POST", "/api/v2/payments/", { body, ...options });
  }

  /** `GET /api/v2/payments/account/` */
  listPaymentAccounts(options: CallOptions = {}): Promise<CreditorAccount[]> {
    return this.request<CreditorAccount[]>("GET", "/api/v2/payments/account/", { ...options });
  }

  /** `GET /api/v2/payments/creditors/` */
  listCreditors(
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<Paginated<CreditorAccount>> {
    return this.request<Paginated<CreditorAccount>>("GET", "/api/v2/payments/creditors/", {
      query,
      ...options,
    });
  }

  /** `POST /api/v2/payments/creditors/` */
  createCreditor(body: JsonObject, options: CallOptions = {}): Promise<CreditorAccount> {
    return this.request<CreditorAccount>("POST", "/api/v2/payments/creditors/", {
      body,
      ...options,
    });
  }

  /** `DELETE /api/v2/payments/creditors/{id}/` */
  deleteCreditor(id: string, options: CallOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/v2/payments/creditors/{id}/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `GET /api/v2/payments/creditors/{id}/` */
  getCreditor(id: string, options: CallOptions = {}): Promise<CreditorAccount> {
    return this.request<CreditorAccount>("GET", "/api/v2/payments/creditors/{id}/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `GET /api/v2/payments/fields/{institution_id}/` */
  getPaymentFields(institutionId: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api/v2/payments/fields/{institution_id}/", {
      pathParams: { institution_id: institutionId },
      ...options,
    });
  }

  /** `DELETE /api/v2/payments/{id}/` */
  deletePayment(id: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/api/v2/payments/{id}/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `GET /api/v2/payments/{id}/` */
  getPayment(id: string, options: CallOptions = {}): Promise<Payment> {
    return this.request<Payment>("GET", "/api/v2/payments/{id}/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `POST /api/v2/payments/{id}/submit/` */
  submitPayment(id: string, body: JsonObject, options: CallOptions = {}): Promise<Payment> {
    return this.request<Payment>("POST", "/api/v2/payments/{id}/submit/", {
      pathParams: { id },
      body,
      ...options,
    });
  }

  /** `GET /api/v2/requisitions/` */
  listRequisitions(
    query: QueryParams = {},
    options: CallOptions = {}
  ): Promise<Paginated<Requisition>> {
    return this.request<Paginated<Requisition>>("GET", "/api/v2/requisitions/", {
      query,
      ...options,
    });
  }

  /** `POST /api/v2/requisitions/` */
  createRequisition(body: JsonObject, options: CallOptions = {}): Promise<Requisition> {
    return this.request<Requisition>("POST", "/api/v2/requisitions/", { body, ...options });
  }

  /** `DELETE /api/v2/requisitions/{id}/` */
  deleteRequisition(id: string, options: CallOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/api/v2/requisitions/{id}/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `GET /api/v2/requisitions/{id}/` */
  getRequisition(id: string, options: CallOptions = {}): Promise<Requisition> {
    return this.request<Requisition>("GET", "/api/v2/requisitions/{id}/", {
      pathParams: { id },
      ...options,
    });
  }

  /** `POST /api/v2/token/new/` */
  obtainToken(body: JsonObject, options: CallOptions = {}): Promise<TokenPair> {
    return this.request<TokenPair>("POST", "/api/v2/token/new/", { body, ...options });
  }

  /** `POST /api/v2/token/refresh/` */
  refreshToken(body: JsonObject, options: CallOptions = {}): Promise<TokenRefresh> {
    return this.request<TokenRefresh>("POST", "/api/v2/token/refresh/", { body, ...options });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
