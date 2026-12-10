/**
 * Zero-dependency TypeScript SDK for the Beanstream Payments API
 * (`apisguru-apis-beanstream.com-1.0.1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/payments", operationId: "createPayment" },
  { method: "GET", path: "/payments/{transId}", operationId: "getPayment" },
  { method: "POST", path: "/payments/{transId}/completions", operationId: "completePreAuth" },
  { method: "POST", path: "/payments/{transId}/returns", operationId: "returnPayment" },
  { method: "POST", path: "/payments/{transId}/void", operationId: "voidTransaction" },
  { method: "POST", path: "/profiles", operationId: "createProfile" },
  { method: "DELETE", path: "/profiles/{profileId}", operationId: "deleteProfile" },
  { method: "GET", path: "/profiles/{profileId}", operationId: "getProfile" },
  { method: "PUT", path: "/profiles/{profileId}", operationId: "updateProfile" },
  { method: "GET", path: "/profiles/{profileId}/cards", operationId: "getProfileCards" },
  { method: "POST", path: "/profiles/{profileId}/cards", operationId: "addProfileCard" },
  { method: "DELETE", path: "/profiles/{profileId}/cards/{cardId}", operationId: "deleteProfileCard" },
  { method: "PUT", path: "/profiles/{profileId}/cards/{cardId}", operationId: "updateProfileCard" },
  { method: "POST", path: "/reports", operationId: "searchTransactions" },
  { method: "POST", path: "/scripts/tokenization/tokens", operationId: "tokenizeCard" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Billing or shipping address block. */
export interface Address {
  name?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  province?: string;
  country?: string;
  postal_code?: string;
  phone_number?: string;
  email_address?: string;
}

/** Merchant-defined reference fields copied onto the transaction. */
export interface Custom {
  ref1?: string;
  ref2?: string;
  ref3?: string;
  ref4?: string;
  ref5?: string;
}

/** Credit card data supplied with a payment. */
export interface Card {
  name: string;
  number: string;
  expiry_month: string;
  expiry_year: string;
  cvd?: string;
  complete?: boolean;
}

/** Legato token data supplied with a payment. */
export interface TokenPurchase {
  code: string;
  name: string;
  complete?: boolean;
}

/** Stored payment profile data supplied with a payment. */
export interface ProfilePurchase {
  customer_code: string;
  card_id: number;
  complete?: boolean;
}

/** Body accepted by `POST /payments` and `POST /payments/{transId}/completions`. */
export interface PaymentRequest {
  amount: number;
  payment_method: string;
  order_number?: string;
  comments?: string;
  language?: string;
  customer_ip?: string;
  term_url?: string;
  card?: Card;
  token?: TokenPurchase;
  payment_profile?: ProfilePurchase;
  billing?: Address;
  shipping?: Address;
  custom?: Custom;
}

/** Body accepted by `POST /payments/{transId}/returns`. */
export interface ReturnRequest {
  amount: number;
  order_number?: string;
}

/** Body accepted by `POST /payments/{transId}/void`. */
export interface VoidRequest {
  amount?: number;
}

/** Card block used when creating a profile from a card. */
export interface ProfileFromCard {
  name: string;
  number: string;
  expiry_month: string;
  expiry_year: string;
  cvd?: string;
}

/** Token block used when creating a profile from a Legato token. */
export interface ProfileFromToken {
  name: string;
  code: string;
}

/** Body accepted by `POST /profiles`. */
export interface CreateProfileBody {
  card?: ProfileFromCard;
  token?: ProfileFromToken;
  billing?: Address;
  custom?: Custom;
  comment?: string;
  language?: string;
}

/** Body accepted by `PUT /profiles/{profileId}`. */
export interface UpdateProfileBody {
  card?: { name?: string; code?: string };
  billing?: Address;
  custom?: Custom;
  comment?: string;
  language?: string;
}

/** Body accepted by `POST /profiles/{profileId}/cards` and `PUT .../cards/{cardId}`. */
export interface ProfileCard {
  name?: string;
  number?: string;
  expiry_month?: string;
  expiry_year?: string;
}

/** One search criterion of a `POST /reports` query. */
export interface Criteria {
  field: number;
  operator: string;
  value: string;
}

/** Body accepted by `POST /reports`. */
export interface SearchQuery {
  name: string;
  start_date: string;
  end_date: string;
  start_row: number;
  end_row: number;
  criteria?: Criteria[];
}

/** Body accepted by `POST /scripts/tokenization/tokens`. */
export interface TokenRequest {
  number: string;
  expiry_month: string;
  expiry_year: string;
  cvd: string;
}

/** Link (void, return, completion) attached to a payment response. */
export interface Link {
  href?: string;
  method?: string;
  ref?: string;
}

/** Card summary of a payment response. */
export interface CardPurchaseResponse {
  card_type?: string;
  last_four?: string;
  address_match?: number;
  cvd_match?: number;
  postal_result?: number;
}

/** Response of every payment-mutating endpoint. */
export interface PaymentResponse {
  id?: string;
  approved?: number;
  message?: string;
  message_id?: string;
  auth_code?: string;
  created?: string;
  order_number?: string;
  payment_method?: string;
  type?: string;
  card?: CardPurchaseResponse;
  links?: Link[];
}

/** Error payload returned for 4xx/5xx responses. */
export interface BeanstreamException {
  code?: number;
  category?: number;
  message?: string;
  reference?: string;
  details?: { field?: string; message?: string }[];
}

/** Card summary of a fetched transaction. */
export interface CardGetTransactionResponse {
  card_type?: string;
  last_four?: string;
  expiry_month?: string;
  expiry_year?: string;
  address_match?: number;
  cvd_match?: number;
  avs_result?: string;
}

/** One adjustment applied to a transaction. */
export interface Adjustment {
  id?: number;
  type?: string;
  amount?: number;
  approval?: number;
  message?: string;
  url?: string;
  created?: string;
}

/** Response of `GET /payments/{transId}`. */
export interface Transaction {
  id?: number;
  approved?: boolean;
  amount?: number;
  auth_code?: string;
  batch_number?: string;
  created?: string;
  message?: string;
  message_id?: number;
  order_number?: string;
  payment_method?: string;
  type?: string;
  total_completions?: number;
  total_refunds?: number;
  comments?: string;
  billing?: Address;
  shipping?: Address;
  custom?: Custom;
  card?: CardGetTransactionResponse;
  links?: Link[];
  adjusted_by?: Adjustment[];
}

/** Response of the profile create/update/delete endpoints. */
export interface ProfileResponse {
  code?: number;
  customer_code?: string;
  message?: string;
}

/** Default card summary of a payment profile. */
export interface GetProfileDefaultCard {
  card_type?: string;
  number?: string;
  expiry_month?: string;
  expiry_year?: string;
  name?: string;
}

/** Response of `GET /profiles/{profileId}`. */
export interface PaymentProfile {
  customer_code?: string;
  account_ref?: string;
  status?: string;
  code?: number;
  message?: string;
  language?: string;
  modified_date?: string;
  last_transaction?: string;
  profile_group?: string;
  velocity_group?: string;
  billing?: Address;
  custom?: Custom;
  card?: GetProfileDefaultCard;
}

/** One card stored on a profile. */
export interface ProfileCards {
  card_id?: string;
  card_type?: string;
  number?: string;
  expiry_month?: string;
  expiry_year?: string;
  function?: string;
}

/** Response of `GET /profiles/{profileId}/cards`. */
export interface ProfileGetCards {
  customer_code?: string;
  code?: number;
  message?: string;
  card?: ProfileCards[];
}

/** One row of a transaction search result. */
export interface SearchRecord {
  row_id?: number;
  trn_id?: number;
  trn_amount?: number;
  trn_date_time?: string;
  trn_card_type?: string;
  trn_masked_card?: string;
  trn_approval_code?: string;
  trn_response?: number;
  trn_message?: string;
  trn_payment_method?: string;
  trn_order_number?: string;
  customer_code?: string;
  [key: string]: string | number | undefined;
}

/** Response of `POST /reports`. */
export interface SearchResult {
  records?: SearchRecord[];
}

/** Response of `POST /scripts/tokenization/tokens`. */
export interface TokenResponse {
  token: string;
  code?: string;
  message?: string;
  version?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Host serving the client-side tokenization endpoint. */
  tokenizationBaseUrl?: string;
  /** Merchant id used for HTTP basic authentication. */
  merchantId?: string;
  /** API key (password) used for HTTP basic authentication. */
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

const DEFAULT_BASE_URL = "https://www.beanstream.com/api/v1";
const DEFAULT_TOKENIZATION_BASE_URL = "https://www.beanstream.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Basic-auth header value for a merchant id and API key pair. */
function basicAuth(merchantId: string, apiKey: string): string {
  const raw = `${merchantId}:${apiKey}`;
  const encoded = typeof btoa === "function" ? btoa(raw) : raw;
  return `Basic ${encoded}`;
}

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

function trimSlash(value: string): string {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

/** Request shape shared by every SDK method. */
interface RequestInitLike {
  pathParams?: Record<string, string | number>;
  body?: unknown;
  signal?: AbortSignal;
  base?: string;
}

/**
 * Typed client for the Beanstream Payments API.
 *
 * @example
 * const client = new OrchidClient({ merchantId, apiKey });
 * const payment = await client.createPayment({ amount: 10, payment_method: "card" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly tokenizationBaseUrl: string;
  private readonly merchantId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.tokenizationBaseUrl = options.tokenizationBaseUrl ?? DEFAULT_TOKENIZATION_BASE_URL;
    this.merchantId = options.merchantId;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path, substituting `{param}` segments. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {},
    base: string = this.baseUrl
  ): URL {
    const root = trimSlash(base);
    const resolved = path.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      if (typeof value === "number" && !Number.isFinite(value)) {
        throw new Error(`Invalid numeric path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${root}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(root).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /payments` — make a payment with a card, token, profile, cash or cheque. */
  async createPayment(body: PaymentRequest, options: RequestOptions = {}): Promise<PaymentResponse> {
    return this.request<PaymentResponse>("POST", "/payments", { body, signal: options.signal });
  }

  /** `GET /payments/{transId}` — fetch a previous payment transaction. */
  async getPayment(transId: number, options: RequestOptions = {}): Promise<Transaction> {
    return this.request<Transaction>("GET", "/payments/{transId}", {
      pathParams: { transId },
      signal: options.signal,
    });
  }

  /** `POST /payments/{transId}/completions` — complete a pre-authorized payment. */
  async completePreAuth(
    transId: number,
    body: PaymentRequest,
    options: RequestOptions = {}
  ): Promise<PaymentResponse> {
    return this.request<PaymentResponse>("POST", "/payments/{transId}/completions", {
      pathParams: { transId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /payments/{transId}/returns` — return (refund) a payment. */
  async returnPayment(
    transId: number,
    body: ReturnRequest,
    options: RequestOptions = {}
  ): Promise<PaymentResponse> {
    return this.request<PaymentResponse>("POST", "/payments/{transId}/returns", {
      pathParams: { transId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /payments/{transId}/void` — void a payment, return, pre-auth or completion. */
  async voidTransaction(
    transId: number,
    body: VoidRequest,
    options: RequestOptions = {}
  ): Promise<PaymentResponse> {
    return this.request<PaymentResponse>("POST", "/payments/{transId}/void", {
      pathParams: { transId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /profiles` — create a payment profile from a card or a Legato token. */
  async createProfile(body: CreateProfileBody, options: RequestOptions = {}): Promise<ProfileResponse> {
    return this.request<ProfileResponse>("POST", "/profiles", { body, signal: options.signal });
  }

  /** `DELETE /profiles/{profileId}` — delete a payment profile. */
  async deleteProfile(profileId: string, options: RequestOptions = {}): Promise<ProfileResponse> {
    return this.request<ProfileResponse>("DELETE", "/profiles/{profileId}", {
      pathParams: { profileId },
      signal: options.signal,
    });
  }

  /** `GET /profiles/{profileId}` — fetch a payment profile. */
  async getProfile(profileId: string, options: RequestOptions = {}): Promise<PaymentProfile> {
    return this.request<PaymentProfile>("GET", "/profiles/{profileId}", {
      pathParams: { profileId },
      signal: options.signal,
    });
  }

  /** `PUT /profiles/{profileId}` — update a payment profile. */
  async updateProfile(
    profileId: string,
    body: UpdateProfileBody,
    options: RequestOptions = {}
  ): Promise<ProfileResponse> {
    return this.request<ProfileResponse>("PUT", "/profiles/{profileId}", {
      pathParams: { profileId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /profiles/{profileId}/cards` — list the cards stored on a profile. */
  async getProfileCards(profileId: string, options: RequestOptions = {}): Promise<ProfileGetCards> {
    return this.request<ProfileGetCards>("GET", "/profiles/{profileId}/cards", {
      pathParams: { profileId },
      signal: options.signal,
    });
  }

  /** `POST /profiles/{profileId}/cards` — add a card to a profile. */
  async addProfileCard(
    profileId: string,
    body: ProfileCard,
    options: RequestOptions = {}
  ): Promise<ProfileResponse> {
    return this.request<ProfileResponse>("POST", "/profiles/{profileId}/cards", {
      pathParams: { profileId },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /profiles/{profileId}/cards/{cardId}` — delete a card from a profile. */
  async deleteProfileCard(
    profileId: string,
    cardId: number,
    options: RequestOptions = {}
  ): Promise<ProfileResponse> {
    return this.request<ProfileResponse>("DELETE", "/profiles/{profileId}/cards/{cardId}", {
      pathParams: { profileId, cardId },
      signal: options.signal,
    });
  }

  /** `PUT /profiles/{profileId}/cards/{cardId}` — update a card on a profile. */
  async updateProfileCard(
    profileId: string,
    cardId: number,
    body: ProfileCard,
    options: RequestOptions = {}
  ): Promise<ProfileResponse> {
    return this.request<ProfileResponse>("PUT", "/profiles/{profileId}/cards/{cardId}", {
      pathParams: { profileId, cardId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /reports` — search transactions by date range and criteria. */
  async searchTransactions(body: SearchQuery, options: RequestOptions = {}): Promise<SearchResult> {
    return this.request<SearchResult>("POST", "/reports", { body, signal: options.signal });
  }

  /** `POST /scripts/tokenization/tokens` — turn a credit card into a token. */
  async tokenizeCard(body: TokenRequest, options: RequestOptions = {}): Promise<TokenResponse> {
    return this.request<TokenResponse>("POST", "/scripts/tokenization/tokens", {
      body,
      signal: options.signal,
      base: this.tokenizationBaseUrl,
    });
  }

  private async request<T>(method: string, path: string, init: RequestInitLike = {}): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, {}, init.base);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.merchantId !== undefined && this.apiKey !== undefined) {
          headers.set("Authorization", basicAuth(this.merchantId, this.apiKey));
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          requestInit.body = payload;
        }
        const response = await this.fetchFn(url, requestInit);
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
        init.signal?.removeEventListener("abort", forwardAbort);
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
