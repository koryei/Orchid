/**
 * Zero-dependency TypeScript SDK for the Kotak Mahindra General Insurance
 * (API Setu) DigiLocker certificate API.
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

import { isRetryableStatus, retryDelayMs } from "./transport.js";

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
  /** Policy number of the insurance policy. */
  PolicyNo: string;
  /** Verification value, for example the engine/chassis number or mobile number. */
  Val: string;
  /** Verification field name, for example EngineNumber, ChasisNumber or MobileNumber. */
  Verification: string;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/cripc/certificate", operationId: "cripc" },
  { method: "POST", path: "/cvipc/certificate", operationId: "cvipc" },
  { method: "POST", path: "/gicer/certificate", operationId: "gicer" },
  { method: "POST", path: "/hlipc/certificate", operationId: "hlipc" },
  { method: "POST", path: "/hmipc/certificate", operationId: "hmipc" },
  { method: "POST", path: "/twipc/certificate", operationId: "twipc" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/kotakgeneralinsurance/v3";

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

function buildBody(params: CertificateRequest): Record<string, unknown> {
  if (!params.txnId) throw new Error("txnId is required");
  const certificateParameters = params.certificateParameters;
  if (!certificateParameters) throw new Error("certificateParameters is required");
  if (!certificateParameters.PolicyNo) throw new Error("certificateParameters.PolicyNo is required");
  if (!certificateParameters.Verification) {
    throw new Error("certificateParameters.Verification is required");
  }
  if (!certificateParameters.Val) throw new Error("certificateParameters.Val is required");
  const body: Record<string, unknown> = {
    txnId: params.txnId,
    format: params.format,
    certificateParameters: {
      PolicyNo: certificateParameters.PolicyNo,
      Verification: certificateParameters.Verification,
      Val: certificateParameters.Val,
    },
  };
  if (params.consentArtifact !== undefined) {
    body.consentArtifact = params.consentArtifact;
  }
  return body;
}

export class KotakGeneralInsuranceSdkClient {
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
        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          await delay(
            retryDelayMs(response.headers.get("Retry-After"), attempt, this.baseDelayMs)
          );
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

  /** Validates credentials and dispatches one POST to `path`. */
  private async post(path: string, params: CertificateRequest): Promise<CertificateResult> {
    if (!params.apiKey) throw new Error("apiKey is required");
    if (!params.clientId) throw new Error("clientId is required");
    return this.request(
      "POST",
      path,
      { [API_KEY_HEADER]: params.apiKey, [CLIENT_ID_HEADER]: params.clientId },
      buildBody(params)
    );
  }

  /** Verify Insurance Policy - Car (POST /cripc/certificate). */
  getCarInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/cripc/certificate", params);
  }

  /** Verify Insurance Policy - Commercial Vehicle (POST /cvipc/certificate). */
  getCommercialVehicleInsuranceCertificate(
    params: CertificateRequest
  ): Promise<CertificateResult> {
    return this.post("/cvipc/certificate", params);
  }

  /** Verify Insurance Policy - Group (POST /gicer/certificate). */
  getGroupInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/gicer/certificate", params);
  }

  /** Verify Insurance Policy - Health (POST /hlipc/certificate). */
  getHealthInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/hlipc/certificate", params);
  }

  /** Verify Insurance Policy - Home (POST /hmipc/certificate). */
  getHomeInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/hmipc/certificate", params);
  }

  /** Verify Insurance Policy - Two Wheeler (POST /twipc/certificate). */
  getTwoWheelerInsuranceCertificate(params: CertificateRequest): Promise<CertificateResult> {
    return this.post("/twipc/certificate", params);
  }
}

export function createClient(options: ClientOptions = {}): KotakGeneralInsuranceSdkClient {
  return new KotakGeneralInsuranceSdkClient(options);
}
