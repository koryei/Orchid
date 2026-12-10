/**
 * Zero-dependency TypeScript SDK for the Adyen Notification Configuration API (v6).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The SSL protocol employed by the notification endpoint. */
export type SslProtocol = "TLSv12" | "TLSv13";

/** Event types that can be subscribed to. */
export type EventType =
  | "ACCOUNT_CLOSED"
  | "ACCOUNT_CREATED"
  | "ACCOUNT_FUNDS_BELOW_THRESHOLD"
  | "ACCOUNT_HOLDER_CREATED"
  | "ACCOUNT_HOLDER_LIMIT_REACHED"
  | "ACCOUNT_HOLDER_MIGRATED"
  | "ACCOUNT_HOLDER_PAYOUT"
  | "ACCOUNT_HOLDER_STATUS_CHANGE"
  | "ACCOUNT_HOLDER_STORE_STATUS_CHANGE"
  | "ACCOUNT_HOLDER_UPCOMING_DEADLINE"
  | "ACCOUNT_HOLDER_UPDATED"
  | "ACCOUNT_HOLDER_VERIFICATION"
  | "ACCOUNT_UPDATED"
  | "BENEFICIARY_SETUP"
  | "COMPENSATE_NEGATIVE_BALANCE"
  | "DIRECT_DEBIT_INITIATED"
  | "FUNDS_MIGRATED"
  | "PAYMENT_FAILURE"
  | "PENDING_CREDIT"
  | "REFUND_FUNDS_TRANSFER"
  | "REPORT_AVAILABLE"
  | "SCHEDULED_REFUNDS"
  | "SCORE_SIGNAL_TRIGGERED"
  | "TRANSFER_FUNDS"
  | "TRANSFER_NOT_PAIDOUT_TRANSFERS";

/** Whether an event type is sent to the endpoint or excluded from it. */
export type IncludeMode = "EXCLUDE" | "INCLUDE";

export interface NotificationEventConfiguration {
  eventType: EventType;
  includeMode: IncludeMode;
}

export interface NotificationConfigurationDetails {
  active?: boolean;
  apiVersion?: number;
  description?: string;
  eventConfigs?: NotificationEventConfiguration[];
  hmacSignatureKey?: string;
  notificationId?: number;
  notifyPassword?: string;
  notifyURL?: string;
  notifyUsername?: string;
  sslProtocol?: SslProtocol;
}

export interface ErrorFieldType {
  errorCode?: number;
  errorDescription?: string;
  fieldType?: FieldType;
}

export interface FieldType {
  field?: string;
  fieldName?: string;
  shareholderCode?: string;
}

export interface ExchangeMessage {
  messageCode?: string;
  messageDescription?: string;
}

export interface ServiceError {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export interface GenericResponse {
  invalidFields?: ErrorFieldType[];
  pspReference?: string;
  resultCode?: string;
}

export interface CreateNotificationConfigurationRequest {
  configurationDetails: NotificationConfigurationDetails;
}

export interface UpdateNotificationConfigurationRequest {
  configurationDetails: NotificationConfigurationDetails;
}

export interface DeleteNotificationConfigurationRequest {
  notificationIds: number[];
}

export interface GetNotificationConfigurationRequest {
  notificationId: number;
}

/** An empty request body, used by the list endpoint. */
export type EmptyRequest = Record<string, never>;

export interface GetNotificationConfigurationResponse {
  configurationDetails: NotificationConfigurationDetails;
  invalidFields?: ErrorFieldType[];
  pspReference?: string;
  resultCode?: string;
}

export interface GetNotificationConfigurationListResponse {
  configurations?: NotificationConfigurationDetails[];
  invalidFields?: ErrorFieldType[];
  pspReference?: string;
  resultCode?: string;
}

export interface TestNotificationConfigurationRequest {
  eventTypes?: EventType[];
  notificationId: number;
}

export interface TestNotificationConfigurationResponse {
  errorMessages?: string[];
  eventTypes?: EventType[];
  exchangeMessages?: ExchangeMessage[];
  invalidFields?: ErrorFieldType[];
  notificationId: number;
  okMessages?: string[];
  pspReference?: string;
  resultCode?: string;
}

export const DEFAULT_BASE_URL = "https://cal-test.adyen.com/cal/services/Notification/v6";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/createNotificationConfiguration", operationId: "post-createNotificationConfiguration" },
  { method: "POST", path: "/deleteNotificationConfigurations", operationId: "post-deleteNotificationConfigurations" },
  { method: "POST", path: "/getNotificationConfiguration", operationId: "post-getNotificationConfiguration" },
  { method: "POST", path: "/getNotificationConfigurationList", operationId: "post-getNotificationConfigurationList" },
  { method: "POST", path: "/testNotificationConfiguration", operationId: "post-testNotificationConfiguration" },
  { method: "POST", path: "/updateNotificationConfiguration", operationId: "post-updateNotificationConfiguration" },
] as const;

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

export class NotificationConfigurationError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "NotificationConfigurationError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new NotificationConfigurationError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new NotificationConfigurationError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new NotificationConfigurationError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

export class NotificationConfigurationClient {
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

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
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

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new NotificationConfigurationError(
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
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new NotificationConfigurationError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (
          error instanceof NotificationConfigurationError &&
          error.status !== 0 &&
          error.status < 500 &&
          error.status !== 429
        ) {
          throw error;
        }
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Subscribe to notifications. */
  createNotificationConfiguration(
    body: CreateNotificationConfigurationRequest
  ): Promise<GetNotificationConfigurationResponse> {
    return this.request<GetNotificationConfigurationResponse>("POST", "/createNotificationConfiguration", body);
  }

  /** Delete a notification subscription configuration. */
  deleteNotificationConfigurations(body: DeleteNotificationConfigurationRequest): Promise<GenericResponse> {
    return this.request<GenericResponse>("POST", "/deleteNotificationConfigurations", body);
  }

  /** Get a notification subscription configuration. */
  getNotificationConfiguration(
    body: GetNotificationConfigurationRequest
  ): Promise<GetNotificationConfigurationResponse> {
    return this.request<GetNotificationConfigurationResponse>("POST", "/getNotificationConfiguration", body);
  }

  /** Get a list of notification subscription configurations. */
  getNotificationConfigurationList(
    body: EmptyRequest = {}
  ): Promise<GetNotificationConfigurationListResponse> {
    return this.request<GetNotificationConfigurationListResponse>("POST", "/getNotificationConfigurationList", body);
  }

  /** Test a notification configuration. */
  testNotificationConfiguration(
    body: TestNotificationConfigurationRequest
  ): Promise<TestNotificationConfigurationResponse> {
    return this.request<TestNotificationConfigurationResponse>("POST", "/testNotificationConfiguration", body);
  }

  /** Update a notification subscription configuration. */
  updateNotificationConfiguration(
    body: UpdateNotificationConfigurationRequest
  ): Promise<GetNotificationConfigurationResponse> {
    return this.request<GetNotificationConfigurationResponse>("POST", "/updateNotificationConfiguration", body);
  }
}

export function createClient(config: SDKConfig = {}): NotificationConfigurationClient {
  return new NotificationConfigurationClient(config);
}
