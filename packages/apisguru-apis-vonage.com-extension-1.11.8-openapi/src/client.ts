/**
 * Zero-dependency TypeScript SDK for the Vonage Business Cloud Extension API
 * (`apisguru-apis-vonage.com-extension-1.11.8-openapi`).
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
  {
    method: "GET",
    path: "/api/accounts/{account_id}/extensions",
    operationId: "ExtensionCtrl.getAccountExtensions",
  },
  {
    method: "GET",
    path: "/api/accounts/{account_id}/extensions/{extension_number}",
    operationId: "ExtensionCtrl.getAccountExtensionByID",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Hypermedia link object. */
export interface Href {
  readonly href?: string;
}

/** Pagination and navigation links of a HAL response. */
export interface Links {
  readonly first?: Href;
  readonly next?: Href;
  readonly prev?: Href;
  readonly self?: Href;
}

/** Base user information attached to an extension. */
export interface BasicUser {
  readonly email?: string;
  readonly first_name?: string;
  readonly last_name?: string;
  readonly login_name?: string;
}

/** Phone number assigned to an extension. */
export interface Did {
  readonly custom_tag?: string;
  readonly phone_number?: string;
}

/** Handset bound to an extension. */
export interface Line {
  readonly handset_name?: string;
  readonly sip_id?: string;
}

/** A single extension route record. */
export interface EndUserRoute {
  readonly block_caller_id?: boolean;
  readonly caller_id?: string;
  readonly dids?: readonly Did[];
  readonly dnd_enabled?: boolean;
  readonly extension_handsets?: readonly Line[];
  readonly extension_number?: string;
  readonly location_id?: number;
  readonly user?: BasicUser;
  readonly vtt_enabled?: boolean;
}

/** HAL embedded object wrapper. */
export interface EndUserRouteEmbeddedObject {
  readonly data?: EndUserRoute;
}

/** HAL response returned by both extension endpoints. */
export interface EndUserRouteHalResponse {
  readonly _embedded?: EndUserRouteEmbeddedObject;
  readonly _links?: Links;
  readonly page?: number;
  readonly page_size?: number;
  readonly total_items?: number;
  readonly total_pages?: number;
}

/** Plain error payload. */
export interface ErrorResponse {
  readonly msg?: string;
  readonly status?: number;
}

/** One invalid parameter with its failure reason. */
export interface DetailedInvalidParam {
  readonly name?: string;
  readonly reason?: string;
}

/** Validation error payload returned for HTTP 400. */
export interface ValidationErrorsResponse {
  readonly instance?: string;
  readonly invalid_parameters?: readonly DetailedInvalidParam[];
  readonly status?: number;
  readonly title?: string;
}

/** Query filters accepted by `GET /api/accounts/{account_id}/extensions`. */
export interface ListExtensionsParams {
  /** Number of records per page. */
  pageSize?: number;
  /** Current page number. */
  page?: number;
  /** Filter by location id. */
  locationId?: number;
  /** Filter by phone number. */
  phoneNumber?: string;
  /** Filter by login name. */
  loginName?: string;
  /** Filter by email address. */
  email?: string;
}

/** Path parameters for `GET /api/accounts/{account_id}/extensions/{extension_number}`. */
export interface GetExtensionParams {
  /** The extension number. */
  extensionNumber: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://api.vonage.com/t/vbc.prod/provisioning";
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

function encodeSegment(value: string | number): string {
  return encodeURIComponent(String(value));
}

/**
 * Typed client for the Vonage Business Cloud Extension API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.VONAGE_TOKEN });
 * const extensions = await client.getAccountExtensions("1234567", { pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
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

  /**
   * `GET /api/accounts/{account_id}/extensions` — account extension data by account ID.
   */
  async getAccountExtensions(
    accountId: string,
    params: ListExtensionsParams = {},
    options: RequestOptions = {}
  ): Promise<EndUserRouteHalResponse> {
    return this.request<EndUserRouteHalResponse>(
      "GET",
      `/api/accounts/${encodeSegment(accountId)}/extensions`,
      {
        page_size: params.pageSize,
        page: params.page,
        location_id: params.locationId,
        phone_number: params.phoneNumber,
        login_name: params.loginName,
        email: params.email,
      },
      options
    );
  }

  /**
   * `GET /api/accounts/{account_id}/extensions/{extension_number}` — extension data
   * by account ID and extension number.
   */
  async getAccountExtensionByID(
    accountId: string,
    params: GetExtensionParams,
    options: RequestOptions = {}
  ): Promise<EndUserRouteHalResponse> {
    if (!Number.isInteger(params.extensionNumber)) {
      throw new Error("extensionNumber must be an integer");
    }
    return this.request<EndUserRouteHalResponse>(
      "GET",
      `/api/accounts/${encodeSegment(accountId)}/extensions/${encodeSegment(params.extensionNumber)}`,
      {},
      options
    );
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
        if (this.token !== undefined && this.token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
