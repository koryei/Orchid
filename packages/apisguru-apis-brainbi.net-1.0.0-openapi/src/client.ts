/**
 * Zero-dependency TypeScript SDK for the brainbi analytics API
 * (`apisguru-apis-brainbi.net-1.0.0-openapi`).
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
  { method: "GET", path: "/api/analyze/pricing", operationId: "[beta]ScrapeProductCopy" },
  { method: "GET", path: "/api/customers", operationId: "customers" },
  { method: "POST", path: "/api/login", operationId: "loginAndGetBearerToken" },
  { method: "POST", path: "/api/logout", operationId: "logout" },
  { method: "GET", path: "/api/orders", operationId: "orders" },
  { method: "DELETE", path: "/api/orders/1137", operationId: "orders1" },
  { method: "GET", path: "/api/products", operationId: "products" },
  { method: "DELETE", path: "/api/products/1137", operationId: "products1" },
  { method: "POST", path: "/api/register", operationId: "register" },
  {
    method: "POST",
    path: "/api/register_woocommerce",
    operationId: "registerAndCreateStoreConnectionForWooCommerce",
  },
  { method: "GET", path: "/api/rule", operationId: "rules" },
  { method: "GET", path: "/api/rule/ruleData/1", operationId: "ruleData" },
  { method: "GET", path: "/api/rule/ruleData/1/latest", operationId: "ruleDataLatest" },
  { method: "GET", path: "/api/seo/ranking/latest", operationId: "seoLatestRankings" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object returned by the brainbi API. */
export type JsonRecord = Record<string, unknown>;

/** Query filters accepted by the list resources. */
export type ListQuery = Record<string, QueryValue>;

/** Credentials used by `POST /api/login`. */
export interface LoginParams {
  readonly email: string;
  readonly password: string;
}

/** Payload accepted by `POST /api/register`. */
export interface RegisterParams {
  readonly first_name: string;
  readonly last_name: string;
  readonly company_name: string;
  readonly shop_url: string;
  readonly email: string;
  readonly store_name: string;
  readonly store_url: string;
  readonly password: string;
  readonly fromuser?: string;
}

/** Payload accepted by `POST /api/register_woocommerce`. */
export interface WooCommerceRegisterParams extends RegisterParams {
  readonly api_url: string;
  readonly consumer_key: string;
  readonly consumer_secret: string;
}

/** Result of `POST /api/login`, with the bearer token when the API returns one. */
export interface LoginResult {
  readonly token: string | undefined;
  readonly payload: JsonRecord;
}

/** Constructor options for {@link BrainbiClient}. */
export interface ClientOptions {
  /** API root, defaults to the brainbi API host. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

const DEFAULT_BASE_URL = "https://api.brainbi.net";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const TOKEN_KEYS: readonly string[] = ["token", "bearer_token", "access_token", "accessToken", "jwt"];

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

function extractToken(payload: unknown): string | undefined {
  if (payload !== null && typeof payload === "object" && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>;
    for (const key of TOKEN_KEYS) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) {
        return value;
      }
    }
  }
  return undefined;
}

function toJsonRecord(payload: unknown): JsonRecord {
  if (payload !== null && typeof payload === "object" && !Array.isArray(payload)) {
    return payload as JsonRecord;
  }
  return payload === undefined ? {} : { data: payload };
}

/**
 * Typed client for the brainbi analytics API.
 *
 * @example
 * const client = new BrainbiClient();
 * const session = await client.login({ email, password });
 * const products = await client.listProducts();
 * await client.logout(email);
 */
export class BrainbiClient {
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

  /** Current bearer token, if one was provided or obtained through login. */
  getToken(): string | undefined {
    return this.token;
  }

  /** Replace (or clear) the bearer token used by every request. */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: ListQuery): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (key.length > 0 && value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api/analyze/pricing` — [BETA] scrape product copy for a shop URL. */
  async scrapeProductCopy(url: string, options: RequestOptions = {}): Promise<JsonRecord> {
    if (!/^https?:\/\//i.test(url)) {
      throw new Error(`Invalid product URL: ${url}`);
    }
    return toJsonRecord(await this.request("GET", "/api/analyze/pricing", { url }, undefined, options));
  }

  /** `GET /api/customers` — list every customer of the account. */
  async listCustomers(query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return toJsonRecord(await this.request("GET", "/api/customers", query, undefined, options));
  }

  /** `POST /api/login` — exchange email and password for a bearer token. */
  async login(params: LoginParams, options: RequestOptions = {}): Promise<LoginResult> {
    if (params.email.length === 0 || params.password.length === 0) {
      throw new Error("Login requires an email and a password");
    }
    const payload = await this.request(
      "POST",
      "/api/login",
      { email: params.email, password: params.password },
      undefined,
      options
    );
    const token = extractToken(payload);
    if (token !== undefined) {
      this.token = token;
    }
    return { token, payload: toJsonRecord(payload) };
  }

  /** `POST /api/logout` — invalidate the token of the account and drop it locally. */
  async logout(email: string, options: RequestOptions = {}): Promise<JsonRecord> {
    const payload = await this.request("POST", "/api/logout", { email }, undefined, options);
    this.token = undefined;
    return toJsonRecord(payload);
  }

  /** `GET /api/orders` — list every order of the account. */
  async listOrders(query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return toJsonRecord(await this.request("GET", "/api/orders", query, undefined, options));
  }

  /** `DELETE /api/orders/1137` — delete the sample order resource. */
  async deleteOrder(options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", "/api/orders/1137", undefined, undefined, options);
  }

  /** `GET /api/products` — list every product of the account. */
  async listProducts(query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return toJsonRecord(await this.request("GET", "/api/products", query, undefined, options));
  }

  /** `DELETE /api/products/1137` — delete the sample product resource. */
  async deleteProduct(options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", "/api/products/1137", undefined, undefined, options);
  }

  /** `POST /api/register` — create an account and get a bearer token. */
  async register(params: RegisterParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return toJsonRecord(
      await this.request("POST", "/api/register", this.registerQuery(params), undefined, options)
    );
  }

  /** `POST /api/register_woocommerce` — register and connect a WooCommerce store. */
  async registerWooCommerce(
    params: WooCommerceRegisterParams,
    options: RequestOptions = {}
  ): Promise<JsonRecord> {
    const query: ListQuery = {
      ...this.registerQuery(params),
      api_url: params.api_url,
      consumer_key: params.consumer_key,
      consumer_secret: params.consumer_secret,
    };
    return toJsonRecord(
      await this.request("POST", "/api/register_woocommerce", query, undefined, options)
    );
  }

  /** `GET /api/rule` — list the pricing rules of the account. */
  async listRules(query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return toJsonRecord(await this.request("GET", "/api/rule", query, undefined, options));
  }

  /** `GET /api/rule/ruleData/1` — list the stored data points of a pricing rule. */
  async ruleData(query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return toJsonRecord(await this.request("GET", "/api/rule/ruleData/1", query, undefined, options));
  }

  /** `GET /api/rule/ruleData/1/latest` — read only the latest data point of a rule. */
  async ruleDataLatest(query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return toJsonRecord(
      await this.request("GET", "/api/rule/ruleData/1/latest", query, undefined, options)
    );
  }

  /** `GET /api/seo/ranking/latest` — list the latest SEO rankings. */
  async seoLatestRankings(query: ListQuery = {}, options: RequestOptions = {}): Promise<JsonRecord> {
    return toJsonRecord(
      await this.request("GET", "/api/seo/ranking/latest", query, undefined, options)
    );
  }

  private registerQuery(params: RegisterParams): ListQuery {
    return {
      first_name: params.first_name,
      last_name: params.last_name,
      company_name: params.company_name,
      shop_url: params.shop_url,
      email: params.email,
      store_name: params.store_name,
      store_url: params.store_url,
      password: params.password,
      fromuser: params.fromuser ?? "1",
    };
  }

  private async request(
    method: string,
    path: string,
    query: ListQuery | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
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
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = this.parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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

  private parseBody(text: string, ok: boolean): unknown {
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        return text;
      }
      throw new ApiError("Malformed JSON error response", 0, text);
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

/** Convenience factory mirroring `new BrainbiClient(options)`. */
export function createClient(options: ClientOptions = {}): BrainbiClient {
  return new BrainbiClient(options);
}
