/**
 * Zero-dependency TypeScript SDK for the FraudLabs Pro SMS Verification API
 * (`apisguru-apis-fraudlabspro.com-sms-verification-1.0-openapi`).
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
  { method: "GET", path: "/v1/verification/result", operationId: "getVerificationResult" },
  { method: "POST", path: "/v1/verification/send", operationId: "sendVerificationSms" },
];

/** Response encoding the API can return through the `format` query parameter. */
export type ResponseFormat = "json" | "xml";

/** Detected encoding of a response body. */
export type DetectedFormat = ResponseFormat | "text";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Decoded API response shared by every verification operation. */
export interface VerificationResponse {
  /** HTTP status of the successful response. */
  readonly status: number;
  /** Response body exactly as received. */
  readonly raw: string;
  /** Detected encoding of the body. */
  readonly format: DetectedFormat;
  /** Flattened string fields of a JSON body (empty for non-JSON bodies). */
  readonly fields: Readonly<Record<string, string>>;
}

/** Parameters of `GET /v1/verification/result`. */
export interface VerificationResultParams {
  /** `tran_id` (required): unique ID returned by the send verification call. */
  tranId: string;
  /** `otp` (required): the OTP that was sent to the recipient phone. */
  otp: string;
  /** `key`: FraudLabs Pro API key, overrides the client-level key. */
  key?: string;
  /** `format`: json (default) or xml. */
  format?: ResponseFormat;
}

/** Parameters of `POST /v1/verification/send`. */
export interface SendVerificationParams {
  /** `tel` (required): recipient mobile number in E164 format. */
  tel: string;
  /** `key`: FraudLabs Pro API key, overrides the client-level key. */
  key?: string;
  /** `country_code`: ISO 3166 country code enabling basic phone validation. */
  countryCode?: string;
  /** `mesg`: SMS template, `<otp>` is replaced by the generated code (max 140 chars). */
  mesg?: string;
  /** `format`: json (default) or xml. */
  format?: ResponseFormat;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default FraudLabs Pro API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.fraudlabspro.com";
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

function flatten(value: unknown, prefix: string, out: Record<string, string>): Record<string, string> {
  if (value === null || value === undefined) {
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => {
      flatten(entry, prefix.length > 0 ? `${prefix}.${index}` : String(index), out);
    });
    return out;
  }
  if (typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      flatten(entry, prefix.length > 0 ? `${prefix}.${key}` : key, out);
    }
    return out;
  }
  if (prefix.length > 0) {
    out[prefix] = String(value);
  }
  return out;
}

function detectFormat(contentType: string, raw: string): DetectedFormat {
  const lower = contentType.toLowerCase();
  if (lower.includes("xml")) {
    return "xml";
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return "json";
  }
  if (trimmed.startsWith("<")) {
    return "xml";
  }
  return "text";
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function decode(status: number, contentType: string, raw: string): VerificationResponse {
  const format = detectFormat(contentType, raw);
  const parsed = format === "json" ? parseJson(raw) : undefined;
  const fields = parsed === undefined ? {} : flatten(parsed, "", {});
  return { status, raw, format, fields };
}

/**
 * Typed client for the FraudLabs Pro SMS Verification API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.FRAUDLABS_KEY });
 * const sent = await client.sendVerificationSms({ tel: "+14155552671" });
 * const checked = await client.getVerificationResult({ tranId: sent.fields.tran_id ?? "", otp: "123456" });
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/verification/result` — check that an OTP sent by the API is valid. */
  async getVerificationResult(
    params: VerificationResultParams,
    options: RequestOptions = {}
  ): Promise<VerificationResponse> {
    return this.request(
      "GET",
      "/v1/verification/result",
      {
        tran_id: params.tranId,
        key: this.requireKey(params.key),
        format: params.format,
        otp: params.otp,
      },
      options
    );
  }

  /** `POST /v1/verification/send` — send an SMS verification code. */
  async sendVerificationSms(
    params: SendVerificationParams,
    options: RequestOptions = {}
  ): Promise<VerificationResponse> {
    return this.request(
      "POST",
      "/v1/verification/send",
      {
        country_code: params.countryCode,
        format: params.format,
        tel: params.tel,
        key: this.requireKey(params.key),
        mesg: params.mesg,
      },
      options
    );
  }

  private requireKey(key: string | undefined): string {
    const resolved = key ?? this.apiKey;
    if (resolved === undefined || resolved.length === 0) {
      throw new Error("Missing API key: pass apiKey to the client or key per call");
    }
    return resolved;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<VerificationResponse> {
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const raw = await response.text();
        const decoded = decode(response.status, response.headers.get("Content-Type") ?? "", raw);

        if (response.ok) {
          return decoded;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, decoded.fields);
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
