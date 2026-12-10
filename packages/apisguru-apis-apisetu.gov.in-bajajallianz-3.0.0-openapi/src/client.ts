/**
 * Zero-dependency TypeScript SDK for the APISetu Bajaj Allianz General
 * Insurance (BAGIC) API. Uses only Web Standards: fetch, URL, Headers and
 * AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the (METHOD, path) operations declared by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/cripc/certificate", operationId: "cripc" },
  { method: "POST", path: "/cvipc/certificate", operationId: "cvipc" },
  { method: "POST", path: "/cyipc/certificate", operationId: "cyipc" },
  { method: "POST", path: "/hlipc/certificate", operationId: "hlipc" },
  { method: "POST", path: "/hmipc/certificate", operationId: "hmipc" },
  { method: "POST", path: "/tripc/certificate", operationId: "tripc" },
  { method: "POST", path: "/twipc/certificate", operationId: "twipc" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/bajajallianz/v3";

/** The only certificate format accepted by every operation. */
export type CertificateFormat = "pdf";

export type InsuranceKind =
  | "car"
  | "commercial_vehicle"
  | "cyber"
  | "health"
  | "home"
  | "travel"
  | "two_wheeler";

export interface CertificateParameters {
  /** Policy number of the insurance policy. */
  policy_number: string;
  /** Full name of the policy holder. */
  FullName: string;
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
  /** A unique transaction id in UUID format used for tracking the request. */
  txnId: string;
  /** The format of the certificate in the response. */
  format: CertificateFormat;
  certificateParameters?: CertificateParameters;
  consentArtifact?: ConsentArtifact;
}

export interface ApiErrorBody {
  error?: string;
  errorDescription?: string;
}

export interface CertificateResponse {
  /** Response content type, e.g. application/pdf or application/json. */
  contentType: string;
  /** Raw response bytes (PDF certificates are binary). */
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

function parseJson(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class BajajAllianzClient {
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
    path: string,
    requestHeaders: Record<string, string | undefined>,
    body: unknown
  ): Promise<CertificateResponse> {
    const url = buildUrl(this.baseUrl, path);
    let lastError: unknown = new Error("Request failed");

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
      const payload = body === undefined ? undefined : JSON.stringify(body);
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
        headers.set("Accept", "application/pdf, application/json");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const contentType = response.headers.get("Content-Type") ?? "";
        const buffer = new Uint8Array(await response.arrayBuffer());
        const text = new TextDecoder().decode(buffer);

        if (response.ok) {
          const isJson = contentType.includes("json");
          return {
            contentType,
            bytes: buffer,
            json: isJson ? parseJson(text) : undefined,
          };
        }
        const parsed = parseJson(text);
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUSES.has(error.status) && error.status < 500) {
          throw error;
        }
        if (error instanceof Error && error.name === "AbortError" && attempt >= this.maxRetries) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async fetchCertificate(
    path: string,
    params: CertificateRequest,
    auth: AuthOptions
  ): Promise<CertificateResponse> {
    if (!auth.apiKey) {
      throw new Error("apiKey is required");
    }
    if (!auth.clientId) {
      throw new Error("clientId is required");
    }
    if (!params.txnId) {
      throw new Error("txnId is required");
    }
    if (params.format !== "pdf") {
      throw new Error(`Unsupported format: ${String(params.format)}`);
    }
    const body: CertificateRequest = { txnId: params.txnId, format: params.format };
    if (params.certificateParameters !== undefined) {
      body.certificateParameters = params.certificateParameters;
    }
    if (params.consentArtifact !== undefined) {
      body.consentArtifact = params.consentArtifact;
    }
    return this.request(
      path,
      { "X-APISETU-APIKEY": auth.apiKey, "X-APISETU-CLIENTID": auth.clientId },
      body
    );
  }

  /** Insurance Policy - Car (POST /cripc/certificate). */
  car(params: CertificateRequest, auth: AuthOptions): Promise<CertificateResponse> {
    return this.fetchCertificate("/cripc/certificate", params, auth);
  }

  /** Insurance Policy - Commercial Vehicle (POST /cvipc/certificate). */
  commercialVehicle(params: CertificateRequest, auth: AuthOptions): Promise<CertificateResponse> {
    return this.fetchCertificate("/cvipc/certificate", params, auth);
  }

  /** Insurance Policy - Cyber (POST /cyipc/certificate). */
  cyber(params: CertificateRequest, auth: AuthOptions): Promise<CertificateResponse> {
    return this.fetchCertificate("/cyipc/certificate", params, auth);
  }

  /** Insurance Policy - Health (POST /hlipc/certificate). */
  health(params: CertificateRequest, auth: AuthOptions): Promise<CertificateResponse> {
    return this.fetchCertificate("/hlipc/certificate", params, auth);
  }

  /** Insurance Policy - Home (POST /hmipc/certificate). */
  home(params: CertificateRequest, auth: AuthOptions): Promise<CertificateResponse> {
    return this.fetchCertificate("/hmipc/certificate", params, auth);
  }

  /** Insurance Policy - Travel (POST /tripc/certificate). */
  travel(params: CertificateRequest, auth: AuthOptions): Promise<CertificateResponse> {
    return this.fetchCertificate("/tripc/certificate", params, auth);
  }

  /** Insurance Policy - Two Wheeler (POST /twipc/certificate). */
  twoWheeler(params: CertificateRequest, auth: AuthOptions): Promise<CertificateResponse> {
    return this.fetchCertificate("/twipc/certificate", params, auth);
  }

  /** Dispatch by operationId, covering 100% of SDK_ENDPOINTS. */
  fetchCertificateByKind(
    kind: InsuranceKind,
    params: CertificateRequest,
    auth: AuthOptions
  ): Promise<CertificateResponse> {
    switch (kind) {
      case "car":
        return this.car(params, auth);
      case "commercial_vehicle":
        return this.commercialVehicle(params, auth);
      case "cyber":
        return this.cyber(params, auth);
      case "health":
        return this.health(params, auth);
      case "home":
        return this.home(params, auth);
      case "travel":
        return this.travel(params, auth);
      case "two_wheeler":
        return this.twoWheeler(params, auth);
    }
  }
}

export function createClient(options: ClientOptions = {}): BajajAllianzClient {
  return new BajajAllianzClient(options);
}
