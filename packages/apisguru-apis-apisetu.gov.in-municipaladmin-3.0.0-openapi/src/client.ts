/**
 * Zero-dependency TypeScript SDK for the Directorate of Municipal
 * Administration, Karnataka certificate APIs published on API Setu.
 *
 * Uses only Web Standards: fetch, URL, Headers, TextDecoder, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API Setu credentials required by every operation. */
export interface AuthParams {
  /** API key forwarded as the X-APISETU-APIKEY header. */
  apiKey: string;
  /** Client id forwarded as the X-APISETU-CLIENTID header. */
  clientId: string;
}

/** Required policy data for a Khatha Extract option. */
export interface CertificateParameters {
  /** Document number of the municipal record. */
  DocumentNumber: string;
}

export interface ConsentPermission {
  access: string;
  dateRange: { from: string; to: string };
  frequency: { unit: string; value: number; repeats: number };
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
    permission: ConsentPermission;
  };
  signature: { signature: string };
}

/** Request body accepted by every certificate operation. */
export interface CertificateRequest extends AuthParams {
  /** Unique transaction id in UUID format used for tracking. */
  txnId: string;
  /** Response format of the certificate; the publisher only supports pdf. */
  format: "pdf";
  certificateParameters: CertificateParameters;
  consentArtifact?: ConsentArtifact;
}

/** JSON error envelope documented by the publisher. */
export interface ErrorBody {
  error?: string;
  errorDescription?: string;
}

export interface CertificateResult {
  /** MIME type reported by the publisher (application/pdf). */
  contentType: string;
  /** Raw certificate bytes. */
  bytes: Uint8Array;
  /** Decoded text body when the publisher answers with JSON or XML. */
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

export const SDK_ENDPOINTS: Array<SdkEndpoint> = [
  { method: "POST", path: "/kecer/certificate", operationId: "kecer" },
  { method: "POST", path: "/tapcn/certificate", operationId: "tapcn" },
  { method: "POST", path: "/tdlcs/certificate", operationId: "tdlcs" },
  { method: "POST", path: "/ugdcn/certificate", operationId: "ugdcn" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/municipaladmin/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const rel = path.startsWith("/") ? path : `/${path}`;
  if (rel.includes("..") || rel.includes("\\")) {
    throw new Error(`Unsafe request path: ${rel}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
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

function buildBody(params: CertificateRequest): Record<string, unknown> {
  if (!params.txnId) throw new Error("txnId is required");
  if (params.format !== "pdf") throw new Error("format must be pdf");
  const certificateParameters = params.certificateParameters;
  if (!certificateParameters) throw new Error("certificateParameters is required");
  if (!certificateParameters.DocumentNumber) throw new Error("DocumentNumber is required");
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: { DocumentNumber: certificateParameters.DocumentNumber },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class MunicipalAdminSdkClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private requireAuth(params: AuthParams): void {
    if (!params.apiKey) throw new Error("apiKey is required");
    if (!params.clientId) throw new Error("clientId is required");
  }

  /** POST a certificate request and normalise the publisher response. */
  async requestCertificate(path: string, params: CertificateRequest): Promise<CertificateResult> {
    this.requireAuth(params);
    const url = buildUrl(this.baseUrl, path);
    const payload = JSON.stringify(buildBody(params));

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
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
        const rawText = await response.text();
        let parsed: unknown = rawText;
        if (rawText.length > 0) {
          try {
            parsed = JSON.parse(rawText);
          } catch {
            parsed = rawText;
          }
        }
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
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
    throw new Error("Request failed");
  }

  /** Khatha Extract / Certificate (POST /kecer/certificate). */
  kecer(params: CertificateRequest): Promise<CertificateResult> {
    return this.requestCertificate("/kecer/certificate", params);
  }

  /** New Tap Connection (POST /tapcn/certificate). */
  tapcn(params: CertificateRequest): Promise<CertificateResult> {
    return this.requestCertificate("/tapcn/certificate", params);
  }

  /** Trade License / Certificate (POST /tdlcs/certificate). */
  tdlcs(params: CertificateRequest): Promise<CertificateResult> {
    return this.requestCertificate("/tdlcs/certificate", params);
  }

  /** Jalanidhi - New UGD Connection (POST /ugdcn/certificate). */
  ugdcn(params: CertificateRequest): Promise<CertificateResult> {
    return this.requestCertificate("/ugdcn/certificate", params);
  }
}

export function createClient(options: ClientOptions = {}): MunicipalAdminSdkClient {
  return new MunicipalAdminSdkClient(options);
}
