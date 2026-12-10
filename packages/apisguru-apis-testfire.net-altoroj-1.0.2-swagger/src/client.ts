/**
 * Zero-dependency TypeScript SDK for the AltoroJ REST API
 * (`apisguru-apis-testfire.net-altoroj-1.0.2-swagger`).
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
  { method: "GET", path: "/account", operationId: "getAccount" },
  { method: "GET", path: "/account/{accountNo}", operationId: "getAccountBalance" },
  { method: "GET", path: "/account/{accountNo}/transactions", operationId: "showLastTenTransactions" },
  { method: "POST", path: "/account/{accountNo}/transactions", operationId: "getTransactions" },
  { method: "POST", path: "/admin/addUser", operationId: "addUser" },
  { method: "POST", path: "/admin/changePassword", operationId: "changePassword" },
  { method: "POST", path: "/feedback/submit", operationId: "sendFeedback" },
  { method: "GET", path: "/feedback/{feedbackId}", operationId: "getFeedback" },
  { method: "GET", path: "/login", operationId: "checkLogin" },
  { method: "POST", path: "/login", operationId: "login" },
  { method: "GET", path: "/logout", operationId: "doLogOut" },
  { method: "POST", path: "/transfer", operationId: "trasnfer" },
];

/** HTTP methods used by the API. */
export type HttpMethod = "GET" | "POST";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parsed JSON payload of any shape. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** One account owned by the logged-in user. */
export interface AccountSummary {
  readonly accountNo?: string;
  readonly name?: string;
  readonly balance?: number;
}

/** Detailed information about a single account. */
export interface AccountDetail extends AccountSummary {
  readonly currency?: string;
  readonly type?: string;
}

/** One movement of money on an account. */
export interface Transaction {
  readonly date?: string;
  readonly amount?: number;
  readonly balance?: number;
  readonly description?: string;
}

/** Date range accepted by the transaction search endpoint. */
export interface DateRange {
  /** Inclusive start date, `YYYY-MM-DD`. */
  readonly startDate: string;
  /** Inclusive end date, `YYYY-MM-DD`. */
  readonly endDate: string;
}

/** Credentials used for `POST /login`. */
export interface Credentials {
  readonly username: string;
  readonly password: string;
}

/** Result of a login or login-status check. */
export interface LoginResult {
  readonly username?: string;
  readonly message?: string;
  readonly authorization?: string;
}

/** New user payload for `POST /admin/addUser`. */
export interface NewUser {
  readonly firstname: string;
  readonly lastname: string;
  readonly username: string;
  readonly password1: string;
  readonly password2: string;
}

/** Password change payload for `POST /admin/changePassword`. */
export interface PasswordChange {
  readonly username: string;
  readonly password1: string;
  readonly password2: string;
}

/** Feedback payload for `POST /feedback/submit`. */
export interface Feedback {
  readonly name: string;
  readonly email: string;
  readonly subject: string;
  readonly message: string;
}

/** Retrieved feedback record. */
export interface FeedbackRecord extends Feedback {
  readonly id?: string;
}

/** Money transfer payload for `POST /transfer`. */
export interface Transfer {
  readonly fromAccount: string;
  readonly toAccount: string;
  readonly transferAmount: string;
}

/** Generic acknowledgement returned by mutating operations. */
export interface OperationResult {
  readonly message?: string;
  readonly success?: boolean;
}

/** Error envelope returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly code?: number;
  readonly message?: string;
}

/** Authorization override accepted by every authenticated operation. */
export interface AuthParams {
  /** Authorization value, used verbatim; defaults to the client-wide token. */
  authorization?: string;
}

/** Constructor options for {@link AltoroClient}. */
export interface ClientOptions {
  /** API root, defaults to the demo deployment origin plus the `/api` server path. */
  baseUrl?: string;
  /** Authorization value sent on authenticated calls. */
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

/** Prefix a raw token so it can be used as an `Authorization` header value. */
export function bearer(token: string): string {
  return `Bearer ${token}`;
}

const DEFAULT_BASE_URL = "https://demo.testfire.net/api";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

interface CallOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  /** `undefined` inherits the client token, `null` sends no credentials, a string is used verbatim. */
  readonly authorization?: string | null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Invalid control character in header ${name}`);
  }
  return value;
}

function encodePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (/[/\\?#\0]|\.\.|%2f|%5c|%00/i.test(value)) {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

function parsePayload(text: string, ok: boolean): unknown {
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
 * Typed client for the AltoroJ REST API.
 *
 * @example
 * const client = new AltoroClient({ token: bearer(token) });
 * const accounts = await client.listAccounts();
 */
export class AltoroClient {
  readonly baseUrl: string;
  readonly token: string | undefined;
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
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const url = new URL(`${base}${relative}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /account` — every account owned by the authenticated user. */
  async listAccounts(params: AuthParams = {}, options: RequestOptions = {}): Promise<AccountSummary[]> {
    return this.request<AccountSummary[]>("GET", "/account", { authorization: params.authorization }, options);
  }

  /** `GET /account/{accountNo}` — details of one account. */
  async getAccountBalance(
    accountNo: string,
    params: AuthParams = {},
    options: RequestOptions = {}
  ): Promise<AccountDetail> {
    const path = `/account/${encodePathParam("accountNo", accountNo)}`;
    return this.request<AccountDetail>("GET", path, { authorization: params.authorization }, options);
  }

  /** `GET /account/{accountNo}/transactions` — the last ten transactions. */
  async showLastTenTransactions(
    accountNo: string,
    params: AuthParams = {},
    options: RequestOptions = {}
  ): Promise<Transaction[]> {
    const path = `/account/${encodePathParam("accountNo", accountNo)}/transactions`;
    return this.request<Transaction[]>("GET", path, { authorization: params.authorization }, options);
  }

  /** `POST /account/{accountNo}/transactions` — transactions between two dates. */
  async getTransactions(
    accountNo: string,
    range: DateRange,
    params: AuthParams = {},
    options: RequestOptions = {}
  ): Promise<Transaction[]> {
    const path = `/account/${encodePathParam("accountNo", accountNo)}/transactions`;
    return this.request<Transaction[]>(
      "POST",
      path,
      { body: { startDate: range.startDate, endDate: range.endDate }, authorization: params.authorization },
      options
    );
  }

  /** `POST /admin/addUser` — create a new bank user. */
  async addUser(user: NewUser, params: AuthParams = {}, options: RequestOptions = {}): Promise<OperationResult> {
    return this.request<OperationResult>(
      "POST",
      "/admin/addUser",
      { body: user, authorization: params.authorization },
      options
    );
  }

  /** `POST /admin/changePassword` — change a user password. */
  async changePassword(
    change: PasswordChange,
    params: AuthParams = {},
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>(
      "POST",
      "/admin/changePassword",
      { body: change, authorization: params.authorization },
      options
    );
  }

  /** `POST /feedback/submit` — submit feedback for the bank (anonymous). */
  async sendFeedback(feedback: Feedback, options: RequestOptions = {}): Promise<OperationResult> {
    return this.request<OperationResult>("POST", "/feedback/submit", { body: feedback, authorization: null }, options);
  }

  /** `GET /feedback/{feedbackId}` — retrieve one feedback record. */
  async getFeedback(
    feedbackId: string,
    params: AuthParams = {},
    options: RequestOptions = {}
  ): Promise<FeedbackRecord> {
    const path = `/feedback/${encodePathParam("feedbackId", feedbackId)}`;
    return this.request<FeedbackRecord>("GET", path, { authorization: params.authorization }, options);
  }

  /** `GET /login` — the logged-in username, if any. */
  async checkLogin(params: AuthParams = {}, options: RequestOptions = {}): Promise<LoginResult> {
    return this.request<LoginResult>("GET", "/login", { authorization: params.authorization }, options);
  }

  /** `POST /login` — exchange credentials for a bearer token (anonymous). */
  async login(credentials: Credentials, options: RequestOptions = {}): Promise<LoginResult> {
    return this.request<LoginResult>("POST", "/login", { body: credentials, authorization: null }, options);
  }

  /** `GET /logout` — end the session. */
  async logout(options: RequestOptions = {}): Promise<OperationResult> {
    return this.request<OperationResult>("GET", "/logout", { authorization: null }, options);
  }

  /** `POST /transfer` — move money between two accounts. */
  async transfer(transfer: Transfer, params: AuthParams = {}, options: RequestOptions = {}): Promise<OperationResult> {
    return this.request<OperationResult>(
      "POST",
      "/transfer",
      { body: transfer, authorization: params.authorization },
      options
    );
  }

  private buildHeaders(authorization: string | null, hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeader(key, value));
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    if (typeof authorization === "string" && authorization.length > 0) {
      headers.set("Authorization", sanitizeHeader("Authorization", authorization));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    call: CallOptions,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, call.query);
    const body = call.body === undefined ? undefined : JSON.stringify(call.body);
    const authorization = call.authorization === undefined ? this.token ?? null : call.authorization;
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers: this.buildHeaders(authorization, body !== undefined),
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const payload = parsePayload(text, response.ok);
        if (response.ok) {
          return payload as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, payload);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        attempt += 1;
        await sleep(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new AltoroClient(options)`. */
export function createClient(options: ClientOptions = {}): AltoroClient {
  return new AltoroClient(options);
}
