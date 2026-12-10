/**
 * Zero-dependency TypeScript SDK for the apisetu.gov.in AKTU v3 API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ConsentData {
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
}

export interface ConsentArtifact {
  consent: ConsentData;
  signature: { signature: string };
}

export interface CertificateRequest {
  txnId: string;
  format: "pdf";
  consentArtifact?: ConsentArtifact;
}

export interface DegreeCertificateParams extends CertificateRequest {
  certificateParameters: {
    RollNo: string;
    EnrollmentNo: string;
    UID: string;
    FullName: string;
    DOB: string;
  };
}

export interface DegreeMarksheetParams extends CertificateRequest {
  certificateParameters: {
    RollNo: string;
    EnrollmentNo: string;
    Year: string;
    UID: string;
    FullName: string;
    DOB: string;
  };
}

export interface Subject {
  name: string;
  code: string;
  marksTheory: number;
  marksMaxTheory: number;
  marksPractical: number;
  marksMaxPractical: number;
  marksTotal: number;
  marksMax: number;
  gp: string;
  gpMax: string;
  grade: string;
}

export interface AcademicCertificate {
  language: string;
  name: string;
  type: string;
  number: number;
  issuedAt: string;
  issueDate: string;
  validFromDate: string;
  status: string;
  IssuedBy: {
    Organization: {
      name: string;
      code: string;
      tin: string;
      uid: string;
      type: string;
      Address: Record<string, string>;
    };
  };
  IssuedTo: {
    Person: {
      uid: string;
      title: string;
      name: string;
      dob: string;
      swd: string;
      swdIndicator: string;
      motherName: string;
      gender: string;
      maritalStatus: string;
      disabilityStatus: string;
      category: string;
      religion: string;
      phone: string;
      email: string;
      Address: Record<string, string>;
      Photo: { format: string };
    };
  };
  CertificateData: {
    School: { name: string; code: string };
    Examination: { name: string; month: string; year: string };
    Performance: {
      result: string;
      marksTotal: string;
      marksMax: string;
      percentage: string;
      cgpa: string;
      cgpaMax: string;
      grade: string;
      resultDate: string;
      updateDate: string;
      Subjects: Subject[];
    };
  };
}

export type CertificateResult = AcademicCertificate | Uint8Array;

export interface ErrorDetail {
  error?: string;
  errorDescription?: string;
}

export interface ClientOptions {
  baseUrl?: string;
  apiKey?: string;
  clientId?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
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
  { method: "POST", path: "/dgmst/certificate", operationId: "dgmst" },
];

export const DEFAULT_BASE_URL = "https://apisetu.gov.in/aktu/v3";

export const API_KEY_HEADER = "X-APISETU-APIKEY";

export const CLIENT_ID_HEADER = "X-APISETU-CLIENTID";

function assertSafePathSegment(rawPath: string): void {
  const decoded = (() => {
    try {
      return decodeURIComponent(rawPath);
    } catch {
      return rawPath;
    }
  })();
  const candidate = decoded.toLowerCase();
  if (
    candidate.split("/").some((segment) => segment === ".." || segment === ".") ||
    candidate.includes("\\") ||
    candidate.includes("%2e") ||
    candidate.includes("%2f") ||
    candidate.includes("%5c")
  ) {
    throw new Error(`Unsafe request path: ${rawPath}`);
  }
}

function buildUrl(baseUrl: string, path: string): string {
  assertSafePathSegment(baseUrl);
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  assertSafePathSegment(base.pathname);
  const rel = path.startsWith("/") ? path : `/${path}`;
  assertSafePathSegment(rel);
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.pathname !== `${basePath}${rel}`) {
    throw new Error(`Unsafe request path: ${rel}`);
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

export class AktuClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly apiKey: string | undefined;
  private readonly clientId: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.apiKey = options.apiKey;
    this.clientId = options.clientId;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, body: unknown): Promise<T> {
    const url = buildUrl(this.baseUrl, path);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.apiKey !== undefined && this.apiKey !== "") {
        headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
      }
      if (this.clientId !== undefined && this.clientId !== "") {
        headers.set(CLIENT_ID_HEADER, sanitizeHeaderValue(this.clientId));
      }
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/json, application/pdf");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const contentType = response.headers.get("Content-Type") ?? "";
        if (response.ok) {
          if (contentType.includes("application/pdf")) {
            return new Uint8Array(await response.arrayBuffer()) as T;
          }
          const text = await response.text();
          if (text.length === 0) {
            return undefined as T;
          }
          try {
            return JSON.parse(text) as T;
          } catch {
            throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
          }
        }
        const errText = await response.text();
        let parsedErr: unknown = errText;
        try {
          parsedErr = JSON.parse(errText);
        } catch {
          parsedErr = errText;
        }
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsedErr);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUSES.has(error.status) && error.status < 500) {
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

  /** Degree/ Diploma Certificate (POST /dgcer/certificate). */
  async degreeCertificate(params: DegreeCertificateParams): Promise<CertificateResult> {
    if (!params.txnId) {
      throw new Error("txnId is required");
    }
    return this.request<CertificateResult>("POST", "/dgcer/certificate", params);
  }

  /** Degree/ Diploma Marksheet (POST /dgmst/certificate). */
  async degreeMarksheet(params: DegreeMarksheetParams): Promise<CertificateResult> {
    if (!params.txnId) {
      throw new Error("txnId is required");
    }
    return this.request<CertificateResult>("POST", "/dgmst/certificate", params);
  }
}

export function createClient(options: ClientOptions = {}): AktuClient {
  return new AktuClient(options);
}
