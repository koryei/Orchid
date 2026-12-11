/**
 * Zero-dependency TypeScript SDK for the Adyen Account API (v6).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 * Every endpoint is one short row of a route table; the SDK methods, the
 * {@link SDK_ENDPOINTS} manifest and the MCP tools are all derived from it.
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

/** Signature of every generated endpoint method. */
export type EndpointMethod = (body: JsonObject, options?: RequestOptions) => Promise<JsonObject>;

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

/** Compact route table: space-separated operation names, one per endpoint. */
const ROUTES =
  "checkAccountHolder closeAccount closeAccountHolder closeStores createAccount createAccountHolder deleteBankAccounts deleteLegalArrangements deletePayoutMethods deleteShareholders deleteSignatories getAccountHolder getTaxForm getUploadedDocuments suspendAccountHolder unSuspendAccountHolder updateAccount updateAccountHolder updateAccountHolderState uploadDocument".split(
    " "
  );

const RETRYABLE = [429, 502, 503, 504];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = ROUTES.map((name) => ({
  method: "POST",
  path: `/${name}`,
  operationId: `post-${name}`,
}));

export type SdkEndpoint = EndpointSpec;

function parseBody(text: string): unknown {
  return text.length === 0 ? undefined : (JSON.parse(text) as unknown);
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function applyHeaders(target: Headers, source: Record<string, string>): void {
  for (const [key, value] of Object.entries(source)) {
    assertHeaderSafe(key, value);
    target.set(key, value);
  }
}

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
    const base = new URL(this.baseUrl);
    if (base.username !== "" || base.password !== "") {
      throw new Error("Refusing to send a request with embedded credentials");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertPathSafe(relative);
    const url = new URL(`${base.pathname.replace(/\/+$/, "")}${relative}`, base.origin);
    assertSameOrigin(url, base.origin);
    return url.toString();
  }

  private ensureToken(): Promise<string> {
    const token = this.authToken;
    return token === null ? this.refreshToken() : Promise.resolve(token);
  }

  /** Single-flight refresh: concurrent callers share one provider call. */
  private refreshToken(): Promise<string> {
    const inflight = this.refreshing;
    if (inflight !== null) {
      return inflight;
    }
    const auth = this.auth;
    if (auth === undefined) {
      return Promise.reject(new Error("No auth provider configured"));
    }
    const pending = auth
      .refreshToken()
      .then((token) => {
        this.authToken = token;
        return token;
      })
      .finally(() => {
        this.refreshing = null;
      });
    this.refreshing = pending;
    return pending;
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
      let used: string | null = null;
      if (this.auth !== undefined && !headers.has("Authorization")) {
        used = await this.ensureToken();
        headers.set("Authorization", `Bearer ${used}`);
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
        if (attempts < this.maxRetries && !(external !== undefined && external.aborted)) {
          await sleep(backoffMs(attempts, null));
          attempts += 1;
          continue;
        }
        throw error instanceof Error ? new Error(redactSecrets(error.message)) : error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }

      const text = await response.text();
      let parsed: unknown;
      let failed = false;
      try {
        parsed = parseBody(text);
      } catch {
        failed = true;
        parsed = text;
      }
      if (response.ok) {
        if (failed) {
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
        if (used !== null && this.authToken === used) {
          this.authToken = null;
        }
        if (used !== null) {
          await this.ensureToken();
        }
        continue;
      }
      if (RETRYABLE.includes(response.status) && attempts < this.maxRetries) {
        attempts += 1;
        await sleep(backoffMs(attempts, response.headers.get("Retry-After")));
        continue;
      }
      throw new AccountApiError(
        `HTTP ${response.status} for ${method} ${path}`,
        response.status,
        parsed
      );
    }
  }

  /** Dispatches one POST to any endpoint path (table-driven MCP entry point). */
  invoke(path: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", path, body, options);
  }
}

/** One typed method per route, generated from the table at module load. */
export interface AccountServiceClient {
  checkAccountHolder: EndpointMethod;
  closeAccount: EndpointMethod;
  closeAccountHolder: EndpointMethod;
  closeStores: EndpointMethod;
  createAccount: EndpointMethod;
  createAccountHolder: EndpointMethod;
  deleteBankAccounts: EndpointMethod;
  deleteLegalArrangements: EndpointMethod;
  deletePayoutMethods: EndpointMethod;
  deleteShareholders: EndpointMethod;
  deleteSignatories: EndpointMethod;
  getAccountHolder: EndpointMethod;
  getTaxForm: EndpointMethod;
  getUploadedDocuments: EndpointMethod;
  suspendAccountHolder: EndpointMethod;
  unSuspendAccountHolder: EndpointMethod;
  updateAccount: EndpointMethod;
  updateAccountHolder: EndpointMethod;
  updateAccountHolderState: EndpointMethod;
  uploadDocument: EndpointMethod;
}

const methods = AccountServiceClient.prototype as unknown as Record<string, EndpointMethod>;
for (const name of ROUTES) {
  methods[name] = function (this: AccountServiceClient, body, options) {
    return this.invoke(`/${name}`, body, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: AccountServiceClientConfig = {}): AccountServiceClient {
  return new AccountServiceClient(config);
}
