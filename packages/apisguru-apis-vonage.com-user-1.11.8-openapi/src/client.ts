/**
 * Zero-dependency TypeScript SDK for the Vonage Business Cloud User API
 * (`apisguru-apis-vonage.com-user-1.11.8-openapi`).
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
  { method: "GET", path: "/api/accounts/{account_id}/users", operationId: "UserCtrl.getUsers" },
  { method: "GET", path: "/api/accounts/{account_id}/users/{user_id}", operationId: "UserCtrl.getUserByID" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A contact number attached to a user. */
export interface Contact {
  readonly type?: string;
  readonly value?: string;
}

/** A phone number (DID) assigned to a user extension. */
export interface DID {
  readonly custom_tag?: string;
  readonly phone_number?: string;
}

/** An extension belonging to a user. */
export interface UserExtension {
  readonly dids?: readonly DID[];
  readonly extension_number?: string;
}

/** A Vonage Business Cloud user record. */
export interface User {
  readonly contact_numbers?: readonly Contact[];
  readonly email?: string;
  readonly extensions?: readonly UserExtension[];
  readonly first_name?: string;
  readonly id?: number;
  readonly last_name?: string;
  readonly login_name?: string;
}

/** One hypermedia link of a HAL response. */
export interface Href {
  readonly href?: string;
}

/** Pagination links of a HAL response. */
export interface Links {
  readonly first?: Href;
  readonly next?: Href;
  readonly prev?: Href;
  readonly self?: Href;
}

/** HAL envelope for a single user. */
export interface UserHalResponse {
  readonly _embedded?: { readonly data?: User };
  readonly _links?: Links;
  readonly page?: number;
  readonly page_size?: number;
  readonly total_items?: number;
  readonly total_pages?: number;
}

/** HAL envelope for a page of users. */
export interface UsersHalResponse {
  readonly _embedded?: { readonly data?: readonly User[] };
  readonly _links?: Links;
  readonly page?: number;
  readonly page_size?: number;
  readonly total_items?: number;
  readonly total_pages?: number;
}

/** A single invalid parameter reported by the API. */
export interface DetailedInvalidParam {
  readonly name?: string;
  readonly reason?: string;
}

/** Validation error payload returned with HTTP 400. */
export interface ValidationErrorsResponse {
  readonly instance?: string;
  readonly invalid_parameters?: readonly DetailedInvalidParam[];
  readonly status?: number;
  readonly title?: string;
}

/** Generic error payload returned with HTTP 404. */
export interface ErrorResponse {
  readonly msg?: string;
  readonly status?: number;
}

/** Filters accepted by {@link OrchidClient.getUsers}. */
export interface GetUsersParams {
  readonly pageSize?: number;
  readonly page?: number;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly loginName?: string;
  readonly email?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://api.vonage.com/t/vbc.prod/provisioning";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Vonage Business Cloud User API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.VONAGE_TOKEN });
 * const users = await client.getUsers("451496", { pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** `GET /api/accounts/{account_id}/users` — paginated account users. */
  async getUsers(accountId: string | number, params: GetUsersParams = {}, options: RequestOptions = {}): Promise<UsersHalResponse> {
    const path = `/api/accounts/${sanitizePathParam(accountId)}/users`;
    return this.request<UsersHalResponse>(
      "GET",
      path,
      {
        page_size: params.pageSize,
        page: params.page,
        first_name: params.firstName,
        last_name: params.lastName,
        login_name: params.loginName,
        email: params.email,
      },
      options
    );
  }

  /** `GET /api/accounts/{account_id}/users/{user_id}` — one user by ID. */
  async getUserById(accountId: string | number, userId: number | string, options: RequestOptions = {}): Promise<UserHalResponse> {
    const path = `/api/accounts/${sanitizePathParam(accountId)}/users/${sanitizePathParam(userId)}`;
    return this.request<UserHalResponse>("GET", path, {}, options);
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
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
