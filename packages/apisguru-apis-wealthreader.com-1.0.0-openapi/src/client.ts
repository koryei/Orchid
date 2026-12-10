/**
 * Zero-dependency TypeScript SDK for the Wealth Reader API
 * (`apisguru-apis-wealthreader.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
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
  { method: "GET", path: "/entities", operationId: "get_entities" },
  { method: "POST", path: "/entities", operationId: "post_entities" },
  { method: "GET", path: "/error-codes", operationId: "get_error_codes" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a form-encoded request body. */
export type FormValue = string | number | boolean | null | undefined;

/** Language accepted by the error-code catalogue. */
export type ErrorCodeLanguage = "es" | "en";

/** Document types accepted by the login form. */
export type DocumentType = "NIF" | "Pasaporte" | "Tarjeta de residencia";

/** Execution statistics returned with every response. */
export interface Statistics {
  readonly SESSION: string;
  readonly execution_time: number;
  readonly operation_id?: string;
  readonly token?: string;
}

/** Detail of a failed operation. */
export interface ErrorDetail {
  readonly code: number;
  readonly message: string;
  readonly contracts?: readonly Contract[];
}

/** Envelope returned by the API on failure. */
export interface ApiErrorBody {
  readonly success: boolean;
  readonly error: ErrorDetail;
  readonly statistics: Statistics;
}

/** One contract selectable by a multi-contract user. */
export interface Contract {
  readonly contract_id: string;
  readonly description: string;
}

/** Owner of an account, card or portfolio. */
export interface Owner {
  readonly ID: string;
  readonly name: string;
  readonly role: string;
}

/** Bank account movement. */
export interface AccountTransaction {
  readonly amount?: number;
  readonly balance?: number;
  readonly description?: string;
  readonly operation_date?: string;
  readonly uuid?: string;
  readonly value_date?: string;
}

/** Bank account. */
export interface Account {
  readonly uuid: string;
  readonly code: string;
  readonly name: string;
  readonly currency: string;
  readonly owners: readonly Owner[];
  readonly balances: { readonly available?: number; readonly current?: number };
  readonly transactions: readonly AccountTransaction[];
}

/** Card movement. */
export interface CardTransaction {
  readonly uuid: string;
  readonly value_date: string;
  readonly amount: number;
  readonly description: string;
  readonly settled?: boolean;
}

/** Credit, debit or prepaid card. */
export interface Card {
  readonly subtype: string;
  readonly uuid: string;
  readonly code: string;
  readonly name: string;
  readonly currency: string;
  readonly balances: {
    readonly available?: number;
    readonly disposed?: number;
    readonly limit?: number;
  };
  readonly transactions?: readonly CardTransaction[];
  readonly status?: string;
  readonly tae?: number;
  readonly anual_interest?: number;
  readonly linked_account?: string;
  readonly next_payment_date?: string;
}

/** Portfolio composition line. */
export interface PortfolioComposition {
  readonly DGS?: string;
  readonly DGS_description?: string;
  readonly ISIN?: string;
  readonly ISIN_description?: string;
  readonly currency?: string;
  readonly price?: number;
  readonly shares?: number;
  readonly total_amount?: number;
  readonly weighting?: number;
}

/** Portfolio movement. */
export interface PortfolioTransaction {
  readonly uuid: string;
  readonly value_date: string;
  readonly operation_type: string;
  readonly shares: number;
  readonly price: number;
  readonly total_amount: number;
  readonly reference_currency: string;
  readonly currency: string;
  readonly exchange_rate: number;
  readonly ISIN?: string;
  readonly DGS?: string;
  readonly operation_pending?: boolean;
  readonly operation_date?: string;
  readonly value_time?: string;
}

/** Investment portfolio, fund, stock position or pension plan. */
export interface Portfolio {
  readonly subtype: string;
  readonly uuid: string;
  readonly code: string;
  readonly name: string;
  readonly currency: string;
  readonly total_value: number;
  readonly weighted_return: number;
  readonly annualized_volatility: number;
  readonly contributions: number;
  readonly withholdings: number;
  readonly contracting_date: string;
  readonly linked_account: string;
  readonly owners: readonly Owner[];
  readonly composition: readonly PortfolioComposition[];
  readonly transactions: readonly PortfolioTransaction[];
  readonly yield?: number;
}

/** Real-estate asset. */
export interface Property {
  readonly uuid: string;
  readonly code: string;
  readonly currency: string;
  readonly trading_price: number;
  readonly trading_year: number;
  readonly historic_prices: readonly { readonly date: string; readonly price: number }[];
  readonly description?: string;
  readonly purpose?: string;
}

/** Information about the person performing the login. */
export interface UserInformation {
  readonly ID: string;
  readonly name: string;
  readonly address?: string;
  readonly birth_date?: string;
  readonly birth_place?: string;
  readonly cell_phone?: string;
  readonly city?: string;
  readonly country?: string;
  readonly email?: string;
  readonly gender?: string;
  readonly job?: string;
  readonly marital_status?: string;
  readonly postal_code?: string;
}

/** Financial assets and their composition returned by `POST /entities`. */
export interface EntityData {
  readonly success: boolean;
  readonly statistics: Statistics;
  readonly payload?: {
    readonly accounts?: readonly Account[];
    readonly cards?: readonly Card[];
    readonly portfolios?: readonly Portfolio[];
    readonly properties?: Property;
    readonly user_information?: UserInformation;
  };
}

/** Login form field descriptor of an entity. */
export interface EntityInputField {
  readonly name?: string;
  readonly placeholder?: string;
  readonly required?: boolean;
  readonly validation_rule?: string;
}

/** Supported institution and the inputs needed to draw its login form. */
export interface Entity {
  readonly code: string;
  readonly name: string;
  readonly logo: string;
  readonly bic?: string;
  readonly inputs: {
    readonly user?: EntityInputField;
    readonly password?: EntityInputField;
    readonly second_password?: EntityInputField;
    readonly document_type?: EntityInputField;
  };
  readonly statistics?: Statistics;
}

/** One error code of the catalogue. */
export interface ErrorCode {
  readonly code: number;
  readonly description: string;
  readonly how_to_proceed: string;
  readonly possible_reasons: string;
}

/** Constructor options for {@link WealthReaderClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.wealthreader.com`. */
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

/** Parameters accepted by {@link WealthReaderClient.getEntities}. */
export interface GetEntitiesParams {
  readonly signal?: AbortSignal;
}

/** Parameters accepted by {@link WealthReaderClient.getErrorCodes}. */
export interface ErrorCodesParams {
  /** Response language, defaults to `es`. */
  readonly lang?: ErrorCodeLanguage;
}

/** Credentials and second-factor values accepted by `POST /entities`. */
export interface LoginParams {
  /** Identifies the client against the service. */
  readonly apiKey?: string;
  /** Institution code as listed by `GET /entities`. */
  readonly code?: string;
  readonly user?: string;
  readonly password?: string;
  readonly secondPassword?: string;
  readonly documentType?: DocumentType;
  /** Contract identifier when the user has several contracts. */
  readonly contractCode?: string;
  /** Custodied credential token obtained with `tokenize: true`. */
  readonly token?: string;
  /** Ask Wealth Reader to custody the credentials and return a token. */
  readonly tokenize?: boolean;
  /** One-time password received by the end user. */
  readonly otp?: string;
  /** Session value returned by the first authentication request. */
  readonly session?: string;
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

const DEFAULT_BASE_URL = "https://api.wealthreader.com";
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
 * Typed client for the Wealth Reader API.
 *
 * @example
 * const client = new WealthReaderClient();
 * const entities = await client.getEntities();
 */
export class WealthReaderClient {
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /entities` — supported institutions and their login form inputs. */
  async getEntities(options: RequestOptions = {}): Promise<Entity[]> {
    return this.request<Entity[]>("GET", "/entities", {}, undefined, options);
  }

  /** `POST /entities` — financial assets and the composition of the payload. */
  async postEntities(params: LoginParams = {}, options: RequestOptions = {}): Promise<EntityData> {
    const form: Record<string, FormValue> = {
      api_key: params.apiKey,
      code: params.code,
      user: params.user,
      password: params.password,
      second_password: params.secondPassword,
      document_type: params.documentType,
      contract_code: params.contractCode,
      token: params.token,
      tokenize: params.tokenize,
      OTP: params.otp,
      SESSION: params.session,
    };
    return this.request<EntityData>("POST", "/entities", {}, form, options);
  }

  /** `GET /error-codes` — error catalogue with its recommended handling. */
  async getErrorCodes(params: ErrorCodesParams = {}, options: RequestOptions = {}): Promise<ErrorCode[]> {
    return this.request<ErrorCode[]>("GET", "/error-codes", { lang: params.lang }, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    form: Record<string, FormValue> | undefined,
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
        let body: string | undefined;
        if (form) {
          const encoded = new URLSearchParams();
          for (const [key, value] of Object.entries(form)) {
            if (value !== undefined && value !== null && value !== "") {
              encoded.set(key, String(value));
            }
          }
          body = encoded.toString();
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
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

/** Convenience factory mirroring `new WealthReaderClient(options)`. */
export function createClient(options: ClientOptions = {}): WealthReaderClient {
  return new WealthReaderClient(options);
}
