/**
 * Zero-dependency TypeScript SDK for the Mastercard Open Banking Connect
 * Payments Initiation Service (`open-banking-connect-pis` 1.16.0).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/payments/aspsps", operationId: "postPaymentsAspsps" },
  { method: "POST", path: "/payments/consents/raw", operationId: "postPaymentsConsentsRaw" },
  {
    method: "POST",
    path: "/payments/cross-border-credit-transfers",
    operationId: "postPaymentsCrossBorderCreditTransfers",
  },
  {
    method: "POST",
    path: "/payments/cross-border-credit-transfers/consents",
    operationId: "postPaymentsCrossBorderCreditTransfersConsents",
  },
  {
    method: "POST",
    path: "/payments/cross-border-credit-transfers/payment-status",
    operationId: "postPaymentsCrossBorderCreditTransfersPaymentStatus",
  },
  {
    method: "POST",
    path: "/payments/domestic-credit-transfers",
    operationId: "postPaymentsDomesticCreditTransfers",
  },
  {
    method: "POST",
    path: "/payments/domestic-credit-transfers/consents",
    operationId: "postPaymentsDomesticCreditTransfersConsents",
  },
  {
    method: "POST",
    path: "/payments/domestic-credit-transfers/payment-status",
    operationId: "postPaymentsDomesticCreditTransfersPaymentStatus",
  },
  { method: "GET", path: "/payments/health", operationId: "getPaymentsHealth" },
  {
    method: "POST",
    path: "/payments/sepa-credit-transfers",
    operationId: "postPaymentsSepaCreditTransfers",
  },
  {
    method: "POST",
    path: "/payments/sepa-credit-transfers/consents",
    operationId: "postPaymentsSepaCreditTransfersConsents",
  },
  {
    method: "POST",
    path: "/payments/sepa-credit-transfers/payment-status",
    operationId: "postPaymentsSepaCreditTransfersPaymentStatus",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Arbitrary JSON object accepted by / returned from the API. */
export type JsonObject = { readonly [key: string]: unknown };

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Transaction status codes used by the payment initiation resources. */
export type TransactionStatus =
  | "ACCP"
  | "ACSC"
  | "ACSP"
  | "ACTC"
  | "ACWC"
  | "ACWP"
  | "PDNG"
  | "RCVD"
  | "RJCT"
  | "CANC";

/** Availability status of the connect platform or one of its connectors. */
export type AvailabilityStatus = "UP" | "DOWN" | "DEGRADED";

/** Echo of the request id sent by the caller. */
export interface OriginalRequestInfo {
  readonly xRequestId: string;
}

/** Merchant metadata forwarded to the ASPSP. */
export interface Merchant {
  readonly id: string;
  readonly name: string;
}

/** ASPSP capabilities map (for example `obtain_pis_consent`). */
export type CapabilitiesObject = { readonly [key: string]: boolean };

/** Logo metadata returned for an ASPSP. */
export interface LogoObject {
  readonly binaryContent?: string;
  readonly fileType?: "png" | "jpg" | "svg";
  readonly logoUrl?: string;
}

/** One ASPSP returned by `POST /payments/aspsps`. */
export interface AspspSummary {
  readonly id?: string;
  readonly name?: string;
  readonly country?: string;
  readonly profile?: string;
  readonly capabilities?: CapabilitiesObject;
  readonly logo?: LogoObject;
  readonly aspspServices?: readonly ("AIS" | "PIS" | "COF")[];
}

/** Response of `POST /payments/aspsps`. */
export interface AspspsResponse {
  readonly aspsps?: readonly AspspSummary[];
  readonly originalRequestInfo: OriginalRequestInfo;
}

/** Response of `POST /payments/consents/raw`. */
export interface RawConsentResponse {
  readonly rawConsent?: string;
  readonly originalRequestInfo: OriginalRequestInfo;
}

/** Redirect information returned when a consent is initiated. */
export interface ConsentLinks {
  readonly scaRedirect?: string;
}

/** Response of the three `/consents` initiation operations. */
export interface ConsentInitiationResponse {
  readonly consentRequestId?: string;
  readonly aspspSCAApproach?: "REDIRECT";
  readonly _links?: ConsentLinks;
  readonly additionalData?: { readonly rawConsent?: string };
  readonly originalRequestInfo: OriginalRequestInfo;
}

/** Signature validation status of the ASPSP authorization code. */
export type SignatureValidationStatus = "VALID" | "UNKNOWN" | "UNSIGNED" | "NONCOMPLIANT";

/** Consent data exchanged for PSU authorization. */
export interface PaymentConsent {
  readonly consentId: string;
  readonly consentRequestId: string;
  readonly signatureStatus?: SignatureValidationStatus;
}

/** Transfer outcome embedded in a redeem response. */
export interface TransferResult {
  readonly paymentId?: string;
  readonly transactionStatus?: TransactionStatus;
  readonly statusReasonCode?: string;
}

/** Response of the redeem (`/payments/*-credit-transfers`) operations. */
export interface TransferResponse {
  readonly consent: PaymentConsent;
  readonly originalRequestInfo: OriginalRequestInfo;
  readonly transfer?: TransferResult;
}

/** Payment status payload. */
export interface PaymentStatusResult {
  readonly transactionStatus?: TransactionStatus;
  readonly statusReasonCode?: string;
}

/** Response of the three `/payment-status` operations. */
export interface PaymentStatusResponse {
  readonly originalRequestInfo: OriginalRequestInfo;
  readonly payments?: PaymentStatusResult;
}

/** One connector reported by `GET /payments/health`. */
export interface ConnectorHealth {
  readonly name: string;
  readonly status: AvailabilityStatus;
  readonly statusMessage?: string;
}

/** Response of `GET /payments/health`. */
export interface HealthResponse {
  readonly status: AvailabilityStatus;
  readonly statusMessage?: string;
  readonly connectors?: readonly ConnectorHealth[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the Open Banking Connect sandbox base path. */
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

const DEFAULT_BASE_URL = "https://api.mastercard.com/openbanking/sandbox/connect/api";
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
 * Typed client for the Open Banking Connect Payments Initiation Service.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://bank.example/openbanking/sandbox/connect/api" });
 * const health = await client.getHealth();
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
    if (path.includes("://")) {
      throw new Error("Absolute URLs are not allowed (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative paths are not allowed (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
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

  /** `POST /payments/aspsps` — list active ASPSPs, optionally filtered. */
  postAspsps(body: JsonObject, options: RequestOptions = {}): Promise<AspspsResponse> {
    return this.request<AspspsResponse>("POST", "/payments/aspsps", body, options);
  }

  /** `POST /payments/consents/raw` — extract the raw consent given by the ASPSP. */
  postConsentsRaw(body: JsonObject, options: RequestOptions = {}): Promise<RawConsentResponse> {
    return this.request<RawConsentResponse>("POST", "/payments/consents/raw", body, options);
  }

  /** `POST /payments/cross-border-credit-transfers` — redeem a cross-border payment. */
  postCrossBorderCreditTransfers(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<TransferResponse> {
    return this.request<TransferResponse>(
      "POST",
      "/payments/cross-border-credit-transfers",
      body,
      options
    );
  }

  /** `POST /payments/cross-border-credit-transfers/consents` — request consent initiation. */
  postCrossBorderCreditTransfersConsents(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ConsentInitiationResponse> {
    return this.request<ConsentInitiationResponse>(
      "POST",
      "/payments/cross-border-credit-transfers/consents",
      body,
      options
    );
  }

  /** `POST /payments/cross-border-credit-transfers/payment-status` — get payment status. */
  postCrossBorderCreditTransfersPaymentStatus(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<PaymentStatusResponse> {
    return this.request<PaymentStatusResponse>(
      "POST",
      "/payments/cross-border-credit-transfers/payment-status",
      body,
      options
    );
  }

  /** `POST /payments/domestic-credit-transfers` — redeem a domestic payment. */
  postDomesticCreditTransfers(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<TransferResponse> {
    return this.request<TransferResponse>(
      "POST",
      "/payments/domestic-credit-transfers",
      body,
      options
    );
  }

  /** `POST /payments/domestic-credit-transfers/consents` — request consent initiation. */
  postDomesticCreditTransfersConsents(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ConsentInitiationResponse> {
    return this.request<ConsentInitiationResponse>(
      "POST",
      "/payments/domestic-credit-transfers/consents",
      body,
      options
    );
  }

  /** `POST /payments/domestic-credit-transfers/payment-status` — get payment status. */
  postDomesticCreditTransfersPaymentStatus(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<PaymentStatusResponse> {
    return this.request<PaymentStatusResponse>(
      "POST",
      "/payments/domestic-credit-transfers/payment-status",
      body,
      options
    );
  }

  /** `GET /payments/health` — status of each connectivity provider. */
  getHealth(options: RequestOptions = {}): Promise<HealthResponse> {
    return this.request<HealthResponse>("GET", "/payments/health", undefined, options);
  }

  /** `POST /payments/sepa-credit-transfers` — redeem a SEPA credit transfer. */
  postSepaCreditTransfers(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<TransferResponse> {
    return this.request<TransferResponse>("POST", "/payments/sepa-credit-transfers", body, options);
  }

  /** `POST /payments/sepa-credit-transfers/consents` — request consent initiation. */
  postSepaCreditTransfersConsents(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ConsentInitiationResponse> {
    return this.request<ConsentInitiationResponse>(
      "POST",
      "/payments/sepa-credit-transfers/consents",
      body,
      options
    );
  }

  /** `POST /payments/sepa-credit-transfers/payment-status` — get payment status. */
  postSepaCreditTransfersPaymentStatus(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<PaymentStatusResponse> {
    return this.request<PaymentStatusResponse>(
      "POST",
      "/payments/sepa-credit-transfers/payment-status",
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject | undefined,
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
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
