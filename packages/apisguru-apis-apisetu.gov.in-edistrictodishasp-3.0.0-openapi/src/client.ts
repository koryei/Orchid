/**
 * Zero-dependency TypeScript SDK for the eDistrict Odisha ServicePlus
 * certificate API (API Setu).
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

/** Applicant details required to look up an eDistrict Odisha certificate. */
export interface CertificateParameters {
  /** Reference number, for example E-RES/2019/12345. */
  RefNo: string;
  /** Token number, for example 0B9AB69C. */
  TokenNo: string;
  /** Aadhaar number of the applicant. */
  UID: string;
  /** Full name of the applicant. */
  FullName: string;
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

/** Certificate request body accepted by every operation. */
export interface CertificateRequest extends AuthParams {
  /** Unique transaction id in UUID format. */
  txnId: string;
  /** Response format; the publisher only supports PDF. */
  format: "pdf";
  certificateParameters: CertificateParameters;
  consentArtifact?: ConsentArtifact;
}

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
  { method: "POST", path: "/egcer/certificate", operationId: "egcer" },
  { method: "POST", path: "/ewcer/certificate", operationId: "ewcer" },
  { method: "POST", path: "/incer/certificate", operationId: "incer" },
  { method: "POST", path: "/lhcer/certificate", operationId: "lhcer" },
  { method: "POST", path: "/obcer/certificate", operationId: "obcer" },
  { method: "POST", path: "/rscer/certificate", operationId: "rscer" },
  { method: "POST", path: "/shcer/certificate", operationId: "shcer" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/edistrictodishasp/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

function resolveBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string): string {
  const base = resolveBaseUrl(baseUrl);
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

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function buildBody(params: CertificateRequest): Record<string, unknown> {
  if (!params.txnId) throw new Error("txnId is required");
  if (!params.certificateParameters) throw new Error("certificateParameters is required");
  const cp = params.certificateParameters;
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: {
      RefNo: cp.RefNo,
      TokenNo: cp.TokenNo,
      UID: cp.UID,
      FullName: cp.FullName,
    },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class EDistrictOdishaSdkClient {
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

  private async request(
    method: string,
    path: string,
    requestHeaders: Record<string, string | undefined>,
    body: unknown
  ): Promise<CertificateResult> {
    const url = buildUrl(this.baseUrl, path);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(requestHeaders)) {
        if (value !== undefined && value !== "") {
          headers.set(key, sanitizeHeaderValue(value));
        }
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      headers.set("Accept", "application/pdf, application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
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

  private requireAuth(params: AuthParams): void {
    if (!params.apiKey) throw new Error("apiKey is required");
    if (!params.clientId) throw new Error("clientId is required");
  }

  private async postCertificate(
    path: string,
    params: CertificateRequest
  ): Promise<CertificateResult> {
    this.requireAuth(params);
    return this.request(
      "POST",
      path,
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params)
    );
  }

  /** Economically Backward In General Caste Certificate (POST /egcer/certificate). */
  async getEBCGeneralCasteCertificate(
    params: CertificateRequest
  ): Promise<CertificateResult> {
    return this.postCertificate("/egcer/certificate", params);
  }

  /** Economically Weaker Section Certificate (POST /ewcer/certificate). */
  async getEWSCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.postCertificate("/ewcer/certificate", params);
  }

  /** Income Certificate (POST /incer/certificate). */
  async getIncomeCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.postCertificate("/incer/certificate", params);
  }

  /** Legal Heir Certificate (POST /lhcer/certificate). */
  async getLegalHeirCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.postCertificate("/lhcer/certificate", params);
  }

  /** OBC Certificate (POST /obcer/certificate). */
  async getOBCCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.postCertificate("/obcer/certificate", params);
  }

  /** Residence Certificate (POST /rscer/certificate). */
  async getResidenceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.postCertificate("/rscer/certificate", params);
  }

  /** SC/ST Certificate (POST /shcer/certificate). */
  async getSCSTCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.postCertificate("/shcer/certificate", params);
  }
}

export function createClient(options: ClientOptions = {}): EDistrictOdishaSdkClient {
  return new EDistrictOdishaSdkClient(options);
}
