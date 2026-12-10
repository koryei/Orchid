/**
 * Zero-dependency TypeScript SDK for the apisetu.gov.in Ration Card (ahara
 * Karnataka) API.
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController and
 * TextDecoder, so it runs unchanged on Node 20+, Bun, Deno, Cloudflare
 * Workers and modern browsers.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Base URL advertised by the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://apisetu.gov.in/aharakar/v3";

/** Header carrying the apisetu API key. */
export const API_KEY_HEADER = "X-APISETU-APIKEY";

/** Header carrying the apisetu client id. */
export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

/** Certificate formats accepted by the API. */
export type CertificateFormat = "pdf";

export interface CertificateParameters {
  /** Ration Card No, for example BGxxxxx1257xx. */
  rationCardNo: string;
  /** Aadhaar number of the card holder. */
  UID: string;
  /** Full name of the card holder. */
  FullName: string;
}

export interface ConsentPermissionFrequency {
  unit: string;
  value: number;
  repeats: number;
}

export interface ConsentPermission {
  access: string;
  dateRange: { from: string; to: string };
  frequency: ConsentPermissionFrequency;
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

export interface RationCardCertificateRequest {
  /** Unique transaction id in UUID format used for request tracking. */
  txnId: string;
  /** Format of the certificate in the response. */
  format: CertificateFormat;
  certificateParameters?: CertificateParameters;
  consentArtifact?: ConsentArtifact;
}

/** Raw response returned by the transport: status, media type and bytes. */
export interface CertificateDownload {
  readonly status: number;
  readonly contentType: string;
  readonly bytes: Uint8Array;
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
  /** Sent as X-APISETU-APIKEY on every request. */
  apiKey?: string;
  /** Sent as X-APISETU-CLIENTID on every request. */
  clientId?: string;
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
  { method: "POST", path: "/ratcr/certificate", operationId: "ratcr" },
];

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
  const rel = path.startsWith("/") ? path : `/${path}`;
  if (rel.includes("..") || rel.includes("\\")) {
    throw new Error(`Unsafe request path: ${rel}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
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

function parseMaybeJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export class AharakarClient {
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
    this.baseDelayMs = options.baseDelayMs ?? 25;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    if (options.apiKey !== undefined) {
      this.headers = { ...this.headers, [API_KEY_HEADER]: options.apiKey };
    }
    if (options.clientId !== undefined) {
      this.headers = { ...this.headers, [CLIENT_ID_HEADER]: options.clientId };
    }
  }

  private async request(
    method: string,
    path: string,
    requestHeaders: Record<string, string | undefined>,
    body: unknown
  ): Promise<CertificateDownload> {
    const url = buildUrl(this.baseUrl, path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const buffer = await response.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const contentType = response.headers.get("Content-Type") ?? "";
        if (response.ok) {
          return { status: response.status, contentType, bytes };
        }
        const parsed = parseMaybeJson(new TextDecoder().decode(bytes));
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUSES.has(error.status)) {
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

  /**
   * Verify and download a Ration Card certificate.
   *
   * `POST /ratcr/certificate` (operationId `ratcr`). The response body carries
   * the certificate as a PDF stream, so the raw bytes and media type are
   * returned for the caller to persist.
   */
  async downloadRationCardCertificate(
    params: RationCardCertificateRequest
  ): Promise<CertificateDownload> {
    if (params.txnId.length === 0) {
      throw new Error("txnId is required");
    }
    if (params.format !== "pdf") {
      throw new Error(`Unsupported format: ${String(params.format)}`);
    }
    const body: RationCardCertificateRequest = { txnId: params.txnId, format: params.format };
    if (params.certificateParameters !== undefined) {
      body.certificateParameters = params.certificateParameters;
    }
    if (params.consentArtifact !== undefined) {
      body.consentArtifact = params.consentArtifact;
    }
    return this.request("POST", "/ratcr/certificate", {}, body);
  }

  /** Same as {@link downloadRationCardCertificate} but decodes text bodies. */
  async downloadRationCardCertificateText(
    params: RationCardCertificateRequest
  ): Promise<string> {
    const download = await this.downloadRationCardCertificate(params);
    return new TextDecoder().decode(download.bytes);
  }
}

export function createClient(options: ClientOptions = {}): AharakarClient {
  return new AharakarClient(options);
}
