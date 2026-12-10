/**
 * Zero-dependency TypeScript SDK for the Reliance General Insurance
 * DigiLocker certificate API (API Setu).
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

/** Policy lookup parameters shared by every insurance certificate pull. */
export interface CertificateParameters {
  /** Policy type, for example "Policy Copy" or "Endorsement Copy". */
  PolicyType: string;
  /** Policy number. */
  PolicyNo: string;
  /** Full name of the policy holder. */
  FullName: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
  /** Gender - M for male, F for female and O for other. */
  GENDER: string;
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

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/reliancegeneral/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

const ENDPOINTS = {
  cripc: "/cripc/certificate",
  cvipc: "/cvipc/certificate",
  hlipc: "/hlipc/certificate",
  miipc: "/miipc/certificate",
  tripc: "/tripc/certificate",
  twipc: "/twipc/certificate",
} as const;

export type OperationId = keyof typeof ENDPOINTS;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = (
  Object.keys(ENDPOINTS) as OperationId[]
).map((operationId) => ({ method: "POST", path: ENDPOINTS[operationId], operationId }));

function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (path.includes("..") || path.includes("\\")) {
    throw new Error(`Unsafe request path: ${path}`);
  }
  const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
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
  const cp = params.certificateParameters;
  if (!cp) throw new Error("certificateParameters is required");
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: {
      PolicyType: cp.PolicyType,
      PolicyNo: cp.PolicyNo,
      FullName: cp.FullName,
      DOB: cp.DOB,
      GENDER: cp.GENDER,
    },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class RelianceGeneralSdkClient {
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

  private async send(operation: OperationId, params: CertificateRequest): Promise<CertificateResult> {
    if (!params.apiKey) throw new Error("apiKey is required");
    if (!params.clientId) throw new Error("clientId is required");
    const url = buildUrl(this.baseUrl, ENDPOINTS[operation]);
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

  /** Insurance Policy - Car (POST /cripc/certificate). */
  getCarInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("cripc", params);
  }

  /** Insurance Policy - Commercial Vehicle (POST /cvipc/certificate). */
  getCommercialVehicleInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("cvipc", params);
  }

  /** Insurance Policy - Health (POST /hlipc/certificate). */
  getHealthInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("hlipc", params);
  }

  /** Insurance Policy - Miscellaneous (POST /miipc/certificate). */
  getMiscellaneousInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("miipc", params);
  }

  /** Insurance Policy - Travel (POST /tripc/certificate). */
  getTravelInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("tripc", params);
  }

  /** Insurance Policy - Two Wheeler (POST /twipc/certificate). */
  getTwoWheelerInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.send("twipc", params);
  }
}

export function createClient(options: ClientOptions = {}): RelianceGeneralSdkClient {
  return new RelianceGeneralSdkClient(options);
}
