/**
 * Zero-dependency TypeScript SDK for The Oriental Insurance Co. Ltd.
 * certificate APIs published through API Setu.
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController, TextDecoder.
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

/** Policy lookup parameters accepted by every certificate pull. */
export interface CertificateParameters {
  /** Insurer code assigned by the publisher. */
  INSCODE: string;
  /** Policy number issued by the insurer. */
  POLNO: string;
  /** Policy start date, formatted DD-MMM-YYYY (for example 13-APR-2019). */
  STARTDT: string;
}

export interface ConsentFrequency {
  unit: string;
  value: number;
  repeats: number;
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
      frequency: ConsentFrequency;
    };
  };
  signature: { signature: string };
}

/** Certificate request body accepted by every operation. */
export interface CertificateRequest extends AuthParams {
  /** Unique transaction id in UUID format, used for tracking the request. */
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

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";
export const DEFAULT_BASE_URL = "https://apisetu.gov.in/orientalinsurance/v3";

/** Every (METHOD, path) pair defined by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/cripc/certificate", operationId: "cripc" },
  { method: "POST", path: "/cvipc/certificate", operationId: "cvipc" },
  { method: "POST", path: "/egipc/certificate", operationId: "egipc" },
  { method: "POST", path: "/hlipc/certificate", operationId: "hlipc" },
  { method: "POST", path: "/hmipc/certificate", operationId: "hmipc" },
  { method: "POST", path: "/mripc/certificate", operationId: "mripc" },
  { method: "POST", path: "/podoc/certificate", operationId: "podoc" },
  { method: "POST", path: "/pripc/certificate", operationId: "pripc" },
  { method: "POST", path: "/tripc/certificate", operationId: "tripc" },
  { method: "POST", path: "/twipc/certificate", operationId: "twipc" },
];

/** Operation id of any certificate endpoint in the manifest. */
export type CertificateOperation = (typeof SDK_ENDPOINTS)[number]["operationId"];

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const rel = path.startsWith("/") ? path : `/${path}`;
  if (rel.includes("..") || rel.includes("\\") || rel.includes("//")) {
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

function toBody(params: CertificateRequest): Record<string, unknown> {
  if (!params.txnId) throw new Error("txnId is required");
  if (!params.certificateParameters) throw new Error("certificateParameters is required");
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: {
      INSCODE: params.certificateParameters.INSCODE,
      POLNO: params.certificateParameters.POLNO,
      STARTDT: params.certificateParameters.STARTDT,
    },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class OrientalInsuranceSdkClient {
  readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly extraHeaders: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.extraHeaders = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Dispatch any manifest operation by its operation id. */
  async call(operationId: CertificateOperation, params: CertificateRequest): Promise<CertificateResult> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) throw new Error(`Unknown operation: ${operationId}`);
    return this.send(endpoint.path, params);
  }

  private async send(path: string, params: CertificateRequest): Promise<CertificateResult> {
    if (!params.apiKey) throw new Error("apiKey is required");
    if (!params.clientId) throw new Error("clientId is required");
    const url = buildUrl(this.baseUrl, path);
    const payload = JSON.stringify(toBody(params));
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.extraHeaders)) {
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
          const textual = contentType.includes("json") || contentType.includes("xml");
          return {
            contentType,
            bytes,
            text: textual ? new TextDecoder().decode(bytes) : "",
            status: response.status,
            headers: response.headers,
          };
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
        const error = new ApiError(`HTTP ${response.status}`, response.status, parsed);
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          lastError = error;
          await delay(wait);
          continue;
        }
        throw error;
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUSES.has(error.status)) throw error;
        lastError = error;
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Request failed");
  }

  /** Insurance Policy - Car (POST /cripc/certificate). */
  getCarInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("/cripc/certificate", params);
  }

  /** Insurance Policy - Commercial Vehicle (POST /cvipc/certificate). */
  getCommercialVehicleInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("/cvipc/certificate", params);
  }

  /** Insurance Policy - Engineering (POST /egipc/certificate). */
  getEngineeringInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("/egipc/certificate", params);
  }

  /** Insurance Policy - Health (POST /hlipc/certificate). */
  getHealthInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("/hlipc/certificate", params);
  }

  /** Insurance Policy - Home (POST /hmipc/certificate). */
  getHomeInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("/hmipc/certificate", params);
  }

  /** Insurance Policy - Marine (POST /mripc/certificate). */
  getMarineInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("/mripc/certificate", params);
  }

  /** Policy Document (POST /podoc/certificate). */
  getPolicyDocument(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("/podoc/certificate", params);
  }

  /** Insurance Policy - Property (POST /pripc/certificate). */
  getPropertyInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("/pripc/certificate", params);
  }

  /** Insurance Policy - Travel (POST /tripc/certificate). */
  getTravelInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("/tripc/certificate", params);
  }

  /** Insurance Policy - Two Wheeler (POST /twipc/certificate). */
  getTwoWheelerInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("/twipc/certificate", params);
  }
}

export function createClient(options: ClientOptions = {}): OrientalInsuranceSdkClient {
  return new OrientalInsuranceSdkClient(options);
}
