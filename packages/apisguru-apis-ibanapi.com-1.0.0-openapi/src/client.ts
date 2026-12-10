/**
 * Zero-dependency TypeScript SDK for the IBANAPI service
 * (`apisguru-apis-ibanapi.com-1.0.0-openapi`).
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
  { method: "GET", path: "/balance", operationId: "getBalance" },
  { method: "GET", path: "/validate", operationId: "validateIBAN" },
  { method: "GET", path: "/validate-basic", operationId: "validateIBANBasic" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Bank details returned for a validated IBAN. */
export interface BankInfo {
  readonly address?: string;
  readonly bank_name?: string;
  readonly bic?: string;
  readonly city?: string;
  readonly phone?: string;
  readonly state?: string;
  readonly zip?: string;
}

/** SEPA participation flags of an IBAN country. */
export interface SepaInfo {
  readonly sepa_b2b?: string;
  readonly sepa_card_clearing?: string;
  readonly sepa_credit_transfer?: string;
  readonly sepa_direct_debit?: string;
  readonly sepa_sdd_core?: string;
}

/** Detailed IBAN data returned by the full validation endpoint. */
export interface IbanData {
  readonly bank?: BankInfo;
  readonly bank_account?: string;
  readonly bban?: string;
  readonly country_code?: string;
  readonly country_name?: string;
  readonly currency_code?: string;
  readonly iso_alpha3?: string;
  readonly sepa?: SepaInfo;
  readonly sepa_member?: string;
}

/** Basic IBAN data returned by the basic validation endpoint. */
export interface IbanBasicData {
  readonly bban?: string;
  readonly country_code?: string;
  readonly country_name?: string;
  readonly currency_code?: string;
  readonly iso_alpha3?: string;
  readonly sepa?: readonly unknown[];
  readonly sepa_member?: string;
}

/** One validation step result. */
export interface ValidationStep {
  readonly message?: string;
  readonly result?: number;
}

/** Response of `GET /validate`. */
export interface IbanResult {
  readonly data?: IbanData;
  readonly expremental?: number;
  readonly message?: string;
  readonly result?: number;
  readonly validations?: readonly ValidationStep[];
}

/** Response of `GET /validate-basic`. */
export interface IbanResultBasic {
  readonly data?: IbanBasicData;
  readonly expremental?: number;
  readonly message?: string;
  readonly result?: number;
  readonly validations?: readonly ValidationStep[];
}

/** Account balance payload. */
export interface BalanceData {
  readonly bank_balance?: number;
  readonly basic_balance?: number;
  readonly expiry_date?: string;
}

/** Response of `GET /balance`. */
export interface BalanceResponse {
  readonly data?: BalanceData;
  readonly message?: string;
  readonly result?: number;
}

/** Error envelope returned by the API for failed requests. */
export interface ApiErrorBody {
  readonly data?: unknown;
  readonly message?: string;
  readonly result?: number;
}

/** Constructor options for {@link IbanApiClient}. */
export interface ClientOptions {
  /** API key, sent as the `api_key` query parameter. */
  apiKey?: string;
  /** API root, defaults to the server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://api.ibanapi.com/v1";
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
 * Typed client for the IBANAPI service.
 *
 * @example
 * const client = new IbanApiClient({ apiKey: process.env.IBANAPI_KEY });
 * const result = await client.validateIban("EE382200221020145685");
 */
export class IbanApiClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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
    const authenticated: Record<string, QueryValue> = { api_key: this.apiKey, ...query };
    for (const [key, value] of Object.entries(authenticated)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /balance` — account balance and expiry date. */
  async getBalance(options: RequestOptions = {}): Promise<BalanceResponse> {
    return this.request<BalanceResponse>("GET", "/balance", {}, options);
  }

  /** `GET /validate` — full IBAN validation with bank details. */
  async validateIban(iban: string, options: RequestOptions = {}): Promise<IbanResult> {
    return this.request<IbanResult>("GET", "/validate", { iban }, options);
  }

  /** `GET /validate-basic` — basic IBAN validation without bank details. */
  async validateIbanBasic(iban: string, options: RequestOptions = {}): Promise<IbanResultBasic> {
    return this.request<IbanResultBasic>("GET", "/validate-basic", { iban }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new IbanApiClient(options)`. */
export function createClient(options: ClientOptions = {}): IbanApiClient {
  return new IbanApiClient(options);
}
