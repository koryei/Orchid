/**
 * Zero-dependency TypeScript SDK for the Fun Generators QR Code API
 * (`apisguru-apis-fungenerators.com-qrcode-1.5-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/qrcode/business_card", operationId: "qrcodeBusinessCard" },
  { method: "POST", path: "/qrcode/decode", operationId: "qrcodeDecode" },
  { method: "GET", path: "/qrcode/email", operationId: "qrcodeEmail" },
  { method: "GET", path: "/qrcode/phone", operationId: "qrcodePhone" },
  { method: "GET", path: "/qrcode/raw", operationId: "qrcodeRaw" },
  { method: "GET", path: "/qrcode/skype", operationId: "qrcodeSkype" },
  { method: "GET", path: "/qrcode/sms", operationId: "qrcodeSms" },
  { method: "GET", path: "/qrcode/text", operationId: "qrcodeText" },
  { method: "GET", path: "/qrcode/url", operationId: "qrcodeUrl" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Output image format supported by the QR Code API. */
export type QrFormat = "png" | "eps" | "raw" | "svg";

/** `success` envelope returned by the QR Code API. */
export interface QrSuccess {
  readonly total?: number;
}

/** One generated QR code image. */
export interface QrImage {
  readonly encoding?: string;
  readonly format?: string;
  readonly content?: string;
}

/** Payload of a QR generation operation. */
export interface QrGenerateResponse {
  readonly success?: QrSuccess;
  readonly contents?: readonly QrImage[];
}

/** Payload of the QR decode operation. */
export interface QrDecodeResponse {
  readonly success?: QrSuccess;
  readonly contents?: { readonly content_value?: string };
}

/** Error envelope returned for 401 and other failures. */
export interface QrErrorResponse {
  readonly error?: { readonly code?: number; readonly message?: string };
}

/** Parameters shared by every QR generation operation. */
export interface QrFormatParams {
  /** Output image format. */
  format?: QrFormat;
}

/** Parameters of `GET /qrcode/business_card`. */
export interface BusinessCardParams extends QrFormatParams {
  firstName: string;
  lastName: string;
  middleName?: string;
  email: string;
  company?: string;
  phoneWork?: string;
  phoneHome?: string;
  phoneCell?: string;
  street1?: string;
  street2?: string;
  city?: string;
  zip?: string;
  state?: string;
  country?: string;
}

/** Parameters of `GET /qrcode/email`. */
export interface EmailParams extends QrFormatParams {
  email: string;
  subject?: string;
  body?: string;
}

/** Parameters of `GET /qrcode/phone` and `GET /qrcode/sms`. */
export interface NumberParams extends QrFormatParams {
  number: string;
}

/** Parameters of `GET /qrcode/raw`. */
export interface RawParams extends QrFormatParams {
  rawText: string;
}

/** Parameters of `GET /qrcode/skype`. */
export interface SkypeParams extends QrFormatParams {
  username: string;
}

/** Parameters of `GET /qrcode/text`. */
export interface TextParams extends QrFormatParams {
  text: string;
}

/** Parameters of `GET /qrcode/url`. */
export interface UrlParams extends QrFormatParams {
  url: string;
}

/** Parameters of `POST /qrcode/decode`. */
export interface DecodeParams {
  /** QR code image to decode (base64 payload or raw image bytes as text). */
  qrImage: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API secret sent as the `X-Fungenerators-Api-Secret` header. */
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

const DEFAULT_BASE_URL = "https://api.fungenerators.com";
const SECRET_HEADER = "X-Fungenerators-Api-Secret";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function setParams(target: URLSearchParams | URL, values: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (target instanceof URL) {
      target.searchParams.set(key, String(value));
    } else {
      target.set(key, String(value));
    }
  }
}

interface RequestSettings {
  readonly query?: Record<string, QueryValue>;
  readonly form?: Record<string, QueryValue>;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Fun Generators QR Code API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.QR_API_SECRET });
 * const image = await client.qrcodeText({ text: "hello", format: "png" });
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
    if (query) {
      setParams(url, query);
    }
    return url;
  }

  /** `GET /qrcode/business_card` — QR code for a vCard business card. */
  async qrcodeBusinessCard(
    params: BusinessCardParams,
    options: RequestOptions = {}
  ): Promise<QrGenerateResponse> {
    return this.request<QrGenerateResponse>("GET", "/qrcode/business_card", {
      query: {
        firstname: params.firstName,
        lastname: params.lastName,
        middlename: params.middleName,
        email: params.email,
        company: params.company,
        phone_work: params.phoneWork,
        phone_home: params.phoneHome,
        phone_cell: params.phoneCell,
        street1: params.street1,
        street2: params.street2,
        city: params.city,
        zip: params.zip,
        state: params.state,
        country: params.country,
        format: params.format,
      },
      signal: options.signal,
    });
  }

  /** `POST /qrcode/decode` — decode a QR code image and return its content. */
  async qrcodeDecode(
    params: DecodeParams,
    options: RequestOptions = {}
  ): Promise<QrDecodeResponse> {
    return this.request<QrDecodeResponse>("POST", "/qrcode/decode", {
      form: { qrimage: params.qrImage },
      signal: options.signal,
    });
  }

  /** `GET /qrcode/email` — QR code for an email message. */
  async qrcodeEmail(params: EmailParams, options: RequestOptions = {}): Promise<QrGenerateResponse> {
    return this.request<QrGenerateResponse>("GET", "/qrcode/email", {
      query: { email: params.email, subject: params.subject, body: params.body, format: params.format },
      signal: options.signal,
    });
  }

  /** `GET /qrcode/phone` — QR code for a phone number. */
  async qrcodePhone(params: NumberParams, options: RequestOptions = {}): Promise<QrGenerateResponse> {
    return this.request<QrGenerateResponse>("GET", "/qrcode/phone", {
      query: { number: params.number, format: params.format },
      signal: options.signal,
    });
  }

  /** `GET /qrcode/raw` — QR code for a block of raw data. */
  async qrcodeRaw(params: RawParams, options: RequestOptions = {}): Promise<QrGenerateResponse> {
    return this.request<QrGenerateResponse>("GET", "/qrcode/raw", {
      query: { rawtext: params.rawText, format: params.format },
      signal: options.signal,
    });
  }

  /** `GET /qrcode/skype` — QR code for a Skype user. */
  async qrcodeSkype(params: SkypeParams, options: RequestOptions = {}): Promise<QrGenerateResponse> {
    return this.request<QrGenerateResponse>("GET", "/qrcode/skype", {
      query: { username: params.username, format: params.format },
      signal: options.signal,
    });
  }

  /** `GET /qrcode/sms` — QR code for an SMS message. */
  async qrcodeSms(params: NumberParams, options: RequestOptions = {}): Promise<QrGenerateResponse> {
    return this.request<QrGenerateResponse>("GET", "/qrcode/sms", {
      query: { number: params.number, format: params.format },
      signal: options.signal,
    });
  }

  /** `GET /qrcode/text` — QR code for a block of text. */
  async qrcodeText(params: TextParams, options: RequestOptions = {}): Promise<QrGenerateResponse> {
    return this.request<QrGenerateResponse>("GET", "/qrcode/text", {
      query: { text: params.text, format: params.format },
      signal: options.signal,
    });
  }

  /** `GET /qrcode/url` — QR code for a URL. */
  async qrcodeUrl(params: UrlParams, options: RequestOptions = {}): Promise<QrGenerateResponse> {
    return this.request<QrGenerateResponse>("GET", "/qrcode/url", {
      query: { url: params.url, format: params.format },
      signal: options.signal,
    });
  }

  private async request<T>(method: string, path: string, settings: RequestSettings): Promise<T> {
    const url = method === "GET" ? this.buildUrl(path, settings.query) : this.buildUrl(path);
    const form = settings.form ? new URLSearchParams() : undefined;
    if (form && settings.form) {
      setParams(form, settings.form);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      settings.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey) {
          headers.set(SECRET_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        let body: string | undefined;
        if (form) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          body = form.toString();
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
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
        settings.signal?.removeEventListener("abort", forwardAbort);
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
