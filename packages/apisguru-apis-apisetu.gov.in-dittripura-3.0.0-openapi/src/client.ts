/**
 * Zero-dependency TypeScript SDK for the Directorate of Information Technology,
 * Government of Tripura (eDistrict Tripura) DigiLocker certificate API.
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

/** eDistrict reference parameters shared by every certificate pull. */
export interface CertificateParameters {
  /** Reference number, for example PRTC/2017/84891. */
  RefNo: string;
  /** Token number, for example B2881A75. */
  TokenNo: string;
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

/** Every documented operation: id mapped to its OpenAPI path. */
export const OPERATION_PATHS = {
  chcer: "/chcer/certificate",
  dncer: "/dncer/certificate",
  dpcer: "/dpcer/certificate",
  fslcs: "/fslcs/certificate",
  grred: "/grred/certificate",
  incer: "/incer/certificate",
  isoal: "/isoal/certificate",
  lvcer: "/lvcer/certificate",
  malcs: "/malcs/certificate",
  mpkby: "/mpkby/certificate",
  obcer: "/obcer/certificate",
  ritin: "/ritin/certificate",
  rmcer: "/rmcer/certificate",
  rscer: "/rscer/certificate",
  shcer: "/shcer/certificate",
  smcer: "/smcer/certificate",
  sslcs: "/sslcs/certificate",
  vrwmi: "/vrwmi/certificate",
} as const;

export type OperationId = keyof typeof OPERATION_PATHS;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = Object.entries(OPERATION_PATHS).map(
  ([operationId, path]) => ({ method: "POST", path, operationId })
);

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/dittripura/v3";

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
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: {
      RefNo: params.certificateParameters.RefNo,
      TokenNo: params.certificateParameters.TokenNo,
    },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class DittripuraSdkClient {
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
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** Invoke any documented operation by its OpenAPI operationId. */
  async call(operationId: OperationId, params: CertificateRequest): Promise<CertificateResult> {
    this.requireAuth(params);
    return this.request(
      "POST",
      OPERATION_PATHS[operationId],
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params)
    );
  }

  /** Character Certificate (chcer). */
  getCharacterCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("chcer", params);
  }

  /** Distance Certificate (dncer). */
  getDistanceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("dncer", params);
  }

  /** Dependency Certificate (dpcer). */
  getDependencyCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("dpcer", params);
  }

  /** Food Stuff License (fslcs). */
  getFoodStuffLicense(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("fslcs", params);
  }

  /** Grievance Redressal/ Registration (grred). */
  getGrievanceRedressal(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("grred", params);
  }

  /** Income Certificate (incer). */
  getIncomeCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("incer", params);
  }

  /** Issue of Arm Licence (isoal). */
  getArmLicence(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("isoal", params);
  }

  /** Land Valuation/ Holding/ Record Certificate (lvcer). */
  getLandValuationCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("lvcer", params);
  }

  /** Manufacturer License (malcs). */
  getManufacturerLicense(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("malcs", params);
  }

  /** Small Savings Agent License (mpkby). */
  getSmallSavingsAgentLicense(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("mpkby", params);
  }

  /** OBC Certificate (obcer). */
  getObcCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("obcer", params);
  }

  /** Right to Information (ritin). */
  getRightToInformation(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("ritin", params);
  }

  /** Marriage Certificate (rmcer). */
  getMarriageCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("rmcer", params);
  }

  /** Residence Certificate (rscer). */
  getResidenceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("rscer", params);
  }

  /** SC/ST Certificate (shcer). */
  getScstCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("shcer", params);
  }

  /** Surviving Member Certificate (smcer). */
  getSurvivingMemberCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("smcer", params);
  }

  /** Standardized Agency Systems (SAS) Agent License (sslcs). */
  getSasAgentLicense(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("sslcs", params);
  }

  /** License/ Verification of Weights, Measures and Instruments (vrwmi). */
  getWeightsMeasuresLicense(params: CertificateRequest): Promise<CertificateResult> {
    return this.call("vrwmi", params);
  }
}

export function createClient(options: ClientOptions = {}): DittripuraSdkClient {
  return new DittripuraSdkClient(options);
}
