/**
 * Zero-dependency TypeScript SDK for the OpenFinTech.io API
 * (`apisguru-apis-openfintech.io-2017-08-24-swagger`).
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
  { method: "GET", path: "/banks", operationId: "listBanks" },
  { method: "GET", path: "/banks/{id}", operationId: "getBank" },
  { method: "GET", path: "/countries", operationId: "listCountries" },
  { method: "GET", path: "/countries/{id}", operationId: "getCountry" },
  { method: "GET", path: "/currencies", operationId: "listCurrencies" },
  { method: "GET", path: "/currencies/{id}", operationId: "getCurrency" },
  { method: "GET", path: "/deposit-methods", operationId: "listDepositMethods" },
  { method: "GET", path: "/deposit-methods/{id}", operationId: "getDepositMethod" },
  { method: "GET", path: "/exchangers", operationId: "listExchangers" },
  { method: "GET", path: "/exchangers/{id}", operationId: "getExchanger" },
  { method: "GET", path: "/merchant-industries", operationId: "listMerchantIndustries" },
  { method: "GET", path: "/merchant-industries/{id}", operationId: "getMerchantIndustry" },
  { method: "GET", path: "/organizations", operationId: "listOrganizations" },
  { method: "GET", path: "/organizations/{id}", operationId: "getOrganization" },
  { method: "GET", path: "/payment-methods", operationId: "listPaymentMethods" },
  { method: "GET", path: "/payment-methods/{id}", operationId: "getPaymentMethod" },
  { method: "GET", path: "/payment-providers", operationId: "listPaymentProviders" },
  { method: "GET", path: "/payment-providers/{id}", operationId: "getPaymentProvider" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. Arrays are serialised comma-separated. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number)[]
  | null
  | undefined;

/** A JSON:API resource identifier. */
export interface JsonApiRef {
  readonly id?: string;
  readonly type?: string;
}

/** A JSON:API relationship object. */
export interface JsonApiRelationship {
  readonly data?: JsonApiRef | readonly JsonApiRef[] | null;
  readonly links?: Record<string, string>;
}

/** A JSON:API resource object. */
export interface JsonApiResource {
  readonly id?: string;
  readonly type?: string;
  readonly attributes?: Record<string, unknown>;
  readonly relationships?: Record<string, JsonApiRelationship>;
  readonly links?: Record<string, string>;
}

/** Pagination metadata returned with collection responses. */
export interface ResponseMeta {
  readonly total?: number;
  readonly pages?: number;
}

/** Navigation links returned with collection responses. */
export interface ResponseLinks {
  readonly first?: string;
  readonly prev?: string;
  readonly next?: string;
  readonly last?: string;
}

/** Response envelope for a collection endpoint. */
export interface CollectionDocument<T extends JsonApiResource = JsonApiResource> {
  readonly data?: readonly T[];
  readonly meta?: ResponseMeta;
  readonly links?: ResponseLinks;
}

/** Response envelope for a single-resource endpoint. */
export interface ResourceDocument<T extends JsonApiResource = JsonApiResource> {
  readonly data?: T;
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

/** Pagination parameters shared by every collection endpoint. */
export interface PageParams {
  /** `page[number]` - current page number. */
  readonly pageNumber?: number;
  /** `page[size]` - page size (default 100). */
  readonly pageSize?: number;
}

/** Status filter values for banks. */
export type BankStatus = "active" | "liquidated" | "problem" | "deleted";

/** Status filter values for exchangers. */
export type ExchangerStatus = "active" | "blocked" | "deleted";

/** Status filter values for organizations. */
export type OrganizationStatus = "active" | "blocked" | "deleted";

/** Query parameters for `GET /banks`. */
export interface BanksListParams extends PageParams {
  readonly sortCode?: string;
  readonly code?: string;
  readonly status?: BankStatus | readonly BankStatus[];
  readonly sort?: readonly (
    | "name"
    | "-name"
    | "status"
    | "-status"
    | "code"
    | "-code"
    | "sort_code"
    | "-sort_code"
  )[];
}

/** Region enum used by `GET /countries`. */
export type CountryRegion = "africa" | "americas" | "asia" | "europe" | "oceania" | "polar";

/** Query parameters for `GET /countries`. */
export interface CountriesListParams extends PageParams {
  readonly region?: readonly CountryRegion[];
  readonly subRegion?: readonly string[];
  readonly sort?: readonly string[];
}

/** Currency type enum used by `GET /currencies`. */
export type CurrencyType =
  | "national"
  | "digital"
  | "virtual"
  | "metal"
  | "energy"
  | "crypto"
  | "code"
  | "technical";

/** Query parameters for `GET /currencies`. */
export interface CurrenciesListParams extends PageParams {
  readonly search?: string;
  readonly codeIsoAlpha3?: string;
  readonly codeIsoNumeric3?: number;
  readonly codeEstandardsAlpha?: string;
  readonly currencyType?: readonly CurrencyType[];
  readonly category?: readonly string[];
  readonly sort?: readonly string[];
}

/** Query parameters shared by payment-method-like collection endpoints. */
export interface PaymentInstrumentsListParams extends PageParams {
  readonly search?: string;
  readonly name?: string;
  readonly code?: string;
  readonly processorName?: string;
  readonly category?: readonly string[];
  readonly sort?: readonly string[];
}

/** Query parameters for `GET /deposit-methods`. */
export type DepositMethodsListParams = PaymentInstrumentsListParams;

/** Query parameters for `GET /payment-methods`. */
export type PaymentMethodsListParams = PaymentInstrumentsListParams;

/** Query parameters for `GET /exchangers`. */
export interface ExchangersListParams extends PageParams {
  readonly name?: string;
  readonly status?: ExchangerStatus | readonly ExchangerStatus[];
  readonly sort?: readonly string[];
}

/** Query parameters for `GET /merchant-industries`. */
export interface MerchantIndustriesListParams extends PageParams {
  readonly name?: string;
}

/** Query parameters for `GET /organizations`. */
export interface OrganizationsListParams extends PageParams {
  readonly search?: string;
  readonly name?: string;
  readonly code?: string;
  readonly status?: OrganizationStatus | readonly OrganizationStatus[];
  readonly industries?: string;
  readonly sort?: readonly string[];
}

/** Payment provider type enum. */
export type PaymentProviderType = "distributor" | "aggregator" | "collector" | "acquirer";

/** Query parameters for `GET /payment-providers`. */
export interface PaymentProvidersListParams extends PageParams {
  readonly search?: string;
  readonly name?: string;
  readonly code?: string;
  readonly types?: readonly PaymentProviderType[];
  readonly salesChannels?: readonly string[];
  readonly features?: readonly string[];
  readonly sort?: readonly ("name" | "-name" | "code" | "-code")[];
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

const DEFAULT_BASE_URL = "https://api.openfintech.io/v1";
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

function paginationQuery(params: PageParams): Record<string, QueryValue> {
  return { "page[number]": params.pageNumber, "page[size]": params.pageSize };
}

/**
 * Typed client for the OpenFinTech.io API.
 *
 * @example
 * const client = new OrchidClient();
 * const banks = await client.listBanks({ pageSize: 10 });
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
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    return url;
  }

  /** `GET /banks` - list of banks. */
  listBanks(params: BanksListParams = {}, options: RequestOptions = {}): Promise<CollectionDocument> {
    return this.request(
      "GET",
      "/banks",
      {
        ...paginationQuery(params),
        "filter[sort_code]": params.sortCode,
        "filter[code]": params.code,
        "filter[status]": params.status,
        sort: params.sort,
      },
      options
    );
  }

  /** `GET /banks/{id}` - bank by ID. */
  getBank(id: string, options: RequestOptions = {}): Promise<ResourceDocument> {
    return this.request("GET", `/banks/${encodeURIComponent(id)}`, {}, options);
  }

  /** `GET /countries` - list of countries. */
  listCountries(
    params: CountriesListParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionDocument> {
    return this.request(
      "GET",
      "/countries",
      {
        ...paginationQuery(params),
        "filter[region]": params.region,
        "filter[sub_region]": params.subRegion,
        sort: params.sort,
      },
      options
    );
  }

  /** `GET /countries/{id}` - country by ID. */
  getCountry(id: string, options: RequestOptions = {}): Promise<ResourceDocument> {
    return this.request("GET", `/countries/${encodeURIComponent(id)}`, {}, options);
  }

  /** `GET /currencies` - list of currencies. */
  listCurrencies(
    params: CurrenciesListParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionDocument> {
    return this.request(
      "GET",
      "/currencies",
      {
        ...paginationQuery(params),
        "filter[search]": params.search,
        "filter[code_iso_alpha3]": params.codeIsoAlpha3,
        "filter[code_iso_numeric3]": params.codeIsoNumeric3,
        "filter[code_estandards_alpha]": params.codeEstandardsAlpha,
        "filter[currency_type]": params.currencyType,
        "filter[category]": params.category,
        sort: params.sort,
      },
      options
    );
  }

  /** `GET /currencies/{id}` - currency by ID. */
  getCurrency(id: string, options: RequestOptions = {}): Promise<ResourceDocument> {
    return this.request("GET", `/currencies/${encodeURIComponent(id)}`, {}, options);
  }

  /** `GET /deposit-methods` - list of deposit methods. */
  listDepositMethods(
    params: DepositMethodsListParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionDocument> {
    return this.request("GET", "/deposit-methods", this.paymentInstrumentQuery(params), options);
  }

  /** `GET /deposit-methods/{id}` - deposit method by ID. */
  getDepositMethod(id: string, options: RequestOptions = {}): Promise<ResourceDocument> {
    return this.request("GET", `/deposit-methods/${encodeURIComponent(id)}`, {}, options);
  }

  /** `GET /exchangers` - list of exchangers. */
  listExchangers(
    params: ExchangersListParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionDocument> {
    return this.request(
      "GET",
      "/exchangers",
      {
        ...paginationQuery(params),
        "filter[name]": params.name,
        "filter[status]": params.status,
        sort: params.sort,
      },
      options
    );
  }

  /** `GET /exchangers/{id}` - exchanger by ID. */
  getExchanger(id: string, options: RequestOptions = {}): Promise<ResourceDocument> {
    return this.request("GET", `/exchangers/${encodeURIComponent(id)}`, {}, options);
  }

  /** `GET /merchant-industries` - list of merchant industries. */
  listMerchantIndustries(
    params: MerchantIndustriesListParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionDocument> {
    return this.request(
      "GET",
      "/merchant-industries",
      { ...paginationQuery(params), "filter[name]": params.name },
      options
    );
  }

  /** `GET /merchant-industries/{id}` - merchant industry by ID. */
  getMerchantIndustry(id: string, options: RequestOptions = {}): Promise<ResourceDocument> {
    return this.request("GET", `/merchant-industries/${encodeURIComponent(id)}`, {}, options);
  }

  /** `GET /organizations` - list of organizations. */
  listOrganizations(
    params: OrganizationsListParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionDocument> {
    return this.request(
      "GET",
      "/organizations",
      {
        ...paginationQuery(params),
        "filter[search]": params.search,
        "filter[name]": params.name,
        "filter[code]": params.code,
        "filter[status]": params.status,
        "filter[industries]": params.industries,
        sort: params.sort,
      },
      options
    );
  }

  /** `GET /organizations/{id}` - organization by ID. */
  getOrganization(id: string, options: RequestOptions = {}): Promise<ResourceDocument> {
    return this.request("GET", `/organizations/${encodeURIComponent(id)}`, {}, options);
  }

  /** `GET /payment-methods` - list of payment methods. */
  listPaymentMethods(
    params: PaymentMethodsListParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionDocument> {
    return this.request("GET", "/payment-methods", this.paymentInstrumentQuery(params), options);
  }

  /** `GET /payment-methods/{id}` - payment method by ID. */
  getPaymentMethod(id: string, options: RequestOptions = {}): Promise<ResourceDocument> {
    return this.request("GET", `/payment-methods/${encodeURIComponent(id)}`, {}, options);
  }

  /** `GET /payment-providers` - list of payment providers. */
  listPaymentProviders(
    params: PaymentProvidersListParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionDocument> {
    return this.request(
      "GET",
      "/payment-providers",
      {
        ...paginationQuery(params),
        "filter[search]": params.search,
        "filter[name]": params.name,
        "filter[code]": params.code,
        "filter[types]": params.types,
        "filter[sales_channels]": params.salesChannels,
        "filter[features]": params.features,
        sort: params.sort,
      },
      options
    );
  }

  /** `GET /payment-providers/{id}` - payment provider by ID. */
  getPaymentProvider(id: string, options: RequestOptions = {}): Promise<ResourceDocument> {
    return this.request("GET", `/payment-providers/${encodeURIComponent(id)}`, {}, options);
  }

  private paymentInstrumentQuery(params: PaymentInstrumentsListParams): Record<string, QueryValue> {
    return {
      ...paginationQuery(params),
      "filter[search]": params.search,
      "filter[name]": params.name,
      "filter[code]": params.code,
      "filter[processor_name]": params.processorName,
      "filter[category]": params.category,
      sort: params.sort,
    };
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
        headers.set("Accept", "application/vnd.api+json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
