/**
 * Zero-dependency TypeScript SDK for the Tradeworks (magick.nu) REST API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type ApiResponse = JsonValue | undefined;

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface PasswordDTO {
  newPassword?: string;
  oldPassword?: string;
}

export interface TradingAccount {
  brokerServer?: string;
  magickUsername?: string;
  password?: string;
  username?: string;
}

export interface UserDTO {
  affiliateId?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  password?: string;
  subscriptionType?: string;
  username?: string;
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
  username?: string;
  password?: string;
}

export interface UpdateTradingAccountPasswordParams {
  username: string;
  brokerserver: string;
  mt4username: string;
  password: PasswordDTO;
}

export interface UpdateUserPasswordParams {
  username: string;
  password: PasswordDTO;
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
  {
    method: "GET",
    path: "/strategies/strategyId/{strategyId}",
    operationId: "getStrategiesStrategyIdStrategyId",
  },
  { method: "GET", path: "/strategies/templates", operationId: "getStrategiesTemplates" },
  { method: "POST", path: "/tradingAccounts", operationId: "postTradingAccounts" },
  {
    method: "PUT",
    path: "/tradingAccounts/password/{username}/{brokerserver}/{mt4username}",
    operationId: "putTradingAccountsPasswordUsernameBrokerserverMt4username",
  },
  { method: "POST", path: "/users", operationId: "postUsers" },
  { method: "GET", path: "/users/email/{email}", operationId: "getUsersEmailEmail" },
  { method: "PUT", path: "/users/password/{username}", operationId: "putUsersPasswordUsername" },
  { method: "GET", path: "/users/username/{username}", operationId: "getUsersUsernameUsername" },
];

const DEFAULT_BASE_URL = "http://devui.magick.nu/rest";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathParam(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Path parameter "${name}" must be a non-empty string`);
  }
  const decoded = value;
  if (decoded === "." || decoded === "..") {
    throw new Error(`Path parameter "${name}" must not be a relative path segment`);
  }
  if (/[/\\]/.test(decoded) || /[\u0000-\u001f\u007f]/.test(decoded)) {
    throw new Error(`Path parameter "${name}" contains forbidden characters`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}"`);
    }
    return encodePathParam(name, value);
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function basicAuthHeader(username: string, password: string): string {
  const raw = `${username}:${password}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  method: string;
  path: string;
  query?: Record<string, string | undefined>;
  body?: unknown;
}

export class TradeworksClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.username !== undefined && options.password !== undefined) {
      headers.Authorization = basicAuthHeader(options.username, options.password);
    }
    this.headers = headers;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T = ApiResponse>(options: RequestOptions): Promise<T> {
    const { method, path, query = {}, body } = options;
    const url = buildUrl(this.baseUrl, path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
        headers.set("Accept", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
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
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text
              );
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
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

  /** Get Strategy by ID (GET /strategies/strategyId/{strategyId}). */
  async getStrategy(strategyId: string): Promise<ApiResponse> {
    return this.request({
      method: "GET",
      path: fillPath("/strategies/strategyId/{strategyId}", { strategyId }),
    });
  }

  /** Get all Template Strategies (GET /strategies/templates). */
  async getTemplateStrategies(): Promise<ApiResponse> {
    return this.request({ method: "GET", path: "/strategies/templates" });
  }

  /** Add a Trading Account (POST /tradingAccounts). */
  async addTradingAccount(account: TradingAccount): Promise<ApiResponse> {
    return this.request({ method: "POST", path: "/tradingAccounts", body: account });
  }

  /** Update MT4 Account Password (PUT /tradingAccounts/password/{username}/{brokerserver}/{mt4username}). */
  async updateTradingAccountPassword(
    params: UpdateTradingAccountPasswordParams
  ): Promise<ApiResponse> {
    return this.request({
      method: "PUT",
      path: fillPath("/tradingAccounts/password/{username}/{brokerserver}/{mt4username}", {
        username: params.username,
        brokerserver: params.brokerserver,
        mt4username: params.mt4username,
      }),
      body: params.password,
    });
  }

  /** Create a new Tradeworks User (POST /users). */
  async createUser(user: UserDTO): Promise<ApiResponse> {
    return this.request({ method: "POST", path: "/users", body: user });
  }

  /** Check if email is available (GET /users/email/{email}). */
  async checkEmailAvailable(email: string): Promise<ApiResponse> {
    return this.request({ method: "GET", path: fillPath("/users/email/{email}", { email }) });
  }

  /** Update user's password (PUT /users/password/{username}). */
  async updateUserPassword(params: UpdateUserPasswordParams): Promise<ApiResponse> {
    return this.request({
      method: "PUT",
      path: fillPath("/users/password/{username}", { username: params.username }),
      body: params.password,
    });
  }

  /** Check if username is available (GET /users/username/{username}). */
  async checkUsernameAvailable(username: string): Promise<ApiResponse> {
    return this.request({
      method: "GET",
      path: fillPath("/users/username/{username}", { username }),
    });
  }
}

export function createClient(options: ClientOptions = {}): TradeworksClient {
  return new TradeworksClient(options);
}
