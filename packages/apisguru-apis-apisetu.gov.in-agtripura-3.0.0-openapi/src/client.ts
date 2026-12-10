/**
 * Zero-dependency TypeScript SDK for the Accountants General, Tripura API
 * (apisetu.gov.in/agtripura/v3).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/agtripura/v3";

/** Every (METHOD, path) pair published by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/pecer/certificate", operationId: "pecer" },
  { method: "POST", path: "/prfnd/certificate", operationId: "prfnd" },
];

export type CertificateFormat = "pdf";

export interface CertificateParameters {
  /** Account No./PPO No. */
  AC_NO: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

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

export interface CertificateRequest {
  /** Unique transaction id in UUID format, used for tracking the request. */
  txnId: string;
  /** Response document format. Defaults to "pdf". */
  format?: CertificateFormat;
  certificateParameters?: CertificateParameters;
  consentArtifact?: ConsentArtifact;
}

export interface CertificateResponse {
  readonly contentType: string;
  readonly status: number;
  readonly bytes: Uint8Array;
}

export interface ApiErrorBody {
  readonly error?: string;
  readonly errorDescription?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  clientId?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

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

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (path.includes("..") || path.includes("\\") || /[\r\n]/.test(path)) {
    throw new Error(`Unsafe request path: ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseMaybeJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function normalizeCertificateRequest(request: CertificateRequest): Record<string, unknown> {
  if (typeof request.txnId !== "string" || request.txnId.length === 0) {
    throw new Error("txnId is required");
  }
  const payload: Record<string, unknown> = {
    txnId: request.txnId,
    format: request.format ?? "pdf",
  };
  if (request.certificateParameters) {
    const { AC_NO: acNo, DOB: dob } = request.certificateParameters;
    if (!acNo || !dob) {
      throw new Error("certificateParameters requires AC_NO and DOB");
    }
    payload.certificateParameters = { AC_NO: acNo, DOB: dob };
  }
  if (request.consentArtifact) {
    payload.consentArtifact = request.consentArtifact;
  }
  return payload;
}

export class AgtripuraClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.apiKey) {
      headers[API_KEY_HEADER] = options.apiKey;
    }
    if (options.clientId) {
      headers[CLIENT_ID_HEADER] = options.clientId;
    }
    this.headers = headers;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request(path: string, body: unknown): Promise<CertificateResponse> {
    const url = buildUrl(this.baseUrl, path);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/pdf, application/json, application/xml");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (response.ok) {
          const bytes = new Uint8Array(await response.arrayBuffer());
          return {
            contentType: response.headers.get("Content-Type") ?? "",
            status: response.status,
            bytes,
          };
        }

        const parsed = parseMaybeJson(await response.text());
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await delay(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }

    throw new ApiError("Request failed", 0, undefined);
  }

  /** Pension Certificate — POST /pecer/certificate. */
  async fetchPensionCertificate(request: CertificateRequest): Promise<CertificateResponse> {
    return this.request("/pecer/certificate", normalizeCertificateRequest(request));
  }

  /** Provident Fund — POST /prfnd/certificate. */
  async fetchProvidentFundCertificate(request: CertificateRequest): Promise<CertificateResponse> {
    return this.request("/prfnd/certificate", normalizeCertificateRequest(request));
  }
}

export function createAgtripuraClient(options: ClientOptions = {}): AgtripuraClient {
  return new AgtripuraClient(options);
}
