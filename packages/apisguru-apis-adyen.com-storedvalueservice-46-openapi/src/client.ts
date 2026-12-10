/**
 * Zero-dependency TypeScript SDK for the Adyen Stored Value API (v46).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Amount in minor units with an ISO 4217 currency code. */
export interface Amount {
  currency: string;
  value: number;
}

/** A key/value bag describing a payment method and its specific information. */
export type PaymentMethodDetails = Record<string, string>;

/** The result code of a stored value operation. */
export type StoredValueResultCode = "Success" | "Refused" | "Error" | "NotEnoughBalance";

/** The sales channel through which the shopper gave their details. */
export type ShopperInteraction = "Ecommerce" | "ContAuth" | "Moto" | "POS";

export interface ServiceError {
  additionalData?: Record<string, string>;
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

interface StoredValueRequestBase {
  amount?: Amount;
  merchantAccount: string;
  paymentMethod: PaymentMethodDetails;
  recurringDetailReference?: string;
  reference: string;
  shopperInteraction?: ShopperInteraction;
  shopperReference?: string;
  store?: string;
}

interface StoredValueResponseBase {
  authCode?: string;
  currentBalance?: Amount;
  pspReference?: string;
  refusalReason?: string;
  resultCode?: StoredValueResultCode;
  thirdPartyRefusalReason?: string;
}

export interface StoredValueStatusChangeRequest extends StoredValueRequestBase {
  status: "active" | "inactive";
}

export type StoredValueStatusChangeResponse = StoredValueResponseBase;

export interface StoredValueBalanceCheckRequest extends StoredValueRequestBase {}

export type StoredValueBalanceCheckResponse = StoredValueResponseBase;

export interface StoredValueIssueRequest extends StoredValueRequestBase {}

export interface StoredValueIssueResponse extends StoredValueResponseBase {
  paymentMethod?: PaymentMethodDetails;
}

export interface StoredValueLoadRequest extends StoredValueRequestBase {
  amount: Amount;
  loadType?: "merchandiseReturn" | "load";
}

export type StoredValueLoadResponse = StoredValueResponseBase;

export interface StoredValueBalanceMergeRequest extends StoredValueRequestBase {
  sourcePaymentMethod: PaymentMethodDetails;
}

export type StoredValueBalanceMergeResponse = StoredValueResponseBase;

export interface StoredValueVoidRequest {
  merchantAccount: string;
  originalReference: string;
  reference?: string;
  store?: string;
  tenderReference?: string;
  uniqueTerminalId?: string;
}

export interface StoredValueVoidResponse extends Omit<StoredValueResponseBase, "authCode"> {}

export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/StoredValue/v46";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/changeStatus", operationId: "post-changeStatus" },
  { method: "POST", path: "/checkBalance", operationId: "post-checkBalance" },
  { method: "POST", path: "/issue", operationId: "post-issue" },
  { method: "POST", path: "/load", operationId: "post-load" },
  { method: "POST", path: "/mergeBalance", operationId: "post-mergeBalance" },
  { method: "POST", path: "/voidTransaction", operationId: "post-voidTransaction" },
];

export interface SDKConfig {
  /** Base URL of the service, defaults to the Adyen test endpoint. */
  baseUrl?: string;
  /** Static API key sent as `X-API-Key`. */
  apiKey?: string;
  /** Basic authentication credentials (`user:password`). */
  basicAuth?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
  /** Retries for retryable status codes (429/502/503/504). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Injectable fetch implementation (defaults to globalThis.fetch). */
  fetch?: typeof globalThis.fetch;
}

export class StoredValueServiceError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "StoredValueServiceError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new StoredValueServiceError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new StoredValueServiceError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new StoredValueServiceError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class StoredValueServiceClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const url = joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, path);

    const headers = new Headers();
    for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
      headers.set(key, headerValue(value, key));
    }
    if (this.cfg.apiKey) {
      headers.set("X-API-Key", headerValue(this.cfg.apiKey, "X-API-Key"));
    } else if (this.cfg.basicAuth) {
      headers.set("Authorization", headerValue(`Basic ${btoa(this.cfg.basicAuth)}`, "Authorization"));
    }
    let payload: string | undefined;
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(body);
    }

    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new StoredValueServiceError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text
              );
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await delay(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1));
          continue;
        }
        throw new StoredValueServiceError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof StoredValueServiceError && error.status !== 0 && !RETRYABLE.has(error.status)) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await delay(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Changes the status of the provided payment method to the specified status. */
  changeStatus(body: StoredValueStatusChangeRequest): Promise<StoredValueStatusChangeResponse> {
    return this.request<StoredValueStatusChangeResponse>("POST", "/changeStatus", body);
  }

  /** Checks the balance of the provided payment method. */
  checkBalance(body: StoredValueBalanceCheckRequest): Promise<StoredValueBalanceCheckResponse> {
    return this.request<StoredValueBalanceCheckResponse>("POST", "/checkBalance", body);
  }

  /** Issues a new card of the given payment method. */
  issue(body: StoredValueIssueRequest): Promise<StoredValueIssueResponse> {
    return this.request<StoredValueIssueResponse>("POST", "/issue", body);
  }

  /** Loads the payment method with the specified funds. */
  load(body: StoredValueLoadRequest): Promise<StoredValueLoadResponse> {
    return this.request<StoredValueLoadResponse>("POST", "/load", body);
  }

  /** Increases the balance of the payment method by the full amount left on the source payment method. */
  mergeBalance(body: StoredValueBalanceMergeRequest): Promise<StoredValueBalanceMergeResponse> {
    return this.request<StoredValueBalanceMergeResponse>("POST", "/mergeBalance", body);
  }

  /** Voids the referenced stored value transaction. */
  voidTransaction(body: StoredValueVoidRequest): Promise<StoredValueVoidResponse> {
    return this.request<StoredValueVoidResponse>("POST", "/voidTransaction", body);
  }
}

export function createClient(config: SDKConfig = {}): StoredValueServiceClient {
  return new StoredValueServiceClient(config);
}
