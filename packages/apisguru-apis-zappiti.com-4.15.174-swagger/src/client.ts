/**
 * Zero-dependency TypeScript SDK for the Zappiti Player API
 * (`apisguru-apis-zappiti.com-4.15.174-swagger`).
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
  { method: "POST", path: "/CheckZappitiService", operationId: "post_CheckZappitiService" },
  { method: "POST", path: "/ConnectionDetails", operationId: "post_ConnectionDetails" },
  { method: "POST", path: "/InstallZappitiService", operationId: "post_InstallZappitiService" },
  { method: "POST", path: "/IsAlive", operationId: "post_IsAlive" },
  { method: "POST", path: "/LastMedia", operationId: "post_LastMedia" },
  { method: "POST", path: "/StartVideo", operationId: "post_StartVideo" },
  { method: "POST", path: "/StartZappitiService", operationId: "post_StartZappitiService" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error codes reported by the player service. */
export type ErrorCode =
  | "None"
  | "Failed"
  | "Exist"
  | "NotInstalled"
  | "NotRunning"
  | "Running"
  | "FailToStart"
  | "BadApiKey";

/** Common request envelope: every operation takes a client API key. */
export interface ApiKeyRequest {
  /** Client API key (uuid). */
  ApiKey?: string;
}

/** Request body of `POST /CheckZappitiService`. */
export type CheckZappitiServiceRequest = ApiKeyRequest;

/** Result of `POST /CheckZappitiService`. */
export interface CheckZappitiServiceResult {
  ErrorCode?: ErrorCode;
}

/** Request body of `POST /ConnectionDetails`. */
export type ConnectionDetailsRequest = ApiKeyRequest;

/** Result of `POST /ConnectionDetails`. */
export interface ConnectionDetailsResult {
  AuthKey?: string;
  Collection?: string;
  Email?: string;
  ErrorCode?: ErrorCode;
  ServerIp?: string;
  ServerPort?: number;
}

/** Request body of `POST /InstallZappitiService`. */
export type InstallZappitiServiceRequest = ApiKeyRequest;

/** Result of `POST /InstallZappitiService`. */
export interface InstallZappitiServiceResult {
  ErrorCode?: ErrorCode;
}

/** Request body of `POST /IsAlive`. */
export type IsAliveRequest = ApiKeyRequest;

/** Result of `POST /IsAlive`. */
export interface IsAliveResult {
  ErrorCode?: ErrorCode;
}

/** Request body of `POST /LastMedia`. */
export type LastMediaRequest = ApiKeyRequest;

/** Result of `POST /LastMedia`. */
export interface LastMediaResult {
  Actors?: string[];
  BackgroundUrl?: string;
  Directors?: string[];
  Episode?: number;
  ErrorCode?: ErrorCode;
  PosterUrl?: string;
  Runtime?: number;
  Season?: number;
  Synopsis?: string;
  Title?: string;
  TvShowName?: string;
}

/** Request body of `POST /StartVideo`. */
export interface StartVideoRequest extends ApiKeyRequest {
  /** User auth key (uuid). */
  AuthKey?: string;
  /** Collection id. */
  Collection?: string;
  /** Server IP. */
  Ip?: string;
  /** Id of the video to start (uuid). */
  MediaId?: string;
  /** Server port. */
  Port?: number;
}

/** Result of `POST /StartVideo`. */
export interface StartVideoResult {
  ErrorCode?: ErrorCode;
}

/** Request body of `POST /StartZappitiService`. */
export type StartZappitiServiceRequest = ApiKeyRequest;

/** Result of `POST /StartZappitiService`. */
export interface StartZappitiServiceResult {
  ErrorCode?: ErrorCode;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key injected into every request body. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "http://192.168.1.5:8990";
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
 * Typed client for the Zappiti Player API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "http://192.168.1.5:8990", apiKey });
 * const status = await client.isAlive();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `POST /CheckZappitiService` — check the Zappiti Service app status on the player. */
  async checkZappitiService(
    body: CheckZappitiServiceRequest = {},
    options: RequestOptions = {}
  ): Promise<CheckZappitiServiceResult> {
    return this.request<CheckZappitiServiceResult>(
      "/CheckZappitiService",
      this.withApiKey(body),
      options
    );
  }

  /** `POST /ConnectionDetails` — get the user's login details. */
  async connectionDetails(
    body: ConnectionDetailsRequest = {},
    options: RequestOptions = {}
  ): Promise<ConnectionDetailsResult> {
    return this.request<ConnectionDetailsResult>("/ConnectionDetails", this.withApiKey(body), options);
  }

  /** `POST /InstallZappitiService` — open the install popup for Zappiti Service. */
  async installZappitiService(
    body: InstallZappitiServiceRequest = {},
    options: RequestOptions = {}
  ): Promise<InstallZappitiServiceResult> {
    return this.request<InstallZappitiServiceResult>(
      "/InstallZappitiService",
      this.withApiKey(body),
      options
    );
  }

  /** `POST /IsAlive` — get server status. */
  async isAlive(body: IsAliveRequest = {}, options: RequestOptions = {}): Promise<IsAliveResult> {
    return this.request<IsAliveResult>("/IsAlive", this.withApiKey(body), options);
  }

  /** `POST /LastMedia` — get information about the last media playback. */
  async lastMedia(body: LastMediaRequest = {}, options: RequestOptions = {}): Promise<LastMediaResult> {
    return this.request<LastMediaResult>("/LastMedia", this.withApiKey(body), options);
  }

  /** `POST /StartVideo` — start the playback of the specified video. */
  async startVideo(body: StartVideoRequest = {}, options: RequestOptions = {}): Promise<StartVideoResult> {
    return this.request<StartVideoResult>("/StartVideo", this.withApiKey(body), options);
  }

  /** `POST /StartZappitiService` — start Zappiti Service if not started yet. */
  async startZappitiService(
    body: StartZappitiServiceRequest = {},
    options: RequestOptions = {}
  ): Promise<StartZappitiServiceResult> {
    return this.request<StartZappitiServiceResult>(
      "/StartZappitiService",
      this.withApiKey(body),
      options
    );
  }

  private withApiKey<T extends ApiKeyRequest>(body: T): T {
    if (body.ApiKey !== undefined || this.apiKey === undefined) {
      return body;
    }
    return { ...body, ApiKey: this.apiKey };
  }

  private async request<T>(path: string, body: unknown, options: RequestOptions): Promise<T> {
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

        const response = await this.fetchFn(url, {
          method: "POST",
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
        throw new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: POST ${path}`);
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
