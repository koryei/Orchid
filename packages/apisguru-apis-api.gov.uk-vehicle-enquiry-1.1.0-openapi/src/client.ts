/**
 * Zero-dependency TypeScript SDK for the DVLA Vehicle Enquiry API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Errors {
  code?: string;
  detail?: string;
  status?: string;
  title: string;
}

export interface ErrorResponse {
  errors?: Errors[];
}

export interface VehicleRequest {
  registrationNumber?: string;
}

export type MotStatus = "No details held by DVLA" | "No results returned" | "Not valid" | "Valid";

export type TaxStatus = "Not Taxed for on Road Use" | "SORN" | "Taxed" | "Untaxed";

export interface Vehicle {
  artEndDate?: string;
  co2Emissions?: number;
  colour?: string;
  dateOfLastV5CIssued?: string;
  engineCapacity?: number;
  euroStatus?: string;
  fuelType?: string;
  make?: string;
  markedForExport?: boolean;
  monthOfFirstDvlaRegistration?: string;
  monthOfFirstRegistration?: string;
  motExpiryDate?: string;
  motStatus?: MotStatus;
  realDrivingEmissions?: string;
  registrationNumber: string;
  revenueWeight?: number;
  taxDueDate?: string;
  taxStatus?: TaxStatus;
  typeApproval?: string;
  wheelplan?: string;
  yearOfManufacture?: number;
}

export interface GetVehicleDetailsParams {
  /** Client specific API key issued by DVLA. */
  apiKey: string;
  /** Registration number of the vehicle to look up. */
  registrationNumber?: string;
  /** Optional consumer correlation id echoed back by DVLA support. */
  correlationId?: string;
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
  { method: "POST", path: "/v1/vehicles", operationId: "getVehicleDetailsByRegistrationNumber" },
];

export const DEFAULT_BASE_URL = "https://driver-vehicle-licensing.api.gov.uk/vehicle-enquiry";

export const TEST_BASE_URL = "https://uat.driver-vehicle-licensing.api.gov.uk/vehicle-enquiry";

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

export class VehicleEnquiryClient {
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

  private async request<T>(
    method: string,
    path: string,
    requestHeaders: Record<string, string | undefined>,
    body: unknown
  ): Promise<T> {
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
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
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

  /** Get vehicle details by registration number (POST /v1/vehicles). */
  async getVehicleDetails(params: GetVehicleDetailsParams): Promise<Vehicle> {
    if (!params.apiKey) {
      throw new Error("apiKey is required");
    }
    const body: VehicleRequest = {};
    if (params.registrationNumber !== undefined) {
      body.registrationNumber = params.registrationNumber;
    }
    return this.request<Vehicle>(
      "POST",
      "/v1/vehicles",
      { "x-api-key": params.apiKey, "X-Correlation-Id": params.correlationId },
      body
    );
  }
}

export function createClient(options: ClientOptions = {}): VehicleEnquiryClient {
  return new VehicleEnquiryClient(options);
}
