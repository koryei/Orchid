/**
 * Zero-dependency TypeScript SDK for the Qualpay Payment Gateway API
 * (`apisguru-apis-qualpay.com-1.7.0-swagger`).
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
  { method: "POST", path: "/ardef", operationId: "Get Card Type Information" },
  { method: "POST", path: "/auth", operationId: "Authorization" },
  { method: "POST", path: "/batchClose", operationId: "Batch Close" },
  { method: "POST", path: "/capture/{pgIdOrig}", operationId: "Capture" },
  { method: "POST", path: "/credit", operationId: "Credit" },
  { method: "POST", path: "/emailReceipt/{pgId}", operationId: "Send Receipt" },
  { method: "POST", path: "/expireToken", operationId: "Expire" },
  { method: "POST", path: "/force", operationId: "Force" },
  { method: "POST", path: "/recharge/{pgIdOrig}", operationId: "Recharge" },
  { method: "POST", path: "/refund/{pgIdOrig}", operationId: "Refund" },
  { method: "POST", path: "/sale", operationId: "Sale" },
  { method: "POST", path: "/tokenize", operationId: "Tokenize" },
  { method: "POST", path: "/verify", operationId: "Verify" },
  { method: "POST", path: "/void/{pgIdOrig}", operationId: "Void" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Query-string value type. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values substituted into templated endpoint paths. */
export type PathParams = Record<string, string | number>;

/** Constructor options for {@link QualpayClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** HTTP Basic auth username (Qualpay API key). */
  username?: string;
  /** HTTP Basic auth password. */
  password?: string;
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

/** Arguments accepted by the generic {@link QualpayClient.request} method. */
export interface RequestArgs {
  pathParams?: PathParams;
  body?: unknown;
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

/** Common payment-gateway response envelope. */
export interface GatewayResponse {
  readonly pg_id?: string;
  readonly rcode?: string;
  readonly rmsg?: string;
  readonly echo_fields?: string;
}

/** Response returned by authorization-style operations. */
export interface TransactionResponse extends GatewayResponse {
  readonly amt_tran?: number;
  readonly auth_code?: string;
  readonly auth_avs_result?: string;
  readonly auth_cvv2_result?: string;
  readonly card_id?: string;
  readonly merchant_advice_code?: string;
}

/** Response returned by `POST /tokenize`. */
export interface TokenizeResponse extends GatewayResponse {
  readonly card_id?: string;
  readonly card_number?: string;
}

/** Response returned by `POST /verify`. */
export interface VerifyResponse extends TransactionResponse {
  readonly card_number?: string;
}

/** Response returned by `POST /ardef`. */
export interface CardTypeResponse extends GatewayResponse {
  readonly funding_source?: string;
  readonly issuer_country?: string;
  readonly ind_comm_level2?: string;
  readonly ind_comm_level3?: string;
}

/** Response returned by `POST /batchClose`. */
export interface BatchCloseResponse extends GatewayResponse {
  readonly batch_info?: string;
}

/** Customer billing contact block. */
export interface Customer {
  billing_addr1?: string;
  billing_addr2?: string;
  billing_city?: string;
  billing_country?: string;
  billing_country_code?: string;
  billing_state?: string;
  billing_zip?: string;
  billing_zip4?: string;
  customer_email?: string;
  customer_firm_name?: string;
  customer_first_name?: string;
  customer_last_name?: string;
  customer_phone?: string;
  shipping_addresses?: ShippingAddress[];
}

/** Shipping address block. */
export interface ShippingAddress {
  primary?: boolean;
  shipping_addr1: string;
  shipping_addr2?: string;
  shipping_city: string;
  shipping_country?: string;
  shipping_country_code?: string;
  shipping_firm_name?: string;
  shipping_first_name: string;
  shipping_last_name: string;
  shipping_state: string;
  shipping_zip: string;
  shipping_zip4?: string;
}

/** Fields shared by every payment-gateway request body. */
export interface MerchantFields {
  merchant_id: number;
  developer_id?: string;
  echo_fields?: string;
  loc_id?: string;
  profile_id?: string;
  report_data?: string;
  retry_attempt?: number;
  retry_id?: number;
  session_id?: string;
  user_id?: number;
  vendor_id?: number;
}

/** Cardholder account data shared by payment requests. */
export interface CardFields {
  card_number?: string;
  card_id?: string;
  card_swipe?: string;
  cardholder_name?: string;
  exp_date?: string;
  cvv2?: string;
  avs_address?: string;
  avs_zip?: string;
  customer?: Customer;
  customer_id?: string;
  email_address?: string[];
  tokenize?: boolean;
  tr_number?: string;
  dda_number?: string;
  type_id?: string;
  payload_apple_pay?: string;
  payload_google_pay?: string;
}

/** Body accepted by `POST /ardef`. */
export interface ArdefRequest {
  merchant_id: number;
  card_number: string;
}

/** Body accepted by `POST /auth`, `/credit`, `/force` and `/sale`. */
export interface TransactionRequest extends MerchantFields, CardFields {
  amt_tran?: number;
  amt_tax?: number;
  amt_fbo?: number;
  amt_convenience_fee?: number;
  amt_tran_fee?: number;
  auth_code?: string;
  customer_code?: string;
  customer_email?: string;
  dba_name?: string;
  dba_suffix?: string;
  duplicate_seconds?: number;
  email_receipt?: boolean;
  fbo_id?: number;
  line_items?: string;
  merch_ref_num?: string;
  moto_ecomm_ind?: string;
  partial_auth?: boolean;
  pg_id?: string;
  purchase_id?: string;
  subscription_id?: number;
  tran_currency?: number;
  client_ip?: string;
  cavv_3ds?: string;
  xid_3ds?: string;
  emv_tran_id?: string;
  mc_ucaf_data?: string;
  mc_ucaf_ind?: string;
}

/** Body accepted by `POST /batchClose`. */
export interface BatchCloseRequest extends MerchantFields {
  tran_currency?: number;
}

/** Body accepted by `POST /capture/{pgIdOrig}`. */
export interface CaptureRequest extends MerchantFields {
  amt_tran: number;
}

/** Body accepted by `POST /emailReceipt/{pgId}`. */
export interface EmailReceiptRequest extends MerchantFields {
  email_address: string[];
  logo_url?: string;
}

/** Body accepted by `POST /expireToken`. */
export interface ExpireTokenRequest extends MerchantFields {
  card_id: string;
}

/** Body accepted by `POST /recharge/{pgIdOrig}`. */
export interface RechargeRequest extends MerchantFields {
  amt_tran: number;
}

/** Body accepted by `POST /refund/{pgIdOrig}`. */
export interface RefundRequest extends MerchantFields {
  amt_tran: number;
}

/** Body accepted by `POST /tokenize`. */
export interface TokenizeRequest extends MerchantFields, CardFields {
  exp_date: string;
  single_use?: boolean;
  client_ip?: string;
}

/** Body accepted by `POST /verify`. */
export interface VerifyRequest extends MerchantFields, CardFields {
  card_number: string;
  merch_ref_num?: string;
  moto_ecomm_ind?: string;
}

/** Body accepted by `POST /void/{pgIdOrig}`. */
export interface VoidRequest extends MerchantFields {
  vendor_id?: number;
}

const DEFAULT_BASE_URL = "https://api-test.qualpay.com/pg";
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

function encodeBasic(username: string, password: string): string {
  return `Basic ${btoa(`${username}:${password}`)}`;
}

/**
 * Typed client for the Qualpay Payment Gateway API.
 *
 * @example
 * const client = new QualpayClient({ username: "api-key", password: "" });
 * const result = await client.sale({ merchant_id: 1234, amt_tran: 10.5 });
 */
export class QualpayClient {
  readonly baseUrl: string;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.username = options.username;
    this.password = options.password;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL, substituting path parameters and encoding them. */
  buildUrl(path: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(String(value));
    });
    if (/[{}]/.test(resolved)) {
      throw new Error(`Unresolved path template: ${resolved}`);
    }
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any documented operation by method and templated path. */
  async request<T = GatewayResponse>(
    method: string,
    path: string,
    args: RequestArgs = {}
  ): Promise<T> {
    const url = this.buildUrl(path, args.pathParams);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (args.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.username !== undefined) {
          headers.set("Authorization", encodeBasic(this.username, this.password ?? ""));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: args.body === undefined ? undefined : JSON.stringify(args.body),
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
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** `POST /ardef` - card type information for Visa, Mastercard and Discover. */
  async getCardType(body: ArdefRequest, options: RequestOptions = {}): Promise<CardTypeResponse> {
    return this.request<CardTypeResponse>("POST", "/ardef", { body, signal: options.signal });
  }

  /** `POST /auth` - authorize a transaction for capture later. */
  async authorize(
    body: TransactionRequest,
    options: RequestOptions = {}
  ): Promise<TransactionResponse> {
    return this.request<TransactionResponse>("POST", "/auth", { body, signal: options.signal });
  }

  /** `POST /batchClose` - close the current batch. */
  async batchClose(
    body: BatchCloseRequest,
    options: RequestOptions = {}
  ): Promise<BatchCloseResponse> {
    return this.request<BatchCloseResponse>("POST", "/batchClose", { body, signal: options.signal });
  }

  /** `POST /capture/{pgIdOrig}` - capture an authorized transaction. */
  async capture(
    pgIdOrig: string,
    body: CaptureRequest,
    options: RequestOptions = {}
  ): Promise<GatewayResponse> {
    return this.request<GatewayResponse>("POST", "/capture/{pgIdOrig}", {
      pathParams: { pgIdOrig },
      body,
      signal: options.signal,
    });
  }

  /** `POST /credit` - issue an unlinked credit to the cardholder. */
  async credit(
    body: TransactionRequest,
    options: RequestOptions = {}
  ): Promise<TransactionResponse> {
    return this.request<TransactionResponse>("POST", "/credit", { body, signal: options.signal });
  }

  /** `POST /emailReceipt/{pgId}` - email a transaction receipt. */
  async emailReceipt(
    pgId: string,
    body: EmailReceiptRequest,
    options: RequestOptions = {}
  ): Promise<GatewayResponse> {
    return this.request<GatewayResponse>("POST", "/emailReceipt/{pgId}", {
      pathParams: { pgId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /expireToken` - expire a stored card token. */
  async expireToken(
    body: ExpireTokenRequest,
    options: RequestOptions = {}
  ): Promise<GatewayResponse> {
    return this.request<GatewayResponse>("POST", "/expireToken", {
      body,
      signal: options.signal,
    });
  }

  /** `POST /force` - force approval using an authorization code. */
  async force(body: TransactionRequest, options: RequestOptions = {}): Promise<TransactionResponse> {
    return this.request<TransactionResponse>("POST", "/force", { body, signal: options.signal });
  }

  /** `POST /recharge/{pgIdOrig}` - new sale reusing a previous transaction's card data. */
  async recharge(
    pgIdOrig: string,
    body: RechargeRequest,
    options: RequestOptions = {}
  ): Promise<GatewayResponse> {
    return this.request<GatewayResponse>("POST", "/recharge/{pgIdOrig}", {
      pathParams: { pgIdOrig },
      body,
      signal: options.signal,
    });
  }

  /** `POST /refund/{pgIdOrig}` - refund a previously captured transaction. */
  async refund(
    pgIdOrig: string,
    body: RefundRequest,
    options: RequestOptions = {}
  ): Promise<GatewayResponse> {
    return this.request<GatewayResponse>("POST", "/refund/{pgIdOrig}", {
      pathParams: { pgIdOrig },
      body,
      signal: options.signal,
    });
  }

  /** `POST /sale` - authorize and immediately capture the transaction. */
  async sale(body: TransactionRequest, options: RequestOptions = {}): Promise<TransactionResponse> {
    return this.request<TransactionResponse>("POST", "/sale", { body, signal: options.signal });
  }

  /** `POST /tokenize` - store cardholder data and receive a `card_id`. */
  async tokenize(body: TokenizeRequest, options: RequestOptions = {}): Promise<TokenizeResponse> {
    return this.request<TokenizeResponse>("POST", "/tokenize", { body, signal: options.signal });
  }

  /** `POST /verify` - verify cardholder information without authorizing. */
  async verify(body: VerifyRequest, options: RequestOptions = {}): Promise<VerifyResponse> {
    return this.request<VerifyResponse>("POST", "/verify", { body, signal: options.signal });
  }

  /** `POST /void/{pgIdOrig}` - void a previously authorized transaction. */
  async voidTransaction(
    pgIdOrig: string,
    body: VoidRequest,
    options: RequestOptions = {}
  ): Promise<GatewayResponse> {
    return this.request<GatewayResponse>("POST", "/void/{pgIdOrig}", {
      pathParams: { pgIdOrig },
      body,
      signal: options.signal,
    });
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new QualpayClient(options)`. */
export function createClient(options: ClientOptions = {}): QualpayClient {
  return new QualpayClient(options);
}
