/**
 * Zero-dependency TypeScript SDK for the BlazeMeter API Explorer v4
 * (`apisguru-apis-blazemeter.com-4-swagger`).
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
  { method: "GET", path: "/user/active/sessions", operationId: "active_sessions" },
  { method: "POST", path: "/user/active/terminate", operationId: "panic_terminate" },
  { method: "GET", path: "/user/collections", operationId: "retrieveCollections" },
  { method: "GET", path: "/user/invites", operationId: "retrieveInvites" },
  { method: "GET", path: "/user/locations", operationId: "retrieveLocations" },
  { method: "GET", path: "/user/masters", operationId: "retrieveMasters" },
  { method: "PATCH", path: "/user/password", operationId: "patch_/user/password" },
  { method: "POST", path: "/user/password", operationId: "post_/user/password" },
  { method: "PUT", path: "/user/password", operationId: "put_/user/password" },
  { method: "GET", path: "/user/projects", operationId: "retrieveProjects" },
  { method: "GET", path: "/user/register", operationId: "register_retrieve" },
  { method: "POST", path: "/user/register", operationId: "register" },
  { method: "GET", path: "/user/tests", operationId: "retrieveTests" },
  { method: "GET", path: "/user/top", operationId: "top" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic API response envelope returned by most endpoints. */
export interface ApiResponse {
  readonly api_version?: string;
  readonly error?: string;
  readonly result?: unknown;
}

/** Pagination parameters shared by the listing endpoints. */
export interface PageParams {
  skip?: number | string;
  limit?: number | string;
}

/** Credentials used by the password-change endpoints. */
export interface PasswordChange {
  currentPassword: string;
  newPassword: string;
}

/** Payload for terminating running sessions. */
export interface TerminateSessions {
  session_ids?: readonly string[];
}

/** Query parameters of `GET /user/register`. */
export interface RegisterLookupParams {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
}

/** Body of `POST /user/register`. */
export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://a.blazemeter.com/api/v4";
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
 * Typed client for the BlazeMeter API Explorer v4.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.BLAZEMETER_KEY });
 * const projects = await client.retrieveProjects();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /user/active/sessions` — list the sessions currently running for the user. */
  active_sessions(options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/user/active/sessions", {}, undefined, options);
  }

  /** `POST /user/active/terminate` — terminate the given running sessions. */
  panic_terminate(body: TerminateSessions = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("POST", "/user/active/terminate", {}, body, options);
  }

  /** `GET /user/collections` — list organization multi-tests. */
  retrieveCollections(params: PageParams = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/user/collections", { ...params }, undefined, options);
  }

  /** `GET /user/invites` — list pending user invites. */
  retrieveInvites(options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/user/invites", {}, undefined, options);
  }

  /** `GET /user/locations` — available load-generation locations of the user. */
  retrieveLocations(options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/user/locations", {}, undefined, options);
  }

  /** `GET /user/masters` — list the private masters of the user. */
  retrieveMasters(params: PageParams = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/user/masters", { ...params }, undefined, options);
  }

  /** `PATCH /user/password` — change the account password. */
  patchPassword(body: PasswordChange, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("PATCH", "/user/password", {}, body, options);
  }

  /** `POST /user/password` — change the account password. */
  postPassword(body: PasswordChange, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("POST", "/user/password", {}, body, options);
  }

  /** `PUT /user/password` — change the account password. */
  putPassword(body: PasswordChange, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("PUT", "/user/password", {}, body, options);
  }

  /** `GET /user/projects` — list the projects visible to the user. */
  retrieveProjects(options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/user/projects", {}, undefined, options);
  }

  /** `GET /user/register` — registration lookup by query parameters. */
  register_retrieve(params: RegisterLookupParams, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/user/register", { ...params }, undefined, options);
  }

  /** `POST /user/register` — create a new account. */
  register(body: RegisterPayload, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("POST", "/user/register", {}, body, options);
  }

  /** `GET /user/tests` — list the private tests of the user. */
  retrieveTests(params: PageParams = {}, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/user/tests", { ...params }, undefined, options);
  }

  /** `GET /user/top` — top-level user summary. */
  top(options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/user/top", {}, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, api_key: this.apiKey });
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
