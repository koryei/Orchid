/**
 * Zero-dependency TypeScript SDK for the Azure Security Center Compliances REST API
 * (Microsoft.Security, api-version 2017-08-01-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */
import type { GetComplianceParams, ListCompliancesParams } from "./tmp-params.js";

export type {
  ApiVersionParam,
  GetComplianceParams,
  ListCompliancesParams,
  ScopeParams,
} from "./tmp-params.js";

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Describes an Azure resource. */
export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

/** A segment of a compliance assessment. */
export interface ComplianceSegment {
  percentage?: number;
  segmentType?: string;
}

/** The Compliance score (percentage) of a scope. */
export interface ComplianceProperties {
  assessmentResult?: ComplianceSegment[];
  assessmentTimestampUtcDate?: string;
  resourceCount?: number;
}

/** Compliance of a scope. */
export interface Compliance extends Resource {
  properties?: ComplianceProperties;
}

/** List of Compliance objects response. */
export interface ComplianceList {
  nextLink?: string;
  value?: Compliance[];
}

/** Error details returned by the service on a failed operation. */
export interface ComplianceErrorDetails {
  code?: string;
  message?: string;
}

/** Error response structure. */
export interface ComplianceErrorResponse {
  error?: ComplianceErrorDetails;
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
  apiVersion?: string;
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
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Security/compliances",
    operationId: "Compliances_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Security/compliances/{complianceName}",
    operationId: "Compliances_Get",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-08-01-preview";

/**
 * Validates a single path parameter: rejects traversal, backslashes and control
 * characters, then percent-encodes each slash-delimited segment.
 */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Substitutes `{name}` placeholders in an OpenAPI path template. */
export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CompliancesClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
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
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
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
   * Lists the compliance scores of the given scope (subscription or management group).
   * GET /{scope}/providers/Microsoft.Security/compliances
   */
  async listCompliances(params: ListCompliancesParams): Promise<ComplianceList | undefined> {
    const scope = requireValue("scope", params.scope);
    return this.request<ComplianceList | undefined>(
      "GET",
      buildPath("/{scope}/providers/Microsoft.Security/compliances", { scope }),
      { "api-version": params.apiVersion }
    );
  }

  /**
   * Returns the details of a specific compliance.
   * GET /{scope}/providers/Microsoft.Security/compliances/{complianceName}
   */
  async getCompliance(params: GetComplianceParams): Promise<Compliance | undefined> {
    const scope = requireValue("scope", params.scope);
    const complianceName = requireValue("complianceName", params.complianceName);
    return this.request<Compliance | undefined>(
      "GET",
      buildPath("/{scope}/providers/Microsoft.Security/compliances/{complianceName}", {
        scope,
        complianceName,
      }),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): CompliancesClient {
  return new CompliancesClient(options);
}
