/**
 * Zero-dependency TypeScript SDK for the Image-Charts API
 * (`apisguru-apis-image-charts.com-6.1.19-swagger`).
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
  { method: "GET", path: "/chart", operationId: "getChart" },
  { method: "GET", path: "/chart.js/2.8.0", operationId: "getChartjs280" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any query-string value, including repeated parameters. */
export type QueryInput = Record<string, QueryValue | readonly QueryValue[]>;

/** Chart type accepted by the `cht` parameter. */
export type ChartType =
  | "bvs"
  | "bvg"
  | "bhs"
  | "bhg"
  | "bvo"
  | "p"
  | "p3"
  | "pc"
  | "pd"
  | "ls"
  | "lc"
  | "lxy"
  | "ls:nda"
  | "lc:nda"
  | "lxy:nda"
  | "pa"
  | "bb"
  | "gv"
  | "gv:dot"
  | "gv:neato"
  | "gv:circo"
  | "gv:fdp"
  | "gv:osage"
  | "gv:twopi"
  | "qr"
  | "r";

/** Parameters of `GET /chart` (Image-Charts classic chart syntax). */
export interface ChartParams {
  /** Chart type (`cht`), required by the API. */
  cht: ChartType | string;
  /** Chart data (`chd`), e.g. `a:-100,200.5` or `t:10,20|15,25`. */
  chd?: string;
  /** Data format with custom scaling (`chds`). */
  chds?: string;
  /** QRCode data encoding (`choe`). */
  choe?: "UTF-8";
  /** QRCode error correction level and optional margin (`chld`). */
  chld?: string;
  /** Axis data-range (`chxr`). */
  chxr?: string;
  /** Axis label positions (`chxp`). */
  chxp?: string;
  /** Image output format (`chof`): `.png`, `.svg` or `.gif`. */
  chof?: string;
  /** Chart size (`chs`), `<width>x<height>`. */
  chs?: string;
  /** Legend text for each series (`chdl`). */
  chdl?: string;
  /** Legend text color and font size (`chdls`). */
  chdls?: string;
  /** Solid or dotted grid lines (`chg`). */
  chg?: string;
  /** Series colors (`chco`). */
  chco?: string;
  /** Chart title (`chtt`). */
  chtt?: string;
  /** Chart title colors and font size (`chts`). */
  chts?: string;
  /** Visible axes (`chxt`). */
  chxt?: string;
  /** Custom string axis labels (`chxl`). */
  chxl?: string;
  /** Axis label styles (`chxs`). */
  chxs?: string;
  /** Compound charts and line fills (`chm`). */
  chm?: string;
  /** Line thickness and solid/dashed style (`chls`). */
  chls?: string;
  /** Bar, pie slice, doughnut slice and polar slice chart labels (`chl`). */
  chl: string;
  /** Position and style of labels on data (`chlps`). */
  chlps?: string;
  /** Chart margins (`chma`). */
  chma?: string;
  /** Legend position and entry order (`chdlp`). */
  chdlp?: string;
  /** Background fills (`chf`). */
  chf?: string;
  /** Bar width and spacing (`chbh`). */
  chbh?: string;
  /** Bar corner radius (`chbr`). */
  chbr?: string;
  /** GIF animation configuration (`chan`). */
  chan?: string;
  /** Doughnut chart inside label (`chli`). */
  chli?: string;
  /** Enterprise `account_id` (`icac`). */
  icac?: string;
  /** HMAC-SHA256 signature activating paid features (`ichm`). */
  ichm?: string;
  /** Default font family from Google Fonts (`icff`). */
  icff?: string;
  /** Default font style for all text (`icfs`). */
  icfs?: "normal" | "italic";
  /** Localization ISO 639-1 code (`iclocale`). */
  iclocale?: "fr" | "de" | "en";
  /** Force the watermark to be displayed (`icwt`). */
  icwt?: boolean | "0" | "1";
  /** Retina mode (`icretina`). */
  icretina?: "0" | "1";
  /** Background color for QR codes (`icqrb`). */
  icqrb?: string;
  /** Foreground color for QR codes (`icqrf`).
   */
  icqrf?: string;
}

/** Parameters of `GET /chart.js/2.8.0` (Chart.js rendering). */
export interface ChartJsParams {
  /** Chart.js configuration object as a JavaScript or JSON string (`c`). */
  c?: string;
  /** Chart.js configuration object as a JavaScript or JSON string (`chart`). */
  chart?: string;
  /** Width of the chart in pixels (`width`). */
  width?: number;
  /** Height of the chart in pixels (`height`). */
  height?: number;
  /** Background of the chart canvas (`backgroundColor`). */
  backgroundColor?: string;
  /** Background of the chart canvas, abbreviated (`bkg`). */
  bkg?: string;
  /** Encoding of the `chart` parameter (`encoding`). */
  encoding?: "url" | "base64";
  /** Enterprise `account_id` (`icac`). */
  icac?: string;
  /** HMAC-SHA256 signature activating paid features (`ichm`). */
  ichm?: string;
  /** Retina mode (`icretina`). */
  icretina?: "0" | "1";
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

/** Image bytes plus the content type returned by the chart endpoints. */
export interface ChartImage {
  readonly contentType: string;
  readonly bytes: Uint8Array;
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

const DEFAULT_BASE_URL = "https://image-charts.com";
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

function toQuery(input: Record<string, QueryValue | readonly QueryValue[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      const list = value.filter((entry): entry is string | number | boolean =>
        entry !== undefined && entry !== null && entry !== ""
      );
      if (list.length > 0) {
        out[key] = list.map((entry) => String(entry));
      }
      continue;
    }
    out[key] = [String(value)];
  }
  return out;
}

function toBytes(buffer: ArrayBuffer): Uint8Array {
  return new Uint8Array(buffer);
}

/**
 * Typed client for the Image-Charts API.
 *
 * @example
 * const client = new OrchidClient();
 * const image = await client.getChart({ cht: "p", chd: "t:10,20,30", chs: "400x400", chl: "a|b|c" });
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
  buildUrl(path: string, query?: Record<string, QueryValue | readonly QueryValue[]>): URL {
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
    for (const [key, values] of Object.entries(toQuery(query ?? {}))) {
      for (const value of values) {
        url.searchParams.append(key, value);
      }
    }
    return url;
  }

  /** `GET /chart` — render an Image-Charts classic chart and return the image bytes. */
  async getChart(params: ChartParams, options: RequestOptions = {}): Promise<ChartImage> {
    const { cht, ...rest } = params;
    return this.requestImage("GET", "/chart", { cht, ...rest }, options);
  }

  /** `GET /chart.js/2.8.0` — render a Chart.js 2.8.0 configuration and return the image bytes. */
  async getChartjs280(params: ChartJsParams = {}, options: RequestOptions = {}): Promise<ChartImage> {
    return this.requestImage("GET", "/chart.js/2.8.0", { ...params }, options);
  }

  /** Resolve the raw `Response` of an endpoint without decoding the image. */
  async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue | readonly QueryValue[]> = {},
    options: RequestOptions = {}
  ): Promise<Response> {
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
        headers.set("Accept", "image/png, image/gif, image/svg+xml");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, text);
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

  private async requestImage(
    method: string,
    path: string,
    query: Record<string, QueryValue | readonly QueryValue[]>,
    options: RequestOptions
  ): Promise<ChartImage> {
    const response = await this.requestRaw(method, path, query, options);
    const contentType = response.headers.get("Content-Type") ?? "image/png";
    const buffer = await response.arrayBuffer();
    return { contentType, bytes: toBytes(buffer) };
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
