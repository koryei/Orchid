/**
 * Zero-dependency TypeScript SDK for the UP State Council for Vocational
 * Training (SCVT) certificate API published through API Setu.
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

/** Skill certificate lookup parameters (POST /skcer/certificate). */
export interface SkillCertificateParameters {
  /** Academic session, for example "Aug 2013". */
  Session: string;
  /** Roll number assigned by the council. */
  RollNumber: string;
  /** Full name of the candidate. */
  FullName: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

/** Skill marksheet lookup parameters (POST /skmst/certificate). */
export interface SkillMarksheetParameters extends SkillCertificateParameters {
  /** Semester, one of 1, 2, 3, 4 or Consolidated. */
  Sem: string;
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

interface CertificateRequestBase extends AuthParams {
  /** Unique transaction id in UUID format. */
  txnId: string;
  /** Response format; the publisher only supports PDF. */
  format: "pdf";
  consentArtifact?: ConsentArtifact;
}

/** Request body for the skill certificate operation. */
export interface SkillCertificateRequest extends CertificateRequestBase {
  certificateParameters: SkillCertificateParameters;
}

/** Request body for the skill marksheet operation. */
export interface SkillMarksheetRequest extends CertificateRequestBase {
  certificateParameters: SkillMarksheetParameters;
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
  { method: "POST", path: "/skcer/certificate", operationId: "skcer" },
  { method: "POST", path: "/skmst/certificate", operationId: "skmst" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/scvtup/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

export const SKCER_PATH = "/skcer/certificate";
export const SKMST_PATH = "/skmst/certificate";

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

function requireFields(values: Record<string, string>): void {
  for (const [key, value] of Object.entries(values)) {
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`${key} is required`);
    }
  }
}

export class ScvtupSdkClient {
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

  private authHeaders(params: AuthParams): Record<string, string> {
    requireFields({ apiKey: params.apiKey, clientId: params.clientId });
    return { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId };
  }

  /** Skill Certificate (POST /skcer/certificate). */
  async getSkillCertificate(params: SkillCertificateRequest): Promise<CertificateResult> {
    const headers = this.authHeaders(params);
    requireFields({ txnId: params.txnId });
    const body: Record<string, unknown> = {
      txnId: params.txnId,
      format: params.format,
      certificateParameters: {
        Session: params.certificateParameters.Session,
        RollNumber: params.certificateParameters.RollNumber,
        FullName: params.certificateParameters.FullName,
        DOB: params.certificateParameters.DOB,
      },
    };
    if (params.consentArtifact !== undefined) {
      body.consentArtifact = params.consentArtifact;
    }
    return this.request("POST", SKCER_PATH, headers, body);
  }

  /** Skill Marksheet/Score Card (POST /skmst/certificate). */
  async getSkillMarksheet(params: SkillMarksheetRequest): Promise<CertificateResult> {
    const headers = this.authHeaders(params);
    requireFields({ txnId: params.txnId });
    const body: Record<string, unknown> = {
      txnId: params.txnId,
      format: params.format,
      certificateParameters: {
        Sem: params.certificateParameters.Sem,
        RollNumber: params.certificateParameters.RollNumber,
        Session: params.certificateParameters.Session,
        FullName: params.certificateParameters.FullName,
        DOB: params.certificateParameters.DOB,
      },
    };
    if (params.consentArtifact !== undefined) {
      body.consentArtifact = params.consentArtifact;
    }
    return this.request("POST", SKMST_PATH, headers, body);
  }
}

export function createClient(options: ClientOptions = {}): ScvtupSdkClient {
  return new ScvtupSdkClient(options);
}
