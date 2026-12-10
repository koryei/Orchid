/**
 * Zero-dependency TypeScript SDK for the National Institute of Technology,
 * Patna (NITP) Degree/Diploma certificate API served by apisetu.gov.in.
 * Built only on Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Identification parameters of the certificate holder. */
export interface CertificateParameters {
  /** Roll number of the candidate. */
  RROLL: string;
  /** Registration number of the candidate. */
  REGNO: string;
  /** Candidate name. */
  CNAME: string;
  /** Year of passing, for example "2019,2020". */
  YEAR: string;
}

export interface ConsentFrequency {
  unit: string;
  value: number;
  repeats: number;
}

export interface ConsentDateRange {
  /** UTC timestamp in YYYY-MM-DDThh:mm:ss.vZ format. */
  from: string;
  /** UTC timestamp in YYYY-MM-DDThh:mm:ss.vZ format. */
  to: string;
}

export interface ConsentPermission {
  access: string;
  dateRange: ConsentDateRange;
  frequency: ConsentFrequency;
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

export type CertificateFormat = "pdf";

export interface CertificateRequest {
  /** A unique transaction id for this request in UUID format. */
  txnId: string;
  /** The format of the certificate in the response. */
  format: CertificateFormat;
  certificateParameters: CertificateParameters;
  consentArtifact?: ConsentArtifact;
}

export interface CertificateErrorBody {
  error?: string;
  errorDescription?: string;
}

/** Certificate payload: a PDF stream, or a JSON/XML document. */
export type CertificateResponse = ArrayBuffer | string | Record<string, unknown>;

export interface RequestCertificateParams {
  /** API key issued by apisetu.gov.in (X-APISETU-APIKEY). */
  apiKey: string;
  /** Client id issued by apisetu.gov.in (X-APISETU-CLIENTID). */
  clientId: string;
  /** Unique transaction id for this request, UUID format. */
  txnId: string;
  /** Response format requested from the certificate API. */
  format: CertificateFormat;
  /** Parameters identifying the certificate holder. */
  certificateParameters: CertificateParameters;
  /** Optional signed consent artifact for consent-based access. */
  consentArtifact?: ConsentArtifact;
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
  { method: "POST", path: "/dgcer/certificate", operationId: "dgcer" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/nitp/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";

export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertUuid(value: string, field: string): string {
  if (!UUID_PATTERN.test(value)) {
    throw new Error(`${field} must be in UUID format`);
  }
  return value;
}

export function buildCertificateRequest(params: RequestCertificateParams): CertificateRequest {
  const body: CertificateRequest = {
    txnId: assertUuid(params.txnId, "txnId"),
    format: params.format,
    certificateParameters: params.certificateParameters,
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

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

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

export class NitpClient {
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
  ): Promise<CertificateResponse> {
    const url = buildUrl(this.baseUrl, path);
    let lastError: unknown = new Error("Request failed");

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
      const payload = body === undefined ? undefined : JSON.stringify(body);
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      headers.set("Accept", "application/json, application/pdf, application/xml, text/xml");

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
          const contentType = (response.headers.get("Content-Type") ?? "").toLowerCase();
          if (contentType.includes("json") || contentType.includes("xml") || contentType.includes("text")) {
            return await response.text();
          }
          return await response.arrayBuffer();
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }
        } else {
          parsed = undefined;
        }
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUSES.has(error.status) && error.status < 500) {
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
    throw lastError;
  }

  /** Degree/ Diploma Certificate (POST /dgcer/certificate). */
  async getDegreeCertificate(params: RequestCertificateParams): Promise<CertificateResponse> {
    if (!params.apiKey) {
      throw new Error("apiKey is required");
    }
    if (!params.clientId) {
      throw new Error("clientId is required");
    }
    return this.request(
      "POST",
      "/dgcer/certificate",
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildCertificateRequest(params)
    );
  }

  /** Dispatch by operationId so MCP tools can reuse one generic entry point. */
  async callOperation(operationId: string, params: RequestCertificateParams): Promise<CertificateResponse> {
    if (operationId === "dgcer") {
      return this.getDegreeCertificate(params);
    }
    throw new Error(`Unknown operationId: ${operationId}`);
  }
}

export function createClient(options: ClientOptions = {}): NitpClient {
  return new NitpClient(options);
}
