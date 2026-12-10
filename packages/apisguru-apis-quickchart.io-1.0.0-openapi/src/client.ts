/**
 * Zero-dependency TypeScript SDK for the QuickChart API
 * (`apisguru-apis-quickchart.io-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation returns a binary image, so responses are decoded into an
 * {@link ImageResult} carrying the media type and the raw bytes.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/chart", operationId: "get_chart" },
  { method: "POST", path: "/chart", operationId: "post_chart" },
  { method: "GET", path: "/qr", operationId: "get_qr" },
  { method: "POST", path: "/qr", operationId: "post_qr" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Output format accepted by the chart endpoints. */
export type ChartFormat = "png" | "jpg" | "svg" | "webp";

/** Output format accepted by the QR endpoints. */
export type QrFormat = "png" | "svg";

/** Chart.js configuration, either as an object or as a JavaScript expression. */
export type ChartConfig = Record<string, unknown> | string;

/** Query parameters of `GET /chart`. */
export interface GetChartParams {
  readonly chart: ChartConfig;
  readonly width?: number;
  readonly height?: number;
  readonly format?: ChartFormat;
  readonly backgroundColor?: string;
}

/** Body of `POST /chart`. */
export interface PostChartRequest {
  readonly chart: ChartConfig;
  readonly width?: number;
  readonly height?: number;
  readonly format?: ChartFormat;
  readonly backgroundColor?: string;
}

/** Query parameters of `GET /qr`. */
export interface GetQrParams {
  readonly text: string;
  readonly width?: number;
  readonly height?: number;
  readonly format?: QrFormat;
  readonly margin?: number;
}

/** Body of `POST /qr`. */
export interface PostQrRequest {
  readonly text: string;
  readonly width?: number;
  readonly height?: number;
  readonly format?: QrFormat;
  readonly margin?: number;
}

/** Decoded binary response: media type plus the raw image bytes. */
export interface ImageResult {
  readonly contentType: string;
  readonly bytes: Uint8Array;
}

/** Constructor options for {@link QuickChartClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://quickchart.io";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_DIMENSION = 4096;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeDimension(name: string, value: number): number {
  if (!Number.isInteger(value) || value <= 0 || value > MAX_DIMENSION) {
    throw new Error(`${name} must be an integer between 1 and ${MAX_DIMENSION}`);
  }
  return value;
}

function sanitizeChart(chart: ChartConfig): string {
  const raw = typeof chart === "string" ? chart.trim() : JSON.stringify(chart);
  if (raw.length === 0) {
    throw new Error("chart configuration must not be empty");
  }
  if (raw.length > 500_000) {
    throw new Error("chart configuration is too large");
  }
  return raw;
}

function sanitizeText(text: string): string {
  if (text.trim().length === 0) {
    throw new Error("text must not be empty");
  }
  return text;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function buildQuery(query: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = String(value);
    }
  }
  return out;
}

/**
 * Typed client for the QuickChart API.
 *
 * @example
 * const client = new QuickChartClient();
 * const image = await client.getChart({ chart: { type: "bar", data: { labels: ["a"], datasets: [{ data: [1] }] } } });
 */
export class QuickChartClient {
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
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(buildQuery(query))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `GET /chart` — generate a chart image from query parameters. */
  async getChart(params: GetChartParams, options: RequestOptions = {}): Promise<ImageResult> {
    const query: Record<string, QueryValue> = {
      chart: sanitizeChart(params.chart),
      width: params.width === undefined ? undefined : sanitizeDimension("width", params.width),
      height: params.height === undefined ? undefined : sanitizeDimension("height", params.height),
      format: params.format,
      backgroundColor: params.backgroundColor,
    };
    return this.request("GET", "/chart", query, undefined, options);
  }

  /** `POST /chart` — generate a chart image from a JSON body. */
  async postChart(body: PostChartRequest, options: RequestOptions = {}): Promise<ImageResult> {
    return this.request("POST", "/chart", {}, this.chartPayload(body), options);
  }

  /** `GET /qr` — generate a QR code image from query parameters. */
  async getQr(params: GetQrParams, options: RequestOptions = {}): Promise<ImageResult> {
    const query: Record<string, QueryValue> = {
      text: sanitizeText(params.text),
      width: params.width === undefined ? undefined : sanitizeDimension("width", params.width),
      height: params.height === undefined ? undefined : sanitizeDimension("height", params.height),
      format: params.format,
      margin: params.margin === undefined ? undefined : sanitizeDimension("margin", params.margin),
    };
    return this.request("GET", "/qr", query, undefined, options);
  }

  /** `POST /qr` — generate a QR code image from a JSON body. */
  async postQr(body: PostQrRequest, options: RequestOptions = {}): Promise<ImageResult> {
    const payload: Record<string, unknown> = { text: sanitizeText(body.text) };
    if (body.width !== undefined) {
      payload.width = sanitizeDimension("width", body.width);
    }
    if (body.height !== undefined) {
      payload.height = sanitizeDimension("height", body.height);
    }
    if (body.format !== undefined) {
      payload.format = body.format;
    }
    if (body.margin !== undefined) {
      payload.margin = sanitizeDimension("margin", body.margin);
    }
    return this.request("POST", "/qr", {}, payload, options);
  }

  private chartPayload(body: PostChartRequest): Record<string, unknown> {
    const chart = sanitizeChart(body.chart);
    const payload: Record<string, unknown> = {
      chart: typeof body.chart === "string" ? chart : body.chart,
    };
    if (body.width !== undefined) {
      payload.width = sanitizeDimension("width", body.width);
    }
    if (body.height !== undefined) {
      payload.height = sanitizeDimension("height", body.height);
    }
    if (body.format !== undefined) {
      payload.format = body.format;
    }
    if (body.backgroundColor !== undefined) {
      payload.backgroundColor = body.backgroundColor;
    }
    return payload;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<ImageResult> {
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
        headers.set("Accept", "image/png, image/jpeg, image/svg+xml, image/webp");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          const buffer = await response.arrayBuffer();
          const contentType = (response.headers.get("Content-Type") ?? "application/octet-stream")
            .split(";")[0]
            ?.trim() ?? "application/octet-stream";
          return { contentType, bytes: new Uint8Array(buffer) };
        }

        const text = await response.text();
        const parsed = parseErrorBody(text);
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

function parseErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Convenience factory mirroring `new QuickChartClient(options)`. */
export function createClient(options: ClientOptions = {}): QuickChartClient {
  return new QuickChartClient(options);
}
