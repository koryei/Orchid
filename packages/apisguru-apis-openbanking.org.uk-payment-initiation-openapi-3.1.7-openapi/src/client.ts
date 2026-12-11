/**
 * Zero-dependency TypeScript SDK for the Open Banking Payment Initiation API
 * v3.1.7 (`apisguru-apis-openbanking.org.uk-payment-initiation-openapi-3.1.7-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All URL, header and payload inputs are validated by `./security`.
 */

import {
  assertSafeBaseUrl,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeJson,
  assertSafePathParam,
  assertSameOrigin,
  redactSecrets,
  serializeJson,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/domestic-payment-consents", operationId: "CreateDomesticPaymentConsents" },
  { method: "GET", path: "/domestic-payment-consents/{ConsentId}", operationId: "GetDomesticPaymentConsentsConsentId" },
  { method: "GET", path: "/domestic-payment-consents/{ConsentId}/funds-confirmation", operationId: "GetDomesticPaymentConsentsConsentIdFundsConfirmation" },
  { method: "POST", path: "/domestic-payments", operationId: "CreateDomesticPayments" },
  { method: "GET", path: "/domestic-payments/{DomesticPaymentId}", operationId: "GetDomesticPaymentsDomesticPaymentId" },
  { method: "GET", path: "/domestic-payments/{DomesticPaymentId}/payment-details", operationId: "GetDomesticPaymentsDomesticPaymentIdPaymentDetails" },
  { method: "POST", path: "/domestic-scheduled-payment-consents", operationId: "CreateDomesticScheduledPaymentConsents" },
  { method: "GET", path: "/domestic-scheduled-payment-consents/{ConsentId}", operationId: "GetDomesticScheduledPaymentConsentsConsentId" },
  { method: "POST", path: "/domestic-scheduled-payments", operationId: "CreateDomesticScheduledPayments" },
  { method: "GET", path: "/domestic-scheduled-payments/{DomesticScheduledPaymentId}", operationId: "GetDomesticScheduledPaymentsDomesticScheduledPaymentId" },
  { method: "GET", path: "/domestic-scheduled-payments/{DomesticScheduledPaymentId}/payment-details", operationId: "GetDomesticScheduledPaymentsDomesticScheduledPaymentIdPaymentDetails" },
  { method: "POST", path: "/domestic-standing-order-consents", operationId: "CreateDomesticStandingOrderConsents" },
  { method: "GET", path: "/domestic-standing-order-consents/{ConsentId}", operationId: "GetDomesticStandingOrderConsentsConsentId" },
  { method: "POST", path: "/domestic-standing-orders", operationId: "CreateDomesticStandingOrders" },
  { method: "GET", path: "/domestic-standing-orders/{DomesticStandingOrderId}", operationId: "GetDomesticStandingOrdersDomesticStandingOrderId" },
  { method: "GET", path: "/domestic-standing-orders/{DomesticStandingOrderId}/payment-details", operationId: "GetDomesticStandingOrdersDomesticStandingOrderIdPaymentDetails" },
  { method: "POST", path: "/file-payment-consents", operationId: "CreateFilePaymentConsents" },
  { method: "GET", path: "/file-payment-consents/{ConsentId}", operationId: "GetFilePaymentConsentsConsentId" },
  { method: "GET", path: "/file-payment-consents/{ConsentId}/file", operationId: "GetFilePaymentConsentsConsentIdFile" },
  { method: "POST", path: "/file-payment-consents/{ConsentId}/file", operationId: "CreateFilePaymentConsentsConsentIdFile" },
  { method: "POST", path: "/file-payments", operationId: "CreateFilePayments" },
  { method: "GET", path: "/file-payments/{FilePaymentId}", operationId: "GetFilePaymentsFilePaymentId" },
  { method: "GET", path: "/file-payments/{FilePaymentId}/payment-details", operationId: "GetFilePaymentsFilePaymentIdPaymentDetails" },
  { method: "GET", path: "/file-payments/{FilePaymentId}/report-file", operationId: "GetFilePaymentsFilePaymentIdReportFile" },
  { method: "POST", path: "/international-payment-consents", operationId: "CreateInternationalPaymentConsents" },
  { method: "GET", path: "/international-payment-consents/{ConsentId}", operationId: "GetInternationalPaymentConsentsConsentId" },
  { method: "GET", path: "/international-payment-consents/{ConsentId}/funds-confirmation", operationId: "GetInternationalPaymentConsentsConsentIdFundsConfirmation" },
  { method: "POST", path: "/international-payments", operationId: "CreateInternationalPayments" },
  { method: "GET", path: "/international-payments/{InternationalPaymentId}", operationId: "GetInternationalPaymentsInternationalPaymentId" },
  { method: "GET", path: "/international-payments/{InternationalPaymentId}/payment-details", operationId: "GetInternationalPaymentsInternationalPaymentIdPaymentDetails" },
  { method: "POST", path: "/international-scheduled-payment-consents", operationId: "CreateInternationalScheduledPaymentConsents" },
  { method: "GET", path: "/international-scheduled-payment-consents/{ConsentId}", operationId: "GetInternationalScheduledPaymentConsentsConsentId" },
  { method: "GET", path: "/international-scheduled-payment-consents/{ConsentId}/funds-confirmation", operationId: "GetInternationalScheduledPaymentConsentsConsentIdFundsConfirmation" },
  { method: "POST", path: "/international-scheduled-payments", operationId: "CreateInternationalScheduledPayments" },
  { method: "GET", path: "/international-scheduled-payments/{InternationalScheduledPaymentId}", operationId: "GetInternationalScheduledPaymentsInternationalScheduledPaymentId" },
  { method: "GET", path: "/international-scheduled-payments/{InternationalScheduledPaymentId}/payment-details", operationId: "GetInternationalScheduledPaymentsInternationalScheduledPaymentIdPaymentDetails" },
  { method: "POST", path: "/international-standing-order-consents", operationId: "CreateInternationalStandingOrderConsents" },
  { method: "GET", path: "/international-standing-order-consents/{ConsentId}", operationId: "GetInternationalStandingOrderConsentsConsentId" },
  { method: "POST", path: "/international-standing-orders", operationId: "CreateInternationalStandingOrders" },
  { method: "GET", path: "/international-standing-orders/{InternationalStandingOrderPaymentId}", operationId: "GetInternationalStandingOrdersInternationalStandingOrderPaymentId" },
  { method: "GET", path: "/international-standing-orders/{InternationalStandingOrderPaymentId}/payment-details", operationId: "GetInternationalStandingOrdersInternationalStandingOrderPaymentIdPaymentDetails" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A JSON object as sent or received on the wire. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Any JSON value. */
export type JsonValue = JsonObject | readonly JsonValue[] | string | number | boolean | null;

/** Optional FAPI headers accepted by every operation. */
export interface FapiHeaders {
  readonly authorization?: string;
  readonly xFapiAuthDate?: string;
  readonly xFapiCustomerIpAddress?: string;
  readonly xFapiInteractionId?: string;
  readonly xCustomerUserAgent?: string;
  readonly xIdempotencyKey?: string;
  readonly xJwsSignature?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `/open-banking/v3.1/pisp`. */
  baseUrl?: string;
  /** Bearer token used when a call omits an explicit `authorization` header. */
  accessToken?: string;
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
  readonly signal?: AbortSignal;
}

/**
 * Error thrown for non-2xx responses or malformed payloads.
 *
 * `message` is redacted: it never contains the bearer token or any other
 * credential that was used for the request.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://openbanking.org.uk/open-banking/v3.1/pisp";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const FAPI_HEADERS: ReadonlyArray<readonly [keyof FapiHeaders, string]> = [
  ["authorization", "Authorization"],
  ["xFapiAuthDate", "x-fapi-auth-date"],
  ["xFapiCustomerIpAddress", "x-fapi-customer-ip-address"],
  ["xFapiInteractionId", "x-fapi-interaction-id"],
  ["xCustomerUserAgent", "x-customer-user-agent"],
  ["xIdempotencyKey", "x-idempotency-key"],
  ["xJwsSignature", "x-jws-signature"],
];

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
 * Typed client for the Open Banking Payment Initiation API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const consent = await client.getDomesticPaymentConsent("consent-id");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    for (const [name, value] of Object.entries(this.headers)) {
      assertSafeHeaderName(name);
      assertSafeHeaderValue(value);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path, filling `{Param}` placeholders. */
  buildUrl(path: string, params: Record<string, string> = {}): URL {
    if (typeof path !== "string" || !path.startsWith("/")) {
      throw new Error("Invalid endpoint path");
    }
    if (/[\u0000-\u001f\u007f]|\/\//.test(path)) {
      throw new Error("Invalid endpoint path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = path.replace(/\{(\w+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(assertSafePathParam(key, value));
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    return assertSameOrigin(this.baseUrl, url);
  }

  /** Execute one OpenAPI operation, retrying transient failures. */
  async request<T = JsonValue>(
    method: string,
    path: string,
    params: Record<string, string> = {},
    body?: JsonValue,
    fapi: FapiHeaders = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, params);
    const upperMethod = method.toUpperCase();
    let lastError: unknown = null;
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeJson(body);
      payload = serializeJson(body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(fapi);
        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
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
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${path}`);
  }

  /** `POST /domestic-payment-consents` */
  createDomesticPaymentConsent(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/domestic-payment-consents", {}, body, fapi, options);
  }

  /** `GET /domestic-payment-consents/{ConsentId}` */
  getDomesticPaymentConsent(consentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domestic-payment-consents/{ConsentId}", { ConsentId: consentId }, undefined, fapi, options);
  }

  /** `GET /domestic-payment-consents/{ConsentId}/funds-confirmation` */
  getDomesticPaymentConsentFundsConfirmation(consentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domestic-payment-consents/{ConsentId}/funds-confirmation", { ConsentId: consentId }, undefined, fapi, options);
  }

  /** `POST /domestic-payments` */
  createDomesticPayment(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/domestic-payments", {}, body, fapi, options);
  }

  /** `GET /domestic-payments/{DomesticPaymentId}` */
  getDomesticPayment(domesticPaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domestic-payments/{DomesticPaymentId}", { DomesticPaymentId: domesticPaymentId }, undefined, fapi, options);
  }

  /** `GET /domestic-payments/{DomesticPaymentId}/payment-details` */
  getDomesticPaymentDetails(domesticPaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domestic-payments/{DomesticPaymentId}/payment-details", { DomesticPaymentId: domesticPaymentId }, undefined, fapi, options);
  }

  /** `POST /domestic-scheduled-payment-consents` */
  createDomesticScheduledPaymentConsent(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/domestic-scheduled-payment-consents", {}, body, fapi, options);
  }

  /** `GET /domestic-scheduled-payment-consents/{ConsentId}` */
  getDomesticScheduledPaymentConsent(consentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domestic-scheduled-payment-consents/{ConsentId}", { ConsentId: consentId }, undefined, fapi, options);
  }

  /** `POST /domestic-scheduled-payments` */
  createDomesticScheduledPayment(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/domestic-scheduled-payments", {}, body, fapi, options);
  }

  /** `GET /domestic-scheduled-payments/{DomesticScheduledPaymentId}` */
  getDomesticScheduledPayment(domesticScheduledPaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domestic-scheduled-payments/{DomesticScheduledPaymentId}", { DomesticScheduledPaymentId: domesticScheduledPaymentId }, undefined, fapi, options);
  }

  /** `GET /domestic-scheduled-payments/{DomesticScheduledPaymentId}/payment-details` */
  getDomesticScheduledPaymentDetails(domesticScheduledPaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domestic-scheduled-payments/{DomesticScheduledPaymentId}/payment-details", { DomesticScheduledPaymentId: domesticScheduledPaymentId }, undefined, fapi, options);
  }

  /** `POST /domestic-standing-order-consents` */
  createDomesticStandingOrderConsent(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/domestic-standing-order-consents", {}, body, fapi, options);
  }

  /** `GET /domestic-standing-order-consents/{ConsentId}` */
  getDomesticStandingOrderConsent(consentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domestic-standing-order-consents/{ConsentId}", { ConsentId: consentId }, undefined, fapi, options);
  }

  /** `POST /domestic-standing-orders` */
  createDomesticStandingOrder(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/domestic-standing-orders", {}, body, fapi, options);
  }

  /** `GET /domestic-standing-orders/{DomesticStandingOrderId}` */
  getDomesticStandingOrder(domesticStandingOrderId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domestic-standing-orders/{DomesticStandingOrderId}", { DomesticStandingOrderId: domesticStandingOrderId }, undefined, fapi, options);
  }

  /** `GET /domestic-standing-orders/{DomesticStandingOrderId}/payment-details` */
  getDomesticStandingOrderDetails(domesticStandingOrderId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/domestic-standing-orders/{DomesticStandingOrderId}/payment-details", { DomesticStandingOrderId: domesticStandingOrderId }, undefined, fapi, options);
  }

  /** `POST /file-payment-consents` */
  createFilePaymentConsent(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/file-payment-consents", {}, body, fapi, options);
  }

  /** `GET /file-payment-consents/{ConsentId}` */
  getFilePaymentConsent(consentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/file-payment-consents/{ConsentId}", { ConsentId: consentId }, undefined, fapi, options);
  }

  /** `GET /file-payment-consents/{ConsentId}/file` */
  getFilePaymentConsentFile(consentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/file-payment-consents/{ConsentId}/file", { ConsentId: consentId }, undefined, fapi, options);
  }

  /** `POST /file-payment-consents/{ConsentId}/file` */
  uploadFilePaymentConsentFile(consentId: string, body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/file-payment-consents/{ConsentId}/file", { ConsentId: consentId }, body, fapi, options);
  }

  /** `POST /file-payments` */
  createFilePayment(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/file-payments", {}, body, fapi, options);
  }

  /** `GET /file-payments/{FilePaymentId}` */
  getFilePayment(filePaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/file-payments/{FilePaymentId}", { FilePaymentId: filePaymentId }, undefined, fapi, options);
  }

  /** `GET /file-payments/{FilePaymentId}/payment-details` */
  getFilePaymentDetails(filePaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/file-payments/{FilePaymentId}/payment-details", { FilePaymentId: filePaymentId }, undefined, fapi, options);
  }

  /** `GET /file-payments/{FilePaymentId}/report-file` */
  getFilePaymentReportFile(filePaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/file-payments/{FilePaymentId}/report-file", { FilePaymentId: filePaymentId }, undefined, fapi, options);
  }

  /** `POST /international-payment-consents` */
  createInternationalPaymentConsent(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/international-payment-consents", {}, body, fapi, options);
  }

  /** `GET /international-payment-consents/{ConsentId}` */
  getInternationalPaymentConsent(consentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/international-payment-consents/{ConsentId}", { ConsentId: consentId }, undefined, fapi, options);
  }

  /** `GET /international-payment-consents/{ConsentId}/funds-confirmation` */
  getInternationalPaymentConsentFundsConfirmation(consentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/international-payment-consents/{ConsentId}/funds-confirmation", { ConsentId: consentId }, undefined, fapi, options);
  }

  /** `POST /international-payments` */
  createInternationalPayment(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/international-payments", {}, body, fapi, options);
  }

  /** `GET /international-payments/{InternationalPaymentId}` */
  getInternationalPayment(internationalPaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/international-payments/{InternationalPaymentId}", { InternationalPaymentId: internationalPaymentId }, undefined, fapi, options);
  }

  /** `GET /international-payments/{InternationalPaymentId}/payment-details` */
  getInternationalPaymentDetails(internationalPaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/international-payments/{InternationalPaymentId}/payment-details", { InternationalPaymentId: internationalPaymentId }, undefined, fapi, options);
  }

  /** `POST /international-scheduled-payment-consents` */
  createInternationalScheduledPaymentConsent(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/international-scheduled-payment-consents", {}, body, fapi, options);
  }

  /** `GET /international-scheduled-payment-consents/{ConsentId}` */
  getInternationalScheduledPaymentConsent(consentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/international-scheduled-payment-consents/{ConsentId}", { ConsentId: consentId }, undefined, fapi, options);
  }

  /** `GET /international-scheduled-payment-consents/{ConsentId}/funds-confirmation` */
  getInternationalScheduledPaymentConsentFundsConfirmation(consentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/international-scheduled-payment-consents/{ConsentId}/funds-confirmation", { ConsentId: consentId }, undefined, fapi, options);
  }

  /** `POST /international-scheduled-payments` */
  createInternationalScheduledPayment(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/international-scheduled-payments", {}, body, fapi, options);
  }

  /** `GET /international-scheduled-payments/{InternationalScheduledPaymentId}` */
  getInternationalScheduledPayment(internationalScheduledPaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/international-scheduled-payments/{InternationalScheduledPaymentId}", { InternationalScheduledPaymentId: internationalScheduledPaymentId }, undefined, fapi, options);
  }

  /** `GET /international-scheduled-payments/{InternationalScheduledPaymentId}/payment-details` */
  getInternationalScheduledPaymentDetails(internationalScheduledPaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/international-scheduled-payments/{InternationalScheduledPaymentId}/payment-details", { InternationalScheduledPaymentId: internationalScheduledPaymentId }, undefined, fapi, options);
  }

  /** `POST /international-standing-order-consents` */
  createInternationalStandingOrderConsent(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/international-standing-order-consents", {}, body, fapi, options);
  }

  /** `GET /international-standing-order-consents/{ConsentId}` */
  getInternationalStandingOrderConsent(consentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/international-standing-order-consents/{ConsentId}", { ConsentId: consentId }, undefined, fapi, options);
  }

  /** `POST /international-standing-orders` */
  createInternationalStandingOrder(body: JsonValue = {}, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/international-standing-orders", {}, body, fapi, options);
  }

  /** `GET /international-standing-orders/{InternationalStandingOrderPaymentId}` */
  getInternationalStandingOrder(internationalStandingOrderPaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/international-standing-orders/{InternationalStandingOrderPaymentId}", { InternationalStandingOrderPaymentId: internationalStandingOrderPaymentId }, undefined, fapi, options);
  }

  /** `GET /international-standing-orders/{InternationalStandingOrderPaymentId}/payment-details` */
  getInternationalStandingOrderDetails(internationalStandingOrderPaymentId: string, fapi: FapiHeaders = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/international-standing-orders/{InternationalStandingOrderPaymentId}/payment-details", { InternationalStandingOrderPaymentId: internationalStandingOrderPaymentId }, undefined, fapi, options);
  }

  private buildHeaders(fapi: FapiHeaders): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    const resolved: FapiHeaders = {
      ...fapi,
      authorization: fapi.authorization ?? (this.accessToken ? `Bearer ${this.accessToken}` : undefined),
    };
    for (const [key, headerName] of FAPI_HEADERS) {
      const value = resolved[key];
      if (value !== undefined && value !== "") {
        headers.set(headerName, assertSafeHeaderValue(value));
      }
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const raw = Number(response.headers.get("Retry-After") ?? "0");
    const retryAfter = Number.isFinite(raw) && raw > 0 ? raw : 0;
    if (retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
