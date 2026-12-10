/**
 * Zero-dependency TypeScript SDK for the Ministry of Road Transport and
 * Highways (API Setu / DigiLocker) transport certificate API.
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

/** DigiLocker consent artifact authorising a certificate pull. */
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

/** Certificate response format accepted by the publisher. */
export type CertificateFormat = "xml" | "pdf";

/** Parameters for POST /drvlc/certificate (Driving License). */
export interface DrivingLicenseParameters {
  /** Driving License No, as printed on the license. */
  dlno: string;
  /** Aadhaar number. */
  UID: string;
  /** Full name. */
  FullName: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

/** Parameters for POST /rvcer/certificate (Registration of Vehicles). */
export interface VehicleRegistrationParameters {
  /** Registration No, as per the Vehicle Registration Certificate. */
  reg_no: string;
  /** Chassis No, as per the Vehicle Registration Certificate. */
  chasis_no: string;
  /** Aadhaar number. */
  UID: string;
  /** Full name. */
  FullName: string;
}

/** Parameters for POST /fitcer/certificate, /vhinsc/certificate and /vhtax/certificate. */
export interface VehicleCertificateParameters extends VehicleRegistrationParameters {
  /** Son / Wife / Daughter of. */
  swd_name: string;
}

/** Request body shared by every operation. */
export interface CertificateRequest<TParameters> extends AuthParams {
  /** Unique transaction id in UUID format. */
  txnId: string;
  /** Response format of the certificate. */
  format: CertificateFormat;
  certificateParameters: TParameters;
  consentArtifact?: ConsentArtifact;
}

/** Shape of the JSON error envelopes documented by the publisher. */
export interface ErrorBody {
  error?: string;
  errorDescription?: string;
}

/** Normalised certificate response. */
export interface CertificateResult {
  /** MIME type reported by the publisher. */
  contentType: string;
  /** Raw certificate bytes (PDF or XML payload). */
  bytes: Uint8Array;
  /** Decoded text body, populated for JSON and XML responses. */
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
  { method: "POST", path: "/drvlc/certificate", operationId: "drvlc" },
  { method: "POST", path: "/fitcer/certificate", operationId: "fitcer" },
  { method: "POST", path: "/rvcer/certificate", operationId: "rvcer" },
  { method: "POST", path: "/vhinsc/certificate", operationId: "vhinsc" },
  { method: "POST", path: "/vhtax/certificate", operationId: "vhtax" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/transport/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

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

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function requireAuth(params: AuthParams): void {
  if (!params.apiKey) throw new Error("apiKey is required");
  if (!params.clientId) throw new Error("clientId is required");
}

function buildBody<TParameters>(params: CertificateRequest<TParameters>): Record<string, unknown> {
  if (!params.txnId) throw new Error("txnId is required");
  if (!params.certificateParameters) throw new Error("certificateParameters is required");
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: params.certificateParameters,
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class TransportSdkClient {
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
    path: string,
    auth: AuthParams,
    body: unknown
  ): Promise<CertificateResult> {
    requireAuth(auth);
    const url = buildUrl(this.baseUrl, path);
    const payload = JSON.stringify(body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set(API_KEY_HEADER, sanitizeHeaderValue(auth.apiKey));
      headers.set(CLIENT_ID_HEADER, sanitizeHeaderValue(auth.clientId));
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/pdf, application/xml, application/json");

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

  /** Driving License (POST /drvlc/certificate). */
  async getDrivingLicenseCertificate(
    params: CertificateRequest<DrivingLicenseParameters>
  ): Promise<CertificateResult> {
    return this.request("/drvlc/certificate", params, buildBody(params));
  }

  /** Fitness Certificate (POST /fitcer/certificate). */
  async getFitnessCertificate(
    params: CertificateRequest<VehicleCertificateParameters>
  ): Promise<CertificateResult> {
    return this.request("/fitcer/certificate", params, buildBody(params));
  }

  /** Registration of Vehicles (POST /rvcer/certificate). */
  async getVehicleRegistrationCertificate(
    params: CertificateRequest<VehicleRegistrationParameters>
  ): Promise<CertificateResult> {
    return this.request("/rvcer/certificate", params, buildBody(params));
  }

  /** Vehicle Insurance Certificate (POST /vhinsc/certificate). */
  async getVehicleInsuranceCertificate(
    params: CertificateRequest<VehicleCertificateParameters>
  ): Promise<CertificateResult> {
    return this.request("/vhinsc/certificate", params, buildBody(params));
  }

  /** Vehicle Tax Receipt (POST /vhtax/certificate). */
  async getVehicleTaxReceipt(
    params: CertificateRequest<VehicleCertificateParameters>
  ): Promise<CertificateResult> {
    return this.request("/vhtax/certificate", params, buildBody(params));
  }
}

export function createClient(options: ClientOptions = {}): TransportSdkClient {
  return new TransportSdkClient(options);
}
