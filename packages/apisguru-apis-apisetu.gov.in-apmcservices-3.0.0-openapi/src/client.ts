/**
 * Zero-dependency TypeScript SDK for the Department of Agricultural Marketing,
 * Karnataka (APMC Services) API
 * (`apisguru-apis-apisetu.gov.in-apmcservices-3.0.0-openapi`).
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
  { method: "POST", path: "/apmcl/certificate", operationId: "apmcl" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** The formats the certificate endpoint can return. */
export type CertificateFormat = "pdf";

/** Parameters identifying the certificate to fetch. */
export interface ApMcCertificateParameters {
  /** Document number of the Agriculture Produce Market Committee license. */
  readonly DocumentNumber: string;
}

/** Consent artifact forwarded to the API for consented data access. */
export interface ConsentArtifact {
  readonly consent: {
    readonly consentId: string;
    readonly timestamp: string;
    readonly dataConsumer: { readonly id: string };
    readonly dataProvider: { readonly id: string };
    readonly purpose: { readonly description: string };
    readonly user: {
      readonly idType: string;
      readonly idNumber: string;
      readonly mobile: string;
      readonly email: string;
    };
    readonly data: { readonly id: string };
    readonly permission: {
      readonly access: string;
      readonly dateRange: { readonly from: string; readonly to: string };
      readonly frequency: { readonly unit: string; readonly value: number; readonly repeats: number };
    };
  };
  readonly signature: { readonly signature: string };
}

/** Request body accepted by `POST /apmcl/certificate`. */
export interface ApMcCertificateRequest {
  readonly txnId: string;
  readonly format: CertificateFormat;
  readonly certificateParameters: ApMcCertificateParameters;
  readonly consentArtifact?: ConsentArtifact;
}

/** Certificate payload returned by the API. */
export interface CertificateResponse {
  /** MIME type reported by the API, e.g. `application/pdf`. */
  readonly contentType: string;
  /** Raw certificate body (PDF bytes decoded as text, or XML/JSON text). */
  readonly data: string;
}

/** Constructor options for {@link ApMcClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the `X-APISETU-APIKEY` header. */
  apiKey?: string;
  /** Value of the `X-APISETU-CLIENTID` header. */
  clientId?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://apisetu.gov.in/apmcservices/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

function decodeErrorBody(text: string): unknown {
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
 * Typed client for the APMC Services API.
 *
 * @example
 * const client = new ApMcClient({ apiKey: "key", clientId: "id" });
 * const certificate = await client.getApmcLicenseCertificate({
 *   txnId: "f7f1469c-29b0-4325-9dfc-c567200a70f7",
 *   format: "pdf",
 *   certificateParameters: { DocumentNumber: "123456789" },
 * });
 */
export class ApMcClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** Validate a request body against the documented constraints. */
  private static validate(request: ApMcCertificateRequest): void {
    if (!UUID_PATTERN.test(request.txnId)) {
      throw new Error("txnId must be a UUID");
    }
    if (request.format !== "pdf") {
      throw new Error(`Unsupported format: ${String(request.format)}`);
    }
    if (request.certificateParameters.DocumentNumber.length === 0) {
      throw new Error("certificateParameters.DocumentNumber is required");
    }
  }

  /** `POST /apmcl/certificate` — Agriculture Produce Market Committee License. */
  async getApmcLicenseCertificate(
    request: ApMcCertificateRequest,
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    ApMcClient.validate(request);
    const body: ApMcCertificateRequest = {
      txnId: request.txnId,
      format: request.format,
      certificateParameters: { DocumentNumber: request.certificateParameters.DocumentNumber },
      ...(request.consentArtifact ? { consentArtifact: request.consentArtifact } : {}),
    };
    return this.request<CertificateResponse>("POST", "/apmcl/certificate", body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        if (this.apiKey !== undefined) {
          headers.set("X-APISETU-APIKEY", sanitizeHeaderValue(this.apiKey));
        }
        if (this.clientId !== undefined) {
          headers.set("X-APISETU-CLIENTID", sanitizeHeaderValue(this.clientId));
        }
        headers.set("Content-Type", "application/json");
        headers.set("Accept", "application/pdf, application/json, application/xml");

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          return {
            contentType: response.headers.get("Content-Type") ?? "application/pdf",
            data: text,
          } as T;
        }
        const parsed = decodeErrorBody(text);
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

/** Convenience factory mirroring `new ApMcClient(options)`. */
export function createClient(options: ClientOptions = {}): ApMcClient {
  return new ApMcClient(options);
}
