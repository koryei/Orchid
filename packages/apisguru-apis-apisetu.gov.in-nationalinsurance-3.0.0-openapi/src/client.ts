/**
 * Zero-dependency TypeScript SDK for the National Insurance Company Ltd.
 * (API Setu) insurance policy certificate API.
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

/** Policy lookup parameters shared by every certificate pull. */
export interface CertificateParameters {
  /** Customer number. */
  customer_Id: string;
  /** Policy number. */
  policy_Number: string;
  /** Policy start date, for example 06/03/2020. */
  policy_StartDate: string;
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

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/nationalinsurance/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

/** Product code (first path segment) to operation id mapping. */
export interface PolicyProduct {
  /** Path segment, for example cripc. */
  readonly code: string;
  /** OpenAPI operationId, identical to the path segment. */
  readonly operationId: string;
  /** Human readable product name. */
  readonly title: string;
}

export const POLICY_PRODUCTS: readonly PolicyProduct[] = [
  { code: "cripc", operationId: "cripc", title: "Insurance Policy - Car" },
  { code: "cvipc", operationId: "cvipc", title: "Insurance Policy - Commercial Vehicle" },
  { code: "egipc", operationId: "egipc", title: "Insurance Policy - Engineering" },
  { code: "gicer", operationId: "gicer", title: "Insurance Policy - Group" },
  { code: "hlipc", operationId: "hlipc", title: "Insurance Policy - Health" },
  { code: "hmipc", operationId: "hmipc", title: "Insurance Policy - Home" },
  { code: "miipc", operationId: "miipc", title: "Insurance Policy - Miscellaneous" },
  { code: "mripc", operationId: "mripc", title: "Insurance Policy - Marine" },
  { code: "pripc", operationId: "pripc", title: "Insurance Policy - Property" },
  { code: "twipc", operationId: "twipc", title: "Insurance Policy - Two Wheeler" },
];

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = POLICY_PRODUCTS.map((product) => ({
  method: "POST",
  path: `/${product.code}/certificate`,
  operationId: product.operationId,
}));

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
    certificateParameters: {
      customer_Id: certificateParameters.customer_Id,
      policy_Number: certificateParameters.policy_Number,
      policy_StartDate: certificateParameters.policy_StartDate,
    },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class NationalInsuranceSdkClient {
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

  /** Fetch a certificate for any product code, for example cripc. */
  async fetchCertificate(code: string, params: CertificateRequest): Promise<CertificateResult> {
    if (!params.apiKey) throw new Error("apiKey is required");
    if (!params.clientId) throw new Error("clientId is required");
    const product = POLICY_PRODUCTS.find((entry) => entry.code === code);
    if (!product) throw new Error(`Unknown policy product: ${code}`);
    return this.request(
      "POST",
      `/${product.code}/certificate`,
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params)
    );
  }

  /** Insurance Policy - Car (POST /cripc/certificate). */
  getCarInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("cripc", params);
  }

  /** Insurance Policy - Commercial Vehicle (POST /cvipc/certificate). */
  getCommercialVehicleInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("cvipc", params);
  }

  /** Insurance Policy - Engineering (POST /egipc/certificate). */
  getEngineeringInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("egipc", params);
  }

  /** Insurance Policy - Group (POST /gicer/certificate). */
  getGroupInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("gicer", params);
  }

  /** Insurance Policy - Health (POST /hlipc/certificate). */
  getHealthInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("hlipc", params);
  }

  /** Insurance Policy - Home (POST /hmipc/certificate). */
  getHomeInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("hmipc", params);
  }

  /** Insurance Policy - Miscellaneous (POST /miipc/certificate). */
  getMiscellaneousInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("miipc", params);
  }

  /** Insurance Policy - Marine (POST /mripc/certificate). */
  getMarineInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("mripc", params);
  }

  /** Insurance Policy - Property (POST /pripc/certificate). */
  getPropertyInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("pripc", params);
  }

  /** Insurance Policy - Two Wheeler (POST /twipc/certificate). */
  getTwoWheelerInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.fetchCertificate("twipc", params);
  }
}

export function createClient(options: ClientOptions = {}): NationalInsuranceSdkClient {
  return new NationalInsuranceSdkClient(options);
}
