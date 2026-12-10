/**
 * Zero-dependency TypeScript SDK for the HM Land Registry Deed API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Schema level error payload returned by the Deed API. */
export interface Error {
  code?: number;
  message?: string;
}

/** Identity details of a borrower supplied when creating a deed. */
export interface PrivateIndividualName {
  surname: string;
  forename: string;
  middle_name?: string;
  dob: string;
  phone_number: string;
  address: string;
  gender?: "Male" | "Female" | "Not Specified";
}

export type Borrowers = PrivateIndividualName[];

/** Borrower as stored on an operative deed. */
export interface Borrower {
  surname: string;
  forename: string;
  id: string;
  token: string;
  middle_name?: string;
}

export type OpBorrowers = Borrower[];

export interface ChargeClause {
  cre_code?: string;
  description?: string;
}

export interface AdditionalProvision {
  additional_provision_code?: string;
  description?: string;
}

export type AdditionalProvisions = AdditionalProvision[];

export interface Lender {
  name?: string;
  address?: string;
  description?: string;
}

/** Payload accepted by `POST /deed/`. */
export interface DeedApplication {
  title_number: string;
  borrowers: Borrowers;
  md_ref: string;
  identity_checked: string;
  property_address: string;
}

export interface OperativeDeedDetail {
  title_number?: string;
  property_address?: string;
  borrowers?: OpBorrowers;
  md_ref?: string;
  lender?: Lender;
  charge_clause?: ChargeClause;
  additional_provisions?: AdditionalProvisions;
  effective_clause?: string;
  deed_status?: string;
}

export interface OperativeDeed {
  deed?: OperativeDeedDetail;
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
  { method: "POST", path: "/deed/", operationId: "addDeed" },
  { method: "GET", path: "/deed/{deed_reference}", operationId: "getDeed" },
];

export const DEFAULT_BASE_URL = "https://api.landregistry.gov.uk/v1";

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

function encodePathParam(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return encodeURIComponent(value);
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

interface RawResponse {
  status: number;
  ok: boolean;
  contentType: string;
  text: string;
  retryAfter: string | null;
}

export class DeedClient {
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

  private async send(
    method: string,
    path: string,
    requestHeaders: Record<string, string | undefined>,
    body: unknown
  ): Promise<RawResponse> {
    const url = buildUrl(this.baseUrl, path);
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
    headers.set("Accept", "application/json, text/plain");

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
      return {
        status: response.status,
        ok: response.ok,
        contentType: response.headers.get("Content-Type") ?? "",
        text,
        retryAfter: response.headers.get("Retry-After"),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  private async requestText(
    method: string,
    path: string,
    requestHeaders: Record<string, string | undefined>,
    body: unknown
  ): Promise<string> {
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const response = await this.send(method, path, requestHeaders, body);
        if (response.ok) {
          return response.text;
        }
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.retryAfter ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parseBody(response));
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
      }
    }
    throw lastError;
  }

  private async requestJson<T>(
    method: string,
    path: string,
    requestHeaders: Record<string, string | undefined>,
    body: unknown
  ): Promise<T> {
    const text = await this.requestText(method, path, requestHeaders, body);
    if (text.trim().length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }

  /**
   * Create a deed from a deed application (`POST /deed/`).
   * Returns the plain-text URL of the created deed.
   */
  async addDeed(application: DeedApplication, serviceToken?: string): Promise<string> {
    if (!application) {
      throw new Error("application is required");
    }
    return this.requestText("POST", "/deed/", { Authorization: serviceToken }, application);
  }

  /** Fetch an operative deed by reference (`GET /deed/{deed_reference}`). */
  async getDeed(deedReference: string, serviceToken?: string): Promise<OperativeDeed> {
    if (!deedReference) {
      throw new Error("deedReference is required");
    }
    const path = `/deed/${encodePathParam(deedReference)}`;
    return this.requestJson<OperativeDeed>("GET", path, { Authorization: serviceToken }, undefined);
  }
}

function parseBody(response: RawResponse): unknown {
  if (response.text.trim().length === 0) {
    return undefined;
  }
  if (response.contentType.includes("json")) {
    try {
      return JSON.parse(response.text);
    } catch {
      return response.text;
    }
  }
  return response.text;
}

export function createClient(options: ClientOptions = {}): DeedClient {
  return new DeedClient(options);
}
