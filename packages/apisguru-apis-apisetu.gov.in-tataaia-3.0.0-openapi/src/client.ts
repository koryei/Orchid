/**
 * Zero-dependency TypeScript SDK for the Tata AIA Life Insurance (API Setu)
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
  readonly apiKey: string;
  /** Client id sent as the X-APISETU-CLIENTID header. */
  readonly clientId: string;
}

/** Free-form certificate parameters accepted by the publisher. */
export type CertificateParameters = Record<string, string>;

export interface DateRange {
  from: string;
  to: string;
}

export interface Frequency {
  unit: string;
  value: number;
  repeats: number;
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
      dateRange: DateRange;
      frequency: Frequency;
    };
  };
  signature: { signature: string };
}

/** Parameters for POST /licer/certificate (Insurance Policy - Life). */
export interface LifeInsurancePolicyParameters extends CertificateParameters {
  /** Full name of the policy holder. */
  FullName: string;
  /** Policy number, for example C000000013. */
  UDF1: string;
  /** Insured date of birth, for example 21-11-2006. */
  UDF2: string;
}

/** Parameters for POST /prcpt/certificate (Premium Receipt). */
export interface PremiumReceiptParameters extends CertificateParameters {
  /** Full name of the policy holder. */
  FullName: string;
  /** Policy number, for example C000000217. */
  PI_POLICYNBR: string;
  /** Date of birth, for example 28-01-2016. */
  PI_DOB: string;
  /** Financial year, for example Previous Year or Current Year. */
  PI_FIN_YEAR: string;
}

/** Certificate request body accepted by a DigiLocker pull operation. */
export interface CertificateRequest<P extends CertificateParameters = CertificateParameters>
  extends AuthParams {
  /** Unique transaction id in UUID format used for tracking. */
  txnId: string;
  /** Response format; the publisher only supports PDF. */
  format: "pdf";
  certificateParameters: P;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/licer/certificate", operationId: "licer" },
  { method: "POST", path: "/prcpt/certificate", operationId: "prcpt" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/tataaia/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function buildBody<P extends CertificateParameters>(params: CertificateRequest<P>): Record<string, unknown> {
  if (!params.apiKey) throw new Error("apiKey is required");
  if (!params.clientId) throw new Error("clientId is required");
  if (!params.txnId) throw new Error("txnId is required");
  if (params.format !== "pdf") throw new Error("format must be pdf");
  const parameters = params.certificateParameters;
  if (!parameters || typeof parameters !== "object") {
    throw new Error("certificateParameters is required");
  }
  const keys = Object.keys(parameters);
  if (keys.length === 0) {
    throw new Error("certificateParameters must contain at least one field");
  }
  const cleaned: Record<string, string> = {};
  for (const key of keys) {
    const value = parameters[key];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`certificateParameters.${key} must be a non-empty string`);
    }
    cleaned[key] = value;
  }
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: cleaned,
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class TataaiaSdkClient {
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

  private async request<P extends CertificateParameters>(
    path: string,
    params: CertificateRequest<P>
  ): Promise<CertificateResult> {
    const payloadBody = buildBody(params);
    const url = buildUrl(this.baseUrl, path);
    const payload = JSON.stringify(payloadBody);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set(API_KEY_HEADER, sanitizeHeaderValue(params.apiKey));
      headers.set(CLIENT_ID_HEADER, sanitizeHeaderValue(params.clientId));
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/pdf, application/json");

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
    throw new Error("Request failed after retries");
  }

  /** Verify Insurance Policy - Life (POST /licer/certificate). */
  async getLifeInsurancePolicyCertificate(
    params: CertificateRequest<LifeInsurancePolicyParameters>
  ): Promise<CertificateResult> {
    return this.request("/licer/certificate", params);
  }

  /** Verify Premium Receipt (POST /prcpt/certificate). */
  async getPremiumReceiptCertificate(
    params: CertificateRequest<PremiumReceiptParameters>
  ): Promise<CertificateResult> {
    return this.request("/prcpt/certificate", params);
  }
}

export function createClient(options: ClientOptions = {}): TataaiaSdkClient {
  return new TataaiaSdkClient(options);
}
