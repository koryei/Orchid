/**
 * Zero-dependency TypeScript SDK for the ICICI Lombard General Insurance
 * (API Setu) DigiLocker certificate API.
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

/** Policy lookup parameters shared by every certificate operation. */
export interface CertificateParameters {
  /** Policy number, for example 3001/51962270/00/000. */
  PolicyNo: string;
  /** Insured date of birth, formatted DD/MM/YYYY. */
  InsuredDob: string;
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

/** The seven certificate families exposed by the publisher. */
export type CertificateKind =
  | "car"
  | "commercialVehicle"
  | "health"
  | "home"
  | "miscellaneous"
  | "travel"
  | "twoWheeler";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/cripc/certificate", operationId: "cripc" },
  { method: "POST", path: "/cvipc/certificate", operationId: "cvipc" },
  { method: "POST", path: "/hlipc/certificate", operationId: "hlipc" },
  { method: "POST", path: "/hmipc/certificate", operationId: "hmipc" },
  { method: "POST", path: "/miipc/certificate", operationId: "miipc" },
  { method: "POST", path: "/tripc/certificate", operationId: "tripc" },
  { method: "POST", path: "/twipc/certificate", operationId: "twipc" },
];

const CERTIFICATE_PATHS: Readonly<Record<CertificateKind, string>> = {
  car: "/cripc/certificate",
  commercialVehicle: "/cvipc/certificate",
  health: "/hlipc/certificate",
  home: "/hmipc/certificate",
  miscellaneous: "/miipc/certificate",
  travel: "/tripc/certificate",
  twoWheeler: "/twipc/certificate",
};

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/icicilombard/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

export function certificatePath(kind: CertificateKind): string {
  const path = CERTIFICATE_PATHS[kind];
  if (typeof path !== "string") {
    throw new Error(`Unsupported certificate kind: ${String(kind)}`);
  }
  return path;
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

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function buildBody(params: CertificateRequest): Record<string, unknown> {
  if (!params.txnId) throw new Error("txnId is required");
  if (!UUID_PATTERN.test(params.txnId)) throw new Error("txnId must be a UUID");
  if (!params.certificateParameters) throw new Error("certificateParameters is required");
  if (!params.certificateParameters.PolicyNo) throw new Error("PolicyNo is required");
  if (!params.certificateParameters.InsuredDob) throw new Error("InsuredDob is required");
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: {
      PolicyNo: params.certificateParameters.PolicyNo,
      InsuredDob: params.certificateParameters.InsuredDob,
    },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class IcicilombardSdkClient {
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

  /** Fetch a certificate for the given certificate family. */
  async getCertificate(
    kind: CertificateKind,
    params: CertificateRequest
  ): Promise<CertificateResult> {
    this.requireAuth(params);
    return this.request(
      "POST",
      certificatePath(kind),
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params)
    );
  }

  /** Insurance Policy - Car (POST /cripc/certificate). */
  getCarInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.getCertificate("car", params);
  }

  /** Insurance Policy - Commercial Vehicle (POST /cvipc/certificate). */
  getCommercialVehicleInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.getCertificate("commercialVehicle", params);
  }

  /** Insurance Policy - Health (POST /hlipc/certificate). */
  getHealthInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.getCertificate("health", params);
  }

  /** Insurance Policy - Home (POST /hmipc/certificate). */
  getHomeInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.getCertificate("home", params);
  }

  /** Insurance Policy - Miscellaneous (POST /miipc/certificate). */
  getMiscellaneousInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.getCertificate("miscellaneous", params);
  }

  /** Insurance Policy - Travel (POST /tripc/certificate). */
  getTravelInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.getCertificate("travel", params);
  }

  /** Insurance Policy - Two Wheeler (POST /twipc/certificate). */
  getTwoWheelerInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.getCertificate("twoWheeler", params);
  }
}

export function createClient(options: ClientOptions = {}): IcicilombardSdkClient {
  return new IcicilombardSdkClient(options);
}
