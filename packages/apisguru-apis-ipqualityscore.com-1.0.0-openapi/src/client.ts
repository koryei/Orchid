/**
 * Zero-dependency TypeScript SDK for the IPQualityScore API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface DomainAge {
  human?: string;
  iso?: string;
  timestamp?: number;
}

export interface AssociatedNames {
  names?: string[];
  status?: string;
}

export interface AssociatedPhoneNumbers {
  phone_numbers?: string[];
  status?: string;
}

export interface EmailValidationResult {
  associated_names?: AssociatedNames;
  associated_phone_numbers?: AssociatedPhoneNumbers;
  catch_all?: boolean;
  common?: boolean;
  deliverability?: string;
  disposable?: boolean;
  dns_valid?: boolean;
  domain_age?: DomainAge;
  domain_velocity?: string;
  first_name?: string;
  first_seen?: DomainAge;
  fraud_score?: number;
  frequent_complainer?: boolean;
  generic?: boolean;
  honeypot?: boolean;
  leaked?: boolean;
  message?: string;
  overall_score?: number;
  recent_abuse?: boolean;
  request_id?: string;
  sanitized_email?: string;
  smtp_score?: number;
  spam_trap_score?: string;
  success?: boolean;
  suggested_domain?: string;
  suspect?: boolean;
  timed_out?: boolean;
  user_activity?: string;
  valid?: boolean;
}

export interface AssociatedEmailAddresses {
  emails?: string[];
  status?: string;
}

export interface PhoneValidationResult {
  VOIP?: boolean;
  active?: boolean;
  active_status?: string;
  associated_email_addresses?: AssociatedEmailAddresses;
  carrier?: string;
  city?: string;
  country?: string;
  dialing_code?: number;
  do_not_call?: boolean;
  formatted?: string;
  fraud_score?: number;
  leaked?: boolean;
  line_type?: string;
  local_format?: string;
  mcc?: string;
  message?: string;
  mnc?: string;
  name?: string;
  prepaid?: string;
  recent_abuse?: boolean;
  region?: string;
  request_id?: string;
  risky?: boolean;
  sms_domain?: string;
  sms_email?: string;
  spammer?: boolean;
  success?: boolean;
  timezone?: string;
  user_activity?: string;
  valid?: boolean;
  zip_code?: string;
}

export interface UrlScanResult {
  adult?: boolean;
  category?: string;
  content_type?: string;
  dns_valid?: boolean;
  domain?: string;
  domain_age?: DomainAge;
  domain_rank?: number;
  ip_address?: string;
  malware?: boolean;
  message?: string;
  page_size?: number;
  parking?: boolean;
  phishing?: boolean;
  request_id?: string;
  risk_score?: number;
  server?: string;
  spamming?: boolean;
  status_code?: number;
  success?: boolean;
  suspicious?: boolean;
  unsafe?: boolean;
}

export interface ApiErrorPayload {
  message?: string;
  request_id?: string;
  success?: boolean;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface EmailValidationParams {
  apiKey: string;
  email: string;
}

export interface PhoneValidationParams {
  apiKey: string;
  phone: string;
  country?: string;
}

export interface UrlScanParams {
  apiKey: string;
  url: string;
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
  { method: "GET", path: "/json/email/{YOUR_API_KEY_HERE}/{USER_EMAIL_HERE}", operationId: "emailValidation" },
  { method: "GET", path: "/json/phone/{YOUR_API_KEY_HERE}/{USER_PHONE_HERE}", operationId: "phoneValidation" },
  { method: "GET", path: "/json/url/{YOUR_API_KEY_HERE}/{URL_HERE}", operationId: "maliciousUrlScanner" },
];

const DEFAULT_BASE_URL = "https://ipqualityscore.com/api";

function baseUrlParts(baseUrl: string): { origin: string; basePath: string } {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return { origin: url.origin, basePath: url.pathname.replace(/\/+$/, "") };
}

function encodeSegment(value: string): string {
  if (!value) {
    throw new Error("path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function buildUrl(
  baseUrl: string,
  template: string,
  segments: readonly string[],
  query: Record<string, string | undefined>
): string {
  const { origin, basePath } = baseUrlParts(baseUrl);
  let index = 0;
  const path = template.replace(/\{[^}]+\}/g, () => encodeSegment(segments[index++] ?? ""));
  const url = new URL(`${origin}${basePath}${path}`);
  if (url.origin !== origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value.length > 0) {
      url.searchParams.set(key, value);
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

export class IpQualityScoreClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    template: string,
    segments: readonly string[],
    query: Record<string, string | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, template, segments, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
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
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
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
    throw new ApiError("Request failed after retries", 0, undefined);
  }

  /** Email Validation (GET /json/email/{YOUR_API_KEY_HERE}/{USER_EMAIL_HERE}). */
  async emailValidation(params: EmailValidationParams): Promise<EmailValidationResult> {
    if (!params.apiKey) {
      throw new Error("apiKey is required");
    }
    return this.request<EmailValidationResult>(
      "/json/email/{YOUR_API_KEY_HERE}/{USER_EMAIL_HERE}",
      [params.apiKey, params.email],
      {}
    );
  }

  /** Phone Validation (GET /json/phone/{YOUR_API_KEY_HERE}/{USER_PHONE_HERE}). */
  async phoneValidation(params: PhoneValidationParams): Promise<PhoneValidationResult> {
    if (!params.apiKey) {
      throw new Error("apiKey is required");
    }
    return this.request<PhoneValidationResult>(
      "/json/phone/{YOUR_API_KEY_HERE}/{USER_PHONE_HERE}",
      [params.apiKey, params.phone],
      { country: params.country }
    );
  }

  /** Malicious URL Scanner (GET /json/url/{YOUR_API_KEY_HERE}/{URL_HERE}). */
  async maliciousUrlScanner(params: UrlScanParams): Promise<UrlScanResult> {
    if (!params.apiKey) {
      throw new Error("apiKey is required");
    }
    return this.request<UrlScanResult>("/json/url/{YOUR_API_KEY_HERE}/{URL_HERE}", [params.apiKey, params.url], {});
  }
}

export function createClient(options: ClientOptions = {}): IpQualityScoreClient {
  return new IpQualityScoreClient(options);
}
