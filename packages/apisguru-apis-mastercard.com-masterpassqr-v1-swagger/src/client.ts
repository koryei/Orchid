/**
 * Zero-dependency TypeScript SDK for the Mastercard Send Person-to-Merchant
 * (Merchant Presented QR) API
 * (`apisguru-apis-mastercard.com-masterpassqr-v1-swagger`).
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
    path: "/send/#env/v1/partners/{partnerId}/merchant/transfer",
    operationId: "createMerchantTransfer",
  },
  {
    method: "GET",
    path: "/send/#env/v1/partners/{partnerId}/merchant/transfers",
    operationId: "getMerchantTransferByRef",
  },
  {
    method: "POST",
    path: "/send/#env/v1/partners/{partnerId}/merchant/transfers/payment",
    operationId: "createMerchantPayment",
  },
  {
    method: "POST",
    path: "/send/#env/v1/partners/{partnerId}/merchant/transfers/refund",
    operationId: "createMerchantRefund",
  },
  {
    method: "GET",
    path: "/send/#env/v1/partners/{partnerId}/merchant/transfers/{transferId}",
    operationId: "getMerchantTransferById",
  },
  {
    method: "POST",
    path: "/send/v1/partners/{partner-id}/transfers/{transfer-id}/transactions/{transaction-id}/reversals",
    operationId: "createFundingReversal",
  },
  {
    method: "POST",
    path: "/send/v1/partners/{partnerId}/events/generate/payment",
    operationId: "sendNotificationPaymentRetry",
  },
  {
    method: "POST",
    path: "/send/v1/partners/{partnerId}/events/generate/refund",
    operationId: "sendNotificationRefundRetry",
  },
  {
    method: "POST",
    path: "/send/v1/partners/{partnerId}/notification-registries",
    operationId: "createTransferNotificationRegistration",
  },
  {
    method: "DELETE",
    path: "/send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}",
    operationId: "deleteTransferNotificationRegistration",
  },
  {
    method: "GET",
    path: "/send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}",
    operationId: "NotificationRegistrationAPIReadBy",
  },
  {
    method: "PUT",
    path: "/send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}",
    operationId: "NotificationRegistrationAPIUpdate",
  },
  {
    method: "POST",
    path: "/send/v1/partners/{partnerId}/transfers/funding",
    operationId: "createFunding",
  },
  {
    method: "POST",
    path: "/send/v1/{partnerId}/digital-account",
    operationId: "createDigitalAccntRefNum",
  },
  {
    method: "POST",
    path: "/send/v1/{partnerId}/digital-account/search",
    operationId: "retrieveDigitalAccntRefNumList",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload used for request bodies and untyped responses. */
export type JsonObject = Record<string, unknown>;

/** Response that may be JSON or a raw XML document. */
export type XmlOrJson = JsonObject | string;

/** Request body: either a JSON object or a pre-serialised XML document. */
export type RequestBody = JsonObject | string;

/** Amount of a transfer as a minor-unit string plus ISO currency code. */
export interface TransferAmount {
  readonly value?: string;
  readonly currency?: string;
}

/** A merchant transfer resource as returned by the API. */
export interface MerchantTransferResource {
  readonly id?: string;
  readonly resource_type?: string;
  readonly transfer_reference?: string;
  readonly payment_type?: string;
  readonly status?: string;
  readonly original_status?: string;
  readonly transfer_amount?: TransferAmount;
  readonly sender_account_uri?: string;
  readonly recipient_account_uri?: string;
  readonly digital_account_reference_number?: string;
  readonly created?: string;
  readonly status_timestamp?: string;
  readonly [key: string]: unknown;
}

/** Envelope returned by the merchant transfer operations. */
export interface MerchantTransferResponse {
  readonly merchant_transfer?: MerchantTransferResource;
  readonly [key: string]: unknown;
}

/** Envelope returned by the merchant transfer retrieval-by-reference operation. */
export interface MerchantTransfersResponse {
  readonly merchant_transfers?: JsonObject;
  readonly [key: string]: unknown;
}

/** Envelope returned by the notification registry operations. */
export interface AccountRegistrationResponse {
  readonly accountregistration?: JsonObject;
  readonly [key: string]: unknown;
}

/** Envelope returned by the notification simulation operations. */
export interface NotificationResponse {
  readonly notification_response?: JsonObject;
  readonly [key: string]: unknown;
}

/** Envelope returned by the digital account reference operations. */
export interface DigitalAccountResponse {
  readonly digital_account?: JsonObject;
  readonly [key: string]: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://api.mastercard.com`. */
  baseUrl?: string;
  /** Environment segment substituted for `#env` in the path templates. */
  env?: string;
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

const DEFAULT_BASE_URL = "https://api.mastercard.com";
const DEFAULT_ENV = "sandbox";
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

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("xml") && !contentType.includes("json")) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Mastercard Send Person-to-Merchant API.
 *
 * @example
 * const client = new OrchidClient({ env: "sandbox" });
 * const transfer = await client.getMerchantTransferByRef("ptnr_123", "MTRNREF_1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly env: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.env = options.env ?? DEFAULT_ENV;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand an OpenAPI path template into a concrete request path. */
  buildPath(template: string, params: Record<string, string> = {}): string {
    const expanded = template.replace("#env", encodeURIComponent(this.env));
    return expanded.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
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

  /** `POST /send/#env/v1/partners/{partnerId}/merchant/transfer` */
  async createMerchantTransfer(
    partnerId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<MerchantTransferResponse> {
    return this.request<MerchantTransferResponse>(
      "POST",
      this.buildPath("/send/#env/v1/partners/{partnerId}/merchant/transfer", { partnerId }),
      {},
      body,
      options
    );
  }

  /** `GET /send/#env/v1/partners/{partnerId}/merchant/transfers` */
  async getMerchantTransferByRef(
    partnerId: string,
    ref: string,
    options: RequestOptions = {}
  ): Promise<MerchantTransfersResponse> {
    return this.request<MerchantTransfersResponse>(
      "GET",
      this.buildPath("/send/#env/v1/partners/{partnerId}/merchant/transfers", { partnerId }),
      { ref },
      undefined,
      options
    );
  }

  /** `POST /send/#env/v1/partners/{partnerId}/merchant/transfers/payment` */
  async createMerchantPayment(
    partnerId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<MerchantTransferResponse> {
    return this.request<MerchantTransferResponse>(
      "POST",
      this.buildPath("/send/#env/v1/partners/{partnerId}/merchant/transfers/payment", { partnerId }),
      {},
      body,
      options
    );
  }

  /** `POST /send/#env/v1/partners/{partnerId}/merchant/transfers/refund` */
  async createMerchantRefund(
    partnerId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<MerchantTransferResponse> {
    return this.request<MerchantTransferResponse>(
      "POST",
      this.buildPath("/send/#env/v1/partners/{partnerId}/merchant/transfers/refund", { partnerId }),
      {},
      body,
      options
    );
  }

  /** `GET /send/#env/v1/partners/{partnerId}/merchant/transfers/{transferId}` */
  async getMerchantTransferById(
    partnerId: string,
    transferId: string,
    options: RequestOptions = {}
  ): Promise<MerchantTransferResponse> {
    return this.request<MerchantTransferResponse>(
      "GET",
      this.buildPath("/send/#env/v1/partners/{partnerId}/merchant/transfers/{transferId}", {
        partnerId,
        transferId,
      }),
      {},
      undefined,
      options
    );
  }

  /** `POST /send/v1/partners/{partner-id}/transfers/{transfer-id}/transactions/{transaction-id}/reversals` */
  async createFundingReversal(
    partnerId: string,
    transferId: string,
    transactionId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<XmlOrJson> {
    return this.request<XmlOrJson>(
      "POST",
      this.buildPath(
        "/send/v1/partners/{partner-id}/transfers/{transfer-id}/transactions/{transaction-id}/reversals",
        { "partner-id": partnerId, "transfer-id": transferId, "transaction-id": transactionId }
      ),
      {},
      body,
      options
    );
  }

  /** `POST /send/v1/partners/{partnerId}/events/generate/payment` */
  async sendNotificationPaymentRetry(
    partnerId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<NotificationResponse> {
    return this.request<NotificationResponse>(
      "POST",
      this.buildPath("/send/v1/partners/{partnerId}/events/generate/payment", { partnerId }),
      {},
      body,
      options
    );
  }

  /** `POST /send/v1/partners/{partnerId}/events/generate/refund` */
  async sendNotificationRefundRetry(
    partnerId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<NotificationResponse> {
    return this.request<NotificationResponse>(
      "POST",
      this.buildPath("/send/v1/partners/{partnerId}/events/generate/refund", { partnerId }),
      {},
      body,
      options
    );
  }

  /** `POST /send/v1/partners/{partnerId}/notification-registries` */
  async createTransferNotificationRegistration(
    partnerId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<AccountRegistrationResponse> {
    return this.request<AccountRegistrationResponse>(
      "POST",
      this.buildPath("/send/v1/partners/{partnerId}/notification-registries", { partnerId }),
      {},
      body,
      options
    );
  }

  /** `DELETE /send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}` */
  async deleteTransferNotificationRegistration(
    partnerId: string,
    accountRegRef: string,
    options: RequestOptions = {}
  ): Promise<AccountRegistrationResponse> {
    return this.request<AccountRegistrationResponse>(
      "DELETE",
      this.buildPath("/send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}", {
        partnerId,
        "account-reg-ref": accountRegRef,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}` */
  async getTransferNotificationRegistration(
    partnerId: string,
    accountRegRef: string,
    options: RequestOptions = {}
  ): Promise<AccountRegistrationResponse> {
    return this.request<AccountRegistrationResponse>(
      "GET",
      this.buildPath("/send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}", {
        partnerId,
        "account-reg-ref": accountRegRef,
      }),
      {},
      undefined,
      options
    );
  }

  /** `PUT /send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}` */
  async updateTransferNotificationRegistration(
    partnerId: string,
    accountRegRef: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<AccountRegistrationResponse> {
    return this.request<AccountRegistrationResponse>(
      "PUT",
      this.buildPath("/send/v1/partners/{partnerId}/notification-registries/{account-reg-ref}", {
        partnerId,
        "account-reg-ref": accountRegRef,
      }),
      {},
      body,
      options
    );
  }

  /** `POST /send/v1/partners/{partnerId}/transfers/funding` */
  async createFunding(
    partnerId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      this.buildPath("/send/v1/partners/{partnerId}/transfers/funding", { partnerId }),
      {},
      body,
      options
    );
  }

  /** `POST /send/v1/{partnerId}/digital-account` */
  async createDigitalAccountReferenceNumber(
    partnerId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<DigitalAccountResponse> {
    return this.request<DigitalAccountResponse>(
      "POST",
      this.buildPath("/send/v1/{partnerId}/digital-account", { partnerId }),
      {},
      body,
      options
    );
  }

  /** `POST /send/v1/{partnerId}/digital-account/search` */
  async searchDigitalAccountReferenceNumbers(
    partnerId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<DigitalAccountResponse> {
    return this.request<DigitalAccountResponse>(
      "POST",
      this.buildPath("/send/v1/{partnerId}/digital-account/search", { partnerId }),
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: RequestBody | undefined,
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
        headers.set("Accept", "application/json, application/xml");
        let payload: string | undefined;
        if (body !== undefined) {
          if (typeof body === "string") {
            payload = body;
            headers.set("Content-Type", "application/xml");
          } else {
            payload = JSON.stringify(body);
            headers.set("Content-Type", "application/json");
          }
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "");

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
