/**
 * Zero-dependency TypeScript SDK for the eDistrict Odisha certificate APIs
 * published by API Setu.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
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

/** Parameters identifying the certificate to verify. */
export interface CertificateParameters {
  /** ApplicationReferenceNo, for example 2126201712RES001044. */
  refno: string;
  /** Aadhaar number of the applicant. */
  UID: string;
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
  { method: "POST", path: "/ctcer/certificate", operationId: "ctcer" },
  { method: "POST", path: "/ewcer/certificate", operationId: "ewcer" },
  { method: "POST", path: "/lhcer/certificate", operationId: "lhcer" },
  { method: "POST", path: "/obcer/certificate", operationId: "obcer" },
  { method: "POST", path: "/ror1b/certificate", operationId: "ror1b" },
  { method: "POST", path: "/slcer/certificate", operationId: "slcer" },
];

export type CertificateOperationId = "ctcer" | "ewcer" | "lhcer" | "obcer" | "ror1b" | "slcer";

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/edistrictodisha/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function buildBody(params: CertificateRequest): Record<string, unknown> {
  if (!params.txnId) throw new Error("txnId is required");
  if (!params.certificateParameters) throw new Error("certificateParameters is required");
  if (!params.certificateParameters.refno) throw new Error("certificateParameters.refno is required");
  if (!params.certificateParameters.UID) throw new Error("certificateParameters.UID is required");
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: {
      refno: params.certificateParameters.refno,
      UID: params.certificateParameters.UID,
    },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class EdistrictOdishaSdkClient {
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

  private async certificate(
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

  /** Caste Certificate (POST /ctcer/certificate). */
  async getCasteCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("/ctcer/certificate", params);
  }

  /** Economically Weaker Section Certificate (POST /ewcer/certificate). */
  async getEconomicallyWeakerSectionCertificate(
    params: CertificateRequest
  ): Promise<CertificateResult> {
    return this.certificate("/ewcer/certificate", params);
  }

  /** Legal Heir Certificate (POST /lhcer/certificate). */
  async getLegalHeirCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("/lhcer/certificate", params);
  }

  /** OBC Certificate (POST /obcer/certificate). */
  async getObcCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("/obcer/certificate", params);
  }

  /** Records of Rights (POST /ror1b/certificate). */
  async getRecordsOfRights(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("/ror1b/certificate", params);
  }

  /** Solvency Certificate (POST /slcer/certificate). */
  async getSolvencyCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("/slcer/certificate", params);
  }

  /** Dispatch by OpenAPI operationId. */
  async callOperation(
    operationId: CertificateOperationId,
    params: CertificateRequest
  ): Promise<CertificateResult> {
    switch (operationId) {
      case "ctcer":
        return this.getCasteCertificate(params);
      case "ewcer":
        return this.getEconomicallyWeakerSectionCertificate(params);
      case "lhcer":
        return this.getLegalHeirCertificate(params);
      case "obcer":
        return this.getObcCertificate(params);
      case "ror1b":
        return this.getRecordsOfRights(params);
      case "slcer":
        return this.getSolvencyCertificate(params);
      default:
        throw new Error(`Unknown operation: ${String(operationId)}`);
    }
  }
}

export function createClient(options: ClientOptions = {}): EdistrictOdishaSdkClient {
  return new EdistrictOdishaSdkClient(options);
}
