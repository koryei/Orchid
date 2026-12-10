/**
 * Zero-dependency TypeScript SDK for the OpenBanking UK Confirmation of Funds
 * API (`apisguru-apis-openbanking.org.uk-confirmation-funds-openapi-3.1.7-openapi`).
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
  { method: "POST", path: "/funds-confirmation-consents", operationId: "CreateFundsConfirmationConsents" },
  {
    method: "DELETE",
    path: "/funds-confirmation-consents/{ConsentId}",
    operationId: "DeleteFundsConfirmationConsentsConsentId",
  },
  {
    method: "GET",
    path: "/funds-confirmation-consents/{ConsentId}",
    operationId: "GetFundsConfirmationConsentsConsentId",
  },
  { method: "POST", path: "/funds-confirmations", operationId: "CreateFundsConfirmations" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Money amount with an ISO 4217 currency code. */
export interface InstructedAmount {
  readonly Amount: string;
  readonly Currency: string;
}

/** Unambiguous identification of a debtor account. */
export interface DebtorAccount {
  readonly SchemeName: string;
  readonly Identification: string;
  readonly Name?: string;
  readonly SecondaryIdentification?: string;
}

/** `OBFundsConfirmationConsent1` request payload. */
export interface FundsConfirmationConsentRequest {
  readonly Data: {
    readonly DebtorAccount: DebtorAccount;
    readonly ExpirationDateTime?: string;
  };
}

/** Pagination links returned alongside funds confirmation resources. */
export interface Links {
  readonly Self: string;
  readonly First?: string;
  readonly Last?: string;
  readonly Next?: string;
  readonly Prev?: string;
}

/** Meta data returned alongside funds confirmation resources. */
export interface Meta {
  readonly FirstAvailableDateTime?: string;
  readonly LastAvailableDateTime?: string;
  readonly TotalPages?: number;
}

/** Consent status values defined by the specification. */
export type ConsentStatus = "Authorised" | "AwaitingAuthorisation" | "Rejected" | "Revoked";

/** `OBFundsConfirmationConsentResponse1` response payload. */
export interface FundsConfirmationConsentResponse {
  readonly Data: {
    readonly ConsentId: string;
    readonly CreationDateTime: string;
    readonly Status: ConsentStatus | string;
    readonly StatusUpdateDateTime: string;
    readonly DebtorAccount: DebtorAccount;
    readonly ExpirationDateTime?: string;
  };
  readonly Links?: Links;
  readonly Meta?: Meta;
}

/** `OBFundsConfirmation1` request payload. */
export interface FundsConfirmationRequest {
  readonly Data: {
    readonly ConsentId: string;
    readonly Reference: string;
    readonly InstructedAmount: InstructedAmount;
  };
}

/** `OBFundsConfirmationResponse1` response payload. */
export interface FundsConfirmationResponse {
  readonly Data: {
    readonly FundsConfirmationId: string;
    readonly ConsentId: string;
    readonly CreationDateTime: string;
    readonly FundsAvailable: boolean;
    readonly Reference: string;
    readonly InstructedAmount: InstructedAmount;
  };
  readonly Links?: Links;
  readonly Meta?: Meta;
}

/** A single entry of `OBErrorResponse1.Errors`. */
export interface FundsError {
  readonly ErrorCode: string;
  readonly Message: string;
  readonly Path?: string;
  readonly Url?: string;
}

/** `OBErrorResponse1` error payload. */
export interface FundsErrorResponse {
  readonly Code: string;
  readonly Message: string;
  readonly Errors: readonly FundsError[];
  readonly Id?: string;
}

/** FAPI headers accepted by every operation. */
export interface FapiHeaders {
  readonly authorization?: string;
  readonly xFapiAuthDate?: string;
  readonly xFapiCustomerIpAddress?: string;
  readonly xFapiInteractionId?: string;
  readonly xCustomerUserAgent?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
export interface RequestOptions extends FapiHeaders {
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://openbanking.org.uk";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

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

/** Substitute `{Param}` placeholders with URI-encoded, traversal-safe values. */
export function resolvePath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(PATH_PARAM, (match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
  if (PATH_PARAM.test(resolved)) {
    throw new Error(`Unresolved path parameter in ${template}`);
  }
  if (resolved.includes("..")) {
    throw new Error("Path traversal rejected");
  }
  return resolved;
}

function fapiHeaderEntries(options: RequestOptions): [string, string][] {
  const entries: [string, string][] = [];
  if (options.authorization !== undefined) entries.push(["Authorization", options.authorization]);
  if (options.xFapiAuthDate !== undefined) entries.push(["x-fapi-auth-date", options.xFapiAuthDate]);
  if (options.xFapiCustomerIpAddress !== undefined) {
    entries.push(["x-fapi-customer-ip-address", options.xFapiCustomerIpAddress]);
  }
  if (options.xFapiInteractionId !== undefined) entries.push(["x-fapi-interaction-id", options.xFapiInteractionId]);
  if (options.xCustomerUserAgent !== undefined) entries.push(["x-customer-user-agent", options.xCustomerUserAgent]);
  return entries;
}

/**
 * Typed client for the Confirmation of Funds API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer token" } });
 * const consent = await client.createFundsConfirmationConsent({ Data: { DebtorAccount } });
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

  /** `POST /funds-confirmation-consents` — create a funds confirmation consent. */
  async createFundsConfirmationConsent(
    body: FundsConfirmationConsentRequest,
    options: RequestOptions = {}
  ): Promise<FundsConfirmationConsentResponse> {
    return this.request<FundsConfirmationConsentResponse>("POST", "/funds-confirmation-consents", body, options);
  }

  /** `GET /funds-confirmation-consents/{ConsentId}` — read a consent. */
  async getFundsConfirmationConsent(
    consentId: string,
    options: RequestOptions = {}
  ): Promise<FundsConfirmationConsentResponse> {
    const path = resolvePath("/funds-confirmation-consents/{ConsentId}", { ConsentId: consentId });
    return this.request<FundsConfirmationConsentResponse>("GET", path, undefined, options);
  }

  /** `DELETE /funds-confirmation-consents/{ConsentId}` — delete a consent. */
  async deleteFundsConfirmationConsent(consentId: string, options: RequestOptions = {}): Promise<void> {
    const path = resolvePath("/funds-confirmation-consents/{ConsentId}", { ConsentId: consentId });
    await this.request<unknown>("DELETE", path, undefined, options);
  }

  /** `POST /funds-confirmations` — confirm available funds for a consent. */
  async createFundsConfirmation(
    body: FundsConfirmationRequest,
    options: RequestOptions = {}
  ): Promise<FundsConfirmationResponse> {
    return this.request<FundsConfirmationResponse>("POST", "/funds-confirmations", body, options);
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
        for (const [key, value] of fapiHeaderEntries(options)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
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
