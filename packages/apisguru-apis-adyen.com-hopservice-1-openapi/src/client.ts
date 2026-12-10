/**
 * Zero-dependency TypeScript SDK for the Adyen Hosted Onboarding API (Hop v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Contains indicators whether specific pages must be shown to the account holder. */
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

/** Indicators whether the page should only collect information for specific KYC checks. */
export interface CollectInformation {
  bankDetails?: boolean;
  businessDetails?: boolean;
  individualDetails?: boolean;
  legalArrangementDetails?: boolean;
  pciQuestionnaire?: boolean;
  shareholderDetails?: boolean;
}

/** The type of an error field. */
export interface FieldType {
  field?: string;
  fieldName?: string;
  shareholderCode?: string;
}

/** A single validation error for one field. */
export interface ErrorFieldType {
  errorCode?: number;
  errorDescription?: string;
  fieldType?: FieldType;
}

/** Wrapper around a validation error entry. */
export interface ErrorFieldTypeWrapper {
  ErrorFieldType?: ErrorFieldType;
}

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

export interface GetOnboardingUrlResponse {
  invalidFields?: ErrorFieldTypeWrapper[];
  pspReference?: string;
  redirectUrl?: string;
  resultCode?: string;
  submittedAsync?: boolean;
}

export interface GetPciUrlRequest {
  accountHolderCode: string;
  returnUrl?: string;
}

export interface GetPciUrlResponse {
  invalidFields?: ErrorFieldTypeWrapper[];
  pspReference?: string;
  redirectUrl?: string;
  resultCode?: string;
  submittedAsync?: boolean;
}

export interface ServiceError {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export const DEFAULT_BASE_URL = "https://cal-test.adyen.com/cal/services/Hop/v1";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/getOnboardingUrl", operationId: "post-getOnboardingUrl" },
  { method: "POST", path: "/getPciQuestionnaireUrl", operationId: "post-getPciQuestionnaireUrl" },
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

export class HopServiceError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "HopServiceError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new HopServiceError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new HopServiceError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new HopServiceError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

export class HopServiceClient {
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
              throw new HopServiceError(`Malformed JSON response (${response.status})`, response.status, text);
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
        throw new HopServiceError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof HopServiceError && error.status !== 0 && error.status < 500 && error.status !== 429) {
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

  /** Get a link to an Adyen-hosted onboarding page (HOP). */
  getOnboardingUrl(body: GetOnboardingUrlRequest): Promise<GetOnboardingUrlResponse> {
    return this.request<GetOnboardingUrlResponse>("POST", "/getOnboardingUrl", body);
  }

  /** Get a link to a PCI compliance questionnaire. */
  getPciQuestionnaireUrl(body: GetPciUrlRequest): Promise<GetPciUrlResponse> {
    return this.request<GetPciUrlResponse>("POST", "/getPciQuestionnaireUrl", body);
  }
}

export function createClient(config: SDKConfig = {}): HopServiceClient {
  return new HopServiceClient(config);
}
