/**
 * Zero-dependency TypeScript SDK for the Azure Reservation API
 * (`apisguru-apis-azure.com-reservations-2019-04-01-swagger`).
 *
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortSignal`. Every
 * operation is one row of a compact route table, the typed methods are
 * generated from it, and the type surface is erased at build time, which
 * keeps the runtime tiny without losing OpenAPI parity.
 */
import type {
  AppliedReservations,
  AuthFetchOptions,
  AuthenticatedFetch,
  CalculatePriceResponse,
  Catalog,
  CatalogParams,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  MergeRequest,
  NoParams,
  OperationList,
  Patch,
  Properties,
  PurchaseRequest,
  QueryValue,
  RequestOptions,
  ReservationGetParams,
  ReservationIdParams,
  ReservationList,
  ReservationOrderGetParams,
  ReservationOrderIdParams,
  ReservationOrderList,
  ReservationOrderReservationsParams,
  ReservationOrderResponse,
  ReservationResponse,
  SplitRequest,
  SubscriptionParams,
} from "./types";

export type * from "./types";

/** `METHOD path operationId` rows, one per OpenAPI operation. */
export const ROUTES: readonly string[] = [
  "POST /providers/Microsoft.Capacity/calculatePrice ReservationOrder_Calculate",
  "GET /providers/Microsoft.Capacity/operations Operation_List",
  "GET /providers/Microsoft.Capacity/reservationOrders ReservationOrder_List",
  "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId} ReservationOrder_Get",
  "PUT /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId} ReservationOrder_Purchase",
  "POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/merge Reservation_Merge",
  "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations Reservation_List",
  "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId} Reservation_Get",
  "PATCH /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId} Reservation_Update",
  "POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/availableScopes Reservation_AvailableScopes",
  "GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/revisions Reservation_ListRevisions",
  "POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/split Reservation_Split",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations GetAppliedReservationList",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs GetCatalog",
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
});

/** Routes whose first argument is a request body. */
const WITH_BODY: readonly number[] = [0, 4, 5, 8, 9, 11];

/** `Reservation_AvailableScopes` -> `reservationAvailableScopes`. */
export function methodName(id: string): string {
  const name = id.replace(/_(.)/g, (_, char: string) => char.toUpperCase());
  return name.charAt(0).toLowerCase() + name.slice(1);
}

const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE: readonly number[] = [429, 502, 503, 504];
const PARAM_SLOT = /\{(\w+)\}/g;

/** Path and query parameters of one call. */
type ApiParams = Record<string, QueryValue> & { apiVersion?: string };

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

function header(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: ApiParams): string {
  return template.replace(PARAM_SLOT, (_slot, name: string) => segment(String(params[name] ?? ""), name));
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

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
 * Typed client for the Azure Reservation resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const orders = await client.reservationOrderList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /**
   * Resolve one route row, split its parameters into path slots and query
   * entries, and send the request.
   */
  dispatch(
    index: number,
    params: ApiParams,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS[index] as EndpointSpec;
    const query: Record<string, QueryValue> = { "api-version": params.apiVersion ?? this.apiVersion };
    for (const [key, value] of Object.entries(params)) {
      if (key !== "apiVersion" && !endpoint.path.includes(`{${key}}`)) {
        query[key === "expand" && index === 3 ? `$${key}` : key] = value;
      }
    }
    return this.request(endpoint.method, fillPath(endpoint.path, params), query, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const timeout = AbortSignal.timeout(this.timeoutMs);
      const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, header(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${header(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const after = parseRetryAfter(response.headers.get("Retry-After"));
    return after !== null && after > 0 ? Math.min(after, 2_000) : this.baseDelayMs * (attempt + 1);
  }
}

/** Typed operation methods, generated at load time from the route table. */
export interface OrchidClient {
  reservationOrderCalculate(
    body: PurchaseRequest,
    params?: NoParams,
    options?: RequestOptions
  ): Promise<CalculatePriceResponse>;
  operationList(params?: NoParams, options?: RequestOptions): Promise<OperationList>;
  reservationOrderList(params?: NoParams, options?: RequestOptions): Promise<ReservationOrderList>;
  reservationOrderGet(
    params: ReservationOrderGetParams,
    options?: RequestOptions
  ): Promise<ReservationOrderResponse>;
  reservationOrderPurchase(
    body: PurchaseRequest,
    params: ReservationOrderIdParams,
    options?: RequestOptions
  ): Promise<ReservationOrderResponse>;
  reservationMerge(
    body: MergeRequest,
    params: ReservationOrderIdParams,
    options?: RequestOptions
  ): Promise<readonly ReservationResponse[]>;
  reservationList(
    params: ReservationOrderReservationsParams,
    options?: RequestOptions
  ): Promise<ReservationList>;
  reservationGet(params: ReservationGetParams, options?: RequestOptions): Promise<ReservationResponse>;
  reservationUpdate(
    body: Patch,
    params: ReservationIdParams,
    options?: RequestOptions
  ): Promise<ReservationResponse>;
  reservationAvailableScopes(
    body: readonly string[],
    params: ReservationIdParams,
    options?: RequestOptions
  ): Promise<Properties>;
  reservationListRevisions(
    params: ReservationIdParams,
    options?: RequestOptions
  ): Promise<ReservationList>;
  reservationSplit(
    body: SplitRequest,
    params: ReservationOrderIdParams,
    options?: RequestOptions
  ): Promise<readonly ReservationResponse[]>;
  getAppliedReservationList(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<AppliedReservations>;
  getCatalog(params: CatalogParams, options?: RequestOptions): Promise<readonly Catalog[]>;
}

const PROTOTYPE = OrchidClient.prototype as unknown as Record<string, unknown>;

SDK_ENDPOINTS.forEach((endpoint, index) => {
  PROTOTYPE[methodName(endpoint.operationId)] = async function (
    this: OrchidClient,
    first: unknown,
    second: unknown,
    third: unknown
  ): Promise<unknown> {
    const withBody = WITH_BODY.includes(index);
    const params = ((withBody ? second : first) ?? {}) as ApiParams;
    const options = ((withBody ? third : second) ?? {}) as RequestOptions;
    return this.dispatch(index, params, withBody ? first : undefined, options);
  };
});

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/**
 * Wraps a fetch transport with single-flight OAuth token handling.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests that
 * all observe the same expired token triggers exactly one token request
 * instead of a refresh stampede.
 */
export function createAuthenticatedFetch(options: AuthFetchOptions): AuthenticatedFetch {
  const transport: FetchLike = options.fetch ?? globalThis.fetch;
  const maxAuthRetries = options.maxAuthRetries ?? 1;
  let cached: string | null = null;
  let pending: Promise<string> | null = null;
  let refreshes = 0;

  const refresh = (stale: string | null): Promise<string> => {
    if (stale !== null && cached !== null && cached !== stale) {
      return Promise.resolve(cached);
    }
    if (pending === null) {
      refreshes += 1;
      pending = Promise.resolve(options.tokenProvider())
        .then((token) => (cached = token))
        .finally(() => {
          pending = null;
        });
    }
    return pending;
  };

  const auth = (init: RequestInit | undefined, token: string): RequestInit => {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${header(token)}`);
    return { ...init, headers };
  };

  const fetchImpl: FetchLike = async (input, init) => {
    let token = await refresh(null);
    let response = await transport(input, auth(init, token));
    for (let tries = 0; response.status === 401 && tries < maxAuthRetries; tries += 1) {
      token = await refresh(token);
      response = await transport(input, auth(init, token));
    }
    return response;
  };

  return Object.assign(fetchImpl, {
    refreshes: (): number => refreshes,
    invalidate: (): void => {
      cached = null;
    },
  });
}

/** Exponential backoff delay in milliseconds for one retry attempt. */
export function backoffDelay(attempt: number, baseDelayMs = 50, maxDelayMs = 2_000): number {
  return Math.min(baseDelayMs * 2 ** Math.max(0, attempt - 1), maxDelayMs);
}

/**
 * Parse a `Retry-After` header (delta seconds or HTTP date) into milliseconds.
 * Returns `null` when the header is absent or unparseable.
 */
export function parseRetryAfter(value: string | null, now = Date.now()): number | null {
  const text = (value ?? "").trim();
  if (text === "") {
    return null;
  }
  const seconds = Number(text);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }
  const date = Date.parse(text);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}
