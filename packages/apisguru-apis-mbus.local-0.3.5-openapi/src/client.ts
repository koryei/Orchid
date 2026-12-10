/**
 * Zero-dependency TypeScript SDK for the M-Bus HTTPD API
 * (`apisguru-apis-mbus.local-0.3.5-openapi`).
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
  { method: "GET", path: "/mbus/api", operationId: "mbus_api" },
  { method: "POST", path: "/mbus/get/{device}/{baudrate}/{address}", operationId: "get" },
  { method: "POST", path: "/mbus/getMulti/{device}/{baudrate}/{address}/{maxframes}", operationId: "getMulti" },
  { method: "GET", path: "/mbus/hat", operationId: "hat" },
  { method: "POST", path: "/mbus/hat/off", operationId: "hatOff" },
  { method: "POST", path: "/mbus/hat/on", operationId: "hatOn" },
  { method: "POST", path: "/mbus/scan/{device}/{baudrate}", operationId: "scan" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Valid M-Bus baudrates. */
export type Baudrate = 300 | 600 | 1200 | 2400 | 4800 | 9600;

/** Raspberry Pi M-Bus master hat information returned by `GET /mbus/hat`. */
export interface HatInfo {
  readonly product?: string;
  readonly productId?: string;
  readonly productVer?: string;
  readonly uuid?: string;
  readonly vendor?: string;
}

/** Parameters accepted by {@link OrchidClient.get}. */
export interface GetParams {
  /** Serial device without the `/dev/` prefix, e.g. `ttyAMA0`. */
  device: string;
  /** Baudrate used to talk to the M-Bus devices. */
  baudrate: Baudrate;
  /** Slave address (primary or secondary). */
  address: string;
}

/** Parameters accepted by {@link OrchidClient.getMulti}. */
export interface GetMultiParams extends GetParams {
  /** Max frames to listen for (1-250). */
  maxframes: number;
}

/** Parameters accepted by {@link OrchidClient.scan}. */
export interface ScanParams {
  /** Serial device without the `/dev/` prefix, e.g. `ttyAMA0`. */
  device: string;
  /** Baudrate used to talk to the M-Bus devices. */
  baudrate: Baudrate;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "http://mbus.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const VALID_BAUDRATES: readonly number[] = [300, 600, 1200, 2400, 4800, 9600];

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

function checkBaudrate(baudrate: number): void {
  if (!VALID_BAUDRATES.includes(baudrate)) {
    throw new Error(`Baudrate ${baudrate} is invalid`);
  }
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path segment must not be empty");
  }
  return encodeURIComponent(value);
}

function isJsonContentType(contentType: string): boolean {
  const lower = contentType.toLowerCase();
  return lower.includes("application/json") || lower.includes("+json");
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (isJsonContentType(contentType)) {
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
    }
  }
  return text;
}

/**
 * Typed client for the M-Bus HTTPD API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "http://mbus.local" });
 * const hat = await client.hat();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /mbus/api` — returns this API specification as YAML text. */
  async mbusApi(options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/mbus/api", {}, options);
  }

  /** `POST /mbus/get/{device}/{baudrate}/{address}` — read one slave as XML. */
  async get(params: GetParams, options: RequestOptions = {}): Promise<string> {
    checkBaudrate(params.baudrate);
    const path = `/mbus/get/${encodeSegment(params.device)}/${params.baudrate}/${encodeSegment(params.address)}`;
    return this.request<string>("POST", path, {}, options);
  }

  /** `POST /mbus/getMulti/{device}/{baudrate}/{address}/{maxframes}` — read several frames. */
  async getMulti(params: GetMultiParams, options: RequestOptions = {}): Promise<string> {
    checkBaudrate(params.baudrate);
    if (!Number.isInteger(params.maxframes) || params.maxframes < 1 || params.maxframes > 250) {
      throw new Error(`maxframes ${params.maxframes} is out of range (1-250)`);
    }
    const path =
      `/mbus/getMulti/${encodeSegment(params.device)}/${params.baudrate}/` +
      `${encodeSegment(params.address)}/${params.maxframes}`;
    return this.request<string>("POST", path, {}, options);
  }

  /** `GET /mbus/hat` — Raspberry Pi hat information as JSON. */
  async hat(options: RequestOptions = {}): Promise<HatInfo> {
    return this.request<HatInfo>("GET", "/mbus/hat", {}, options);
  }

  /** `POST /mbus/hat/off` — turns off power to the M-Bus. */
  async hatOff(options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/mbus/hat/off", {}, options);
  }

  /** `POST /mbus/hat/on` — turns on power to the M-Bus. */
  async hatOn(options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/mbus/hat/on", {}, options);
  }

  /** `POST /mbus/scan/{device}/{baudrate}` — scan a device for slaves. */
  async scan(params: ScanParams, options: RequestOptions = {}): Promise<string> {
    checkBaudrate(params.baudrate);
    const path = `/mbus/scan/${encodeSegment(params.device)}/${params.baudrate}`;
    return this.request<string>("POST", path, {}, options);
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
        headers.set("Accept", "application/json, application/xml, text/plain, text/x-yaml");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        const parsed = parseBody(text, contentType, response.ok);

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
