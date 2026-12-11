/**
 * Zero-dependency TypeScript SDK for the Kompany KYC API
 * (`apisguru-apis-brex.io-2021.12-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams` and
 * `AbortController`, plus the local hardening helpers in `./security`.
 */

import {
  SingleFlight,
  assertSafeHeaderName,
  assertSafeKey,
  assertSafePathTemplate,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeRecord,
  unsafePathReason,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ep = (method: string, path: string, operationId: string): EndpointSpec => ({
  method,
  path,
  operationId,
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("GET", "/api/v1/company/announcement/{id}", "CompanyAnnouncement"),
  ep("POST", "/api/v1/company/deepsearch/isin", "CompanyDeepsearchISIN"),
  ep("GET", "/api/v1/company/deepsearch/lei/{number}", "CompanyDeepsearchLEI"),
  ep("GET", "/api/v1/company/deepsearch/name/{country}/{name}", "CompanyDeepsearchName"),
  ep("GET", "/api/v1/company/deepsearch/number/{country}/{number}", "CompanyDeepsearchNumber"),
  ep("GET", "/api/v1/company/monitoring/changeTypes", "CompanyMonitorChangeTypesList"),
  ep("GET", "/api/v1/company/monitoring/list", "CompanyMonitorList"),
  ep("GET", "/api/v1/company/monitoring/list/{id}", "CompanyMonitorId"),
  ep("POST", "/api/v1/company/monitoring/register/{id}", "CompanyMonitorRegister"),
  ep("POST", "/api/v1/company/monitoring/unregister/{id}", "CompanyMonitorUnregister"),
  ep("GET", "/api/v1/company/notification/list", "CompanyNotificationList"),
  ep("GET", "/api/v1/company/notification/list/{id}", "CompanyNotificationId"),
  ep("POST", "/api/v1/company/notification/register/{id}", "CompanyNotificationRegister"),
  ep("POST", "/api/v1/company/notification/unregister/{id}", "CompanyNotificationUnregister"),
  ep("GET", "/api/v1/company/search/name/{country}/{name}", "CompanySearchName"),
  ep("GET", "/api/v1/company/search/number/{country}/{number}", "CompanySearchNumber"),
  ep("POST", "/api/v1/company/search/{country}", "CompanyAlternativeSearch"),
  ep("GET", "/api/v1/company/{id}/announcements", "CompanyIdAnnouncements"),
  ep("GET", "/api/v1/company/{id}/super/{country}", "CompanyIdSuper"),
  ep("GET", "/api/v1/company/{id}/{dataset}", "CompanyIdDataset"),
  ep("GET", "/api/v1/ein-verification/basic-check", "EinVerificationBasic"),
  ep("GET", "/api/v1/ein-verification/comprehensive-check", "EinVerificationComprehensive"),
  ep("GET", "/api/v1/ein-verification/lookup", "EinVerificationLookup"),
  ep("POST", "/api/v1/iban-verification/check-iban", "IbanBasic"),
  ep("POST", "/api/v1/iban-verification/comprehensive-check-iban", "IbanComprehensive"),
  ep("POST", "/api/v1/nif-verification/basic-check/{country}", "NifBasic"),
  ep("POST", "/api/v1/nif-verification/comprehensive-check/{country}", "NifComprehensive"),
  ep("GET", "/api/v1/pepsanction/monitor/list", "PepMonitorList"),
  ep("POST", "/api/v1/pepsanction/monitor/unregister/{id}", "PepMonitorUnregister"),
  ep("POST", "/api/v1/pepsanction/monitor/update/{id}", "PepMonitorUpdate"),
  ep("POST", "/api/v1/pepsanction/order/{type}/{search}", "PepOrder"),
  ep("GET", "/api/v1/pepsanction/retrieve/{id}", "PepRetrieve"),
  ep("GET", "/api/v1/product/availability/{sku}/{subjectId}", "ProductAvailability"),
  ep("GET", "/api/v1/product/catalog/{country}", "ProductCatalog"),
  ep("GET", "/api/v1/product/notifier/{notifierId}", "ProductNotifier"),
  ep("POST", "/api/v1/product/notifier/{orderId}/{type}/{uri}", "ProductNotifierCreate"),
  ep("POST", "/api/v1/product/order/concierge", "ProductOrderConcierge"),
  ep("POST", "/api/v1/product/order/ubo", "ProductOrderUbo"),
  ep("POST", "/api/v1/product/order/{sku}/{option}/{subjectId}", "ProductOrderWithOption"),
  ep("POST", "/api/v1/product/order/{sku}/{subjectId}", "ProductOrder"),
  ep("GET", "/api/v1/product/search/{subjectId}", "ProductSearch"),
  ep("GET", "/api/v1/product/status/{orderId}", "ProductStatus"),
  ep("POST", "/api/v1/product/update/{action}/{orderId}", "ProductUpdateAction"),
  ep("GET", "/api/v1/product/{orderId}", "ProductRetrieve"),
  ep("GET", "/api/v1/system/countries", "SystemCountries"),
  ep("GET", "/api/v1/system/health", "HealthCheck"),
  ep("GET", "/api/v1/system/pricelist", "SystemPricelist"),
  ep("GET", "/api/v1/tin-verification/basic-check", "TinVerificationBasicCheck"),
  ep("GET", "/api/v1/tin-verification/comprehensive-check", "TinVerificationComprehensiveCheck"),
  ep("GET", "/api/v1/tin-verification/name-lookup", "TinVerificationNameLookup"),
  ep("POST", "/api/v1/vat-verification/basic-check/{country}", "VatBasic"),
  ep("POST", "/api/v1/vat-verification/comprehensive-check/{country}", "VatComprehensive"),
  ep("POST", "/api/v1/vat-verification/leveltwo-check/{country}", "VatLevelTwo"),
  ep("POST", "/api/v1/vat-verification/lookup/{country}", "VatLookup"),
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Map of form fields sent as `application/x-www-form-urlencoded`. */
export type FormFields = Record<string, QueryValue>;

/** Pluggable OAuth-style credential source with a single-flight refresh. */
export interface TokenProvider {
  /** Current access token. */
  get(): string;
  /** Obtain a fresh access token (concurrent callers share one refresh). */
  refresh(): Promise<string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `user_key` header. */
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
  /** Optional refreshable token source (used on HTTP 401). */
  tokenProvider?: TokenProvider;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters shared by every generated operation method. */
export interface CallParams {
  /** Path parameters, keyed by their OpenAPI name (values are URL-encoded). */
  path?: Record<string, string | number>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** Form-encoded request body fields. */
  form?: FormFields;
  /** Extra headers for this call only; they override client defaults. */
  headers?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://api.kompany.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORM_CONTENT_TYPE = "application/x-www-form-urlencoded";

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

/** Fill `{param}` placeholders after rejecting traversal and URL fragments. */
function encodePath(
  template: string,
  params: Record<string, string | number> | undefined
): string {
  assertSafePathTemplate(template);
  const values = params ?? {};
  const filled = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    assertSafeKey(key);
    const value = values[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const text = String(value);
    const reason = unsafePathReason(text);
    if (reason !== null) {
      throw new Error(`Unsafe path parameter "${key}" rejected: ${reason}`);
    }
    return encodeURIComponent(text);
  });
  if (filled.includes("{") || filled.includes("}")) {
    throw new Error("Unresolved path placeholder");
  }
  return filled;
}

function encodeForm(fields: FormFields | undefined): string {
  const safe = sanitizeRecord(fields);
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(safe ?? {})) {
    if (value !== undefined && value !== null) {
      body.set(key, String(value));
    }
  }
  return body.toString();
}

/**
 * Typed client for the Kompany KYC API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.KOMPANY_KEY });
 * const countries = await client.systemCountries();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly refreshFlight: SingleFlight<string> | null;
  private accessToken: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider;
    this.refreshFlight =
      options.tokenProvider === undefined
        ? null
        : new SingleFlight<string>(() => this.performRefresh());
  }

  private async performRefresh(): Promise<string> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      throw new Error("No token provider configured");
    }
    const token = await provider.refresh();
    if (typeof token !== "string" || token.length === 0) {
      throw new Error("Token refresh returned an empty token");
    }
    this.accessToken = token;
    return token;
  }

  /** Current bearer/access token, if a token provider is configured. */
  get accessTokenValue(): string | undefined {
    return this.accessToken ?? this.tokenProvider?.get();
  }

  /**
   * Refresh the access token. Concurrent callers share one in-flight refresh
   * so a burst of 401 responses cannot start a refresh race.
   */
  refreshToken(): Promise<string> {
    const flight = this.refreshFlight;
    if (flight === null) {
      return Promise.reject(new Error("No token provider configured"));
    }
    return flight.run();
  }

  /** Build a same-origin URL for an endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const reason = unsafePathReason(relative);
    if (reason !== null) {
      throw new Error(`Unsafe request path rejected: ${reason}`);
    }
    const baseUrl = new URL(base);
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(sanitizeRecord(query) ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Execute one OpenAPI operation.
   *
   * @param method HTTP method of the operation.
   * @param pathTemplate Path template with `{param}` placeholders.
   * @param params Path, query, form and header parameters.
   * @param options Per-call options such as an abort signal.
   */
  async call<T = unknown>(
    method: string,
    pathTemplate: string,
    params: CallParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const path = encodePath(pathTemplate, params.path);
    const url = this.buildUrl(path, params.query);
    const body = params.form === undefined ? undefined : encodeForm(params.form);
    return this.request<T>(method, path, url, body, sanitizeRecord(params.headers) ?? {}, options);
  }

  private buildHeaders(callHeaders: Record<string, string>): Headers {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    const apply = (source: Record<string, string>): void => {
      for (const [key, value] of Object.entries(source)) {
        assertSafeHeaderName(key);
        headers.set(key, sanitizeHeaderValue(value));
      }
    };
    apply(this.headers);
    if (this.apiKey !== undefined) {
      headers.set("user_key", sanitizeHeaderValue(this.apiKey));
    }
    const token = this.accessTokenValue;
    if (token !== undefined) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    apply(callHeaders);
    return headers;
  }

  private redact(text: string): string {
    const secrets: string[] = [];
    if (this.apiKey !== undefined) {
      secrets.push(this.apiKey);
    }
    const token = this.accessTokenValue;
    if (token !== undefined) {
      secrets.push(token);
    }
    return redactSecrets(text, secrets);
  }

  private async request<T>(
    method: string,
    path: string,
    url: URL,
    body: string | undefined,
    callHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    let lastError: unknown = null;
    let retries = 0;
    let refreshed = false;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(callHeaders);
        if (body !== undefined && !headers.has("Content-Type")) {
          headers.set("Content-Type", FORM_CONTENT_TYPE);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && this.refreshFlight !== null) {
          refreshed = true;
          await this.refreshToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && retries < this.maxRetries) {
          retries += 1;
          await sleep(this.retryDelay(response, retries - 1));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (retries < this.maxRetries) {
          retries += 1;
          await sleep(this.baseDelayMs * retries);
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

  /** `GET /api/v1/company/announcement/{id}` */
  companyAnnouncement(id: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/announcement/{id}", { path: { id } }, options);
  }

  /** `POST /api/v1/company/deepsearch/isin` */
  companyDeepsearchIsin(form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/company/deepsearch/isin", { form }, options);
  }

  /** `GET /api/v1/company/deepsearch/lei/{number}` */
  companyDeepsearchLei(number: string, query?: { page?: QueryValue }, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/deepsearch/lei/{number}", { path: { number }, query }, options);
  }

  /** `GET /api/v1/company/deepsearch/name/{country}/{name}` */
  companyDeepsearchName(country: string, name: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/deepsearch/name/{country}/{name}", { path: { country, name } }, options);
  }

  /** `GET /api/v1/company/deepsearch/number/{country}/{number}` */
  companyDeepsearchNumber(country: string, number: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/deepsearch/number/{country}/{number}", { path: { country, number } }, options);
  }

  /** `GET /api/v1/company/monitoring/changeTypes` */
  companyMonitorChangeTypesList(options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/monitoring/changeTypes", {}, options);
  }

  /** `GET /api/v1/company/monitoring/list` */
  companyMonitorList(options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/monitoring/list", {}, options);
  }

  /** `GET /api/v1/company/monitoring/list/{id}` */
  companyMonitorId(id: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/monitoring/list/{id}", { path: { id } }, options);
  }

  /** `POST /api/v1/company/monitoring/register/{id}` */
  companyMonitorRegister(id: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/company/monitoring/register/{id}", { path: { id }, form }, options);
  }

  /** `POST /api/v1/company/monitoring/unregister/{id}` */
  companyMonitorUnregister(id: string, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/company/monitoring/unregister/{id}", { path: { id } }, options);
  }

  /** `GET /api/v1/company/notification/list` */
  companyNotificationList(options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/notification/list", {}, options);
  }

  /** `GET /api/v1/company/notification/list/{id}` */
  companyNotificationId(id: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/notification/list/{id}", { path: { id } }, options);
  }

  /** `POST /api/v1/company/notification/register/{id}` */
  companyNotificationRegister(id: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/company/notification/register/{id}", { path: { id }, form }, options);
  }

  /** `POST /api/v1/company/notification/unregister/{id}` */
  companyNotificationUnregister(id: string, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/company/notification/unregister/{id}", { path: { id } }, options);
  }

  /** `GET /api/v1/company/search/name/{country}/{name}` */
  companySearchName(country: string, name: string, query?: { limit?: QueryValue }, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/search/name/{country}/{name}", { path: { country, name }, query }, options);
  }

  /** `GET /api/v1/company/search/number/{country}/{number}` */
  companySearchNumber(country: string, number: string, query?: { limit?: QueryValue }, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/search/number/{country}/{number}", { path: { country, number }, query }, options);
  }

  /** `POST /api/v1/company/search/{country}` */
  companyAlternativeSearch(country: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/company/search/{country}", { path: { country }, form }, options);
  }

  /** `GET /api/v1/company/{id}/announcements` */
  companyIdAnnouncements(id: string, query?: { limit?: QueryValue; offset?: QueryValue; data?: QueryValue }, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/{id}/announcements", { path: { id }, query }, options);
  }

  /** `GET /api/v1/company/{id}/super/{country}` */
  companyIdSuper(id: string, country: string, query?: { lang?: QueryValue }, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/{id}/super/{country}", { path: { id, country }, query }, options);
  }

  /** `GET /api/v1/company/{id}/{dataset}` */
  companyIdDataset(id: string, dataset: string, query?: { check_stock_listing?: QueryValue; lang?: QueryValue }, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/company/{id}/{dataset}", { path: { id, dataset }, query }, options);
  }

  /** `GET /api/v1/ein-verification/basic-check` */
  einVerificationBasic(ein: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/ein-verification/basic-check", { query: { ein } }, options);
  }

  /** `GET /api/v1/ein-verification/comprehensive-check` */
  einVerificationComprehensive(ein: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/ein-verification/comprehensive-check", { query: { ein } }, options);
  }

  /** `GET /api/v1/ein-verification/lookup` */
  einVerificationLookup(query: { name: string; state?: QueryValue; zip?: QueryValue; tight?: QueryValue }, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/ein-verification/lookup", { query }, options);
  }

  /** `POST /api/v1/iban-verification/check-iban` */
  ibanBasic(form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/iban-verification/check-iban", { form }, options);
  }

  /** `POST /api/v1/iban-verification/comprehensive-check-iban` */
  ibanComprehensive(form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/iban-verification/comprehensive-check-iban", { form }, options);
  }

  /** `POST /api/v1/nif-verification/basic-check/{country}` */
  nifBasic(country: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/nif-verification/basic-check/{country}", { path: { country }, form }, options);
  }

  /** `POST /api/v1/nif-verification/comprehensive-check/{country}` */
  nifComprehensive(country: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/nif-verification/comprehensive-check/{country}", { path: { country }, form }, options);
  }

  /** `GET /api/v1/pepsanction/monitor/list` */
  pepMonitorList(options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/pepsanction/monitor/list", {}, options);
  }

  /** `POST /api/v1/pepsanction/monitor/unregister/{id}` */
  pepMonitorUnregister(id: string, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/pepsanction/monitor/unregister/{id}", { path: { id } }, options);
  }

  /** `POST /api/v1/pepsanction/monitor/update/{id}` */
  pepMonitorUpdate(id: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/pepsanction/monitor/update/{id}", { path: { id }, form }, options);
  }

  /** `POST /api/v1/pepsanction/order/{type}/{search}` */
  pepOrder(type: string, search: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/pepsanction/order/{type}/{search}", { path: { type, search }, form }, options);
  }

  /** `GET /api/v1/pepsanction/retrieve/{id}` */
  pepRetrieve(id: string, headers?: Record<string, string>, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/pepsanction/retrieve/{id}", { path: { id }, headers }, options);
  }

  /** `GET /api/v1/product/availability/{sku}/{subjectId}` */
  productAvailability(sku: string, subjectId: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/product/availability/{sku}/{subjectId}", { path: { sku, subjectId } }, options);
  }

  /** `GET /api/v1/product/catalog/{country}` */
  productCatalog(country: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/product/catalog/{country}", { path: { country } }, options);
  }

  /** `GET /api/v1/product/notifier/{notifierId}` */
  productNotifier(notifierId: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/product/notifier/{notifierId}", { path: { notifierId } }, options);
  }

  /** `POST /api/v1/product/notifier/{orderId}/{type}/{uri}` */
  productNotifierCreate(orderId: string, type: string, uri: string, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/product/notifier/{orderId}/{type}/{uri}", { path: { orderId, type, uri } }, options);
  }

  /** `POST /api/v1/product/order/concierge` */
  productOrderConcierge(form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/product/order/concierge", { form }, options);
  }

  /** `POST /api/v1/product/order/ubo` */
  productOrderUbo(form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/product/order/ubo", { form }, options);
  }

  /** `POST /api/v1/product/order/{sku}/{option}/{subjectId}` */
  productOrderWithOption(sku: string, option: string, subjectId: string, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/product/order/{sku}/{option}/{subjectId}", { path: { sku, option, subjectId } }, options);
  }

  /** `POST /api/v1/product/order/{sku}/{subjectId}` */
  productOrder(sku: string, subjectId: string, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/product/order/{sku}/{subjectId}", { path: { sku, subjectId } }, options);
  }

  /** `GET /api/v1/product/search/{subjectId}` */
  productSearch(subjectId: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/product/search/{subjectId}", { path: { subjectId } }, options);
  }

  /** `GET /api/v1/product/status/{orderId}` */
  productStatus(orderId: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/product/status/{orderId}", { path: { orderId } }, options);
  }

  /** `POST /api/v1/product/update/{action}/{orderId}` */
  productUpdateAction(action: string, orderId: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/product/update/{action}/{orderId}", { path: { action, orderId }, form }, options);
  }

  /** `GET /api/v1/product/{orderId}` */
  productRetrieve(orderId: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/product/{orderId}", { path: { orderId } }, options);
  }

  /** `GET /api/v1/system/countries` */
  systemCountries(options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/system/countries", {}, options);
  }

  /** `GET /api/v1/system/health` */
  healthCheck(options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/system/health", {}, options);
  }

  /** `GET /api/v1/system/pricelist` */
  systemPricelist(options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/system/pricelist", {}, options);
  }

  /** `GET /api/v1/tin-verification/basic-check` */
  tinVerificationBasicCheck(tin: string, name: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/tin-verification/basic-check", { query: { tin, name } }, options);
  }

  /** `GET /api/v1/tin-verification/comprehensive-check` */
  tinVerificationComprehensiveCheck(query: { tin: string; name: string; threshold?: QueryValue }, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/tin-verification/comprehensive-check", { query }, options);
  }

  /** `GET /api/v1/tin-verification/name-lookup` */
  tinVerificationNameLookup(tin: string, options?: RequestOptions): Promise<unknown> {
    return this.call("GET", "/api/v1/tin-verification/name-lookup", { query: { tin } }, options);
  }

  /** `POST /api/v1/vat-verification/basic-check/{country}` */
  vatBasic(country: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/vat-verification/basic-check/{country}", { path: { country }, form }, options);
  }

  /** `POST /api/v1/vat-verification/comprehensive-check/{country}` */
  vatComprehensive(country: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/vat-verification/comprehensive-check/{country}", { path: { country }, form }, options);
  }

  /** `POST /api/v1/vat-verification/leveltwo-check/{country}` */
  vatLevelTwo(country: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/vat-verification/leveltwo-check/{country}", { path: { country }, form }, options);
  }

  /** `POST /api/v1/vat-verification/lookup/{country}` */
  vatLookup(country: string, form?: FormFields, options?: RequestOptions): Promise<unknown> {
    return this.call("POST", "/api/v1/vat-verification/lookup/{country}", { path: { country }, form }, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
