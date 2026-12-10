/**
 * Zero-dependency TypeScript SDK for the Okta User API
 * (`apisguru-apis-okta.local-1.0.0-openapi`).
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
  { method: "GET", path: "/api/v1/users", operationId: "findUser" },
  { method: "POST", path: "/api/v1/users", operationId: "createUserInGroup" },
  { method: "GET", path: "/api/v1/users/me", operationId: "getCurrentUser" },
  { method: "GET", path: "/api/v1/users/{userId}", operationId: "getUser" },
  { method: "PUT", path: "/api/v1/users/{userId}", operationId: "setRecoveryCredential" },
  { method: "GET", path: "/api/v1/users/{userId}/appLinks", operationId: "getAssignedAppLinks" },
  {
    method: "POST",
    path: "/api/v1/users/{userId}/credentials/change_password",
    operationId: "changePassword",
  },
  {
    method: "POST",
    path: "/api/v1/users/{userId}/credentials/change_recovery_question",
    operationId: "changeRecoveryQuestion",
  },
  {
    method: "POST",
    path: "/api/v1/users/{userId}/credentials/forgot_password",
    operationId: "forgotPassword(oneTimeCode)",
  },
  { method: "GET", path: "/api/v1/users/{userId}/groups", operationId: "getGroupsForUser" },
  { method: "POST", path: "/api/v1/users/{userId}/lifecycle/activate", operationId: "activateUser" },
  {
    method: "POST",
    path: "/api/v1/users/{userId}/lifecycle/deactivate",
    operationId: "deactivateUser",
  },
  {
    method: "POST",
    path: "/api/v1/users/{userId}/lifecycle/expire_password",
    operationId: "setTempPassword",
  },
  {
    method: "POST",
    path: "/api/v1/users/{userId}/lifecycle/reset_factors",
    operationId: "resetFactors",
  },
  {
    method: "POST",
    path: "/api/v1/users/{userId}/lifecycle/reset_password",
    operationId: "resetPassword",
  },
  { method: "POST", path: "/api/v1/users/{userId}/lifecycle/suspend", operationId: "suspendUser" },
  { method: "POST", path: "/api/v1/users/{userId}/lifecycle/unlock", operationId: "unlockUser" },
  {
    method: "POST",
    path: "/api/v1/users/{userId}/lifecycle/unsuspend",
    operationId: "unsuspendUser",
  },
  { method: "DELETE", path: "/api/v1/users/{userId}/sessions", operationId: "clearUserSessions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loosely-typed Okta resource: the OpenAPI document declares no response schemas. */
export interface OktaResource {
  readonly [key: string]: unknown;
}

/** Body accepted by `POST /api/v1/users`. */
export interface CreateUserBody {
  groupIds?: readonly string[];
  profile?: {
    email?: string;
    firstName?: string;
    lastName?: string;
    login?: string;
  };
}

/** Body accepted by `PUT /api/v1/users/{userId}`. */
export interface RecoveryCredentialBody {
  credentials?: {
    recovery_question?: { question?: string; answer?: string };
  };
}

/** Body accepted by `POST /api/v1/users/{userId}/credentials/change_password`. */
export interface ChangePasswordBody {
  oldPassword?: { value?: string };
  newPassword?: { value?: string };
}

/** Body accepted by `POST /api/v1/users/{userId}/credentials/change_recovery_question`. */
export interface ChangeRecoveryQuestionBody {
  password?: { value?: string };
  recovery_question?: { question?: string; answer?: string };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API token sent in the `Authorization` header. */
  apiToken?: string;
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

const DEFAULT_BASE_URL = "http://okta.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.includes("%2F") || encoded.includes("%5C")) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encoded;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return {};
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
 * Typed client for the Okta User API.
 *
 * @example
 * const client = new OrchidClient({ apiToken: process.env.OKTA_TOKEN });
 * const me = await client.getCurrentUser();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiToken = options.apiToken;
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

  /** `GET /api/v1/users` — find a user by query. */
  findUser(params: { q?: string } = {}, options: RequestOptions = {}): Promise<OktaResource[]> {
    return this.request<OktaResource[]>("GET", "/api/v1/users", { q: params.q }, undefined, options);
  }

  /** `POST /api/v1/users` — create a user, optionally inside groups. */
  createUserInGroup(
    body: CreateUserBody = {},
    params: { activate?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      "/api/v1/users",
      { activate: params.activate },
      body,
      options
    );
  }

  /** `GET /api/v1/users/me` — the caller's own user record. */
  getCurrentUser(options: RequestOptions = {}): Promise<OktaResource> {
    return this.request<OktaResource>("GET", "/api/v1/users/me", {}, undefined, options);
  }

  /** `GET /api/v1/users/{userId}` — one user by id. */
  getUser(userId: string, options: RequestOptions = {}): Promise<OktaResource> {
    return this.request<OktaResource>(
      "GET",
      this.userPath(userId),
      {},
      undefined,
      options
    );
  }

  /** `PUT /api/v1/users/{userId}` — set a recovery credential. */
  setRecoveryCredential(
    userId: string,
    body: RecoveryCredentialBody = {},
    options: RequestOptions = {}
  ): Promise<OktaResource> {
    return this.request<OktaResource>("PUT", this.userPath(userId), {}, body, options);
  }

  /** `GET /api/v1/users/{userId}/appLinks` — app links assigned to a user. */
  getAssignedAppLinks(userId: string, options: RequestOptions = {}): Promise<OktaResource[]> {
    return this.request<OktaResource[]>(
      "GET",
      `${this.userPath(userId)}/appLinks`,
      {},
      undefined,
      options
    );
  }

  /** `POST /api/v1/users/{userId}/credentials/change_password`. */
  changePassword(
    userId: string,
    body: ChangePasswordBody = {},
    options: RequestOptions = {}
  ): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      `${this.userPath(userId)}/credentials/change_password`,
      {},
      body,
      options
    );
  }

  /** `POST /api/v1/users/{userId}/credentials/change_recovery_question`. */
  changeRecoveryQuestion(
    userId: string,
    body: ChangeRecoveryQuestionBody = {},
    options: RequestOptions = {}
  ): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      `${this.userPath(userId)}/credentials/change_recovery_question`,
      {},
      body,
      options
    );
  }

  /** `POST /api/v1/users/{userId}/credentials/forgot_password`. */
  forgotPasswordOneTimeCode(
    userId: string,
    params: { sendEmail?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      `${this.userPath(userId)}/credentials/forgot_password`,
      { sendEmail: params.sendEmail },
      undefined,
      options
    );
  }

  /** `GET /api/v1/users/{userId}/groups` — groups a user belongs to. */
  getGroupsForUser(userId: string, options: RequestOptions = {}): Promise<OktaResource[]> {
    return this.request<OktaResource[]>(
      "GET",
      `${this.userPath(userId)}/groups`,
      {},
      undefined,
      options
    );
  }

  /** `POST /api/v1/users/{userId}/lifecycle/activate`. */
  activateUser(
    userId: string,
    params: { sendEmail?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      `${this.userPath(userId)}/lifecycle/activate`,
      { sendEmail: params.sendEmail },
      undefined,
      options
    );
  }

  /** `POST /api/v1/users/{userId}/lifecycle/deactivate`. */
  deactivateUser(userId: string, options: RequestOptions = {}): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      `${this.userPath(userId)}/lifecycle/deactivate`,
      {},
      undefined,
      options
    );
  }

  /** `POST /api/v1/users/{userId}/lifecycle/expire_password`. */
  setTempPassword(
    userId: string,
    params: { tempPassword?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      `${this.userPath(userId)}/lifecycle/expire_password`,
      { tempPassword: params.tempPassword },
      undefined,
      options
    );
  }

  /** `POST /api/v1/users/{userId}/lifecycle/reset_factors`. */
  resetFactors(userId: string, options: RequestOptions = {}): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      `${this.userPath(userId)}/lifecycle/reset_factors`,
      {},
      undefined,
      options
    );
  }

  /** `POST /api/v1/users/{userId}/lifecycle/reset_password`. */
  resetPassword(
    userId: string,
    params: { sendEmail?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      `${this.userPath(userId)}/lifecycle/reset_password`,
      { sendEmail: params.sendEmail },
      undefined,
      options
    );
  }

  /** `POST /api/v1/users/{userId}/lifecycle/suspend`. */
  suspendUser(userId: string, options: RequestOptions = {}): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      `${this.userPath(userId)}/lifecycle/suspend`,
      {},
      undefined,
      options
    );
  }

  /** `POST /api/v1/users/{userId}/lifecycle/unlock`. */
  unlockUser(userId: string, options: RequestOptions = {}): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      `${this.userPath(userId)}/lifecycle/unlock`,
      {},
      undefined,
      options
    );
  }

  /** `POST /api/v1/users/{userId}/lifecycle/unsuspend`. */
  unsuspendUser(userId: string, options: RequestOptions = {}): Promise<OktaResource> {
    return this.request<OktaResource>(
      "POST",
      `${this.userPath(userId)}/lifecycle/unsuspend`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /api/v1/users/{userId}/sessions` — clear all of a user's sessions. */
  clearUserSessions(userId: string, options: RequestOptions = {}): Promise<OktaResource> {
    return this.request<OktaResource>(
      "DELETE",
      `${this.userPath(userId)}/sessions`,
      {},
      undefined,
      options
    );
  }

  private userPath(userId: string): string {
    return `/api/v1/users/${encodePathParam("userId", userId)}`;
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
        headers.set("Accept", "application/json");
        if (this.apiToken !== undefined) {
          headers.set("Authorization", `SSWS ${sanitizeHeaderValue(this.apiToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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
