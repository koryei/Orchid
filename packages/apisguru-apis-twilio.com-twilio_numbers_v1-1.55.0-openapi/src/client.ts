/**
 * Zero-dependency TypeScript SDK for the Twilio Numbers API (v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface BulkEligibility {
  date_completed?: string | null;
  date_created?: string | null;
  friendly_name?: string | null;
  request_id?: string | null;
  results?: unknown[] | null;
  status?: string | null;
  url?: string | null;
}

export interface PortingPortInFetch {
  account_sid?: string | null;
  documents?: string[] | null;
  losing_carrier_information?: unknown;
  notification_emails?: string[] | null;
  phone_numbers?: unknown[] | null;
  port_in_request_sid?: string | null;
  target_port_in_date?: string | null;
  target_port_in_time_range_end?: string | null;
  target_port_in_time_range_start?: string | null;
  url?: string | null;
}

export interface PortingBulkPortability {
  datetime_created?: string | null;
  phone_numbers?: unknown[] | null;
  sid?: string | null;
  status?: "in-progress" | "completed" | "expired" | null;
  url?: string | null;
}

export interface PortingPortability {
  account_sid?: string | null;
  country?: string | null;
  messaging_carrier?: string | null;
  not_portable_reason?: string | null;
  not_portable_reason_code?: number | null;
  number_type?: "LOCAL" | "UNKNOWN" | "MOBILE" | "TOLL-FREE" | null;
  phone_number?: string | null;
  pin_and_account_number_required?: boolean | null;
  portable?: boolean | null;
  url?: string | null;
  voice_carrier?: string | null;
}

export interface AuthCredentials {
  accountSid: string;
  authToken: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  credentials?: AuthCredentials;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/v1/HostedNumber/Eligibility/Bulk/{RequestId}",
    operationId: "FetchBulkEligibility",
  },
  {
    method: "GET",
    path: "/v1/Porting/PortIn/{PortInRequestSid}",
    operationId: "FetchPortingPortInFetch",
  },
  {
    method: "POST",
    path: "/v1/Porting/Portability",
    operationId: "CreatePortingBulkPortability",
  },
  {
    method: "GET",
    path: "/v1/Porting/Portability/PhoneNumber/{PhoneNumber}",
    operationId: "FetchPortingPortability",
  },
  {
    method: "GET",
    path: "/v1/Porting/Portability/{Sid}",
    operationId: "FetchPortingBulkPortability",
  },
];

const DEFAULT_BASE_URL = "https://numbers.twilio.com";

type QueryValue = string | number | boolean | undefined;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string): string {
  if (/[/\\?#]/.test(value)) {
    throw new Error(`Unsafe path segment: ${value}`);
  }
  return encodeURIComponent(value);
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class NumbersClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly credentials: AuthCredentials | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.credentials = options.credentials;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private authHeader(): string | undefined {
    if (!this.credentials) return undefined;
    const { accountSid, authToken } = this.credentials;
    if (!accountSid || !authToken) return undefined;
    return `Basic ${btoa(`${accountSid}:${authToken}`)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    form?: Record<string, string | string[] | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = this.authHeader();
      if (auth) {
        headers.set("Authorization", sanitizeHeaderValue(auth));
      }
      let body: string | undefined;
      if (form) {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(form)) {
          if (Array.isArray(value)) {
            for (const item of value) params.append(key, item);
          } else if (value !== undefined) {
            params.append(key, value);
          }
        }
        body = params.toString();
        headers.set("Content-Type", "application/x-www-form-urlencoded");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) init.body = body;
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Fetch a bulk eligibility check (GET /v1/HostedNumber/Eligibility/Bulk/{RequestId}). */
  async fetchBulkEligibility(requestId: string): Promise<BulkEligibility> {
    if (!requestId) throw new Error("requestId is required");
    return this.request<BulkEligibility>(
      "GET",
      `/v1/HostedNumber/Eligibility/Bulk/${encodeSegment(requestId)}`
    );
  }

  /** Fetch a port in request by SID (GET /v1/Porting/PortIn/{PortInRequestSid}). */
  async fetchPortingPortInFetch(portInRequestSid: string): Promise<PortingPortInFetch> {
    if (!portInRequestSid) throw new Error("portInRequestSid is required");
    return this.request<PortingPortInFetch>(
      "GET",
      `/v1/Porting/PortIn/${encodeSegment(portInRequestSid)}`
    );
  }

  /** Create an asynchronous bulk portability check (POST /v1/Porting/Portability). */
  async createPortingBulkPortability(phoneNumbers: string[]): Promise<PortingBulkPortability> {
    if (!Array.isArray(phoneNumbers) || phoneNumbers.length === 0) {
      throw new Error("phoneNumbers is required");
    }
    return this.request<PortingBulkPortability>(
      "POST",
      "/v1/Porting/Portability",
      {},
      { PhoneNumbers: phoneNumbers }
    );
  }

  /** Check a single phone number's portability (GET /v1/Porting/Portability/PhoneNumber/{PhoneNumber}). */
  async fetchPortingPortability(
    phoneNumber: string,
    targetAccountSid?: string
  ): Promise<PortingPortability> {
    if (!phoneNumber) throw new Error("phoneNumber is required");
    return this.request<PortingPortability>(
      "GET",
      `/v1/Porting/Portability/PhoneNumber/${encodeSegment(phoneNumber)}`,
      { TargetAccountSid: targetAccountSid }
    );
  }

  /** Fetch a previous bulk portability check (GET /v1/Porting/Portability/{Sid}). */
  async fetchPortingBulkPortability(sid: string): Promise<PortingBulkPortability> {
    if (!sid) throw new Error("sid is required");
    return this.request<PortingBulkPortability>(
      "GET",
      `/v1/Porting/Portability/${encodeSegment(sid)}`
    );
  }
}

export function createClient(options: ClientOptions = {}): NumbersClient {
  return new NumbersClient(options);
}
