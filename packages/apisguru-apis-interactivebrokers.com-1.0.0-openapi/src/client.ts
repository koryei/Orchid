/**
 * Zero-dependency TypeScript SDK for the Interactive Brokers 3rd Party Web API
 * (`apisguru-apis-interactivebrokers.com-1.0.0-openapi`).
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
  { method: "GET", path: "/accounts", operationId: "get_accounts" },
  { method: "POST", path: "/accounts/{account}/order_impact", operationId: "post_accounts_order_impact" },
  { method: "GET", path: "/accounts/{account}/orders", operationId: "get_accounts_orders" },
  { method: "POST", path: "/accounts/{account}/orders", operationId: "post_accounts_orders" },
  { method: "DELETE", path: "/accounts/{account}/orders/{CustomerOrderId}", operationId: "delete_accounts_orders" },
  { method: "GET", path: "/accounts/{account}/orders/{CustomerOrderId}", operationId: "get_accounts_orders_customer" },
  { method: "PUT", path: "/accounts/{account}/orders/{CustomerOrderId}", operationId: "put_accounts_orders_customer" },
  { method: "GET", path: "/accounts/{account}/positions", operationId: "get_accounts_positions" },
  { method: "GET", path: "/accounts/{account}/summary", operationId: "get_accounts_summary" },
  { method: "GET", path: "/accounts/{account}/trades", operationId: "get_accounts_trades" },
  { method: "GET", path: "/marketdata/exchange_components", operationId: "get_marketdata_exchange_components" },
  { method: "GET", path: "/marketdata/snapshot", operationId: "get_marketdata_snapshot" },
  { method: "POST", path: "/oauth/access_token", operationId: "post_oauth_access_token" },
  { method: "POST", path: "/oauth/live_session_token", operationId: "post_oauth_live_session_token" },
  { method: "POST", path: "/oauth/request_token", operationId: "post_oauth_request_token" },
  { method: "GET", path: "/secdef", operationId: "get_secdef" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Order side: `1` = buy, `2` = sell. */
export type OrderSide = 1 | 2;

/** Order type: 1 = Market, 2 = Limit, 3 = Stop, 4 = StopLimit. */
export type OrderType = 1 | 2 | 3 | 4;

/** Time in force: 0 = Day, 1 = GTC, 2 = Open, 3 = IOC, 7 = Close. */
export type TimeInForce = 0 | 1 | 2 | 3 | 7;

/** Order status code as documented by the OpenAPI schema. */
export type OrderStatus = "-1" | "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "A" | "B" | "C" | "D" | "E";

/** An order state object returned by the order endpoints. */
export interface OrderState {
  readonly ContractId?: number;
  readonly CustomerOrderId?: number;
  readonly FilledQuantity?: number;
  readonly ListingExchange?: string;
  readonly OrderType?: OrderType;
  readonly OutsideRTH?: string;
  readonly Price?: number;
  readonly RemainingQuantity?: number;
  readonly Side?: string;
  readonly Status?: OrderStatus;
  readonly Ticker?: string;
  readonly TimeInForce?: TimeInForce;
  readonly TransactionTime?: string;
  readonly Warning?: string;
}

/** Body accepted when placing or modifying an order. */
export interface OrderRequest {
  readonly "Aux Price"?: number;
  readonly ContractId?: number;
  readonly Currency?: string;
  readonly CustomerOrderId?: string;
  readonly GermanHftAlgo?: boolean;
  readonly InstrumentType?: string;
  readonly ListingExchange?: string;
  readonly Mifid2Algo?: string;
  readonly Mifid2DecisionMaker?: string;
  readonly Mifid2ExecutionAlgo?: string;
  readonly Mifid2ExecutionTrader?: string;
  readonly "Order Type"?: OrderType;
  readonly OrderRestrictions?: number;
  readonly OrigCustomerOrderId?: string;
  readonly "Outside RTH"?: number;
  readonly Price?: number;
  readonly Quantity?: number;
  readonly Side?: OrderSide;
  readonly Ticker?: string;
  readonly "Time in Force"?: TimeInForce;
}

/** Body accepted by the order-impact endpoint. */
export interface OrderImpactRequest extends OrderRequest {
  readonly CustomerOrderId?: string;
}

/** Margin impact information returned by `POST /accounts/{account}/order_impact`. */
export interface OrderImpact {
  readonly Commission?: number;
  readonly CommissionsCurrency?: string;
  readonly EquityWithLoan?: number;
  readonly InitMargin?: number;
  readonly InitMarginBefore?: number;
  readonly MaintMargin?: number;
  readonly MaintMarginBefore?: number;
  readonly MarginCurrency?: string;
  readonly MaxCommissions?: number;
  readonly MinCommissions?: number;
}

/** Result row returned by order cancellation/modification. */
export interface OrderActionResult {
  readonly CustomerOrderId?: string;
  readonly OrderQty?: number;
  readonly OrderType?: OrderType;
  readonly Price?: string;
  readonly Side?: OrderSide;
  readonly Status?: OrderStatus;
  readonly Symbol?: number;
  readonly Warning?: string;
}

/** Trade row returned by `GET /accounts/{account}/trades`. */
export interface Trade {
  readonly AvgPrice?: number;
  readonly Commission?: number;
  readonly CommissionCurrency?: string;
  readonly ContractId?: number;
  readonly Currency?: string;
  readonly CustomerOrderId?: number;
  readonly ExecId?: string;
  readonly ExecutionTime?: string;
  readonly FilledQuantity?: number;
  readonly LastMarket?: string;
  readonly ListingExchange?: string;
  readonly OrderId?: string;
  readonly OrderType?: OrderType;
  readonly Quantity?: number;
  readonly RemainingQuantity?: number;
  readonly Side?: string;
  readonly Ticker?: string;
  readonly TradePrice?: number;
  readonly TradeSize?: number;
}

/** Position row returned by `GET /accounts/{account}/positions`. */
export interface Position {
  readonly AverageCost?: number;
  readonly ContractId?: number;
  readonly Position?: number;
}

/** Contract selector shared by `GET /secdef` and `GET /marketdata/snapshot`. */
export interface ContractSelector {
  readonly conid?: number;
  readonly currency?: string;
  readonly exchange?: string;
  readonly symbol?: string;
  readonly type?: string;
}

/** Security definition row returned by `GET /secdef`. */
export interface SecurityDefinition {
  readonly CompanyName?: string;
  readonly ContractId?: number;
  readonly Currency?: string;
  readonly Exchange?: string;
  readonly SecurityType?: string;
  readonly Ticker?: string;
}

/** Bit-to-exchange mapping row returned by `GET /marketdata/exchange_components`. */
export interface ExchangeComponent {
  readonly Complete?: boolean;
  readonly ConId?: number;
  readonly mapping?: readonly { readonly bit?: number; readonly code?: string; readonly exchange?: string }[];
}

/** Quote leg (bid/offer/trade) of a market data snapshot. */
export interface SnapshotLeg {
  readonly market?: number;
  readonly price?: number;
  readonly size?: number;
  readonly time?: number;
}

/** Snapshot row returned by `GET /marketdata/snapshot`. */
export interface MarketSnapshot {
  readonly Bid?: SnapshotLeg;
  readonly Closing?: { readonly price?: number };
  readonly Complete?: boolean;
  readonly Conid?: string;
  readonly Offer?: SnapshotLeg;
  readonly Temporality?: 0 | 1;
  readonly Trade?: SnapshotLeg;
}

/** OAuth 1.0a parameters shared by the token endpoints. */
export interface OAuthParams {
  readonly oauth_consumer_key?: string;
  readonly oauth_nonce?: string;
  readonly oauth_signature?: string;
  readonly oauth_signature_method?: string;
  readonly oauth_timestamp?: string;
  readonly oauth_token?: string;
}

/** Body for `POST /oauth/request_token`. */
export interface RequestTokenParams extends OAuthParams {
  readonly oauth_callback?: string;
}

/** Body for `POST /oauth/access_token`. */
export interface AccessTokenParams extends OAuthParams {
  readonly oauth_verifier?: string;
}

/** Body for `POST /oauth/live_session_token`. */
export interface LiveSessionTokenParams extends OAuthParams {
  readonly diffie_hellman_challenge?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request (e.g. the `portal` session cookie). */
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

const DEFAULT_BASE_URL = "https://www.interactivebrokers.com/tradingapi/v1";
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

function encodePathSegment(segment: string): string {
  if (segment.length === 0 || segment.includes("/") || segment === "." || segment === "..") {
    throw new Error(`Unsafe path segment: ${segment}`);
  }
  return encodeURIComponent(segment);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathSegment(value);
  });
}

/**
 * Typed client for the Interactive Brokers 3rd Party Web API.
 *
 * @example
 * const client = new OrchidClient({ headers: { cookie: "portal=..." } });
 * const accounts = await client.getAccounts("DU1234567");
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /accounts` — brokerage accounts associated with the session. */
  async getAccounts(account: string, options: RequestOptions = {}): Promise<{ accounts?: string[] }> {
    return this.request<{ accounts?: string[] }>("GET", "/accounts", { account }, undefined, options);
  }

  /** `POST /accounts/{account}/order_impact` — margin impact info for a prospective order. */
  async getOrderImpact(
    account: string,
    body: OrderImpactRequest,
    options: RequestOptions = {}
  ): Promise<OrderImpact> {
    return this.request<OrderImpact>(
      "POST",
      "/accounts/{account}/order_impact",
      {},
      body,
      options,
      { account }
    );
  }

  /** `GET /accounts/{account}/orders` — open orders for an account. */
  async getOrders(account: string, options: RequestOptions = {}): Promise<OrderState[]> {
    return this.request<OrderState[]>("GET", "/accounts/{account}/orders", {}, undefined, options, { account });
  }

  /** `POST /accounts/{account}/orders` — place an order. */
  async placeOrder(account: string, body: OrderRequest, options: RequestOptions = {}): Promise<OrderState[]> {
    return this.request<OrderState[]>("POST", "/accounts/{account}/orders", {}, body, options, { account });
  }

  /** `GET /accounts/{account}/orders/{CustomerOrderId}` — specific order info. */
  async getOrder(
    account: string,
    customerOrderId: string,
    options: RequestOptions = {}
  ): Promise<OrderState[]> {
    return this.request<OrderState[]>(
      "GET",
      "/accounts/{account}/orders/{CustomerOrderId}",
      {},
      undefined,
      options,
      { account, CustomerOrderId: customerOrderId }
    );
  }

  /** `PUT /accounts/{account}/orders/{CustomerOrderId}` — modify an order. */
  async modifyOrder(
    account: string,
    customerOrderId: string,
    body: OrderRequest,
    options: RequestOptions = {}
  ): Promise<OrderActionResult[]> {
    return this.request<OrderActionResult[]>(
      "PUT",
      "/accounts/{account}/orders/{CustomerOrderId}",
      {},
      body,
      options,
      { account, CustomerOrderId: customerOrderId }
    );
  }

  /** `DELETE /accounts/{account}/orders/{CustomerOrderId}` — cancel an order. */
  async cancelOrder(
    account: string,
    customerOrderId: string,
    options: RequestOptions = {}
  ): Promise<OrderActionResult[]> {
    return this.request<OrderActionResult[]>(
      "DELETE",
      "/accounts/{account}/orders/{CustomerOrderId}",
      {},
      undefined,
      options,
      { account, CustomerOrderId: customerOrderId }
    );
  }

  /** `GET /accounts/{account}/positions` — positions for an account. */
  async getPositions(account: string, options: RequestOptions = {}): Promise<Position[]> {
    return this.request<Position[]>("GET", "/accounts/{account}/positions", {}, undefined, options, { account });
  }

  /** `GET /accounts/{account}/summary` — account and margin balances. */
  async getSummary(account: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/accounts/{account}/summary", {}, undefined, options, { account });
  }

  /** `GET /accounts/{account}/trades` — trades since an optional UTC start time. */
  async getTrades(account: string, since?: string, options: RequestOptions = {}): Promise<Trade[]> {
    return this.request<Trade[]>(
      "GET",
      "/accounts/{account}/trades",
      {},
      since === undefined ? undefined : since,
      options,
      { account }
    );
  }

  /** `GET /marketdata/exchange_components` — bit mapping for snapshot market values. */
  async getExchangeComponents(options: RequestOptions = {}): Promise<ExchangeComponent[]> {
    return this.request<ExchangeComponent[]>("GET", "/marketdata/exchange_components", {}, undefined, options);
  }

  /** `GET /marketdata/snapshot` — market data snapshot for one or more contracts. */
  async getMarketSnapshot(
    contracts: readonly ContractSelector[],
    options: RequestOptions = {}
  ): Promise<MarketSnapshot[]> {
    return this.request<MarketSnapshot[]>("GET", "/marketdata/snapshot", {}, contracts, options);
  }

  /** `GET /secdef` — security definition for a contract selector. */
  async getSecurityDefinition(
    selector: ContractSelector,
    options: RequestOptions = {}
  ): Promise<SecurityDefinition[]> {
    return this.request<SecurityDefinition[]>("GET", "/secdef", {}, selector, options);
  }

  /** `POST /oauth/request_token` — obtain an OAuth request token. */
  async requestToken(body: RequestTokenParams, options: RequestOptions = {}): Promise<{ oauth_token?: string }> {
    return this.request<{ oauth_token?: string }>("POST", "/oauth/request_token", {}, body, options);
  }

  /** `POST /oauth/access_token` — exchange a verified request token for an access token. */
  async accessToken(
    body: AccessTokenParams,
    options: RequestOptions = {}
  ): Promise<{ oauth_token?: string; oauth_token_secret?: string }> {
    return this.request<{ oauth_token?: string; oauth_token_secret?: string }>(
      "POST",
      "/oauth/access_token",
      {},
      body,
      options
    );
  }

  /** `POST /oauth/live_session_token` — obtain the IB live session token. */
  async liveSessionToken(
    body: LiveSessionTokenParams,
    options: RequestOptions = {}
  ): Promise<{ diffie_hellman_response?: string; live_session_token_signature?: string }> {
    return this.request<{ diffie_hellman_response?: string; live_session_token_signature?: string }>(
      "POST",
      "/oauth/live_session_token",
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    pathParams: Readonly<Record<string, string>> = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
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
