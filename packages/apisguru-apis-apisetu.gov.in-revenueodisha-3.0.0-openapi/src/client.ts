/**
 * Zero-dependency TypeScript SDK for the Revenue Department, Odisha
 * certificate APIs published by API Setu.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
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

/** DigiLocker consent artifact accompanying a data pull. */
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

/** Parameters for Copy of Registered Deed (Sale, Gift) issued from 2010 onward. */
export interface RegisteredDeedParameters {
  /** Registration number, for example 110818XXXX9. */
  REGDNO: string;
  /** Aadhaar number of the applicant. */
  UID: string;
  /** Full name of the applicant. */
  FullName: string;
  /** Date of birth in DD-MM-YYYY format. */
  DOB: string;
}

/** Parameters for the Copy of Record of Rights (RoR). */
export interface RecordsOfRightsParameters {
  /** District name. */
  level1: string;
  /** Tahasil name. */
  level2: string;
  /** Village name. */
  level3: string;
  /** Khata number. */
  khatano: string;
}

/** Certificate request body accepted by every operation. */
export interface CertificateRequest<P> extends AuthParams {
  /** Unique transaction id in UUID format. */
  txnId: string;
  /** Response format; the publisher only supports PDF. */
  format: "pdf";
  certificateParameters: P;
  consentArtifact?: ConsentArtifact;
}

export type RegisteredDeedRequest = CertificateRequest<RegisteredDeedParameters>;
export type RecordsOfRightsRequest = CertificateRequest<RecordsOfRightsParameters>;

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

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/revenueodisha/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/rdcer/certificate", operationId: "rdcer" },
  { method: "POST", path: "/ror1b/certificate", operationId: "ror1b" },
];

export type RevenueOperationId = "rdcer" | "ror1b";

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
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

function requireField(value: string | undefined, label: string): string {
  if (value === undefined || value === "") {
    throw new Error(`${label} is required`);
  }
  return value;
}

function buildBody<P extends object>(
  params: CertificateRequest<P>,
  requiredKeys: readonly (keyof P & string)[]
): Record<string, unknown> {
  requireField(params.txnId, "txnId");
  requireField(params.format, "format");
  if (!params.certificateParameters) {
    throw new Error("certificateParameters is required");
  }
  const source = params.certificateParameters;
  const certificateParameters: Record<string, string> = {};
  for (const key of requiredKeys) {
    const raw = source[key];
    certificateParameters[key] = requireField(
      typeof raw === "string" ? raw : undefined,
      `certificateParameters.${key}`
    );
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

const REGISTERED_DEED_KEYS = ["REGDNO", "UID", "FullName", "DOB"] as const;
const RECORDS_OF_RIGHTS_KEYS = ["level1", "level2", "level3", "khatano"] as const;

export class RevenueOdishaSdkClient {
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
    throw new Error("Request failed after retries");
  }

  private requireAuth(params: AuthParams): void {
    requireField(params.apiKey, "apiKey");
    requireField(params.clientId, "clientId");
  }

  /** Copy of Registered Deed (POST /rdcer/certificate). */
  async getRegisteredDeedCopy(params: RegisteredDeedRequest): Promise<CertificateResult> {
    this.requireAuth(params);
    return this.request(
      "POST",
      "/rdcer/certificate",
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params, REGISTERED_DEED_KEYS)
    );
  }

  /** Records of Rights (POST /ror1b/certificate). */
  async getRecordsOfRights(params: RecordsOfRightsRequest): Promise<CertificateResult> {
    this.requireAuth(params);
    return this.request(
      "POST",
      "/ror1b/certificate",
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params, RECORDS_OF_RIGHTS_KEYS)
    );
  }

  /** Dispatch by OpenAPI operationId. */
  async callOperation(
    operationId: RevenueOperationId,
    params: RegisteredDeedRequest | RecordsOfRightsRequest
  ): Promise<CertificateResult> {
    switch (operationId) {
      case "rdcer":
        return this.getRegisteredDeedCopy(params as RegisteredDeedRequest);
      case "ror1b":
        return this.getRecordsOfRights(params as RecordsOfRightsRequest);
      default:
        throw new Error(`Unknown operation: ${String(operationId)}`);
    }
  }
}

export function createClient(options: ClientOptions = {}): RevenueOdishaSdkClient {
  return new RevenueOdishaSdkClient(options);
}
