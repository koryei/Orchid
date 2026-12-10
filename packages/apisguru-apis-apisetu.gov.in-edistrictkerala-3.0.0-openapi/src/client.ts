/**
 * Zero-dependency TypeScript SDK for the eDistrict Kerala (API Setu)
 * DigiLocker certificate API.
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

/** Parameters identifying the requested eDistrict Kerala certificate. */
export interface CertificateParameters {
  /** Application number. */
  aplno: string;
  /** Certificate number. */
  certno: string;
  /** Security code. */
  sccd: string;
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

/** Every (METHOD, path) pair defined by the publisher's OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/cmcer/certificate", operationId: "cmcer" },
  { method: "POST", path: "/cncer/certificate", operationId: "cncer" },
  { method: "POST", path: "/ctcer/certificate", operationId: "ctcer" },
  { method: "POST", path: "/dmcer/certificate", operationId: "dmcer" },
  { method: "POST", path: "/dpcer/certificate", operationId: "dpcer" },
  { method: "POST", path: "/dscer/certificate", operationId: "dscer" },
  { method: "POST", path: "/fmcer/certificate", operationId: "fmcer" },
  { method: "POST", path: "/idcer/certificate", operationId: "idcer" },
  { method: "POST", path: "/imcer/certificate", operationId: "imcer" },
  { method: "POST", path: "/incer/certificate", operationId: "incer" },
  { method: "POST", path: "/lfcer/certificate", operationId: "lfcer" },
  { method: "POST", path: "/lhcer/certificate", operationId: "lhcer" },
  { method: "POST", path: "/locer/certificate", operationId: "locer" },
  { method: "POST", path: "/mncer/certificate", operationId: "mncer" },
  { method: "POST", path: "/nrcer/certificate", operationId: "nrcer" },
  { method: "POST", path: "/ntcer/certificate", operationId: "ntcer" },
  { method: "POST", path: "/oscer/certificate", operationId: "oscer" },
  { method: "POST", path: "/pncer/certificate", operationId: "pncer" },
  { method: "POST", path: "/pscer/certificate", operationId: "pscer" },
  { method: "POST", path: "/rlcer/certificate", operationId: "rlcer" },
  { method: "POST", path: "/rscer/certificate", operationId: "rscer" },
  { method: "POST", path: "/slcer/certificate", operationId: "slcer" },
  { method: "POST", path: "/vlcer/certificate", operationId: "vlcer" },
  { method: "POST", path: "/wwcer/certificate", operationId: "wwcer" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/edistrictkerala/v3";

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
  const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${rel}`);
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
  if (!params.format) throw new Error("format is required");
  const cp = params.certificateParameters;
  if (!cp) throw new Error("certificateParameters is required");
  for (const key of ["aplno", "certno", "sccd"] as const) {
    if (!cp[key]) throw new Error(`certificateParameters.${key} is required`);
  }
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: { aplno: cp.aplno, certno: cp.certno, sccd: cp.sccd },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class EDistrictKeralaSdkClient {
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

  private async post(path: string, params: CertificateRequest): Promise<CertificateResult> {
    this.requireAuth(params);
    return this.request(
      "POST",
      path,
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params)
    );
  }

  /** Community Certificate (POST /cmcer/certificate). */
  communityCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/cmcer/certificate", params);
  }

  /** Conversion Certificate (POST /cncer/certificate). */
  conversionCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/cncer/certificate", params);
  }

  /** Caste Certificate (POST /ctcer/certificate). */
  casteCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/ctcer/certificate", params);
  }

  /** Domicile Certificate (POST /dmcer/certificate). */
  domicileCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/dmcer/certificate", params);
  }

  /** Dependency Certificate (POST /dpcer/certificate). */
  dependencyCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/dpcer/certificate", params);
  }

  /** Destitute Certificate (POST /dscer/certificate). */
  destituteCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/dscer/certificate", params);
  }

  /** Family Membership Certificate (POST /fmcer/certificate). */
  familyMembershipCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/fmcer/certificate", params);
  }

  /** Identification Certificate (POST /idcer/certificate). */
  identificationCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/idcer/certificate", params);
  }

  /** Inter-Caste Marriage Certificate (POST /imcer/certificate). */
  interCasteMarriageCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/imcer/certificate", params);
  }

  /** Income Certificate (POST /incer/certificate). */
  incomeCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/incer/certificate", params);
  }

  /** Life Certificate (POST /lfcer/certificate). */
  lifeCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/lfcer/certificate", params);
  }

  /** Legal Heir Certificate (POST /lhcer/certificate). */
  legalHeirCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/lhcer/certificate", params);
  }

  /** Location Certificate (POST /locer/certificate). */
  locationCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/locer/certificate", params);
  }

  /** Minority Certificate (POST /mncer/certificate). */
  minorityCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/mncer/certificate", params);
  }

  /** Non-Remarriage Certificate (POST /nrcer/certificate). */
  nonRemarriageCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/nrcer/certificate", params);
  }

  /** Nativity Certificate (POST /ntcer/certificate). */
  nativityCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/ntcer/certificate", params);
  }

  /** One and the Same Certificate (POST /oscer/certificate). */
  oneAndSameCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/oscer/certificate", params);
  }

  /** Possession and Non-Attachment Certificate (POST /pncer/certificate). */
  possessionNonAttachmentCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/pncer/certificate", params);
  }

  /** Possession Certificate (POST /pscer/certificate). */
  possessionCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/pscer/certificate", params);
  }

  /** Relationship Certificate (POST /rlcer/certificate). */
  relationshipCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/rlcer/certificate", params);
  }

  /** Residence Certificate (POST /rscer/certificate). */
  residenceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/rscer/certificate", params);
  }

  /** Solvency Certificate (POST /slcer/certificate). */
  solvencyCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/slcer/certificate", params);
  }

  /** Valuation Certificate (POST /vlcer/certificate). */
  valuationCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/vlcer/certificate", params);
  }

  /** Widow-Widower Certificate (POST /wwcer/certificate). */
  widowWidowerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/wwcer/certificate", params);
  }

  /** Dispatch a certificate request by operation id (for example "cmcer"). */
  async call(operationId: string, params: CertificateRequest): Promise<CertificateResult> {
    const endpoint = SDK_ENDPOINTS.find((e) => e.operationId === operationId);
    if (!endpoint) throw new Error(`Unknown operation: ${operationId}`);
    return this.post(endpoint.path, params);
  }
}

export function createClient(options: ClientOptions = {}): EDistrictKeralaSdkClient {
  return new EDistrictKeralaSdkClient(options);
}
