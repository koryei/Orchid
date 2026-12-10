/**
 * Zero-dependency TypeScript SDK for the eDistrict Andaman & Nicobar Islands
 * certificate service (API Setu v3).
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

/** Publisher specific certificate lookup parameters. */
export interface CertificateParameters {
  /** Certificate number issued by the department. */
  CertificateNumber: string;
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

/** Certificate request body shared by every operation. */
export interface CertificateRequest extends AuthParams {
  /** Unique transaction id in UUID format. */
  txnId: string;
  /** Response format; the publisher only supports PDF. */
  format: "pdf";
  certificateParameters: CertificateParameters;
  consentArtifact?: ConsentArtifact;
}

/** JSON error envelope documented by the publisher. */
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

/** Operation id to OpenAPI path for every document published by eDistrict Andaman. */
const OPERATIONS = {
  brlcs: "/brlcs/certificate",
  dpcer: "/dpcer/certificate",
  fmcer: "/fmcer/certificate",
  incer: "/incer/certificate",
  lccep: "/lccep/certificate",
  ndcer: "/ndcer/certificate",
  obcer: "/obcer/certificate",
  rmcer: "/rmcer/certificate",
  rscer: "/rscer/certificate",
  rucer: "/rucer/certificate",
  sicrd: "/sicrd/certificate",
  vlcer: "/vlcer/certificate",
} as const;

export type CertificateOperation = keyof typeof OPERATIONS;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = Object.entries(OPERATIONS).map(
  ([operationId, path]) => ({ method: "POST", path, operationId })
);

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/edistrictandaman/v3";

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
  const certificateParameters = params.certificateParameters;
  if (!certificateParameters) throw new Error("certificateParameters is required");
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: { CertificateNumber: certificateParameters.CertificateNumber },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class EdistrictandamanSdkClient {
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

  /** Dispatch a certificate request for any documented operation id. */
  async fetchCertificate(
    operationId: CertificateOperation,
    params: CertificateRequest
  ): Promise<CertificateResult> {
    this.requireAuth(params);
    const path = OPERATIONS[operationId];
    return this.request(
      "POST",
      path,
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params)
    );
  }

  /** Bar License certificate (POST /brlcs/certificate). */
  getBarLicenseCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("brlcs", params);
  }

  /** Dependency certificate (POST /dpcer/certificate). */
  getDependencyCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("dpcer", params);
  }

  /** Family membership certificate (POST /fmcer/certificate). */
  getFamilyMembershipCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("fmcer", params);
  }

  /** Income certificate (POST /incer/certificate). */
  getIncomeCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("incer", params);
  }

  /** Local candidate / status certificate (POST /lccep/certificate). */
  getLocalCandidateCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("lccep", params);
  }

  /** No dues / objection certificate (POST /ndcer/certificate). */
  getNoDuesCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("ndcer", params);
  }

  /** OBC certificate (POST /obcer/certificate). */
  getObcCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("obcer", params);
  }

  /** Marriage certificate (POST /rmcer/certificate). */
  getMarriageCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("rmcer", params);
  }

  /** Residence certificate (POST /rscer/certificate). */
  getResidenceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("rscer", params);
  }

  /** Regional language certificate (POST /rucer/certificate). */
  getRegionalLanguageCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("rucer", params);
  }

  /** Senior citizen identity card / certificate (POST /sicrd/certificate). */
  getSeniorCitizenCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("sicrd", params);
  }

  /** Valuation certificate (POST /vlcer/certificate). */
  getValuationCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("vlcer", params);
  }
}

export function createClient(options: ClientOptions = {}): EdistrictandamanSdkClient {
  return new EdistrictandamanSdkClient(options);
}
