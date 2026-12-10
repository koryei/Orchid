/**
 * Zero-dependency TypeScript SDK for the APISetu CBSE API.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export type CertificateFormat = "pdf" | "xml";

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly formats: readonly CertificateFormat[];
  readonly parameters: readonly string[];
}

const FULL_NAME = "FullName";
const ROLL_NO = "rollno";
const YEAR = "year";
const YEAR_MONTH = "year_month";
const PDF: readonly CertificateFormat[] = ["pdf"];
const PDF_XML: readonly CertificateFormat[] = ["xml", "pdf"];

export const SDK_ENDPOINTS = [
  { method: "POST", path: "/hpcer/certificate", operationId: "hpcer", summary: "Class XII Passing Certificate", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/hscer/certificate", operationId: "hscer", summary: "Class XII Marksheet", formats: PDF_XML, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/hsmgr/certificate", operationId: "hsmgr", summary: "Class XII Migration Certificate", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/nchsc/certificate", operationId: "nchsc", summary: "NCHMCT Skill Certificate (X)", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/nctsc/certificate", operationId: "nctsc", summary: "NCHMCT Skill Certificate (XII)", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/nsesc/certificate", operationId: "nsesc", summary: "NSE Skill Certificate (X)", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/nstsc/certificate", operationId: "nstsc", summary: "NSE Skill Certificate (XII)", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/ntltr/certificate", operationId: "ntltr", summary: "NEET Rank Letter", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/ntmks/certificate", operationId: "ntmks", summary: "NEET Marksheet", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/skhsc/certificate", operationId: "skhsc", summary: "Skill Certificate (X)", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/sktsc/certificate", operationId: "sktsc", summary: "Skill Certificate (XII)", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/spcer/certificate", operationId: "spcer", summary: "Class X Passing Certificate", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/sscer/certificate", operationId: "sscer", summary: "Class X Marksheet", formats: PDF_XML, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/ssmgr/certificate", operationId: "ssmgr", summary: "Class X Migration Certificate", formats: PDF, parameters: [YEAR, ROLL_NO, FULL_NAME] },
  { method: "POST", path: "/tetcr/certificate", operationId: "tetcr", summary: "Teachers Eligibility Test Certificate", formats: PDF, parameters: [ROLL_NO, YEAR_MONTH, FULL_NAME] },
  { method: "POST", path: "/tetms/certificate", operationId: "tetms", summary: "Teachers Eligibility Test Mark Sheet", formats: PDF, parameters: [ROLL_NO, YEAR_MONTH, FULL_NAME] },
] as const satisfies readonly SdkEndpoint[];

export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/cbse/v3";

export interface CertificateParameters {
  readonly [key: string]: string;
}

export interface ConsentPermission {
  access: string;
  dateRange: { from: string; to: string };
  frequency: { unit: string; value: number; repeats: number };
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
    permission: ConsentPermission;
  };
  signature: { signature: string };
}

export interface CertificateRequest {
  /** Unique transaction id in UUID format used for tracking the request. */
  txnId: string;
  /** Requested certificate representation. */
  format: CertificateFormat;
  certificateParameters?: CertificateParameters;
  consentArtifact?: ConsentArtifact;
}

export interface ApiErrorBody {
  error?: string;
  errorDescription?: string;
}

export interface CertificateResponse {
  /** Response content type, e.g. application/pdf or application/xml. */
  contentType: string;
  /** Raw response bytes (certificates are usually binary). */
  bytes: Uint8Array;
  /** Parsed JSON payload when the response is JSON, otherwise undefined. */
  json: unknown;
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

export interface AuthOptions {
  /** APISetu API key sent as X-APISETU-APIKEY. */
  apiKey: string;
  /** APISetu client id sent as X-APISETU-CLIENTID. */
  clientId: string;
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

function buildUrl(baseUrl: string, requestPath: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = requestPath.startsWith("/") ? requestPath : `/${requestPath}`;
  if (rel.includes("..") || rel.includes("\\")) {
    throw new Error(`Unsafe request path: ${rel}`);
  }
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
}

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parseJson(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

export class CbseClient {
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

  /** Execute one OpenAPI operation by its operationId. */
  async request(
    operationId: OperationId,
    params: CertificateRequest,
    auth: AuthOptions
  ): Promise<CertificateResponse> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    if (!auth.apiKey) {
      throw new Error("apiKey is required");
    }
    if (!auth.clientId) {
      throw new Error("clientId is required");
    }
    if (!params.txnId) {
      throw new Error("txnId is required");
    }
    if (!endpoint.formats.includes(params.format)) {
      throw new Error(`Unsupported format "${params.format}" for ${operationId}`);
    }
    const values = params.certificateParameters;
    for (const key of endpoint.parameters) {
      if (!values || !values[key]) {
        throw new Error(`certificateParameters.${key} is required`);
      }
    }
    const body: CertificateRequest = { txnId: params.txnId, format: params.format };
    if (values !== undefined) {
      body.certificateParameters = values;
    }
    if (params.consentArtifact !== undefined) {
      body.consentArtifact = params.consentArtifact;
    }
    return this.send(
      endpoint.method,
      endpoint.path,
      { "X-APISETU-APIKEY": auth.apiKey, "X-APISETU-CLIENTID": auth.clientId },
      body
    );
  }

  private async send(
    method: string,
    requestPath: string,
    requestHeaders: Record<string, string>,
    body: unknown
  ): Promise<CertificateResponse> {
    const url = buildUrl(this.baseUrl, requestPath);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, headerValue(value));
      }
      for (const [key, value] of Object.entries(requestHeaders)) {
        headers.set(key, headerValue(value));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
        headers.set("Accept", "application/pdf, application/xml, application/json");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const contentType = response.headers.get("Content-Type") ?? "";
        const bytes = new Uint8Array(await response.arrayBuffer());
        const text = new TextDecoder().decode(bytes);

        if (response.ok) {
          return { contentType, bytes, json: contentType.includes("json") ? parseJson(text) : undefined };
        }
        const parsed = parseJson(text);
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const backoff = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await wait(backoff);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE.has(error.status)) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await wait(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
  }
}

export function createClient(options: ClientOptions = {}): CbseClient {
  return new CbseClient(options);
}
