/**
 * Zero-dependency TypeScript SDK for the Adyen Hosted Onboarding API (HOP v5).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

/** Field type descriptor returned for invalid fields. */
export interface FieldType {
  field?: string;
  fieldName?: string;
  shareholderCode?: string;
}

/** A validation error bound to a specific field. */
export interface ErrorFieldType {
  errorCode?: number;
  errorDescription?: string;
  fieldType?: FieldType;
}

/** Controls which KYC information the hosted page collects. */
export interface CollectInformation {
  bankDetails?: boolean;
  businessDetails?: boolean;
  individualDetails?: boolean;
  legalArrangementDetails?: boolean;
  pciQuestionnaire?: boolean;
  shareholderDetails?: boolean;
}

/** Controls which pages the hosted onboarding flow shows. */
export interface ShowPages {
  bankDetailsSummaryPage?: boolean;
  bankVerificationPage?: boolean;
  businessDetailsSummaryPage?: boolean;
  checksOverviewPage?: boolean;
  individualDetailsSummaryPage?: boolean;
  legalArrangementsDetailsSummaryPage?: boolean;
  manualBankAccountPage?: boolean;
  shareholderDetailsSummaryPage?: boolean;
  welcomePage?: boolean;
}

/** Request body for POST /getOnboardingUrl. */
export interface GetOnboardingUrlRequest {
  accountHolderCode: string;
  collectInformation?: CollectInformation;
  editMode?: boolean;
  mobileOAuthCallbackUrl?: string;
  platformName?: string;
  returnUrl?: string;
  shopperLocale?: string;
  showPages?: ShowPages;
}

/** Response body for POST /getOnboardingUrl. */
export interface GetOnboardingUrlResponse {
  invalidFields?: ErrorFieldType[];
  pspReference?: string;
  redirectUrl?: string;
  resultCode?: string;
}

/** Request body for POST /getPciQuestionnaireUrl. */
export interface GetPciUrlRequest {
  accountHolderCode: string;
  returnUrl?: string;
}

/** Response body for POST /getPciQuestionnaireUrl. */
export interface GetPciUrlResponse {
  invalidFields?: ErrorFieldType[];
  pspReference?: string;
  redirectUrl?: string;
  resultCode?: string;
}

/** Error payload returned for 4xx/5xx responses. */
export interface ServiceError {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

/** One entry of the SDK endpoint manifest. */
export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/getOnboardingUrl", operationId: "post-getOnboardingUrl" },
  { method: "POST", path: "/getPciQuestionnaireUrl", operationId: "post-getPciQuestionnaireUrl" },
] as const;

export const DEFAULT_BASE_URL = "https://cal-test.adyen.com/cal/services/Hop/v5";

/** Configuration for {@link HopClient}. */
export interface SDKConfig {
  apiKey?: string;
  username?: string;
  password?: string;
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
}

/** Error thrown for non-2xx responses and transport failures. */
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

function assertSafeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function buildUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

function encodeBasic(username: string, password: string): string {
  const raw = `${username}:${password}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Zero-dependency client for the Adyen Hosted Onboarding API v5. */
export class HopClient {
  private readonly config: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.config = config;
  }

  private async authHeader(): Promise<string | undefined> {
    if (this.config.getAuthHeader) {
      return this.config.getAuthHeader();
    }
    if (this.config.username !== undefined && this.config.password !== undefined) {
      return encodeBasic(this.config.username, this.config.password);
    }
    return undefined;
  }

  private async request<T>(method: string, path: string, body: unknown, signal?: AbortSignal): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = this.config.timeoutMs ?? 15_000;
    const url = buildUrl(this.config.baseUrl ?? DEFAULT_BASE_URL, path);
    const auth = await this.authHeader();

    let lastError: unknown = new ApiError("Request failed", 0, undefined);
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/json");
      if (this.config.headers) {
        for (const [key, value] of Object.entries(this.config.headers)) {
          headers.set(key, assertSafeHeader(value));
        }
      }
      if (this.config.apiKey) {
        headers.set("X-API-Key", assertSafeHeader(this.config.apiKey));
      }
      if (auth) {
        headers.set("Authorization", assertSafeHeader(auth));
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const composed = signal ? AbortSignal.any([controller.signal, signal]) : controller.signal;
      try {
        const response = await fetchFn(url.toString(), {
          method,
          headers,
          body: JSON.stringify(body),
          signal: composed,
        });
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
        if (isRetryable(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status > 0 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < maxRetries) {
          await sleep(baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** POST /getOnboardingUrl */
  async getOnboardingUrl(
    request: GetOnboardingUrlRequest,
    signal?: AbortSignal
  ): Promise<GetOnboardingUrlResponse> {
    return this.request<GetOnboardingUrlResponse>("POST", "/getOnboardingUrl", request, signal);
  }

  /** POST /getPciQuestionnaireUrl */
  async getPciQuestionnaireUrl(request: GetPciUrlRequest, signal?: AbortSignal): Promise<GetPciUrlResponse> {
    return this.request<GetPciUrlResponse>("POST", "/getPciQuestionnaireUrl", request, signal);
  }
}

export function createHopClient(config: SDKConfig = {}): HopClient {
  return new HopClient(config);
}
