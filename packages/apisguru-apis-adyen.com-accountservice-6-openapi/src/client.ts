/**
 * Zero-dependency TypeScript SDK for the Adyen Account API (v6).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */
import {
  assertHeaderSafe,
  assertPathSafe,
  assertSameOrigin,
  redactSecrets,
  sanitizePayload,
} from "./security";

/** Loose JSON object shape used for free-form Adyen payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * OAuth token source. `refreshToken` is called at most once at a time: every
 * concurrent caller shares the same in-flight refresh promise.
 */
export interface AuthProvider {
  refreshToken(): Promise<string>;
}

/** Configuration for {@link AccountServiceClient}. */
export interface AccountServiceClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  auth?: AuthProvider;
}

/** Request payload type shared by every account endpoint. */
export type CreateAccountHolderRequest = JsonObject;

/** Document metadata accepted by `/uploadDocument`. */
export type DocumentDetail = JsonObject;

/** Error thrown for every non-2xx response and malformed JSON body. */
export class AccountApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "AccountApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://cal-test.adyen.com/cal/services/Account/v6";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/** Matches a base URL that carries `user:password@` credentials. */
const BASE_USERINFO = /^[a-z][a-z0-9+.-]*:\/\/[^/]*@/i;

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  return JSON.parse(text) as unknown;
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  if (retryAfter !== null) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, 2000);
    }
  }
  return 50 * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function safeMessage(error: unknown): unknown {
  if (error instanceof Error) {
    const message = redactSecrets(error.message);
    if (message !== error.message) {
      return new Error(message);
    }
  }
  return error;
}

function applyHeaders(target: Headers, source: Record<string, string>): void {
  for (const [key, value] of Object.entries(source)) {
    assertHeaderSafe(key, value);
    target.set(key, value);
  }
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/checkAccountHolder", operationId: "post-checkAccountHolder" },
  { method: "POST", path: "/closeAccount", operationId: "post-closeAccount" },
  { method: "POST", path: "/closeAccountHolder", operationId: "post-closeAccountHolder" },
  { method: "POST", path: "/closeStores", operationId: "post-closeStores" },
  { method: "POST", path: "/createAccount", operationId: "post-createAccount" },
  { method: "POST", path: "/createAccountHolder", operationId: "post-createAccountHolder" },
  { method: "POST", path: "/deleteBankAccounts", operationId: "post-deleteBankAccounts" },
  { method: "POST", path: "/deleteLegalArrangements", operationId: "post-deleteLegalArrangements" },
  { method: "POST", path: "/deletePayoutMethods", operationId: "post-deletePayoutMethods" },
  { method: "POST", path: "/deleteShareholders", operationId: "post-deleteShareholders" },
  { method: "POST", path: "/deleteSignatories", operationId: "post-deleteSignatories" },
  { method: "POST", path: "/getAccountHolder", operationId: "post-getAccountHolder" },
  { method: "POST", path: "/getTaxForm", operationId: "post-getTaxForm" },
  { method: "POST", path: "/getUploadedDocuments", operationId: "post-getUploadedDocuments" },
  { method: "POST", path: "/suspendAccountHolder", operationId: "post-suspendAccountHolder" },
  { method: "POST", path: "/unSuspendAccountHolder", operationId: "post-unSuspendAccountHolder" },
  { method: "POST", path: "/updateAccount", operationId: "post-updateAccount" },
  { method: "POST", path: "/updateAccountHolder", operationId: "post-updateAccountHolder" },
  { method: "POST", path: "/updateAccountHolderState", operationId: "post-updateAccountHolderState" },
  { method: "POST", path: "/uploadDocument", operationId: "post-uploadDocument" },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Thin client for the Adyen Account API v6.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff, OAuth
 * single-flight refresh) live in one place so endpoint methods stay one-liners.
 */
export class AccountServiceClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly auth: AuthProvider | undefined;
  private authToken: string | null = null;
  private refreshing: Promise<string> | null = null;

  constructor(config: AccountServiceClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    const extra = config.headers ?? {};
    applyHeaders(new Headers(), extra);
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...extra,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.auth = config.auth;
  }

  /**
   * Resolves a relative endpoint path against the configured base URL.
   * Protocol-relative paths, traversal sequences, credential-bearing base
   * URLs and foreign hosts are rejected (SSRF and path-traversal guard).
   */
  buildUrl(path: string): string {
    if (BASE_USERINFO.test(this.baseUrl)) {
      throw new Error("Refusing to send a request with embedded credentials");
    }
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertPathSafe(relative);
    const url = new URL(`${base.pathname.replace(/\/+$/, "")}${relative}`, base.origin);
    assertSameOrigin(url, base.origin);
    return url.toString();
  }

  private ensureToken(): Promise<string> {
    if (this.authToken !== null) {
      return Promise.resolve(this.authToken);
    }
    return this.refreshToken();
  }

  /** Single-flight refresh: concurrent callers share one provider call. */
  private refreshToken(): Promise<string> {
    if (this.refreshing !== null) {
      return this.refreshing;
    }
    const auth = this.auth;
    if (auth === undefined) {
      return Promise.reject(new Error("No auth provider configured"));
    }
    const pending = auth.refreshToken().then((token) => {
      this.authToken = token;
      return token;
    });
    const tracked = pending.finally(() => {
      this.refreshing = null;
    });
    this.refreshing = tracked;
    return tracked;
  }

  private async request(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    const external = options?.signal ?? this.signal;
    let attempts = 0;
    let authRetried = false;

    for (;;) {
      if (external !== undefined && external.aborted) {
        throw new Error(`Request aborted before ${method} ${path}`);
      }
      const headers = new Headers(this.defaultHeaders);
      applyHeaders(headers, options?.headers ?? {});
      let usedToken: string | null = null;
      if (this.auth !== undefined && !headers.has("Authorization")) {
        usedToken = await this.ensureToken();
        headers.set("Authorization", `Bearer ${usedToken}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
      } catch (error) {
        const callerAborted = external !== undefined && external.aborted;
        if (attempts < this.maxRetries && !callerAborted) {
          await sleep(backoffMs(attempts, null));
          attempts += 1;
          continue;
        }
        throw safeMessage(error);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }

      const text = await response.text();
      let parsed: unknown;
      let parseFailed = false;
      try {
        parsed = parseBody(text);
      } catch {
        parseFailed = true;
        parsed = text;
      }
      if (response.ok) {
        if (parseFailed) {
          throw new AccountApiError(
            `Malformed JSON response for ${method} ${path}`,
            response.status,
            text
          );
        }
        return parsed as JsonObject;
      }
      if (response.status === 401 && this.auth !== undefined && !authRetried) {
        authRetried = true;
        if (usedToken !== null && this.authToken === usedToken) {
          this.authToken = null;
        }
        if (usedToken !== null) {
          await this.ensureToken();
        }
        continue;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempts < this.maxRetries) {
        attempts += 1;
        await sleep(backoffMs(attempts, response.headers.get("Retry-After")));
        continue;
      }
      throw new AccountApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
    }
  }

  /** Dispatches one POST to any endpoint path (table-driven MCP entry point). */
  invoke(path: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", path, body, options);
  }

  checkAccountHolder(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/checkAccountHolder", body, options);
  }

  closeAccount(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/closeAccount", body, options);
  }

  closeAccountHolder(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/closeAccountHolder", body, options);
  }

  closeStores(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/closeStores", body, options);
  }

  createAccount(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/createAccount", body, options);
  }

  createAccountHolder(
    body: CreateAccountHolderRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "/createAccountHolder", body, options);
  }

  deleteBankAccounts(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/deleteBankAccounts", body, options);
  }

  deleteLegalArrangements(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/deleteLegalArrangements", body, options);
  }

  deletePayoutMethods(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/deletePayoutMethods", body, options);
  }

  deleteShareholders(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/deleteShareholders", body, options);
  }

  deleteSignatories(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/deleteSignatories", body, options);
  }

  getAccountHolder(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/getAccountHolder", body, options);
  }

  getTaxForm(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/getTaxForm", body, options);
  }

  getUploadedDocuments(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/getUploadedDocuments", body, options);
  }

  suspendAccountHolder(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/suspendAccountHolder", body, options);
  }

  unSuspendAccountHolder(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/unSuspendAccountHolder", body, options);
  }

  updateAccount(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/updateAccount", body, options);
  }

  updateAccountHolder(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/updateAccountHolder", body, options);
  }

  updateAccountHolderState(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/updateAccountHolderState", body, options);
  }

  uploadDocument(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/uploadDocument", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AccountServiceClientConfig = {}): AccountServiceClient {
  return new AccountServiceClient(config);
}
