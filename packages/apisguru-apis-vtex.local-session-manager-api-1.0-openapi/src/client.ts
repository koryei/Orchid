/**
 * Zero-dependency TypeScript SDK for the VTEX Session Manager API.
 *
 * Every operation declared in the OpenAPI document is exposed as a typed
 * method and listed in {@link SDK_ENDPOINTS}. The implementation relies only
 * on Web Standards (fetch, URL, Headers, AbortController).
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type QueryValue = string | number | boolean | undefined;

export type Query = Record<string, QueryValue>;

/** Structural fetch signature so callers can inject any compatible transport. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A single value stored inside the public session namespace. */
export interface SessionValue {
  value: string;
}

/** Public namespace payload accepted by the create and edit operations. */
export type SessionPublic = Record<string, SessionValue>;

/** Body for `POST /sessions` (operationId `Createnewsession`). */
export interface CreateNewSessionRequest {
  public: SessionPublic;
}

/** Body for `PATCH /sessions` (operationId `Editsession`). */
export interface EditSessionRequest {
  public: SessionPublic;
}

/** Session document returned by the session endpoints. */
export type Session = Record<string, unknown>;

/** Segment document returned by `GET /segments`. */
export type Segment = Record<string, unknown>;

/** Manifest entry describing one OpenAPI operation. */
export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** 100% of the operations declared in the Session Manager OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/segments", operationId: "GetSegment" },
  { method: "GET", path: "/sessions", operationId: "GetSession" },
  { method: "PATCH", path: "/sessions", operationId: "Editsession" },
  { method: "POST", path: "/sessions", operationId: "Createnewsession" },
];

export const DEFAULT_BASE_URL = "https://vtex.local";

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 50;
const DEFAULT_MAX_DELAY_MS = 2000;

/** Error raised for any non-2xx HTTP response. */
export class OrchidApiError extends Error {
  readonly status: number;
  readonly statusText: string;
  readonly body: string;
  readonly retryAfterMs: number | undefined;

  constructor(status: number, statusText: string, body: string, retryAfterMs?: number) {
    const suffix = body ? `: ${body.slice(0, 200)}` : "";
    super(`HTTP ${status}${statusText ? ` ${statusText}` : ""}${suffix}`);
    this.name = "OrchidApiError";
    this.status = status;
    this.statusText = statusText;
    this.body = body;
    this.retryAfterMs = retryAfterMs;
  }
}

export interface ClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: FetchLike;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
}

export interface RequestOptions {
  query?: Query;
  body?: unknown;
  headers?: Record<string, string>;
  maxRetries?: number;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoff(attempt: number, baseDelayMs: number, maxDelayMs: number): number {
  const ceiling = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
  return Math.round(ceiling / 2 + Math.random() * (ceiling / 2));
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, Math.round(seconds * 1000));
  const timestamp = Date.parse(value);
  if (Number.isFinite(timestamp)) return Math.max(0, timestamp - Date.now());
  return undefined;
}

/**
 * Typed client for the VTEX Session Manager API.
 *
 * Retries idempotent-safe failures (408, 425, 429, 5xx) with exponential
 * backoff, honouring the `Retry-After` header when present.
 */
export class SessionManagerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.defaultHeaders = options.headers ?? {};
    const fetchImpl = options.fetch ?? (typeof fetch === "function" ? fetch : undefined);
    if (!fetchImpl) {
      throw new Error("No fetch implementation available: pass options.fetch");
    }
    this.fetchImpl = fetchImpl;
    this.timeoutMs = options.timeoutMs ?? 0;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.maxDelayMs = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;
  }

  /** Builds an absolute request URL, encoding query parameters. */
  buildUrl(path: string, query?: Query): string {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(base + path);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined) continue;
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  /** `GET /segments` (operationId `GetSegment`). */
  getSegment(): Promise<Segment> {
    return this.request<Segment>("GET", "/segments");
  }

  /** `GET /sessions` (operationId `GetSession`). */
  getSession(items: string): Promise<Session> {
    return this.request<Session>("GET", "/sessions", { query: { items } });
  }

  /** `PATCH /sessions` (operationId `Editsession`). */
  editSession(body: EditSessionRequest): Promise<Session> {
    return this.request<Session>("PATCH", "/sessions", { body });
  }

  /** `POST /sessions` (operationId `Createnewsession`). */
  createNewSession(body: CreateNewSessionRequest): Promise<Session> {
    return this.request<Session>("POST", "/sessions", { body });
  }

  /** Low-level request helper used by every typed method. */
  async request<T>(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);
    const headers = new Headers(this.defaultHeaders);
    if (options.headers) {
      for (const [key, value] of Object.entries(options.headers)) headers.set(key, value);
    }
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    if (payload !== undefined && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
    const maxRetries = options.maxRetries ?? this.maxRetries;
    let attempt = 0;

    for (;;) {
      const controller = this.timeoutMs > 0 ? new AbortController() : undefined;
      const timer =
        controller === undefined
          ? undefined
          : setTimeout(() => {
              controller.abort();
            }, this.timeoutMs);
      try {
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller?.signal,
        });
        if (attempt < maxRetries && RETRYABLE_STATUS.has(response.status)) {
          const retryAfterMs = parseRetryAfter(response.headers.get("retry-after"));
          await response.text();
          await delay(retryAfterMs ?? backoff(attempt, this.baseDelayMs, this.maxDelayMs));
          attempt += 1;
          continue;
        }
        return await this.decode<T>(response);
      } catch (error) {
        if (attempt >= maxRetries) throw error;
        await delay(backoff(attempt, this.baseDelayMs, this.maxDelayMs));
        attempt += 1;
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }
    }
  }

  private async decode<T>(response: Response): Promise<T> {
    const text = await response.text();
    if (!response.ok) {
      throw new OrchidApiError(
        response.status,
        response.statusText,
        text,
        parseRetryAfter(response.headers.get("retry-after")),
      );
    }
    if (text.length === 0) {
      return undefined as unknown as T;
    }
    const contentType = response.headers.get("content-type") ?? "";
    const trimmed = text.trimStart();
    if (contentType.includes("json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
      return JSON.parse(text) as T;
    }
    return text as unknown as T;
  }
}

/** Convenience factory mirroring the client constructor. */
export function createClient(options: ClientOptions = {}): SessionManagerClient {
  return new SessionManagerClient(options);
}
