/**
 * Zero-dependency TypeScript SDK for the Klarna Payments API V1
 * (`apisguru-apis-klarna.com-payments-1.0.0-openapi`).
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
    method: "DELETE",
    path: "/payments/v1/authorizations/{authorizationToken}",
    operationId: "cancelAuthorization",
  },
  {
    method: "POST",
    path: "/payments/v1/authorizations/{authorizationToken}/customer-token",
    operationId: "purchaseToken",
  },
  {
    method: "POST",
    path: "/payments/v1/authorizations/{authorizationToken}/order",
    operationId: "createOrder",
  },
  { method: "POST", path: "/payments/v1/sessions", operationId: "createCreditSession" },
  { method: "GET", path: "/payments/v1/sessions/{session_id}", operationId: "readCreditSession" },
  { method: "POST", path: "/payments/v1/sessions/{session_id}", operationId: "updateCreditSession" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object payload as accepted/returned by the Klarna Payments API. */
export type JsonObject = Record<string, unknown>;

/** Customer address block (`address` schema). */
export interface Address {
  attention?: string;
  city?: string;
  country?: string;
  email?: string;
  family_name?: string;
  given_name?: string;
  organization_name?: string;
  phone?: string;
  postal_code?: string;
  region?: string;
  street_address?: string;
  street_address2?: string;
  title?: string;
}

/** Merchant callback URLs (`merchant_urls` schema). */
export interface MerchantUrls {
  authorization?: string;
  confirmation?: string;
  notification?: string;
  push?: string;
}

/** A single order line item (`order_line` schema). */
export interface OrderLine {
  name: string;
  quantity: number;
  total_amount: number;
  unit_price: number;
  image_url?: string;
  merchant_data?: string;
  product_identifiers?: JsonObject;
  product_url?: string;
  quantity_unit?: string;
  reference?: string;
  subscription?: JsonObject;
  tax_rate?: number;
  total_discount_amount?: number;
  total_tax_amount?: number;
  type?: string;
}

/** Customer block (`customer` schema). */
export interface Customer {
  date_of_birth?: string;
  gender?: string;
  last_four_ssn?: string;
  national_identification_number?: string;
  organization_entity_type?: string;
  organization_registration_id?: string;
  title?: string;
  type?: string;
  vat_id?: string;
}

/** Attachment block (`attachment` schema). */
export interface Attachment {
  body: string;
  content_type: string;
}

/** iFrame design options (`options` schema). */
export interface Options {
  color_border?: string;
  color_border_selected?: string;
  color_details?: string;
  color_text?: string;
  radius_border?: string;
}

/** Availability entry for a payment method category. */
export interface PaymentMethodCategory {
  asset_urls?: { descriptive?: string; standard?: string };
  identifier?: string;
  name?: string;
}

/** Partial session payload shared by create/update calls. */
export interface SessionInput {
  acquiring_channel?: "ECOMMERCE" | "IN_STORE" | "TELESALES";
  attachment?: Attachment;
  billing_address?: Address;
  custom_payment_method_ids?: string[];
  customer?: Customer;
  design?: string;
  intent?: "buy" | "tokenize" | "buy_and_tokenize";
  locale?: string;
  merchant_data?: string;
  merchant_reference1?: string;
  merchant_reference2?: string;
  merchant_urls?: MerchantUrls;
  options?: Options;
  order_amount?: number;
  order_lines?: OrderLine[];
  order_tax_amount?: number;
  purchase_country?: string;
  purchase_currency?: string;
  shipping_address?: Address;
}

/** Body of `POST /payments/v1/sessions` (`session_create` schema). */
export interface SessionCreateRequest extends SessionInput {
  order_amount: number;
  order_lines: OrderLine[];
  purchase_country: string;
  purchase_currency: string;
}

/** Body of `POST /payments/v1/sessions/{session_id}` (`session` schema). */
export type SessionUpdateRequest = SessionInput;

/** Response of `POST /payments/v1/sessions` (`merchant_session` schema). */
export interface MerchantSession {
  client_token: string;
  session_id: string;
  payment_method_categories?: PaymentMethodCategory[];
}

/** Response of `GET /payments/v1/sessions/{session_id}` (`session_read` schema). */
export interface SessionRead extends SessionInput {
  authorization_token?: string;
  client_token?: string;
  expires_at?: string;
  payment_method_categories?: PaymentMethodCategory[];
  status?: "complete" | "incomplete";
}

/** Body of `POST /payments/v1/authorizations/{authorizationToken}/order`. */
export interface CreateOrderRequest extends SessionInput {
  order_amount: number;
  order_lines: OrderLine[];
  purchase_country: string;
  purchase_currency: string;
  auto_capture?: boolean;
}

/** Response of the create-order operation (`order` schema). */
export interface Order {
  order_id: string;
  authorized_payment_method?: JsonObject;
  fraud_status?: string;
  redirect_url?: string;
}

/** Body of `POST .../customer-token` (`customer_token_creation_request`). */
export interface CustomerTokenCreationRequest {
  description: string;
  intended_use: "SUBSCRIPTION";
  locale: string;
  purchase_country: string;
  purchase_currency: string;
  billing_address?: Address;
  customer?: Customer;
}

/** Response of the customer-token operation (`customer_token_creation_response`). */
export interface CustomerTokenCreationResponse {
  token_id: string;
  billing_address?: Address;
  customer?: { date_of_birth?: string; gender?: string };
  payment_method_reference?: string;
  redirect_url?: string;
}

/** Error payload returned by the API (`ErrorV2` schema). */
export interface ApiErrorBody {
  correlation_id?: string;
  error_code?: string;
  error_messages?: string[];
  fraud_status?: string;
  reason?: string;
  authorized_payment_method?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://api.klarna.com`. */
  baseUrl?: string;
  /** Extra headers merged into every request (e.g. Authorization, User-Agent). */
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

const DEFAULT_BASE_URL = "https://api.klarna.com";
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Klarna Payments API V1.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Basic ..." } });
 * const session = await client.createCreditSession({ order_amount: 2500, ... });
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

  /** `DELETE /payments/v1/authorizations/{authorizationToken}` — release an authorization. */
  async cancelAuthorization(
    authorizationToken: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      `/payments/v1/authorizations/${encodePathSegment(authorizationToken)}`,
      undefined,
      options
    );
  }

  /** `POST /payments/v1/authorizations/{authorizationToken}/customer-token`. */
  async purchaseToken(
    authorizationToken: string,
    body: CustomerTokenCreationRequest,
    options: RequestOptions = {}
  ): Promise<CustomerTokenCreationResponse> {
    return this.request<CustomerTokenCreationResponse>(
      "POST",
      `/payments/v1/authorizations/${encodePathSegment(authorizationToken)}/customer-token`,
      body,
      options
    );
  }

  /** `POST /payments/v1/authorizations/{authorizationToken}/order` — place an order. */
  async createOrder(
    authorizationToken: string,
    body: CreateOrderRequest,
    options: RequestOptions = {}
  ): Promise<Order> {
    return this.request<Order>(
      "POST",
      `/payments/v1/authorizations/${encodePathSegment(authorizationToken)}/order`,
      body,
      options
    );
  }

  /** `POST /payments/v1/sessions` — create a new payment session. */
  async createCreditSession(
    body: SessionCreateRequest,
    options: RequestOptions = {}
  ): Promise<MerchantSession> {
    return this.request<MerchantSession>("POST", "/payments/v1/sessions", body, options);
  }

  /** `GET /payments/v1/sessions/{session_id}` — read an existing session. */
  async readCreditSession(
    sessionId: string,
    options: RequestOptions = {}
  ): Promise<SessionRead> {
    return this.request<SessionRead>(
      "GET",
      `/payments/v1/sessions/${encodePathSegment(sessionId)}`,
      undefined,
      options
    );
  }

  /** `POST /payments/v1/sessions/{session_id}` — update an existing session. */
  async updateCreditSession(
    sessionId: string,
    body: SessionUpdateRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "POST",
      `/payments/v1/sessions/${encodePathSegment(sessionId)}`,
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
