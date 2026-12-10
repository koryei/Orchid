/**
 * Zero-dependency TypeScript SDK for the COVID-19 Contact Tracing QRCode
 * Signin Server API (1.1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-c19qrserver.local-1.1-openapi.json`.
 */
import type {
  ChangePasswordPayload,
  CreateUserPayload,
  CreateUserResponse,
  KeyFailure,
  LoginPayload,
  LoginResponse,
  PasswordResetPayload,
  RequestPasswordResetPayload,
  RequestPasswordResetResponse,
  Signin,
  SigninResponse,
  SigninsQuery,
  UserRecord,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link C19Client}. */
export interface C19ClientOptions {
  /** API root, defaults to `http://c19qrserver.local`. */
  baseUrl?: string;
  /** Static API token sent in the `token` header. */
  token?: string;
  /** Async token supplier, invoked before every request that needs auth. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  /** When `false`, no `token` header is attached (used by `POST /login`). */
  auth?: boolean;
}

/** Error thrown for any non-2xx response or transport failure. */
export class C19ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "C19ApiError";
    this.status = status;
    this.body = body;
  }

  /** The error message reported by the API body, when present. */
  get apiMessage(): string | undefined {
    const body = this.body as Partial<KeyFailure> | undefined;
    return typeof body?.message === "string" ? body.message : undefined;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "http://c19qrserver.local";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof C19ApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Typed client for the COVID-19 Contact Tracing QRCode Signin Server API.
 *
 * Authentication uses the `token` header produced by {@link C19Client.login}.
 */
export class C19Client {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: C19ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof C19ApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    if (opts.auth !== false) {
      const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
      if (bearer) {
        headers.set("token", rejectHeaderInjection(bearer));
      }
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new C19ApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- authentication -----------------------------------------------------

  /** `POST /login` - Log in to get an API token. */
  login(body: LoginPayload): Promise<LoginResponse> {
    return this.request<LoginResponse>("POST", "/login", { body, auth: false });
  }

  /** `POST /logout` - Log out by deleting your token off the server. */
  async logout(): Promise<void> {
    await this.request<void>("POST", "/logout");
  }

  // ---- passwords ----------------------------------------------------------

  /** `POST /changePassword` - Change your password with the old one. */
  async changePassword(body: ChangePasswordPayload): Promise<void> {
    await this.request<void>("POST", "/changePassword", { body });
  }

  /** `POST /requestPasswordReset` - Request a password reset code for a user. */
  requestPasswordReset(body: RequestPasswordResetPayload): Promise<RequestPasswordResetResponse> {
    return this.request<RequestPasswordResetResponse>("POST", "/requestPasswordReset", { body });
  }

  /** `POST /verifyPasswordChange` - Reset a forgotten password using a code. */
  async verifyPasswordChange(body: PasswordResetPayload): Promise<void> {
    await this.request<void>("POST", "/verifyPasswordChange", { body });
  }

  // ---- signins ------------------------------------------------------------

  /** `POST /signin` - Create a new signin record. */
  createSignin(body: Signin): Promise<SigninResponse> {
    return this.request<SigninResponse>("POST", "/signin", { body });
  }

  /** `GET /signins` - List signin objects sorted by signin ID descending. */
  listSignins(query: SigninsQuery = {}): Promise<Signin[]> {
    return this.request<Signin[]>("GET", "/signins", {
      query: { less_than: query.less_than, return_count: query.return_count },
    });
  }

  /** `GET /signin/{signinId}` - Retrieve a signin record. */
  getSignin(signinId: number): Promise<Signin> {
    return this.request<Signin>("GET", "/signin/{signinId}", { pathParams: { signinId } });
  }

  /** `PUT /signin/{signinId}` - Update a signin record. */
  updateSignin(signinId: number, body: Signin): Promise<UserRecord> {
    return this.request<UserRecord>("PUT", "/signin/{signinId}", { pathParams: { signinId }, body });
  }

  /** `DELETE /signin/{signinId}` - Delete a signin record. */
  async deleteSignin(signinId: number): Promise<void> {
    await this.request<void>("DELETE", "/signin/{signinId}", { pathParams: { signinId } });
  }

  // ---- team members -------------------------------------------------------

  /** `POST /user` - Create a team member (user) record. */
  createUser(body: CreateUserPayload): Promise<CreateUserResponse> {
    return this.request<CreateUserResponse>("POST", "/user", { body });
  }

  /** `GET /users` - Retrieve every team member's user record. */
  listUsers(): Promise<UserRecord[]> {
    return this.request<UserRecord[]>("GET", "/users");
  }

  /** `GET /user/{userId}` - Retrieve a team member's user record. */
  getUser(userId: number): Promise<UserRecord> {
    return this.request<UserRecord>("GET", "/user/{userId}", { pathParams: { userId } });
  }

  /** `DELETE /user/{userId}` - Delete a team member's user record. */
  async deleteUser(userId: number): Promise<void> {
    await this.request<void>("DELETE", "/user/{userId}", { pathParams: { userId } });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/changePassword", operationId: "changePassword" },
  { method: "POST", path: "/login", operationId: "login" },
  { method: "POST", path: "/logout", operationId: "logout" },
  { method: "POST", path: "/requestPasswordReset", operationId: "requestPasswordReset" },
  { method: "POST", path: "/signin", operationId: "createSignin" },
  { method: "DELETE", path: "/signin/{signinId}", operationId: "deleteSignin" },
  { method: "GET", path: "/signin/{signinId}", operationId: "getSignin" },
  { method: "PUT", path: "/signin/{signinId}", operationId: "updateSignin" },
  { method: "GET", path: "/signins", operationId: "listSignins" },
  { method: "POST", path: "/user", operationId: "createUser" },
  { method: "DELETE", path: "/user/{userId}", operationId: "deleteUser" },
  { method: "GET", path: "/user/{userId}", operationId: "getUser" },
  { method: "GET", path: "/users", operationId: "listUsers" },
  { method: "POST", path: "/verifyPasswordChange", operationId: "verifyPasswordChange" },
];
