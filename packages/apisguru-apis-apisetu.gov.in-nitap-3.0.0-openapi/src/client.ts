/**
 * Zero-dependency TypeScript SDK for the National Institute Of Technology
 * Arunachal Pradesh degree / diploma certificate API (API Setu + DigiLocker).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController, TextDecoder.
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

/** Only PDF delivery is advertised by the publisher. */
export type CertificateFormat = "pdf";

/** Degree / diploma lookup parameters keyed exactly as the publisher expects. */
export interface CertificateParameters {
  /** ROLL NO. */
  RROLL: string;
  /** REGN NO. */
  REGNO: string;
  /** CANDIDATE NAME. */
  CNAME: string;
  /** YEAR. */
  YEAR: string;
}

export interface ConsentIdentity {
  id: string;
}

export interface ConsentUser {
  idType: string;
  idNumber: string;
  mobile: string;
  email: string;
}

export interface ConsentPurpose {
  description: string;
}

export interface ConsentDateRange {
  /** UTC date-time, YYYY-MM-DDThh:mm:ss.vZ. */
  from: string;
  /** UTC date-time, YYYY-MM-DDThh:mm:ss.vZ. */
  to: string;
}

export interface ConsentFrequency {
  unit: string;
  value: number;
  repeats: number;
}

export interface ConsentPermission {
  access: string;
  dateRange: ConsentDateRange;
  frequency: ConsentFrequency;
}

export interface ConsentDetail {
  consentId: string;
  timestamp: string;
  dataConsumer: ConsentIdentity;
  dataProvider: ConsentIdentity;
  purpose: ConsentPurpose;
  user: ConsentUser;
  data: ConsentIdentity;
  permission: ConsentPermission;
}

export interface ConsentArtifact {
  consent: ConsentDetail;
  signature: { signature: string };
}

/** JSON document returned when the publisher answers with JSON instead of PDF. */
export interface CertificateDocument {
  readonly [key: string]: unknown;
}

/** JSON error envelope documented by the publisher. */
export interface CertificateErrorBody {
  error?: string;
  errorDescription?: string;
}

export interface CertificateRequest extends AuthParams {
  /** Unique transaction id in UUID format, used for request tracking. */
  txnId: string;
  /** Response format; defaults to pdf. */
  format?: CertificateFormat;
  certificateParameters?: CertificateParameters;
  consentArtifact?: ConsentArtifact;
}

/** Request body exactly as serialized on the wire. */
export interface CertificateRequestBody {
  txnId: string;
  format: CertificateFormat;
  certificateParameters?: CertificateParameters;
  consentArtifact?: ConsentArtifact;
}

export interface CertificateResult {
  readonly status: number;
  readonly contentType: string;
  readonly headers: Headers;
  /** Parsed JSON (or text) payload, when the publisher answered with text. */
  readonly data: CertificateDocument | null;
  /** Raw certificate bytes, when the publisher answered with a binary document. */
  readonly document: Uint8Array | null;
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
  { method: "POST", path: "/dgcer/certificate", operationId: "dgcer" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/nitap/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 5_000;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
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

function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
  }
  const date = Date.parse(value);
  if (!Number.isNaN(date)) {
    return Math.min(Math.max(0, date - Date.now()), MAX_RETRY_DELAY_MS);
  }
  return null;
}

function asDocument(parsed: unknown): CertificateDocument {
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    return parsed as CertificateDocument;
  }
  return { value: parsed };
}

async function readTextBody(response: Response): Promise<CertificateDocument> {
  const text = await response.text();
  if (text.length === 0) return {};
  try {
    return asDocument(JSON.parse(text));
  } catch {
    return { raw: text };
  }
}

async function toResult(response: Response): Promise<CertificateResult> {
  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  const headers = response.headers;
  const status = response.status;
  if (contentType.includes("json")) {
    return { status, contentType, headers, data: await readTextBody(response), document: null };
  }
  if (contentType.includes("xml") || contentType.startsWith("text/")) {
    const text = await response.text();
    return { status, contentType, headers, data: { raw: text }, document: null };
  }
  if (contentType.includes("pdf") || contentType.includes("octet-stream") || contentType === "") {
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength === 0) {
      return { status, contentType, headers, data: null, document: null };
    }
    return { status, contentType, headers, data: null, document: new Uint8Array(buffer) };
  }
  return { status, contentType, headers, data: await readTextBody(response), document: null };
}

/**
 * Validates a certificate request and returns it with the format defaulted,
 * throwing on missing credentials, malformed transaction ids or unsafe values.
 */
export function validateCertificateRequest(request: CertificateRequest): CertificateRequest {
  if (!request.apiKey) throw new Error("apiKey is required");
  if (!request.clientId) throw new Error("clientId is required");
  if (!request.txnId) throw new Error("txnId is required");
  if (!isUuid(request.txnId)) throw new Error(`txnId must be a UUID: ${request.txnId}`);
  const format: string = request.format ?? "pdf";
  if (format !== "pdf") throw new Error(`Unsupported format: ${format}`);
  const params = request.certificateParameters;
  if (params) {
    const keys: ReadonlyArray<keyof CertificateParameters> = ["RROLL", "REGNO", "CNAME", "YEAR"];
    for (const key of keys) {
      if (!params[key]) throw new Error(`certificateParameters.${key} is required`);
    }
  }
  const artifact = request.consentArtifact;
  if (artifact) {
    if (!artifact.consent.consentId) throw new Error("consentArtifact.consent.consentId is required");
    if (!isUuid(artifact.consent.consentId)) {
      throw new Error("consentArtifact.consent.consentId must be a UUID");
    }
    if (!artifact.signature.signature) throw new Error("consentArtifact.signature.signature is required");
  }
  return { ...request, format: "pdf" };
}

/** Builds the JSON request body from an already validated request. */
export function buildCertificateBody(request: CertificateRequest): CertificateRequestBody {
  const validated = validateCertificateRequest(request);
  const body: CertificateRequestBody = { txnId: validated.txnId, format: "pdf" };
  if (validated.certificateParameters) body.certificateParameters = validated.certificateParameters;
  if (validated.consentArtifact) body.consentArtifact = validated.consentArtifact;
  return body;
}

export class NitapSdkClient {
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
    body: unknown,
    requestHeaders: Record<string, string | undefined>
  ): Promise<CertificateResult> {
    const url = buildUrl(this.baseUrl, path);
    const payload = JSON.stringify(body);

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
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/pdf, application/json, application/xml;q=0.9");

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
          return await toResult(response);
        }
        const failure = await readTextBody(response);
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await delay(retryAfter ?? this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, failure);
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

  /**
   * Degree / Diploma Certificate (POST /dgcer/certificate).
   *
   * Returns the certificate PDF bytes, or the parsed JSON body when the
   * publisher answers with a structured document.
   */
  async getDegreeCertificate(request: CertificateRequest): Promise<CertificateResult> {
    const body = buildCertificateBody(request);
    return this.request("POST", "/dgcer/certificate", body, {
      [API_KEY_HEADER]: request.apiKey,
      [CLIENT_ID_HEADER]: request.clientId,
    });
  }
}

export function createClient(options: ClientOptions = {}): NitapSdkClient {
  return new NitapSdkClient(options);
}
