/**
 * Zero-dependency TypeScript SDK for the Fun Generators Barcode API
 * (`apisguru-apis-fungenerators.com-barcode-1.5-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/barcode/decode", operationId: "decodeBarcode" },
  { method: "GET", path: "/barcode/decode/types", operationId: "getDecodeTypes" },
  { method: "GET", path: "/barcode/encode", operationId: "encodeBarcode" },
  { method: "GET", path: "/barcode/encode/types", operationId: "getEncodeTypes" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error payload returned by the Barcode API on failures. */
export interface BarcodeErrorPayload {
  readonly code?: number;
  readonly message?: string;
}

/** Success envelope shared by every Barcode API response. */
export interface BarcodeSuccess {
  readonly total?: number;
}

/** One decoded barcode entry returned by `POST /barcode/decode`. */
export interface DecodeContent {
  readonly value?: string | number;
  readonly format?: string;
  readonly content_type?: string;
}

/** One generated barcode image entry returned by `GET /barcode/encode`. */
export interface EncodeContent {
  readonly encoding?: string;
  readonly format?: string;
  readonly content?: string;
}

/** Response of `POST /barcode/decode`. */
export interface BarcodeDecodeResponse {
  readonly success?: BarcodeSuccess;
  readonly contents?: readonly DecodeContent[];
  readonly error?: BarcodeErrorPayload;
}

/** Response of `GET /barcode/encode`. */
export interface BarcodeEncodeResponse {
  readonly success?: BarcodeSuccess;
  readonly contents?: readonly EncodeContent[];
  readonly error?: BarcodeErrorPayload;
}

/** Response of `GET /barcode/decode/types` and `GET /barcode/encode/types`. */
export interface BarcodeTypesResponse {
  readonly success?: BarcodeSuccess;
  readonly contents?: { readonly types?: Record<string, string> };
  readonly error?: BarcodeErrorPayload;
}

/** Parameters accepted by {@link OrchidClient.decodeBarcode}. */
export interface DecodeParams {
  /** Barcode image to decode (binary payload, base64 or raw text). */
  barimage: string;
  /** Per-call API secret overriding the client secret. */
  apiSecret?: string;
}

/** Parameters accepted by {@link OrchidClient.encodeBarcode}. */
export interface EncodeParams {
  /** Barcode number to encode. */
  number: string;
  /** Barcode format, defaults to C39. Keys come from `GET /barcode/encode/types`. */
  barcodeformat?: string;
  /** Output image format, one of png/html/jpg/svg. */
  outputformat?: string;
  /** Width factor of the image. */
  widthfactor?: number;
  /** Total height of the image. */
  totalheight?: number;
  /** Per-call API secret overriding the client secret. */
  apiSecret?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API secret sent as the `X-Fungenerators-Api-Secret` header. */
  apiSecret?: string;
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

/** Default API root (first `servers` entry of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://api.fungenerators.com";

/** Header carrying the API secret declared by the OpenAPI security scheme. */
export const API_SECRET_HEADER = "X-Fungenerators-Api-Secret";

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

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
}

/**
 * Typed client for the Fun Generators Barcode API.
 *
 * @example
 * const client = new OrchidClient({ apiSecret: process.env.BARCODE_API_SECRET });
 * const types = await client.getEncodeTypes();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiSecret: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiSecret = options.apiSecret;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /** `POST /barcode/decode` — decode a barcode image into its content values. */
  async decodeBarcode(
    params: DecodeParams,
    options: RequestOptions = {}
  ): Promise<BarcodeDecodeResponse> {
    const form = new URLSearchParams();
    form.set("barimage", params.barimage);
    return this.request<BarcodeDecodeResponse>(
      "POST",
      "/barcode/decode",
      {},
      form,
      options,
      params.apiSecret
    );
  }

  /** `GET /barcode/decode/types` — barcode types supported by the decoder. */
  async getDecodeTypes(options: RequestOptions = {}): Promise<BarcodeTypesResponse> {
    return this.request<BarcodeTypesResponse>(
      "GET",
      "/barcode/decode/types",
      {},
      undefined,
      options
    );
  }

  /** `GET /barcode/encode` — generate a barcode image for a barcode number. */
  async encodeBarcode(
    params: EncodeParams,
    options: RequestOptions = {}
  ): Promise<BarcodeEncodeResponse> {
    return this.request<BarcodeEncodeResponse>(
      "GET",
      "/barcode/encode",
      {
        number: params.number,
        barcodeformat: params.barcodeformat,
        outputformat: params.outputformat,
        widthfactor: params.widthfactor,
        totalheight: params.totalheight,
      },
      undefined,
      options,
      params.apiSecret
    );
  }

  /** `GET /barcode/encode/types` — barcode types supported by the encoder. */
  async getEncodeTypes(options: RequestOptions = {}): Promise<BarcodeTypesResponse> {
    return this.request<BarcodeTypesResponse>(
      "GET",
      "/barcode/encode/types",
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: URLSearchParams | undefined,
    options: RequestOptions,
    apiSecret?: string
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const secret = apiSecret ?? this.apiSecret;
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
        if (secret !== undefined) {
          headers.set(API_SECRET_HEADER, sanitizeHeaderValue(secret));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          init.body = body.toString();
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
