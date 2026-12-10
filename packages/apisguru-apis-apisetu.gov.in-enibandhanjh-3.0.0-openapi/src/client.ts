/**
 * Zero-dependency TypeScript SDK for the Revenue, Registration & Land Reforms
 * Department (Jharkhand) DigiLocker certificate API published by API Setu.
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

/** Parameters for the Copy of Registered Deed certificate. */
export interface RegisteredDeedParameters {
  /** Registration number, for example 2019/RANR/1234/BK1/1234. */
  final_doc_reg_no: string;
  /** Aadhaar number of the certificate holder. */
  UID: string;
  /** Full name of the certificate holder. */
  FullName: string;
}

/** Parameters shared by the ROR Register 2 and Marriage Certificate pulls. */
export interface RegistryRecordParameters {
  /** Sub-registrar office name. */
  sro_id: string;
  /** Registration year of the deed. */
  yr: string;
  /** Registration number. */
  regno: string;
  /** Full name of the certificate holder. */
  FullName: string;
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

/** Common envelope accepted by every certificate operation. */
export interface CertificateRequest<P> extends AuthParams {
  /** Unique transaction id in UUID format. */
  txnId: string;
  /** Response format; the publisher only supports PDF. */
  format: "pdf";
  certificateParameters: P;
  consentArtifact?: ConsentArtifact;
}

export type RegisteredDeedRequest = CertificateRequest<RegisteredDeedParameters>;
export type RegistryRecordRequest = CertificateRequest<RegistryRecordParameters>;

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
  { method: "POST", path: "/rdcer/certificate", operationId: "rdcer" },
  { method: "POST", path: "/regrii/certificate", operationId: "regrii" },
  { method: "POST", path: "/rmcer/certificate", operationId: "rmcer" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/enibandhanjh/v3";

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

function buildBody<P>(params: CertificateRequest<P>): Record<string, unknown> {
  if (!params.txnId) throw new Error("txnId is required");
  if (!params.certificateParameters) throw new Error("certificateParameters is required");
  if (params.format !== "pdf") throw new Error("format must be pdf");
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

export class EnibandhanSdkClient {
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

  private async call<P>(path: string, params: CertificateRequest<P>): Promise<CertificateResult> {
    this.requireAuth(params);
    const body = buildBody(params);
    return this.request(
      "POST",
      path,
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      body
    );
  }

  /** Copy of Registered Deed (POST /rdcer/certificate). */
  async getRegisteredDeedCertificate(params: RegisteredDeedRequest): Promise<CertificateResult> {
    return this.call("/rdcer/certificate", params);
  }

  /** ROR Register 2 (POST /regrii/certificate). */
  async getRorRegisterTwoCertificate(params: RegistryRecordRequest): Promise<CertificateResult> {
    return this.call("/regrii/certificate", params);
  }

  /** Marriage Certificate (POST /rmcer/certificate). */
  async getMarriageCertificate(params: RegistryRecordRequest): Promise<CertificateResult> {
    return this.call("/rmcer/certificate", params);
  }
}

export function createClient(options: ClientOptions = {}): EnibandhanSdkClient {
  return new EnibandhanSdkClient(options);
}
