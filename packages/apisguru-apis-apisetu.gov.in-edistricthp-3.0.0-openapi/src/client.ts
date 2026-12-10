/**
 * Zero-dependency TypeScript SDK for the eDistrict Himachal Pradesh
 * certificate API published by API Setu.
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

/** Parameters identifying the certificate to verify. */
export interface CertificateParameters {
  /** Application number issued by eDistrict Himachal Pradesh. */
  UDF1: string;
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

/**
 * Ordered [operationId, summary] pairs covering every operation in the
 * published OpenAPI document.
 */
export const OPERATIONS: readonly (readonly [string, string])[] = [
  ["aecmw", "Application for Renewal of Contractor Migrant Workmen license"],
  ["aemtw", "Application for Renewal of Motor Transport Worker Registration"],
  ["agcer", "Agriculture/ Agriculturist Certificate"],
  ["alimw", "Application for License for Inter State Migrant Workmen"],
  ["arcmw", "Application for Registration of Contractor Migrant Workmen license"],
  ["armtw", "Application for Registration of Motor Transport Worker Registration"],
  ["bacer", "Backward Area Certificate"],
  ["bhcer", "Bonafide Certificate"],
  ["bpcrd", "BPL Card"],
  ["btcer", "Birth Certificate"],
  ["cecer", "Renewal Certificate of Contract Labour License"],
  ["chcer", "Character Certificate"],
  ["clcer", "Registration Certificate for Contract Labour License"],
  ["coprg", "Copy of Pariwar Register"],
  ["dccer", "Dogra Class Certificate"],
  ["dmcer", "Domicile Certificate"],
  ["dpicr", "Disabled Person Identity Card/ Certificate"],
  ["dtcer", "Death Certificate"],
  ["ercer", "Registration Certificate of Establishment Employing Contract Labour"],
  ["ffcer", "Freedom Fighter Certificate"],
  ["igcer", "Indigent (Needy Person) Certificate"],
  ["incer", "Income Certificate"],
  ["lhcer", "Legal Heir Certificate"],
  ["mncer", "Minority Certificate"],
  ["mnrga", "MNREGA Job Card"],
  ["obcer", "OBC Certificate"],
  ["racer", "Rural Area Certificate"],
  ["rmcer", "Marriage Certificate"],
  ["secer", "Renewal Certificate of Shops And Commercial Establishment"],
  ["shcer", "SC/ST  Certificate"],
  ["sicrd", "Senior Citizen Identity Card/ Certificate"],
  ["srcer", "Registration Certificate of Shops And Commercial Establishment"],
];

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = OPERATIONS.map(([operationId]) => ({
  method: "POST",
  path: `/${operationId}/certificate`,
  operationId,
}));

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/edistricthp/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

export function findEndpoint(operationId: string): SdkEndpoint | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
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

function buildBody(params: CertificateRequest): Record<string, unknown> {
  if (!params.txnId) throw new Error("txnId is required");
  if (!params.certificateParameters) throw new Error("certificateParameters is required");
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: { UDF1: params.certificateParameters.UDF1 },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class EdistrictHpSdkClient {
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

  /** Invokes any published operation by its operationId. */
  async certificate(operationId: string, params: CertificateRequest): Promise<CertificateResult> {
    this.requireAuth(params);
    const endpoint = findEndpoint(operationId);
    if (!endpoint) throw new Error(`Unknown operation: ${operationId}`);
    return this.request(
      endpoint.method,
      endpoint.path,
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params)
    );
  }

  /** Application for Renewal of Contractor Migrant Workmen license (POST /aecmw/certificate). */
  getAecmwCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("aecmw", params);
  }

  /** Application for Renewal of Motor Transport Worker Registration (POST /aemtw/certificate). */
  getAemtwCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("aemtw", params);
  }

  /** Agriculture/ Agriculturist Certificate (POST /agcer/certificate). */
  getAgcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("agcer", params);
  }

  /** Application for License for Inter State Migrant Workmen (POST /alimw/certificate). */
  getAlimwCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("alimw", params);
  }

  /** Application for Registration of Contractor Migrant Workmen license (POST /arcmw/certificate). */
  getArcmwCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("arcmw", params);
  }

  /** Application for Registration of Motor Transport Worker Registration (POST /armtw/certificate). */
  getArmtwCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("armtw", params);
  }

  /** Backward Area Certificate (POST /bacer/certificate). */
  getBacerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("bacer", params);
  }

  /** Bonafide Certificate (POST /bhcer/certificate). */
  getBhcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("bhcer", params);
  }

  /** BPL Card (POST /bpcrd/certificate). */
  getBpcrdCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("bpcrd", params);
  }

  /** Birth Certificate (POST /btcer/certificate). */
  getBtcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("btcer", params);
  }

  /** Renewal Certificate of Contract Labour License (POST /cecer/certificate). */
  getCecerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("cecer", params);
  }

  /** Character Certificate (POST /chcer/certificate). */
  getChcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("chcer", params);
  }

  /** Registration Certificate for Contract Labour License (POST /clcer/certificate). */
  getClcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("clcer", params);
  }

  /** Copy of Pariwar Register (POST /coprg/certificate). */
  getCoprgCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("coprg", params);
  }

  /** Dogra Class Certificate (POST /dccer/certificate). */
  getDccerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("dccer", params);
  }

  /** Domicile Certificate (POST /dmcer/certificate). */
  getDmcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("dmcer", params);
  }

  /** Disabled Person Identity Card/ Certificate (POST /dpicr/certificate). */
  getDpicrCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("dpicr", params);
  }

  /** Death Certificate (POST /dtcer/certificate). */
  getDtcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("dtcer", params);
  }

  /** Registration Certificate of Establishment Employing Contract Labour (POST /ercer/certificate). */
  getErcertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("ercer", params);
  }

  /** Freedom Fighter Certificate (POST /ffcer/certificate). */
  getFfcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("ffcer", params);
  }

  /** Indigent (Needy Person) Certificate (POST /igcer/certificate). */
  getIgcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("igcer", params);
  }

  /** Income Certificate (POST /incer/certificate). */
  getIncerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("incer", params);
  }

  /** Legal Heir Certificate (POST /lhcer/certificate). */
  getLhcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("lhcer", params);
  }

  /** Minority Certificate (POST /mncer/certificate). */
  getMncerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("mncer", params);
  }

  /** MNREGA Job Card (POST /mnrga/certificate). */
  getMnrgaCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("mnrga", params);
  }

  /** OBC Certificate (POST /obcer/certificate). */
  getObcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("obcer", params);
  }

  /** Rural Area Certificate (POST /racer/certificate). */
  getRacerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("racer", params);
  }

  /** Marriage Certificate (POST /rmcer/certificate). */
  getRmcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("rmcer", params);
  }

  /** Renewal Certificate of Shops And Commercial Establishment (POST /secer/certificate). */
  getSecerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("secer", params);
  }

  /** SC/ST  Certificate (POST /shcer/certificate). */
  getShcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("shcer", params);
  }

  /** Senior Citizen Identity Card/ Certificate (POST /sicrd/certificate). */
  getSicrdCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("sicrd", params);
  }

  /** Registration Certificate of Shops And Commercial Establishment (POST /srcer/certificate). */
  getSrcerCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.certificate("srcer", params);
  }
}

export function createClient(options: ClientOptions = {}): EdistrictHpSdkClient {
  return new EdistrictHpSdkClient(options);
}
