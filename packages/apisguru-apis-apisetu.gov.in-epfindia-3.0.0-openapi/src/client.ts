/**
 * Zero-dependency TypeScript SDK for the EPFO (Employees' Provident Fund
 * Organization) DigiLocker certificate API published on API Setu.
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Credentials required by every API Setu operation. */
export interface AuthParams {
  /** API key sent as the X-APISETU-APIKEY header. */
  apiKey: string;
  /** Client id sent as the X-APISETU-CLIENTID header. */
  clientId: string;
}

/** Parameters for the Scheme Certificate pull (SCNO, FullName, DOB). */
export interface SchemeCertificateParameters {
  /** Scheme certificate number. */
  SCNO: string;
  /** Full name of the member. */
  FullName: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

/** Parameters for the Pension Certificate pull (PPONO, DOB). */
export interface PensionCertificateParameters {
  /** Pension payment order number. */
  PPONO: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

/** Parameters for the UAN Card pull (UAN, DOB). */
export interface UanCardParameters {
  /** Universal account number. */
  UAN: string;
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

/** Fields shared by every certificate request body. */
export interface CertificateBaseRequest extends AuthParams {
  /** Unique transaction id in UUID format, used for tracking. */
  txnId: string;
  /** Response format; the publisher only supports PDF. */
  format: "pdf";
  consentArtifact?: ConsentArtifact;
}

export interface SchemeCertificateRequest extends CertificateBaseRequest {
  certificateParameters: SchemeCertificateParameters;
}

export interface PensionCertificateRequest extends CertificateBaseRequest {
  certificateParameters: PensionCertificateParameters;
}

export interface UanCardRequest extends CertificateBaseRequest {
  certificateParameters: UanCardParameters;
}

/** Any request body accepted by one of the three operations. */
export type CertificateRequest =
  | SchemeCertificateRequest
  | PensionCertificateRequest
  | UanCardRequest;

/** Shape of the JSON error envelopes documented by the publisher. */
export interface ErrorBody {
  error?: string;
  errorDescription?: string;
}

export interface CertificateResult {
  /** MIME type reported by the publisher (application/pdf). */
  contentType: string;
  /** Raw certificate bytes. */
  bytes: Uint8Array;
  /** Text body, populated when the publisher answers with JSON or XML. */
  text: string;
  status: number;
  headers: Headers;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/epfsc/certificate", operationId: "epfsc" },
  { method: "POST", path: "/pecer/certificate", operationId: "pecer" },
  { method: "POST", path: "/uncrd/certificate", operationId: "uncrd" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/epfindia/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  if (rel.includes("..") || rel.includes("\\")) {
    throw new Error(`Unsafe request path: ${rel}`);
  }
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

function parseBody(raw: string): unknown {
  if (raw.length === 0) return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export class EpfindiaSdkClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly defaultHeaders: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.defaultHeaders = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private requireAuth(params: AuthParams): void {
    if (!params.apiKey) throw new Error("apiKey is required");
    if (!params.clientId) throw new Error("clientId is required");
  }

  private buildPayload(params: CertificateRequest): Record<string, unknown> {
    if (!params.txnId) throw new Error("txnId is required");
    if (!params.certificateParameters) throw new Error("certificateParameters is required");
    const payload: Record<string, unknown> = {
      txnId: params.txnId,
      format: params.format,
      certificateParameters: { ...params.certificateParameters },
    };
    if (params.consentArtifact !== undefined) {
      payload.consentArtifact = params.consentArtifact;
    }
    return payload;
  }

  private async request(path: string, params: CertificateRequest): Promise<CertificateResult> {
    this.requireAuth(params);
    const url = buildUrl(this.baseUrl, path);
    const payload = JSON.stringify(this.buildPayload(params));

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.defaultHeaders)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set(API_KEY_HEADER, sanitizeHeaderValue(params.apiKey));
      headers.set(CLIENT_ID_HEADER, sanitizeHeaderValue(params.clientId));
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/pdf, application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        if (response.ok) {
          const bytes = new Uint8Array(await response.arrayBuffer());
          const contentType = response.headers.get("content-type") ?? "";
          const text =
            contentType.includes("json") || contentType.includes("xml")
              ? new TextDecoder().decode(bytes)
              : "";
          return { contentType, bytes, text, status: response.status, headers: response.headers };
        }
        const body = parseBody(await response.text());
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, body);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error("Request failed after retries");
  }

  /** Scheme Certificate (POST /epfsc/certificate). */
  getSchemeCertificate(params: SchemeCertificateRequest): Promise<CertificateResult> {
    return this.request("/epfsc/certificate", params);
  }

  /** Pension Certificate (POST /pecer/certificate). */
  getPensionCertificate(params: PensionCertificateRequest): Promise<CertificateResult> {
    return this.request("/pecer/certificate", params);
  }

  /** UAN Card (POST /uncrd/certificate). */
  getUanCard(params: UanCardRequest): Promise<CertificateResult> {
    return this.request("/uncrd/certificate", params);
  }
}

export function createClient(options: ClientOptions = {}): EpfindiaSdkClient {
  return new EpfindiaSdkClient(options);
}
