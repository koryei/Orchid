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

const P = "/providers/Microsoft.Capacity";
const S = "/subscriptions/{subscriptionId}";
const O = `${P}/reservationOrders/{reservationOrderId}`;
const R = `${O}/reservations/{reservationId}`;

/** One OpenAPI operation as `[method, path, operationId]`. */
const ROWS: readonly (readonly [string, string, string])[] = [
  ["POST", `${P}/calculatePrice`, "ReservationOrder_Calculate"],
  ["GET", `${P}/operations`, "Operation_List"],
  ["GET", `${P}/reservationOrders`, "ReservationOrder_List"],
  ["GET", O, "ReservationOrder_Get"],
  ["PUT", O, "ReservationOrder_Purchase"],
  ["POST", `${O}/merge`, "Reservation_Merge"],
  ["GET", `${O}/reservations`, "Reservation_List"],
  ["GET", R, "Reservation_Get"],
  ["PATCH", R, "Reservation_Update"],
  ["POST", `${R}/availableScopes`, "Reservation_AvailableScopes"],
  ["GET", `${R}/revisions`, "Reservation_ListRevisions"],
  ["POST", `${O}/split`, "Reservation_Split"],
  ["GET", `${S}${P}/appliedReservations`, "GetAppliedReservationList"],
  ["GET", `${S}${P}/catalogs`, "GetCatalog"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** `Reservation_AvailableScopes` -> `reservationAvailableScopes`. */
export function methodName(id: string): string {
  const name = id.replace(/_(.)/g, (_, char: string) => char.toUpperCase());
  return name.charAt(0).toLowerCase() + name.slice(1);
}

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

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function parseBody(text: string, ok: boolean): unknown {
  if (!text) {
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

const SLOT = /\{(\w+)\}/g;
const RETRYABLE = [429, 502, 503, 504];

/**
 * Typed client for the Azure Reservation resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const orders = await client.reservationOrderList();
 */
export class OrchidClient {
  declare readonly baseUrl: string;
  declare private readonly config: ClientOptions;

  constructor(options: ClientOptions = {}) {
    this.config = options;
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (!/^https?:$/.test(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key in query) {
      const value = query[key];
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
  dispatch(index: number, params: ApiParams, body: unknown, options: RequestOptions = {}): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS[index]!;
    const query: Record<string, QueryValue> = {
      "api-version": params.apiVersion ?? this.config.apiVersion ?? "2019-04-01",
    };
    const path = endpoint.path.replace(SLOT, (_slot, name: string) => {
      const value = String(params[name] ?? "");
      if (!value) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    for (const key in params) {
      const value = params[key];
      if (key !== "apiVersion" && !endpoint.path.includes(`{${key}}`)) {
        query[key === "expand" && index === 3 ? `$${key}` : key] = value;
      }
    }
    return this.request(endpoint.method, path, query, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const {
      timeoutMs = 15_000,
      maxRetries = 2,
      baseDelayMs = 50,
      accessToken,
      headers: extra,
      fetch: transport = globalThis.fetch,
    } = this.config;

    for (let attempt = 0; ; attempt += 1) {
      const timeout = AbortSignal.timeout(timeoutMs);
      const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
      try {
        const headers = new Headers();
        for (const key in extra) {
          headers.set(key, header(extra[key]!));
        }
        headers.set("Accept", "application/json");
        if (accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${header(accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await transport(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < maxRetries) {
          const after = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(after !== null && after > 0 ? Math.min(after, 2_000) : baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      }
    }
  }
}

/** Typed operation methods, generated at load time from the route table. */
export interface OrchidClient {
  reservationOrderCalculate(body: PurchaseRequest, params?: NoParams, options?: RequestOptions): Promise<CalculatePriceResponse>;
  operationList(params?: NoParams, options?: RequestOptions): Promise<OperationList>;
  reservationOrderList(params?: NoParams, options?: RequestOptions): Promise<ReservationOrderList>;
  reservationOrderGet(params: ReservationOrderGetParams, options?: RequestOptions): Promise<ReservationOrderResponse>;
  reservationOrderPurchase(body: PurchaseRequest, params: ReservationOrderIdParams, options?: RequestOptions): Promise<ReservationOrderResponse>;
  reservationMerge(body: MergeRequest, params: ReservationOrderIdParams, options?: RequestOptions): Promise<readonly ReservationResponse[]>;
  reservationList(params: ReservationOrderReservationsParams, options?: RequestOptions): Promise<ReservationList>;
  reservationGet(params: ReservationGetParams, options?: RequestOptions): Promise<ReservationResponse>;
  reservationUpdate(body: Patch, params: ReservationIdParams, options?: RequestOptions): Promise<ReservationResponse>;
  reservationAvailableScopes(body: readonly string[], params: ReservationIdParams, options?: RequestOptions): Promise<Properties>;
  reservationListRevisions(params: ReservationIdParams, options?: RequestOptions): Promise<ReservationList>;
  reservationSplit(body: SplitRequest, params: ReservationOrderIdParams, options?: RequestOptions): Promise<readonly ReservationResponse[]>;
  getAppliedReservationList(params: SubscriptionParams, options?: RequestOptions): Promise<AppliedReservations>;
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
    const withBody = endpoint.method !== "GET";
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
  if (!text) {
    return null;
  }
  const seconds = Number(text);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1_000);
  }
  const date = Date.parse(text);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}
