/**
 * Zero-dependency TypeScript SDK for the USCANN Authentication API
 * (`apisguru-apis-uscann.net-1.0-swagger`).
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
  { method: "POST", path: "/authentication/forgotPassword", operationId: "forgotPassword" },
  { method: "POST", path: "/authentication/register", operationId: "register" },
  { method: "POST", path: "/authentication/setForgotPassword", operationId: "setForgotPassword" },
  { method: "POST", path: "/authentication/token", operationId: "authenticateUser" },
  { method: "POST", path: "/authentication/validateMailToken", operationId: "validateMailToken" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Schema `EmailModel` — the email of the user requesting a password reset. */
export interface EmailModel {
  readonly email: string;
}

/** Schema `MailToken` — mail token plus the user activity it belongs to. */
export interface MailToken {
  readonly activity: string;
  readonly token: string;
}

/** Schema `ForgotMailToken` — mail token with an optional new password. */
export interface ForgotMailToken extends MailToken {
  readonly password?: string;
}

/** Schema `LoginUser` — credentials used to authenticate a user. */
export interface LoginUser {
  readonly username: string;
  readonly password: string;
}

/** Schema `RegistrationModel` — customer registration form. */
export interface RegistrationModel {
  readonly companyName: string;
  readonly email: string;
  readonly password: string;
  readonly username: string;
  readonly city?: string;
  readonly companyDescription?: string;
  readonly country?: string;
  readonly date1?: string;
  readonly date2?: string;
  readonly date3?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly number1?: number;
  readonly number2?: number;
  readonly number3?: number;
  readonly phone?: string;
  readonly state?: string;
  readonly storage?: string;
  readonly streetAddress?: string;
  readonly string1?: string;
  readonly string2?: string;
  readonly string3?: string;
  readonly zip?: string;
}

/** Schema `ResponseStatus` — operation outcome envelope. */
export interface ResponseStatus {
  readonly code: "success" | "failure";
  readonly message: string;
}

/** Schema `Problem` — RFC 7807 style error payload. */
export interface Problem {
  readonly code: string;
  readonly message: string;
}

/** Schema `JwtResponse` — issued token plus the authenticated user profile. */
export interface JwtResponse {
  readonly token: string;
  readonly type: string;
  readonly activities?: string;
  readonly customerId?: number;
  readonly email?: string;
  readonly fullName?: string;
  readonly partnerId?: number;
  readonly role?: string;
  readonly settings?: string;
  readonly userId?: number;
  readonly username?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization` on every request. */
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

const DEFAULT_BASE_URL = "https://apibeta.uscann.net/apiv1";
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
 * Typed client for the USCANN Authentication API.
 *
 * @example
 * const client = new OrchidClient();
 * const jwt = await client.authenticateUser({ username: "ada", password: "secret" });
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

  /** `POST /authentication/forgotPassword` — send a password reset email. */
  async forgotPassword(body: EmailModel, options: RequestOptions = {}): Promise<ResponseStatus> {
    return this.request<ResponseStatus>("POST", "/authentication/forgotPassword", body, options);
  }

  /** `POST /authentication/register` — register a new customer. */
  async register(body: RegistrationModel, options: RequestOptions = {}): Promise<ResponseStatus> {
    return this.request<ResponseStatus>("POST", "/authentication/register", body, options);
  }

  /** `POST /authentication/setForgotPassword` — validate the mail token and set a new password. */
  async setForgotPassword(body: ForgotMailToken, options: RequestOptions = {}): Promise<ResponseStatus> {
    return this.request<ResponseStatus>("POST", "/authentication/setForgotPassword", body, options);
  }

  /** `POST /authentication/token` — authenticate a user and return the JWT. */
  async authenticateUser(body: LoginUser, options: RequestOptions = {}): Promise<JwtResponse> {
    return this.request<JwtResponse>("POST", "/authentication/token", body, options);
  }

  /** `POST /authentication/validateMailToken` — validate a mail token. */
  async validateMailToken(body: MailToken, options: RequestOptions = {}): Promise<ResponseStatus> {
    return this.request<ResponseStatus>("POST", "/authentication/validateMailToken", body, options);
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
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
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
