/**
 * Zero-dependency TypeScript SDK for the GoDaddy Shoppers API
 * (`apisguru-apis-ote-godaddy.com-shoppers-1.0.0-openapi`).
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
  { method: "POST", path: "/v1/shoppers/subaccount", operationId: "createSubaccount" },
  { method: "DELETE", path: "/v1/shoppers/{shopperId}", operationId: "delete" },
  { method: "GET", path: "/v1/shoppers/{shopperId}", operationId: "get" },
  { method: "POST", path: "/v1/shoppers/{shopperId}", operationId: "update" },
  { method: "PUT", path: "/v1/shoppers/{shopperId}/factors/password", operationId: "changePassword" },
  { method: "GET", path: "/v1/shoppers/{shopperId}/status", operationId: "getStatus" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Market identifiers accepted by the Shoppers API. */
export type MarketId =
  | "da-DK"
  | "de-AT"
  | "de-CH"
  | "de-DE"
  | "el-GR"
  | "en-AE"
  | "en-AU"
  | "en-CA"
  | "en-GB"
  | "en-HK"
  | "en-IE"
  | "en-IL"
  | "en-IN"
  | "en-MY"
  | "en-NZ"
  | "en-PH"
  | "en-PK"
  | "en-SG"
  | "en-US"
  | "en-ZA"
  | "es-AR"
  | "es-CL"
  | "es-CO"
  | "es-ES"
  | "es-MX"
  | "es-PE"
  | "es-US"
  | "es-VE"
  | "fi-FI"
  | "fr-BE"
  | "fr-CA"
  | "fr-CH"
  | "fr-FR"
  | "hi-IN"
  | "id-ID"
  | "it-CH"
  | "it-IT"
  | "ja-JP"
  | "ko-KR"
  | "mr-IN"
  | "nb-NO"
  | "nl-BE"
  | "nl-NL"
  | "pl-PL"
  | "pt-BR"
  | "pt-PT"
  | "ru-RU"
  | "sv-SE"
  | "ta-IN"
  | "th-TH"
  | "tr-TR"
  | "uk-UA"
  | "vi-VN"
  | "zh-HK"
  | "zh-SG"
  | "zh-TW";

/** Additional properties that can be included in a Shopper response. */
export type ShopperInclude = "customerId";

/** Billing state of a shopper record. */
export type ShopperBillingState = "ABANDONED" | "INACTIVE" | "ACTIVE";

/** Code describing why a password was rejected. */
export type PasswordErrorCode =
  | "PW_BLACK_LIST"
  | "PW_TOO_SHORT"
  | "PW_TOO_LONG"
  | "PW_MISSING_UC"
  | "PW_MISSING_NUM"
  | "PW_RECENTLY_USED"
  | "PW_NOT_UNIQUE";

/** A field-level validation error. */
export interface ErrorField {
  readonly code: string;
  readonly message?: string;
  readonly path: string;
  readonly pathRelated?: string;
}

/** Generic error envelope returned by the API. */
export interface ErrorBody {
  readonly code: string;
  readonly fields?: readonly ErrorField[];
  readonly message?: string;
}

/** Error envelope returned when a rate limit was exceeded. */
export interface ErrorLimitBody extends ErrorBody {
  readonly retryAfterSec: number;
}

/** Error envelope returned when a password cannot be set. */
export interface PasswordErrorBody {
  readonly code?: PasswordErrorCode;
  readonly message?: string;
  readonly type?: string;
}

/** Identifier pair for a shopper record. */
export interface ShopperId {
  readonly customerId?: string;
  readonly shopperId: string;
}

/** Full shopper profile. */
export interface Shopper {
  readonly customerId?: string;
  readonly email: string;
  readonly externalId?: number;
  readonly marketId: string;
  readonly nameFirst: string;
  readonly nameLast: string;
  readonly shopperId: string;
}

/** Billing status of a shopper. */
export interface ShopperStatus {
  readonly billingState?: ShopperBillingState;
}

/** Mutable fields of a shopper profile. */
export interface ShopperUpdate {
  readonly email?: string;
  readonly externalId?: number;
  readonly marketId?: MarketId;
  readonly nameFirst?: string;
  readonly nameLast?: string;
}

/** Payload used to create a reseller subaccount. */
export interface SubaccountCreate {
  readonly email: string;
  readonly externalId?: number;
  readonly marketId?: MarketId;
  readonly nameFirst: string;
  readonly nameLast: string;
  readonly password: string;
}

/** Secret value used to set a subaccount password. */
export interface Secret {
  readonly secret?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** API key used for the `sso-key` Authorization header. */
  apiKey?: string;
  /** API secret used for the `sso-key` Authorization header. */
  apiSecret?: string;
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

/** Parameters accepted by {@link OrchidClient.getShopper}. */
export interface GetShopperParams {
  /** Additional properties to include in the response shopper object. */
  includes?: readonly ShopperInclude[];
}

/** Parameters accepted by {@link OrchidClient.deleteShopper}. */
export interface DeleteShopperParams {
  /** Client IP of the user who originated the request. */
  auditClientIp: string;
}

/** Parameters accepted by {@link OrchidClient.getStatus}. */
export interface GetStatusParams {
  /** Client IP of the user who originated the request. */
  auditClientIp: string;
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

const DEFAULT_BASE_URL = "https://api.ote-godaddy.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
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
 * Typed client for the GoDaddy Shoppers API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "key", apiSecret: "secret" });
 * const shopper = await client.getShopper("1234567890");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly authorization: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.authorization =
      options.apiKey && options.apiSecret
        ? `sso-key ${sanitizeHeaderValue(options.apiKey)}:${sanitizeHeaderValue(options.apiSecret)}`
        : undefined;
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

  /** `POST /v1/shoppers/subaccount` — create a subaccount owned by the reseller. */
  async createSubaccount(
    subaccount: SubaccountCreate,
    options: RequestOptions = {}
  ): Promise<ShopperId> {
    return this.request<ShopperId>("POST", "/v1/shoppers/subaccount", {}, subaccount, options);
  }

  /** `DELETE /v1/shoppers/{shopperId}` — request deletion of a shopper profile. */
  async deleteShopper(
    shopperId: string,
    params: DeleteShopperParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      `/v1/shoppers/${encodePathSegment(shopperId)}`,
      { auditClientIp: params.auditClientIp },
      undefined,
      options
    );
  }

  /** `GET /v1/shoppers/{shopperId}` — get details for the specified shopper. */
  async getShopper(
    shopperId: string,
    params: GetShopperParams = {},
    options: RequestOptions = {}
  ): Promise<Shopper> {
    return this.request<Shopper>(
      "GET",
      `/v1/shoppers/${encodePathSegment(shopperId)}`,
      { includes: params.includes?.join(",") },
      undefined,
      options
    );
  }

  /** `POST /v1/shoppers/{shopperId}` — update details for the specified shopper. */
  async updateShopper(
    shopperId: string,
    shopper: ShopperUpdate,
    options: RequestOptions = {}
  ): Promise<ShopperId> {
    return this.request<ShopperId>(
      "POST",
      `/v1/shoppers/${encodePathSegment(shopperId)}`,
      {},
      shopper,
      options
    );
  }

  /** `PUT /v1/shoppers/{shopperId}/factors/password` — set a subaccount password. */
  async changePassword(
    shopperId: string,
    secret: Secret,
    options: RequestOptions = {}
  ): Promise<ShopperId> {
    return this.request<ShopperId>(
      "PUT",
      `/v1/shoppers/${encodePathSegment(shopperId)}/factors/password`,
      {},
      secret,
      options
    );
  }

  /** `GET /v1/shoppers/{shopperId}/status` — get the billing status of a shopper. */
  async getStatus(
    shopperId: string,
    params: GetStatusParams,
    options: RequestOptions = {}
  ): Promise<ShopperStatus> {
    return this.request<ShopperStatus>(
      "GET",
      `/v1/shoppers/${encodePathSegment(shopperId)}/status`,
      { auditClientIp: params.auditClientIp },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        if (this.authorization) {
          headers.set("Authorization", this.authorization);
        }
        headers.set("Accept", "application/json");
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
