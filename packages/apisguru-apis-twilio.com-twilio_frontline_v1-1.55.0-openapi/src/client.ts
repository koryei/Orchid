/**
 * Zero-dependency TypeScript SDK for the Twilio Frontline v1 REST API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type UserState = "active" | "deactivated";

export interface FrontlineUser {
  sid?: string;
  identity?: string;
  friendly_name?: string;
  avatar?: string;
  is_available?: boolean;
  state?: UserState;
  url?: string;
}

export interface FetchUserParams {
  sid: string;
}

export interface UpdateUserParams {
  sid: string;
  avatar?: string;
  friendlyName?: string;
  isAvailable?: boolean;
  state?: UserState;
}

export interface Credentials {
  accountSid?: string;
  authToken?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions, Credentials {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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
  { method: "GET", path: "/v1/Users/{Sid}", operationId: "FetchUser" },
  { method: "POST", path: "/v1/Users/{Sid}", operationId: "UpdateUser" },
];

const DEFAULT_BASE_URL = "https://frontline-api.twilio.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: Record<string, string>,
  query: Record<string, string | undefined> = {}
): string {
  const base = assertSafeBaseUrl(baseUrl);
  let rel = path;
  for (const [key, value] of Object.entries(pathParams)) {
    rel = rel.split(`{${key}}`).join(encodePathSegment(value));
  }
  if (rel.includes("{") || rel.includes("}")) {
    throw new Error(`Unresolved path template: ${rel}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const normalized = rel.startsWith("/") ? rel : `/${rel}`;
  const url = new URL(`${base.origin}${basePath}${normalized}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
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

function toFormBody(fields: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) {
      params.set(key, value);
    }
  }
  return params.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FrontlineClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly authorization: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.authorization =
      options.accountSid && options.authToken
        ? `Basic ${btoa(`${options.accountSid}:${options.authToken}`)}`
        : undefined;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    body?: string
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, pathParams);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.authorization && !headers.has("Authorization")) {
        headers.set("Authorization", this.authorization);
      }
      if (body !== undefined) {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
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
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** Fetch a frontline user (GET /v1/Users/{Sid}). */
  async fetchUser(params: FetchUserParams): Promise<FrontlineUser> {
    return this.request<FrontlineUser>("GET", "/v1/Users/{Sid}", { Sid: params.sid });
  }

  /** Update an existing frontline user (POST /v1/Users/{Sid}). */
  async updateUser(params: UpdateUserParams): Promise<FrontlineUser> {
    const body = toFormBody({
      Avatar: params.avatar,
      FriendlyName: params.friendlyName,
      IsAvailable: params.isAvailable === undefined ? undefined : String(params.isAvailable),
      State: params.state,
    });
    return this.request<FrontlineUser>("POST", "/v1/Users/{Sid}", { Sid: params.sid }, body);
  }
}

export function createClient(options: ClientOptions = {}): FrontlineClient {
  return new FrontlineClient(options);
}
