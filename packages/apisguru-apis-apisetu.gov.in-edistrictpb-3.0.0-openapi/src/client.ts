/**
 * Zero-dependency TypeScript SDK for the eDistrict Punjab (API Setu)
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

/** DigiLocker consent artifact accompanying a certificate pull. */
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
export interface CertificateRequest<P> extends AuthParams {
  /** Unique transaction id in UUID format. */
  txnId: string;
  /** Response format; the publisher only supports PDF. */
  format: "pdf";
  /** Publisher specific certificate parameters. */
  certificateParameters: P;
  consentArtifact?: ConsentArtifact;
}

/** Birth certificate parameters (POST /btcer/certificate). */
export interface BirthCertificateParameters {
  /** Registration number as printed on the certificate. */
  RegistrationID: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

/** Death certificate parameters (POST /dtcer/certificate). */
export interface DeathCertificateParameters {
  /** Registration number as printed on the certificate. */
  RegistrationID: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

/** Economically Weaker Section certificate parameters (POST /ewcer/certificate). */
export interface EwsCertificateParameters {
  /** DSN number, digits only. */
  DSN: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

/** Rural Area certificate parameters (POST /racer/certificate). */
export interface RuralAreaCertificateParameters {
  /** DSN number, digits only. */
  DSN: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

/** OBC certificate parameters (POST /obcer/certificate). */
export interface ObcCertificateParameters {
  /** DSN number. */
  DSNNo: string;
  /** Father name. */
  Father: string;
  /** Aadhaar number. */
  UID: string;
  /** Full name. */
  FullName: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

/** Residence certificate parameters (POST /rscer/certificate). */
export interface ResidenceCertificateParameters {
  /** DSN number. */
  DSNNo: string;
  /** Father name. */
  FatherName: string;
  /** Aadhaar number. */
  UID: string;
  /** Full name. */
  FullName: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

/** SC/ST certificate parameters (POST /shcer/certificate). */
export interface ScStCertificateParameters {
  /** DSN number. */
  DSNNo: string;
  /** Father name. */
  Father: string;
  /** Aadhaar number. */
  UID: string;
  /** Full name. */
  FullName: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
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
  { method: "POST", path: "/btcer/certificate", operationId: "btcer" },
  { method: "POST", path: "/dtcer/certificate", operationId: "dtcer" },
  { method: "POST", path: "/ewcer/certificate", operationId: "ewcer" },
  { method: "POST", path: "/obcer/certificate", operationId: "obcer" },
  { method: "POST", path: "/racer/certificate", operationId: "racer" },
  { method: "POST", path: "/rscer/certificate", operationId: "rscer" },
  { method: "POST", path: "/shcer/certificate", operationId: "shcer" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/edistrictpb/v3";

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

function buildBody<P>(params: CertificateRequest<P>, requiredKeys: readonly string[]): Record<string, unknown> {
  if (!params.txnId) throw new Error("txnId is required");
  if (!params.certificateParameters) throw new Error("certificateParameters is required");
  const source = params.certificateParameters as unknown as Record<string, unknown>;
  const certificateParameters: Record<string, string> = {};
  for (const key of requiredKeys) {
    const value = source[key];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`certificateParameters.${key} is required`);
    }
    certificateParameters[key] = value;
  }
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters,
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

const REQUIRED_PARAMS: Readonly<Record<string, readonly string[]>> = {
  "/btcer/certificate": ["RegistrationID", "DOB"],
  "/dtcer/certificate": ["RegistrationID", "DOB"],
  "/ewcer/certificate": ["DSN", "DOB"],
  "/obcer/certificate": ["DSNNo", "Father", "UID", "FullName", "DOB"],
  "/racer/certificate": ["DSN", "DOB"],
  "/rscer/certificate": ["DSNNo", "FatherName", "UID", "FullName", "DOB"],
  "/shcer/certificate": ["DSNNo", "Father", "UID", "FullName", "DOB"],
};

export class EDistrictPunjabSdkClient {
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

  private async post<P>(path: string, params: CertificateRequest<P>): Promise<CertificateResult> {
    if (!params.apiKey) throw new Error("apiKey is required");
    if (!params.clientId) throw new Error("clientId is required");
    const requiredKeys = REQUIRED_PARAMS[path] ?? [];
    return this.request(
      "POST",
      path,
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params, requiredKeys)
    );
  }

  /** Verify Birth Certificate (POST /btcer/certificate). */
  getBirthCertificate(params: CertificateRequest<BirthCertificateParameters>): Promise<CertificateResult> {
    return this.post("/btcer/certificate", params);
  }

  /** Verify Death Certificate (POST /dtcer/certificate). */
  getDeathCertificate(params: CertificateRequest<DeathCertificateParameters>): Promise<CertificateResult> {
    return this.post("/dtcer/certificate", params);
  }

  /** Verify Economically Weaker Section Certificate (POST /ewcer/certificate). */
  getEwsCertificate(params: CertificateRequest<EwsCertificateParameters>): Promise<CertificateResult> {
    return this.post("/ewcer/certificate", params);
  }

  /** Verify OBC Certificate (POST /obcer/certificate). */
  getObcCertificate(params: CertificateRequest<ObcCertificateParameters>): Promise<CertificateResult> {
    return this.post("/obcer/certificate", params);
  }

  /** Verify Rural Area Certificate (POST /racer/certificate). */
  getRuralAreaCertificate(params: CertificateRequest<RuralAreaCertificateParameters>): Promise<CertificateResult> {
    return this.post("/racer/certificate", params);
  }

  /** Verify Residence Certificate (POST /rscer/certificate). */
  getResidenceCertificate(params: CertificateRequest<ResidenceCertificateParameters>): Promise<CertificateResult> {
    return this.post("/rscer/certificate", params);
  }

  /** Verify SC/ST Certificate (POST /shcer/certificate). */
  getScStCertificate(params: CertificateRequest<ScStCertificateParameters>): Promise<CertificateResult> {
    return this.post("/shcer/certificate", params);
  }
}

export function createClient(options: ClientOptions = {}): EDistrictPunjabSdkClient {
  return new EDistrictPunjabSdkClient(options);
}
