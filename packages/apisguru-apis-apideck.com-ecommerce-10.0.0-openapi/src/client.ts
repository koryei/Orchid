/**
 * Zero-dependency TypeScript SDK for the Apideck Ecommerce Unified API
 * (`apisguru-apis-apideck.com-ecommerce-10.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/ecommerce/customers", operationId: "customersAll" },
  { method: "GET", path: "/ecommerce/customers/{id}", operationId: "customersOne" },
  { method: "GET", path: "/ecommerce/orders", operationId: "ordersAll" },
  { method: "GET", path: "/ecommerce/orders/{id}", operationId: "ordersOne" },
  { method: "GET", path: "/ecommerce/products", operationId: "productsAll" },
  { method: "GET", path: "/ecommerce/products/{id}", operationId: "productsOne" },
  { method: "GET", path: "/ecommerce/store", operationId: "storesOne" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object payload with unknown members. */
export type JsonObject = Record<string, unknown>;

/** Pagination cursors returned by the list endpoints. */
export interface Meta {
  readonly cursors?: {
    readonly current?: string | null;
    readonly next?: string | null;
    readonly previous?: string | null;
  };
  readonly items_on_page?: number;
}

/** Navigation links returned by the list endpoints. */
export interface Links {
  readonly current?: string;
  readonly next?: string | null;
  readonly previous?: string | null;
}

/** Envelope shared by every single-resource response. */
export interface ItemResponse<T> extends JsonObject {
  readonly status_code?: number;
  readonly status?: string;
  readonly service?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly data?: T;
}

/** Envelope shared by every collection response. */
export interface ListResponse<T> extends JsonObject {
  readonly status_code?: number;
  readonly status?: string;
  readonly service?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly data?: T[];
  readonly meta?: Meta;
  readonly links?: Links;
}

/** An ecommerce customer. */
export interface EcommerceCustomer extends JsonObject {
  readonly id?: string;
  readonly name?: string | null;
  readonly first_name?: string | null;
  readonly last_name?: string | null;
  readonly company_name?: string | null;
  readonly emails?: readonly JsonObject[] | null;
  readonly addresses?: readonly JsonObject[] | null;
  readonly phone_numbers?: readonly JsonObject[] | null;
  readonly status?: string | null;
  readonly currency?: string | null;
}

/** An ecommerce order. */
export interface EcommerceOrder extends JsonObject {
  readonly id?: string;
  readonly order_number?: string | null;
  readonly currency?: string | null;
  readonly status?: string | null;
  readonly payment_status?: string | null;
  readonly fulfillment_status?: string | null;
  readonly total_amount?: string | null;
  readonly total_tax?: string | null;
  readonly line_items?: readonly JsonObject[];
}

/** An ecommerce product. */
export interface EcommerceProduct extends JsonObject {
  readonly id?: string;
  readonly name?: string | null;
  readonly description?: string | null;
  readonly price?: string | null;
  readonly sku?: string | null;
  readonly inventory_quantity?: string | null;
  readonly status?: string | null;
  readonly images?: readonly JsonObject[] | null;
  readonly variants?: readonly JsonObject[];
}

/** An ecommerce store. */
export interface EcommerceStore extends JsonObject {
  readonly id?: string;
  readonly name?: string | null;
  readonly store_url?: string | null;
  readonly admin_url?: string | null;
}

/** Cursor pagination parameters shared by every list endpoint. */
export interface ListParams {
  /** Cursor to start from (from `meta.cursors.next`). */
  cursor?: string;
  /** Number of results to return, 1-200 (default 20). */
  limit?: number;
  /** Include raw response, mostly for debugging. */
  raw?: boolean;
  /** Comma separated field selection, e.g. `id,updated_at,addresses.city`. */
  fields?: string;
  /** Unmapped key/values forwarded to the downstream connector. */
  passThrough?: Record<string, string>;
}

/** Parameters accepted by {@link OrchidClient.customersAll}. */
export interface CustomersListParams extends ListParams {
  filter?: { email?: string; phone_number?: string };
}

/** Parameters accepted by {@link OrchidClient.ordersAll}. */
export interface OrdersListParams extends ListParams {
  filter?: { email?: string };
}

/** Per-request header overrides. */
export interface RequestHeaders {
  /** `x-apideck-service-id` override for this call. */
  serviceId?: string;
  /** `x-apideck-consumer-id` override for this call. */
  consumerId?: string;
  /** `x-apideck-app-id` override for this call. */
  appId?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: RequestHeaders;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://unify.apideck.com`. */
  baseUrl?: string;
  /** Bearer API key sent in the `Authorization` header. */
  apiKey?: string;
  /** `x-apideck-app-id` header value. */
  appId?: string;
  /** `x-apideck-consumer-id` header value. */
  consumerId?: string;
  /** `x-apideck-service-id` header value. */
  serviceId?: string;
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
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function encodeDeepObject(prefix: string, value: Record<string, string>): [string, string][] {
  const out: [string, string][] = [];
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== "" && entry !== undefined && entry !== null) {
      out.push([`${prefix}[${key}]`, String(entry)]);
    }
  }
  return out;
}

/**
 * Typed client for the Apideck Ecommerce Unified API.
 *
 * @example
 * const client = new OrchidClient({ apiKey, appId, consumerId });
 * const customers = await client.customersAll({ limit: 50 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly appId: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly serviceId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.appId = options.appId;
    this.consumerId = options.consumerId;
    this.serviceId = options.serviceId;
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

  /** `GET /ecommerce/customers` — list customers. */
  customersAll(
    params: CustomersListParams = {},
    options: RequestOptions = {}
  ): Promise<ListResponse<EcommerceCustomer>> {
    return this.request<ListResponse<EcommerceCustomer>>("GET", "/ecommerce/customers", {
      query: this.listQuery(params, encodeDeepObject("filter", params.filter ?? {})),
      options,
    });
  }

  /** `GET /ecommerce/customers/{id}` — get one customer. */
  customersOne(
    id: string,
    params: { raw?: boolean; fields?: string } = {},
    options: RequestOptions = {}
  ): Promise<ItemResponse<EcommerceCustomer>> {
    return this.request<ItemResponse<EcommerceCustomer>>(
      "GET",
      this.withId("/ecommerce/customers/{id}", id),
      { query: { raw: params.raw, fields: params.fields }, options }
    );
  }

  /** `GET /ecommerce/orders` — list orders. */
  ordersAll(params: OrdersListParams = {}, options: RequestOptions = {}): Promise<ListResponse<EcommerceOrder>> {
    return this.request<ListResponse<EcommerceOrder>>("GET", "/ecommerce/orders", {
      query: this.listQuery(params, encodeDeepObject("filter", params.filter ?? {})),
      options,
    });
  }

  /** `GET /ecommerce/orders/{id}` — get one order. */
  ordersOne(
    id: string,
    params: { raw?: boolean; fields?: string } = {},
    options: RequestOptions = {}
  ): Promise<ItemResponse<EcommerceOrder>> {
    return this.request<ItemResponse<EcommerceOrder>>("GET", this.withId("/ecommerce/orders/{id}", id), {
      query: { raw: params.raw, fields: params.fields },
      options,
    });
  }

  /** `GET /ecommerce/products` — list products. */
  productsAll(params: ListParams = {}, options: RequestOptions = {}): Promise<ListResponse<EcommerceProduct>> {
    return this.request<ListResponse<EcommerceProduct>>("GET", "/ecommerce/products", {
      query: this.listQuery(params, []),
      options,
    });
  }

  /** `GET /ecommerce/products/{id}` — get one product. */
  productsOne(
    id: string,
    params: { raw?: boolean; fields?: string } = {},
    options: RequestOptions = {}
  ): Promise<ItemResponse<EcommerceProduct>> {
    return this.request<ItemResponse<EcommerceProduct>>("GET", this.withId("/ecommerce/products/{id}", id), {
      query: { raw: params.raw, fields: params.fields },
      options,
    });
  }

  /** `GET /ecommerce/store` — get the store of the connection. */
  storesOne(
    params: { raw?: boolean; fields?: string } = {},
    options: RequestOptions = {}
  ): Promise<ItemResponse<EcommerceStore>> {
    return this.request<ItemResponse<EcommerceStore>>("GET", "/ecommerce/store", {
      query: { raw: params.raw, fields: params.fields },
      options,
    });
  }

  private withId(template: string, id: string): string {
    if (id.length === 0) {
      throw new Error("Path parameter id must not be empty");
    }
    return template.replace("{id}", encodeURIComponent(id));
  }

  private listQuery(params: ListParams, filterPairs: [string, string][]): Record<string, QueryValue> {
    const query: Record<string, QueryValue> = {
      cursor: params.cursor,
      limit: params.limit,
      raw: params.raw,
      fields: params.fields,
    };
    for (const [key, value] of [...filterPairs, ...encodeDeepObject("pass_through", params.passThrough ?? {})]) {
      query[key] = value;
    }
    return query;
  }

  private headerValue(override: string | undefined, fallback: string | undefined): string | undefined {
    return override ?? fallback;
  }

  private async request<T>(
    method: string,
    path: string,
    init: { query: Record<string, QueryValue>; options: RequestOptions }
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const overrides = init.options.headers ?? {};
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.apiKey}`));
        }
        const appId = this.headerValue(overrides.appId, this.appId);
        if (appId) {
          headers.set("x-apideck-app-id", sanitizeHeaderValue(appId));
        }
        const consumerId = this.headerValue(overrides.consumerId, this.consumerId);
        if (consumerId) {
          headers.set("x-apideck-consumer-id", sanitizeHeaderValue(consumerId));
        }
        const serviceId = this.headerValue(overrides.serviceId, this.serviceId);
        if (serviceId) {
          headers.set("x-apideck-service-id", sanitizeHeaderValue(serviceId));
        }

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
        init.options.signal?.removeEventListener("abort", forwardAbort);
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
