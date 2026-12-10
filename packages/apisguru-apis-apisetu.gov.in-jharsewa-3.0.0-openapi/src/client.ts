/**
 * Zero-dependency TypeScript SDK for the Jharsewa (eDistrict), Jharkhand
 * certificate API (`apisguru-apis-apisetu.gov.in-jharsewa-3.0.0-openapi`).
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
  { method: "POST", path: "/btcer/certificate", operationId: "btcer" },
  { method: "POST", path: "/ctcer/certificate", operationId: "ctcer" },
  { method: "POST", path: "/dtcer/certificate", operationId: "dtcer" },
  { method: "POST", path: "/ewcer/certificate", operationId: "ewcer" },
  { method: "POST", path: "/incer/certificate", operationId: "incer" },
  { method: "POST", path: "/rmcer/certificate", operationId: "rmcer" },
  { method: "POST", path: "/rscer/certificate", operationId: "rscer" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters identifying the certificate being verified. */
export interface CertificateParameters {
  /** Application reference number, e.g. `JHRC/2018/236543`. */
  RefNo: string;
  /** Certificate token number, or the date of issue in `dd/mm/yyyy` form. */
  TokenNo: string;
}

/** Consent artifact attached to a certificate request. */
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

/** Body accepted by every `POST .../certificate` operation. */
export interface CertificateRequest {
  /** Unique transaction id in UUID format used for request tracking. */
  txnId: string;
  /** Response format of the certificate. */
  format: "pdf";
  certificateParameters?: CertificateParameters;
  consentArtifact?: ConsentArtifact;
}

/** Binary certificate payload returned by a successful request. */
export interface CertificateResponse {
  /** Value of the `Content-Type` response header. */
  readonly contentType: string;
  /** Raw response bytes (a PDF document for the default format). */
  readonly bytes: Uint8Array;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://apisetu.gov.in/jharsewa/v3";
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
 * Typed client for the Jharsewa e-District certificate API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APISETU_KEY });
 * const certificate = await client.verifyBirthCertificate({
 *   txnId: crypto.randomUUID(),
 *   format: "pdf",
 *   certificateParameters: { RefNo: "JHRC/2018/236543", TokenNo: "2924637nNv839" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly clientId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.clientId = options.clientId;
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

  /** `POST /btcer/certificate` — verify a Birth Certificate. */
  verifyBirthCertificate(
    request: CertificateRequest,
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.sendCertificate("/btcer/certificate", request, options);
  }

  /** `POST /ctcer/certificate` — verify a Caste Certificate. */
  verifyCasteCertificate(
    request: CertificateRequest,
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.sendCertificate("/ctcer/certificate", request, options);
  }

  /** `POST /dtcer/certificate` — verify a Death Certificate. */
  verifyDeathCertificate(
    request: CertificateRequest,
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.sendCertificate("/dtcer/certificate", request, options);
  }

  /** `POST /ewcer/certificate` — verify an Economically Weaker Section Certificate. */
  verifyEwsCertificate(
    request: CertificateRequest,
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.sendCertificate("/ewcer/certificate", request, options);
  }

  /** `POST /incer/certificate` — verify an Income Certificate. */
  verifyIncomeCertificate(
    request: CertificateRequest,
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.sendCertificate("/incer/certificate", request, options);
  }

  /** `POST /rmcer/certificate` — verify a Marriage Certificate. */
  verifyMarriageCertificate(
    request: CertificateRequest,
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.sendCertificate("/rmcer/certificate", request, options);
  }

  /** `POST /rscer/certificate` — verify a Residence Certificate. */
  verifyResidenceCertificate(
    request: CertificateRequest,
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.sendCertificate("/rscer/certificate", request, options);
  }

  private sendCertificate(
    path: string,
    request: CertificateRequest,
    options: RequestOptions
  ): Promise<CertificateResponse> {
    const body: Record<string, unknown> = { txnId: request.txnId, format: request.format };
    if (request.certificateParameters !== undefined) {
      body.certificateParameters = request.certificateParameters;
    }
    if (request.consentArtifact !== undefined) {
      body.consentArtifact = request.consentArtifact;
    }
    return this.request("POST", path, body, options);
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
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

  private async request(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<CertificateResponse> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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

        const text = await response.text();
        const parsed = parseBody(text, false);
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
