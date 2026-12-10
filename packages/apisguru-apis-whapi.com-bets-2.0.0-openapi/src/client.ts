/**
 * Zero-dependency TypeScript SDK for the William Hill Bets API
 * (`apisguru-apis-whapi.com-bets-2.0.0-openapi`).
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
  { method: "POST", path: "/bet/complex", operationId: "placeComplexBet" },
  { method: "POST", path: "/bet/single", operationId: "placeSingleBet" },
  { method: "POST", path: "/betslips", operationId: "validateBetslip" },
  { method: "GET", path: "/freebets", operationId: "getFreeBets" },
  { method: "GET", path: "/history", operationId: "getBetHistory" },
  { method: "PUT", path: "/{betId}/cashin", operationId: "cashin" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A part of a bet leg (selection, price and stake metadata). */
export interface BetPart {
  selectionId: number;
  priceType: number;
  priceNum: number;
  priceDen: number;
  includeInMultiple: boolean;
}

/** A leg of a bet. */
export interface BetLeg {
  type: string;
  parts: BetPart[];
  sort?: string;
}

/** A bet inside a complex bet request. */
export interface Bet {
  number: number;
  typeCode: string;
  stake: number;
  legs: BetLeg[];
  delayedBetId?: string;
  freeBetId?: string;
}

/** Request body for `POST /bet/complex`. */
export interface ComplexBetRequestBody {
  bets?: Bet[];
}

/** Request body for `POST /bet/single`. */
export interface SingleBetRequestBody {
  type: string;
  stake: number;
  selectionId: string;
  priceType: string;
  delayedBetId?: string;
  freeBetId?: string;
  priceDen?: number;
  priceNum?: number;
}

/** Request body for `POST /betslips`. */
export interface BetSlipRequest {
  legs?: BetLeg[];
}

/** A placed bet returned by the bet placement endpoints. */
export interface BetPlaced {
  receipt: string;
  id?: string;
  numLines?: number;
  number?: number;
  placedDateTime?: string;
  totalStake?: number;
}

/** A delayed bet returned when in-play delay applies. */
export interface BetDelayed {
  id: string;
  delayedBetId: string;
  delayPeriodSeconds: number;
  number?: number;
}

/** A free bet available to the customer. */
export interface FreeBetDetail {
  id: number;
  offerName: string;
  value: number;
  awardDateTime?: string;
  displayText?: string;
  expiryDateTime?: string;
  offerDesc?: string;
  offerId?: number;
  startDateTime?: string;
}

/** A part of a historical bet leg. */
export interface PlacedBetPart {
  number: number;
  description: string;
  eventId: string;
  eventDescription: string;
  priceDen: number;
  priceNum: number;
  priceType: string;
  result: string;
  startDateTime: string;
  eachWayDen?: number;
  eachWayNum?: number;
  eachWayPlaces?: number;
  eventMarketDescription?: string;
  eventTypeDescription?: string;
  handicap?: number;
  priceFormatted?: PriceFormatted;
  rule4Deductions?: number;
  selectionId?: string;
}

/** Formatted price helpers. */
export interface PriceFormatted {
  american?: string;
  decimal?: number;
  fractional?: string;
}

/** A leg of a historical bet. */
export interface PlacedBetLeg {
  type: string;
  number: number;
  parts: PlacedBetPart[];
  sort?: string;
}

/** A bet from the customer history. */
export interface PlacedBet {
  id: string;
  typeCode: string;
  typeName: string;
  transDateTime: string;
  settled: boolean;
  stake: number;
  status: string;
  winnings: number;
  estimatedReturns: number;
  cashinValue?: number;
  freeBetValue?: number;
  legs?: PlacedBetLeg[];
  numLines?: number;
  numSelections?: number;
  receipt?: string;
  stakePerLine?: number;
}

/** Response of `GET /history`. */
export interface BetHistoryResponse {
  bets?: PlacedBet[];
}

/** Response of `POST /betslips`. */
export interface BetSlipResponse {
  betslip?: unknown[];
}

/** Response of `PUT /{betId}/cashin`. */
export interface CashInResponse {
  success: boolean;
}

/** One entry of the API error envelope. */
export interface ApiErrorEntry {
  code?: string;
  field?: string;
  message?: string;
  solution?: Record<string, string | undefined>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Application key sent as the `apiKey` header. */
  apiKey?: string;
  /** Application secret sent as the `apiSecret` header. */
  apiSecret?: string;
  /** Session ticket sent as the `apiTicket` header. */
  apiTicket?: string;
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

/** Field selection shared by the read endpoints. */
export interface FieldSelection {
  fields?: string | readonly string[];
  include?: string | readonly string[];
  exclude?: string | readonly string[];
}

/** Parameters of `GET /history`. */
export interface BetHistoryParams extends FieldSelection {
  dateFrom: string;
  dateTo: string;
  page?: number;
  pageSize?: number;
  sort?: string;
  settled?: boolean;
}

/** Parameters of `PUT /{betId}/cashin`. */
export interface CashinParams {
  betId: string;
  cashInValue: number;
  cashinBetDelayId: string;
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

const DEFAULT_BASE_URL = "https://sandbox.whapi.com/v2/bets";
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

function csv(value: string | readonly string[] | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  return value.join(",");
}

/**
 * Typed client for the William Hill Bets API.
 *
 * @example
 * const client = new OrchidClient({ apiKey, apiSecret, apiTicket });
 * const history = await client.getBetHistory({ dateFrom, dateTo });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiSecret: string | undefined;
  private readonly apiTicket: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
    this.apiTicket = options.apiTicket;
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

  /** `POST /bet/complex` — places a multiple or a complex bet. */
  async placeComplexBet(
    body: ComplexBetRequestBody,
    selection: FieldSelection = {},
    options: RequestOptions = {}
  ): Promise<BetPlaced[]> {
    return this.request<BetPlaced[]>("POST", "/bet/complex", this.selectionQuery(selection), body, options);
  }

  /** `POST /bet/single` — places a single bet (may return a bet delay). */
  async placeSingleBet(
    body: SingleBetRequestBody,
    selection: FieldSelection = {},
    options: RequestOptions = {}
  ): Promise<BetPlaced[]> {
    return this.request<BetPlaced[]>("POST", "/bet/single", this.selectionQuery(selection), body, options);
  }

  /** `POST /betslips` — organises a bet slip by betting opportunity. */
  async validateBetslip(
    body: BetSlipRequest,
    expanded?: string,
    options: RequestOptions = {}
  ): Promise<BetSlipResponse> {
    return this.request<BetSlipResponse>("POST", "/betslips", { expanded }, body, options);
  }

  /** `GET /freebets` — retrieves the free bets available for a customer. */
  async getFreeBets(selection: FieldSelection = {}, options: RequestOptions = {}): Promise<FreeBetDetail[]> {
    return this.request<FreeBetDetail[]>("GET", "/freebets", this.selectionQuery(selection), undefined, options);
  }

  /** `GET /history` — retrieves the customer bet history. */
  async getBetHistory(params: BetHistoryParams, options: RequestOptions = {}): Promise<BetHistoryResponse> {
    const query: Record<string, QueryValue> = {
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      fields: csv(params.fields),
      include: csv(params.include),
      exclude: csv(params.exclude),
      page: params.page,
      pageSize: params.pageSize,
      sort: params.sort,
      settled: params.settled,
    };
    return this.request<BetHistoryResponse>("GET", "/history", query, undefined, options);
  }

  /** `PUT /{betId}/cashin` — cashes in a bet on behalf of the customer. */
  async cashin(params: CashinParams, options: RequestOptions = {}): Promise<CashInResponse> {
    const betId = encodeURIComponent(params.betId);
    if (betId.length === 0 || /[/\\]/.test(params.betId)) {
      throw new Error("Invalid betId");
    }
    return this.request<CashInResponse>(
      "PUT",
      `/${betId}/cashin`,
      { cashInValue: params.cashInValue, cashinBetDelayId: params.cashinBetDelayId },
      undefined,
      options
    );
  }

  private selectionQuery(selection: FieldSelection): Record<string, QueryValue> {
    return {
      fields: csv(selection.fields),
      include: csv(selection.include),
      exclude: csv(selection.exclude),
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        if (this.apiKey !== undefined) {
          headers.set("apiKey", sanitizeHeaderValue(this.apiKey));
        }
        if (this.apiSecret !== undefined) {
          headers.set("apiSecret", sanitizeHeaderValue(this.apiSecret));
        }
        if (this.apiTicket !== undefined) {
          headers.set("apiTicket", sanitizeHeaderValue(this.apiTicket));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
