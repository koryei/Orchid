/**
 * Zero-dependency TypeScript SDK for the ProxyKingdom API
 * (`apisguru-apis-proxykingdom.com-v1-openapi`).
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
  { method: "GET", path: "/proxy", operationId: "getProxy" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Continent entry of a proxy location. */
export interface Continent {
  readonly code?: string | null;
  readonly name?: string | null;
}

/** Country entry of a proxy location. */
export interface Country {
  readonly code?: string | null;
  readonly name?: string | null;
}

/** Administrative subdivision entry of a proxy location. */
export interface Subdivision {
  readonly code?: string | null;
  readonly name?: string | null;
}

/** Internet service provider of a proxy. */
export interface Isp {
  readonly id?: number;
  readonly name?: string | null;
}

/** Geolocation of a proxy. */
export interface Location {
  readonly accuracyRadius?: number;
  readonly cityName?: string | null;
  readonly continent?: Continent;
  readonly country?: Country;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly postalCode?: string | null;
  readonly subdivisions?: readonly Subdivision[] | null;
  readonly timezone?: string | null;
}

/** Latency measurements of a proxy. */
export interface Timings {
  readonly connectTime?: number;
  readonly firstByteTime?: number;
  readonly responseTime?: number;
}

/** A proxy returned by `GET /proxy`. */
export interface Proxy {
  readonly accessType?: string | null;
  readonly address?: string | null;
  readonly isSsl?: boolean;
  readonly isp?: Isp;
  readonly lastTested?: string | null;
  readonly location?: Location;
  readonly port?: number;
  readonly protocol?: string | null;
  readonly timings?: Timings;
  readonly uptime?: number;
}

/** Filter parameters accepted by {@link OrchidClient.getProxy}. */
export interface ProxyParams {
  token?: string;
  address?: string;
  port?: string;
  protocol?: string;
  accessType?: string;
  responseTime?: string;
  isSsl?: string;
  uptime?: string;
  country?: string;
  continent?: string;
  timezone?: string;
  lastTested?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.proxykingdom.com`. */
  baseUrl?: string;
  /** Default API token sent as the `Token` query parameter. */
  token?: string;
  /** Default value for the required `correlation_id` header. */
  correlationId?: string;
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
  /** Overrides the client-wide `correlation_id` header for this call. */
  correlationId?: string;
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

const DEFAULT_BASE_URL = "https://api.proxykingdom.com";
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

/** Generates a fresh UUID-shaped correlation id without extra dependencies. */
function randomCorrelationId(): string {
  const hex = "0123456789abcdef";
  let out = "";
  for (let i = 0; i < 32; i += 1) {
    out += hex[Math.floor(Math.random() * 16)];
  }
  return `${out.slice(0, 8)}-${out.slice(8, 12)}-4${out.slice(13, 16)}-a${out.slice(17, 20)}-${out.slice(20, 32)}`;
}

/**
 * Typed client for the ProxyKingdom API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.PROXY_TOKEN });
 * const proxy = await client.getProxy({ country: "RO" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly correlationId: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.correlationId = options.correlationId ?? randomCorrelationId();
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

  /** `GET /proxy` — a random proxy matching the given filters. */
  async getProxy(params: ProxyParams = {}, options: RequestOptions = {}): Promise<Proxy> {
    return this.request<Proxy>(
      "GET",
      "/proxy",
      {
        Token: params.token ?? this.token,
        Address: params.address,
        Port: params.port,
        Protocol: params.protocol,
        AccessType: params.accessType,
        ResponseTime: params.responseTime,
        IsSsl: params.isSsl,
        Uptime: params.uptime,
        Country: params.country,
        Continent: params.continent,
        Timezone: params.timezone,
        LastTested: params.lastTested,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        headers.set("correlation_id", sanitizeHeaderValue(options.correlationId ?? this.correlationId));

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
