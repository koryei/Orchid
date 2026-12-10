/**
 * Zero-dependency TypeScript SDK for the Mastercard Personalized Offers API
 * (`apisguru-apis-mastercard.com-personalizedloyaltyoffers-1.3-swagger`).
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
    method: "POST",
    path: "/activatestatementcreditoffer",
    operationId: "post_activatestatementcreditoffer",
  },
  { method: "GET", path: "/matchedoffers", operationId: "get_matchedoffers" },
  { method: "GET", path: "/offerdetails", operationId: "get_offerdetails" },
  { method: "GET", path: "/redeemedoffers", operationId: "get_redeemedoffers" },
  {
    method: "GET",
    path: "/statementcreditactivationdetail",
    operationId: "get_statementcreditactivationdetail",
  },
  { method: "POST", path: "/userfeedback", operationId: "post_userfeedback" },
  { method: "GET", path: "/usersavings", operationId: "get_usersavings" },
  { method: "GET", path: "/usertoken", operationId: "get_usertoken" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** JSON array payload. */
export interface JsonArray extends ReadonlyArray<JsonValue> {}

/** Any JSON payload returned by the API. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonArray;

/** Status block shared by most responses. */
export interface Status {
  readonly Code?: string;
  readonly Message?: string;
}

/** Activation record returned by statement credit activation endpoints. */
export interface ScActivation {
  readonly ActivationDate?: string;
  readonly ActivationId?: string;
  readonly CashBack?: string;
  readonly DaysRemaining?: string;
  readonly Headline?: string;
  readonly Merchant?: string;
  readonly MerchantLogo?: string;
  readonly OfferId?: string;
  readonly PointsEarned?: string;
  readonly RedemptionEndDate?: string;
  readonly RedemptionMode?: string;
  readonly RemainingSpend?: string;
  readonly ShortDescription?: string;
  readonly Status?: string;
  readonly TotalSpend?: string;
}

/** Merchant descriptor attached to matched or redeemed offers. */
export interface Merchant {
  readonly Category?: string;
  readonly MerchantDistance?: string | number;
  readonly Name?: string;
  readonly StoreLocatorUrl?: string;
  readonly WebsiteUrl?: string;
}

/** Matched offer summary returned by `GET /matchedoffers`. */
export interface MatchedOffer {
  readonly ActiveSc?: string;
  readonly CurrencyCode?: string;
  readonly Discount?: string;
  readonly DiscountType?: string;
  readonly EventEndDate?: string;
  readonly EventStartDate?: string;
  readonly Headline?: string;
  readonly Language?: string;
  readonly Merchant?: Merchant;
  readonly MerchantImageURL?: string;
  readonly OfferId?: string;
  readonly OfferSource?: string;
  readonly OfferType?: string;
  readonly Price?: string;
  readonly RedemptionMode?: string;
  readonly ShortDescription?: string;
}

/** Extended offer detail payload returned by `GET /offerdetails`. */
export interface OfferDetails {
  readonly CurrencyCode?: string;
  readonly EventEndDate?: string;
  readonly EventStartDate?: string;
  readonly Headline?: string;
  readonly Language?: string;
  readonly LongDescription?: string;
  readonly Merchant?: Merchant;
  readonly OfferId?: string;
  readonly OfferSource?: string;
  readonly OfferType?: string;
  readonly RedemptionMode?: string;
  readonly RedemptionType?: string;
  readonly ShortDescription?: string;
}

/** User session token payload returned by `GET /usertoken`. */
export interface UserToken {
  readonly Token?: string;
}

/** Parameters shared by every authenticated Personalized Offers call. */
export interface AuthParams {
  /** Financial Institution Identifier. */
  FId: string;
  /** Session identifier returned by the UserToken resource. */
  UserToken: string;
}

/** Parameters for `POST /activatestatementcreditoffer`. */
export interface ActivateStatementCreditOfferParams extends AuthParams {
  /** System-wide campaign identifier. */
  OfferId: string;
}

/** Parameters for `GET /matchedoffers`. */
export interface MatchedOffersParams extends AuthParams {
  Lang?: string;
  MerchantName?: string;
  Category?: string;
  OfferType?: string;
  PageNumber?: number;
  ItemsPerPage?: number;
}

/** Parameters for `GET /offerdetails`. */
export interface OfferDetailsParams extends AuthParams {
  OfferId: string;
}

/** Parameters for `GET /redeemedoffers`. */
export interface RedeemedOffersParams extends AuthParams {
  Lang?: string;
  PageNumber?: number;
  ItemsPerPage?: number;
}

/** Parameters for `GET /statementcreditactivationdetail`. */
export interface StatementCreditActivationDetailParams extends AuthParams {
  ActivationId: string;
}

/** Parameters for `POST /userfeedback`. */
export interface UserFeedbackParams extends AuthParams {
  OfferId: string;
  /** 0 = dislike offer, 1 = like offer. */
  Feedback: number;
}

/** Parameters for `GET /usersavings`. */
export type UserSavingsParams = AuthParams;

/** Parameters for `GET /usertoken`. */
export interface UserTokenParams {
  FId: string;
  /** AES 128-bit encrypted authorization blob. */
  AuthInfo: string;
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

const DEFAULT_BASE_URL = "https://api.mastercard.com/plo/v1";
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
 * Typed client for the Mastercard Personalized Offers API.
 *
 * @example
 * const client = new OrchidClient();
 * const token = await client.getUserToken({ FId: "999999", AuthInfo: blob });
 * const offers = await client.getMatchedOffers({ FId: "999999", UserToken: "..." });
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
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `POST /activatestatementcreditoffer` — make a statement credit offer redeemable. */
  activateStatementCreditOffer(
    params: ActivateStatementCreditOfferParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      "/activatestatementcreditoffer",
      { FId: params.FId, UserToken: params.UserToken, OfferId: params.OfferId },
      options
    );
  }

  /** `GET /matchedoffers` — offers available to the user matching the search criteria. */
  getMatchedOffers(params: MatchedOffersParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/matchedoffers",
      {
        FId: params.FId,
        UserToken: params.UserToken,
        Lang: params.Lang,
        MerchantName: params.MerchantName,
        Category: params.Category,
        OfferType: params.OfferType,
        PageNumber: params.PageNumber,
        ItemsPerPage: params.ItemsPerPage,
      },
      options
    );
  }

  /** `GET /offerdetails` — extended information for a single offer. */
  getOfferDetails(params: OfferDetailsParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/offerdetails",
      { FId: params.FId, UserToken: params.UserToken, OfferId: params.OfferId },
      options
    );
  }

  /** `GET /redeemedoffers` — offers already fulfilled by the user. */
  getRedeemedOffers(params: RedeemedOffersParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/redeemedoffers",
      {
        FId: params.FId,
        UserToken: params.UserToken,
        Lang: params.Lang,
        PageNumber: params.PageNumber,
        ItemsPerPage: params.ItemsPerPage,
      },
      options
    );
  }

  /** `GET /statementcreditactivationdetail` — detail of an activated postpaid credit offer. */
  getStatementCreditActivationDetail(
    params: StatementCreditActivationDetailParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/statementcreditactivationdetail",
      { FId: params.FId, UserToken: params.UserToken, ActivationId: params.ActivationId },
      options
    );
  }

  /** `POST /userfeedback` — thumbs-up / thumbs-down rating for an offer. */
  submitUserFeedback(params: UserFeedbackParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      "/userfeedback",
      {
        FId: params.FId,
        UserToken: params.UserToken,
        OfferId: params.OfferId,
        Feedback: params.Feedback,
      },
      options
    );
  }

  /** `GET /usersavings` — accumulated and potential savings for the user. */
  getUserSavings(params: UserSavingsParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/usersavings",
      { FId: params.FId, UserToken: params.UserToken },
      options
    );
  }

  /** `GET /usertoken` — creates the user session token required by every other call. */
  getUserToken(params: UserTokenParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/usertoken",
      { FId: params.FId, AuthInfo: params.AuthInfo },
      options
    );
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
        headers.set("Accept", "application/json");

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
