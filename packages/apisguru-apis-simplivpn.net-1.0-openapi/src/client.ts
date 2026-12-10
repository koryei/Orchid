/**
 * Zero-dependency TypeScript SDK for the SimpliVPN API.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 *
 * Authentication is a bearer credential sent in the `Authorization` header:
 * an admin API key for account provisioning, or the user token returned by
 * `POST /login` (valid for seven days) for everything else.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ApiResponse {
  readonly status: number;
  readonly body: unknown;
}

export interface UsernameParams {
  username: string;
}

export interface RegisterParams {
  username: string;
  password: string;
  await?: boolean;
}

export interface LoginParams {
  username: string;
  password: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  token?: string;
  apiKey?: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/disable-user", operationId: "DisableUser" },
  { method: "POST", path: "/enable-user", operationId: "EnableUser" },
  { method: "POST", path: "/login", operationId: "Login" },
  { method: "POST", path: "/register", operationId: "Register" },
  { method: "GET", path: "/server-summaries", operationId: "GetServerSummaries" },
  { method: "GET", path: "/servers", operationId: "GetServers" },
  { method: "POST", path: "/username-available", operationId: "UsernameAvailable" },
];

const DEFAULT_BASE_URL = "https://api.simplivpn.net";
const TOKEN_KEYS = ["token", "accessToken", "access_token", "jwt"] as const;
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function requireText(value: string, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${field} must be a non-empty string`);
  }
  return value;
}

function extractToken(body: unknown): string | undefined {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return undefined;
  const record = body as Record<string, unknown>;
  for (const key of TOKEN_KEYS) {
    const value = record[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return undefined;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SimpliVpnClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private token: string | undefined;
  private apiKey: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.token = options.token;
    this.apiKey = options.apiKey;
  }

  /** Store the bearer token returned by `POST /login`. */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  /** Store the admin API key used by `POST /register` and `POST /username-available`. */
  setApiKey(apiKey: string | undefined): void {
    this.apiKey = apiKey;
  }

  /** The credential currently used for authenticated calls, if any. */
  get credential(): string | undefined {
    return this.token ?? this.apiKey;
  }

  private credentialFor(auth: "user" | "admin" | "none"): string | undefined {
    if (auth === "none") return undefined;
    if (auth === "admin") return this.apiKey ?? this.token;
    return this.token ?? this.apiKey;
  }

  private buildHeaders(auth: "user" | "admin" | "none", hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    const credential = this.credentialFor(auth);
    if (credential !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(credential)}`);
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async request(
    method: string,
    path: string,
    auth: "user" | "admin" | "none",
    body?: unknown
  ): Promise<ApiResponse> {
    const url = buildUrl(this.baseUrl, path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = {
          method,
          headers: this.buildHeaders(auth, payload !== undefined),
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return { status: response.status, body: parsed };
        }
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        const retryable =
          !(error instanceof ApiError) || RETRYABLE_STATUSES.has(error.status) || error.status >= 500;
        if (retryable && attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Disable a user's VPN access (POST /disable-user). */
  async disableUser(params: UsernameParams): Promise<ApiResponse> {
    const username = requireText(params.username, "username");
    return this.request("POST", "/disable-user", "user", { username });
  }

  /** Enable a user's VPN access using that user's bearer token (POST /enable-user). */
  async enableUser(params: UsernameParams): Promise<ApiResponse> {
    const username = requireText(params.username, "username");
    return this.request("POST", "/enable-user", "user", { username });
  }

  /** Log a user in and cache the returned bearer token (POST /login). */
  async login(params: LoginParams): Promise<ApiResponse> {
    const username = requireText(params.username, "username");
    const password = requireText(params.password, "password");
    const result = await this.request("POST", "/login", "none", { username, password });
    const token = extractToken(result.body);
    if (token !== undefined) {
      this.token = token;
    }
    return result;
  }

  /** Register a VPN user account with the admin API key (POST /register). */
  async register(params: RegisterParams): Promise<ApiResponse> {
    const username = requireText(params.username, "username");
    const password = requireText(params.password, "password");
    const payload: RegisterParams = { username, password };
    if (params.await !== undefined) {
      payload.await = params.await;
    }
    return this.request("POST", "/register", "admin", payload);
  }

  /** Per-server summary list (GET /server-summaries). */
  async getServerSummaries(): Promise<ApiResponse> {
    return this.request("GET", "/server-summaries", "user");
  }

  /** Full server list (GET /servers). */
  async getServers(): Promise<ApiResponse> {
    return this.request("GET", "/servers", "user");
  }

  /** Check whether a username is free before registering (POST /username-available). */
  async usernameAvailable(params: UsernameParams): Promise<ApiResponse> {
    const username = requireText(params.username, "username");
    return this.request("POST", "/username-available", "admin", { username });
  }
}

export function createClient(options: ClientOptions = {}): SimpliVpnClient {
  return new SimpliVpnClient(options);
}
