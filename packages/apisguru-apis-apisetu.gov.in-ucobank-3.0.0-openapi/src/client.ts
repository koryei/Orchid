/**
 * Zero-dependency TypeScript SDK for the UCO Bank certificate API
 * (`apisguru-apis-apisetu.gov.in-ucobank-3.0.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the UCO Bank OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/tdcer/certificate", operationId: "tdcer" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters identifying the TDS certificate holder. */
export interface TdsCertificateParameters {
  /** 14 digit account number. TDS information is generated for every account linked to the customer id. */
  CustID: string;
  /** Financial year, for example `2018-2019`. */
  finYr: string;
  /** Date of birth in `DD-MM-YYYY` format. */
  DOB: string;
}

/** Consent artifact authorising the data exchange. */
export interface ConsentArtifact {
  consent: {
    consentId: string;
    timestamp: string;
    dataConsumer: { id: string };
    dataProvider: { id: string };
    purpose: { description: string };
    user: { idType: string; idNumber: string; mobile: string; email: string };
    data: { id: string };
    permission: {
      access: string;
      dateRange: { from: string; to: string };
      frequency: { unit: string; value: number; repeats: number };
    };
  };
  signature: { signature: string };
}

/** Request body accepted by `POST /tdcer/certificate`. */
export interface TdsCertificateRequest {
  /** Unique transaction id in UUID format, used for request tracking. */
  txnId: string;
  /** Format of the certificate in the response. */
  format: "pdf";
  /** Parameters identifying the certificate holder. */
  certificateParameters?: TdsCertificateParameters;
  /** Consent artifact authorising the data exchange. */
  consentArtifact?: ConsentArtifact;
}

/** Certificate payload returned by a successful request. */
export interface CertificateResponse {
  /** Value of the `Content-Type` response header. */
  readonly contentType: string;
  /** Raw response bytes (a PDF document for the default format). */
  readonly bytes: Uint8Array;
}

/** Constructor options for {@link UcoBankClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared in the OpenAPI document. */
  baseUrl?: string;
  /** Value of the `X-APISETU-APIKEY` header. */
  apiKey?: string;
  /** Value of the `X-APISETU-CLIENTID` header. */
  clientId?: string;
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

/** Error thrown for non-2xx responses and malformed payloads. */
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

const DEFAULT_BASE_URL = "https://apisetu.gov.in/ucobank/v3";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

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

/**
 * Typed client for the UCO Bank certificate API.
 *
 * @example
 * const client = new UcoBankClient({ apiKey: process.env.APISETU_API_KEY });
 * const certificate = await client.getTdsCertificate({
 *   txnId: crypto.randomUUID(),
 *   format: "pdf",
 *   certificateParameters: { CustID: "12345678901234", finYr: "2018-2019", DOB: "31-12-1980" },
 * });
 */
export class UcoBankClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly clientId: string | undefined;
  private readonly extraHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.clientId = options.clientId;
    this.extraHeaders = options.headers ?? {};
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

  /** `POST /tdcer/certificate` — download the TDS certificate of a customer. */
  async getTdsCertificate(
    request: TdsCertificateRequest,
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    const body: Record<string, unknown> = { txnId: request.txnId, format: request.format };
    if (request.certificateParameters !== undefined) {
      body.certificateParameters = request.certificateParameters;
    }
    if (request.consentArtifact !== undefined) {
      body.consentArtifact = request.consentArtifact;
    }
    return this.request("POST", "/tdcer/certificate", body, options);
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.extraHeaders)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined) {
      headers.set("X-APISETU-APIKEY", sanitizeHeaderValue(this.apiKey));
    }
    if (this.clientId !== undefined) {
      headers.set("X-APISETU-CLIENTID", sanitizeHeaderValue(this.clientId));
    }
    headers.set("Content-Type", "application/json");
    headers.set("Accept", "application/pdf, application/json");
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<CertificateResponse> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers: this.buildHeaders(),
          body: payload,
          signal: controller.signal,
        });

        if (response.ok) {
          const buffer = await response.arrayBuffer();
          return {
            contentType: response.headers.get("Content-Type") ?? "application/octet-stream",
            bytes: new Uint8Array(buffer),
          };
        }

        const parsed = parseErrorBody(await response.text());
        if (RETRYABLE_STATUS.has(response.status) && canRetry) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (!canRetry) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new UcoBankClient(options)`. */
export function createClient(options: ClientOptions = {}): UcoBankClient {
  return new UcoBankClient(options);
}
