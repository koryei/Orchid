/**
 * Zero-dependency TypeScript SDK for the Himachal Pradesh Department of Revenue
 * (ePraman) DigiLocker certificate API published by API Setu.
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

/** Applicant identification parameters for a certificate pull. */
export interface CertificateParameters {
  /** Certificate id, for example XXXX/XX/2017. */
  RefNo: string;
  /** Applicant name. */
  Name: string;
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

/** Certificate request body accepted by every ePraman operation. */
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

/** Every operation declared in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/agcer/certificate", operationId: "agcer" },
  { method: "POST", path: "/bacer/certificate", operationId: "bacer" },
  { method: "POST", path: "/bhcer/certificate", operationId: "bhcer" },
  { method: "POST", path: "/chcer/certificate", operationId: "chcer" },
  { method: "POST", path: "/dccer/certificate", operationId: "dccer" },
  { method: "POST", path: "/ffcer/certificate", operationId: "ffcer" },
  { method: "POST", path: "/incer/certificate", operationId: "incer" },
  { method: "POST", path: "/lhcer/certificate", operationId: "lhcer" },
  { method: "POST", path: "/mncer/certificate", operationId: "mncer" },
  { method: "POST", path: "/obcer/certificate", operationId: "obcer" },
  { method: "POST", path: "/psprt/certificate", operationId: "psprt" },
  { method: "POST", path: "/racer/certificate", operationId: "racer" },
  { method: "POST", path: "/rmcer/certificate", operationId: "rmcer" },
  { method: "POST", path: "/shcer/certificate", operationId: "shcer" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/epramanhp/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

/** Path of the Agriculture/ Agriculturist Certificate API. */
export const AGCER = "/agcer/certificate";
/** Path of the Backward Area Certificate API. */
export const BACER = "/bacer/certificate";
/** Path of the Bonafide Certificate API. */
export const BHCER = "/bhcer/certificate";
/** Path of the Character Certificate API. */
export const CHCER = "/chcer/certificate";
/** Path of the Dogra Class Certificate API. */
export const DCCER = "/dccer/certificate";
/** Path of the Freedom Fighter Certificate API. */
export const FFCER = "/ffcer/certificate";
/** Path of the Income Certificate API. */
export const INCER = "/incer/certificate";
/** Path of the Legal Heir Certificate API. */
export const LHCER = "/lhcer/certificate";
/** Path of the Minority Certificate API. */
export const MNCER = "/mncer/certificate";
/** Path of the OBC Certificate API. */
export const OBCER = "/obcer/certificate";
/** Path of the Passport/ Passport Verification API. */
export const PSPRT = "/psprt/certificate";
/** Path of the Rural Area Certificate API. */
export const RACER = "/racer/certificate";
/** Path of the Marriage Certificate API. */
export const RMCER = "/rmcer/certificate";
/** Path of the SC/ST Certificate API. */
export const SHCER = "/shcer/certificate";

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

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function buildBody(params: CertificateRequest): Record<string, unknown> {
  if (!params.txnId) throw new Error("txnId is required");
  if (!params.certificateParameters) throw new Error("certificateParameters is required");
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: {
      RefNo: params.certificateParameters.RefNo,
      Name: params.certificateParameters.Name,
    },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class EPramanSdkClient {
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

  private async call(path: string, params: CertificateRequest): Promise<CertificateResult> {
    this.requireAuth(params);
    return this.request(
      "POST",
      path,
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params)
    );
  }

  /** Agriculture/ Agriculturist Certificate (POST /agcer/certificate). */
  getAgricultureCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(AGCER, params);
  }

  /** Backward Area Certificate (POST /bacer/certificate). */
  getBackwardAreaCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(BACER, params);
  }

  /** Bonafide Certificate (POST /bhcer/certificate). */
  getBonafideCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(BHCER, params);
  }

  /** Character Certificate (POST /chcer/certificate). */
  getCharacterCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(CHCER, params);
  }

  /** Dogra Class Certificate (POST /dccer/certificate). */
  getDograClassCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(DCCER, params);
  }

  /** Freedom Fighter Certificate (POST /ffcer/certificate). */
  getFreedomFighterCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(FFCER, params);
  }

  /** Income Certificate (POST /incer/certificate). */
  getIncomeCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(INCER, params);
  }

  /** Legal Heir Certificate (POST /lhcer/certificate). */
  getLegalHeirCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(LHCER, params);
  }

  /** Minority Certificate (POST /mncer/certificate). */
  getMinorityCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(MNCER, params);
  }

  /** OBC Certificate (POST /obcer/certificate). */
  getObcCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(OBCER, params);
  }

  /** Passport/ Passport Verification (POST /psprt/certificate). */
  getPassportCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(PSPRT, params);
  }

  /** Rural Area Certificate (POST /racer/certificate). */
  getRuralAreaCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(RACER, params);
  }

  /** Marriage Certificate (POST /rmcer/certificate). */
  getMarriageCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(RMCER, params);
  }

  /** SC/ST  Certificate (POST /shcer/certificate). */
  getScStCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.call(SHCER, params);
  }
}

export function createClient(options: ClientOptions = {}): EPramanSdkClient {
  return new EPramanSdkClient(options);
}
