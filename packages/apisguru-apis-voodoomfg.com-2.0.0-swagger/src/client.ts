/**
 * Zero-dependency TypeScript SDK for the Voodoo Manufacturing 3D Print API
 * (`apisguru-apis-voodoomfg.com-2.0.0-swagger`).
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
  { method: "GET", path: "/materials", operationId: "get_materials" },
  { method: "GET", path: "/model", operationId: "get_models" },
  { method: "POST", path: "/model", operationId: "create_model" },
  { method: "GET", path: "/model/quote", operationId: "get_model_quote" },
  { method: "GET", path: "/model/quote_attrs", operationId: "get_model_quote_attrs" },
  { method: "GET", path: "/model/{model_id}", operationId: "get_model" },
  { method: "GET", path: "/order", operationId: "get_orders" },
  { method: "POST", path: "/order/confirm", operationId: "confirm_order" },
  { method: "POST", path: "/order/create", operationId: "create_order" },
  { method: "POST", path: "/order/shipping", operationId: "get_shipping_options" },
  { method: "GET", path: "/order/{order_id}", operationId: "get_order" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Units of an uploaded model file. */
export type Unit = "mm" | "cm" | "in";

/** Shipping service identifier pulled from a `/order/shipping` rate. */
export type ShippingService = string;

/** Optional extra production parameters for a print. */
export interface ProductionOptions {
  orientation?: boolean;
}

/** Cost of any requested additional model services. */
export interface ProductionOptionsCosts {
  orientation?: number;
}

/** One printable material/color combination. */
export interface Material {
  id?: number;
  type?: string;
  color?: string;
  color_sample?: string;
}

/** A 3D design file uploaded to the API. */
export interface Model {
  id?: number;
  rendering_url?: string | null;
  surface_area?: number;
  volume?: number;
  x?: number;
  y?: number;
  z?: number;
}

/** Quote for a model in a given material, unit set and quantity. */
export interface ModelQuote {
  material_id?: number;
  model_id?: number;
  options?: ProductionOptionsCosts;
  quote?: number;
  unit_cost?: number;
  units?: string;
}

/** A postal address used for shipping and billing. */
export interface ShippingAddress {
  city?: string;
  country?: string;
  email?: string;
  name?: string;
  state?: string;
  street1?: string;
  street2?: string;
  zip?: string;
}

/** Description of a requested print inside an order. */
export interface Print {
  material_id?: number;
  model_id?: number;
  options?: ProductionOptions;
  quantity?: number;
  units?: string;
}

/** A print that belongs to a confirmed order. */
export interface OrderPrint {
  material?: Material;
  model?: Model;
  quantity?: number;
  units?: string;
}

/** Cost breakdown for an order quote. */
export interface Quote {
  errors?: string[];
  grand_total?: number;
  items?: number;
  options?: ProductionOptionsCosts;
  shipping?: number;
  tax?: number;
  total?: number;
}

/** One shipping rate returned by `/order/shipping`. */
export interface Rate {
  delivery_date?: string;
  display_name?: string;
  guaranteed?: boolean;
  price?: number;
  service?: string;
  ship_date?: string;
  value?: string;
}

/** A confirmed order. */
export interface Order {
  customer_contact_email?: string;
  customer_name?: string;
  id?: number;
  notes?: string;
  prints?: OrderPrint[];
  reference?: string;
  ship_by?: string;
  shipping_address?: ShippingAddress;
}

/** Body of `POST /model`. */
export interface CreateModelBody {
  file_url: string;
}

/** Body of `POST /order/confirm`. */
export interface ConfirmOrderBody {
  quote_id: string;
}

/** Body of `POST /order/create`. */
export interface CreateOrderBody {
  models: Print[];
  notes?: string;
  shipping_address: ShippingAddress;
  shipping_service: ShippingService;
}

/** Body of `POST /order/shipping`. */
export interface ShippingOptionsBody {
  models: Print[];
  shipping_address: ShippingAddress;
}

/** Response of `POST /order/shipping`. */
export interface ShippingOptionsResponse {
  rates?: Rate[];
}

/** Response of `POST /order/create`. */
export interface OrderQuoteResponse {
  address?: ShippingAddress;
  delivery_date?: string;
  notes?: string;
  order_items?: Print[];
  quote?: Quote;
  quote_id?: string;
  shipping_service?: ShippingService;
}

/** Response of `POST /order/confirm`. */
export interface OrderConfirmationResponse {
  address?: ShippingAddress;
  delivery_date?: string;
  notes?: string;
  order_id?: string;
  order_items?: Print[];
  purchased?: boolean;
  quote?: Quote;
  shipping_service?: ShippingService;
}

/** Query parameters of `GET /model/quote`. */
export interface ModelQuoteParams {
  model_id: number;
  material_id: number;
  quantity: number;
  units: Unit;
  orientation?: boolean;
}

/** Query parameters of `GET /model/quote_attrs`. */
export interface ModelQuoteAttrsParams {
  x: number;
  y: number;
  z: number;
  volume: number;
  surface_area: number;
  material_id: number;
  quantity: number;
  units: Unit;
  orientation?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `api_key` header. */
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

const DEFAULT_BASE_URL = "https://api.voodoomfg.com/api/2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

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

function compact(record: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(record)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Voodoo Manufacturing 3D Print API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const materials = await client.getMaterials();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (ABSOLUTE_URL.test(path) || path.startsWith("//")) {
      throw new Error("Absolute URLs are not allowed as endpoint paths (SSRF blocked)");
    }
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

  /** `GET /materials` — materials currently available for production. */
  async getMaterials(options: RequestOptions = {}): Promise<Material[]> {
    return this.request<Material[]>("GET", "/materials", {}, undefined, options);
  }

  /** `GET /model` — every model created by this account. */
  async getModels(options: RequestOptions = {}): Promise<Model[]> {
    return this.request<Model[]>("GET", "/model", {}, undefined, options);
  }

  /** `POST /model` — import a model from a downloadable `.STL`/`.OBJ` URL. */
  async createModel(body: CreateModelBody, options: RequestOptions = {}): Promise<Model> {
    return this.request<Model>("POST", "/model", {}, body, options);
  }

  /** `GET /model/quote` — quote a previously uploaded model by id. */
  async getModelQuote(params: ModelQuoteParams, options: RequestOptions = {}): Promise<ModelQuote> {
    return this.request<ModelQuote>(
      "GET",
      "/model/quote",
      compact({
        model_id: params.model_id,
        material_id: params.material_id,
        quantity: params.quantity,
        units: params.units,
        "options[orientation]": params.orientation,
      }),
      undefined,
      options
    );
  }

  /** `GET /model/quote_attrs` — quote a model from calculated attributes. */
  async getModelQuoteAttrs(
    params: ModelQuoteAttrsParams,
    options: RequestOptions = {}
  ): Promise<ModelQuote> {
    return this.request<ModelQuote>(
      "GET",
      "/model/quote_attrs",
      compact({
        x: params.x,
        y: params.y,
        z: params.z,
        volume: params.volume,
        surface_area: params.surface_area,
        material_id: params.material_id,
        quantity: params.quantity,
        units: params.units,
        "options[orientation]": params.orientation,
      }),
      undefined,
      options
    );
  }

  /** `GET /model/{model_id}` — fetch a single model by id. */
  async getModel(modelId: number, options: RequestOptions = {}): Promise<Model> {
    return this.request<Model>(
      "GET",
      fillPath("/model/{model_id}", { model_id: modelId }),
      {},
      undefined,
      options
    );
  }

  /** `GET /order` — every confirmed order. */
  async getOrders(options: RequestOptions = {}): Promise<Order[]> {
    return this.request<Order[]>("GET", "/order", {}, undefined, options);
  }

  /** `POST /order/confirm` — turn a quote_id into a manufactured order. */
  async confirmOrder(
    body: ConfirmOrderBody,
    options: RequestOptions = {}
  ): Promise<OrderConfirmationResponse> {
    return this.request<OrderConfirmationResponse>("POST", "/order/confirm", {}, body, options);
  }

  /** `POST /order/create` — quote an order and receive a quote_id. */
  async createOrder(body: CreateOrderBody, options: RequestOptions = {}): Promise<OrderQuoteResponse> {
    return this.request<OrderQuoteResponse>("POST", "/order/create", {}, body, options);
  }

  /** `POST /order/shipping` — shipping rates for a set of prints and address. */
  async getShippingOptions(
    body: ShippingOptionsBody,
    options: RequestOptions = {}
  ): Promise<ShippingOptionsResponse> {
    return this.request<ShippingOptionsResponse>("POST", "/order/shipping", {}, body, options);
  }

  /** `GET /order/{order_id}` — fetch a single order by its reference. */
  async getOrder(orderId: string, options: RequestOptions = {}): Promise<Order> {
    return this.request<Order>(
      "GET",
      fillPath("/order/{order_id}", { order_id: orderId }),
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (this.apiKey !== undefined) {
          headers.set("api_key", sanitizeHeaderValue(this.apiKey));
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
