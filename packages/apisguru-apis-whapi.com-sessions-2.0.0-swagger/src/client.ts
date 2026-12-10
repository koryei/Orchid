/**
 * Zero-dependency TypeScript SDK for the William Hill Sessions API
 * (`apisguru-apis-whapi.com-sessions-2.0.0-swagger`).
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
  { method: "POST", path: "/tickets", operationId: "logIn" },
  { method: "DELETE", path: "/tickets/{tgt}", operationId: "logOut" },
  { method: "GET", path: "/tickets/{tgt}", operationId: "validateSession" },
  { method: "GET", path: "/tickets/{tgt}/serviceTicket", operationId: "getServiceTicket" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Credentials used to log a customer in. */
export interface LoginRequest {
  readonly username: string;
  readonly password: string;
  readonly extended?: boolean;
}

/** Session envelope returned by `POST /tickets`. */
export interface Session {
  readonly ticket: string;
  readonly expiryDateTime: string;
  readonly extended?: boolean;
  readonly location?: string;
  readonly temporaryPassword?: boolean;
  readonly temporaryPasswordUrl?: string;
}

/** Result of `DELETE /tickets/{tgt}`. */
export interface LogoutResponse {
  readonly success?: boolean;
}

/** Result of `GET /tickets/{tgt}`. */
export interface TicketValidityResponse {
  readonly valid?: boolean;
}

/** Result of `GET /tickets/{tgt}/serviceTicket`. */
export interface ServiceTicket {
  readonly ticket: string;
  readonly location?: string;
}

/** A single error entry returned by the Sessions API. */
export interface SessionsError {
  readonly code?: string;
  readonly field?: string;
  readonly message?: string;
}

/** Error envelope returned by the Sessions API. */
export interface SessionsErrors {
  readonly errors?: readonly SessionsError[];
}

/** Field-selection parameters shared by most operations. */
export interface FieldSelection {
  fields?: string | readonly string[];
  include?: string | readonly string[];
  exclude?: string | readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Application key sent as the `apiKey` header. */
  apiKey?: string;
  /** Application secret sent as the `apiSecret` header. */
  apiSecret?: string;
  /** Territory sent as the `territory` header (`COM`, `ES` or `IT`). */
  territory?: string;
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

/** Per-call overrides for the shared header/field-selection parameters. */
export interface CallOptions extends FieldSelection, RequestOptions {
  apiKey?: string;
  apiSecret?: string;
  territory?: string;
  languageAsPerTerritory?: boolean;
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

const DEFAULT_BASE_URL = "https://sandbox.whapi.com/v2/sessions";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const TGT_PATTERN = /^[a-zA-Z][a-zA-Z0-9-]{39,100}$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.includes("/") || encoded.includes("..")) {
    throw new Error("Invalid path segment");
  }
  return encoded;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function listParam(value: string | readonly string[] | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "string" ? value : value.join(",");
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
 * Typed client for the William Hill Sessions API.
 *
 * @example
 * const client = new OrchidClient({ apiKey, apiSecret });
 * const session = await client.logIn({ username, password });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiSecret: string | undefined;
  private readonly territory: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
    this.territory = options.territory;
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

  /** `POST /tickets` — logs a customer in and returns an authentication ticket. */
  async logIn(body: LoginRequest, options: CallOptions = {}): Promise<Session> {
    return this.request<Session>("POST", "/tickets", body, this.query(options), options);
  }

  /** `DELETE /tickets/{tgt}` — logs a customer out. */
  async logOut(tgt: string, options: CallOptions = {}): Promise<LogoutResponse> {
    return this.request<LogoutResponse>("DELETE", `/tickets/${this.ticketSegment(tgt)}`, undefined, this.query(options), options);
  }

  /** `GET /tickets/{tgt}` — checks the validity of a session ticket. */
  async validateSession(tgt: string, options: CallOptions = {}): Promise<TicketValidityResponse> {
    return this.request<TicketValidityResponse>(
      "GET",
      `/tickets/${this.ticketSegment(tgt)}`,
      undefined,
      this.query(options),
      options
    );
  }

  /** `GET /tickets/{tgt}/serviceTicket` — obtains a one-time service ticket. */
  async getServiceTicket(tgt: string, target: string, options: CallOptions = {}): Promise<ServiceTicket> {
    if (target.length === 0) {
      throw new Error("target is required");
    }
    return this.request<ServiceTicket>(
      "GET",
      `/tickets/${this.ticketSegment(tgt)}/serviceTicket`,
      undefined,
      { ...this.query(options), target },
      options
    );
  }

  private ticketSegment(tgt: string): string {
    if (!TGT_PATTERN.test(tgt)) {
      throw new Error("Invalid tgt ticket format");
    }
    return encodeSegment(tgt);
  }

  private query(options: CallOptions): Record<string, QueryValue> {
    return {
      fields: listParam(options.fields),
      include: listParam(options.include),
      exclude: listParam(options.exclude),
      languageAsPerTerritory:
        options.languageAsPerTerritory === undefined ? undefined : String(options.languageAsPerTerritory),
    };
  }

  private headerBag(options: CallOptions): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    const apiKey = options.apiKey ?? this.apiKey;
    const apiSecret = options.apiSecret ?? this.apiSecret;
    const territory = options.territory ?? this.territory;
    if (apiKey !== undefined) {
      headers.set("apiKey", sanitizeHeaderValue(apiKey));
    }
    if (apiSecret !== undefined) {
      headers.set("apiSecret", sanitizeHeaderValue(apiSecret));
    }
    if (territory !== undefined) {
      headers.set("territory", sanitizeHeaderValue(territory));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    query: Record<string, QueryValue>,
    options: CallOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.headerBag(options);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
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
