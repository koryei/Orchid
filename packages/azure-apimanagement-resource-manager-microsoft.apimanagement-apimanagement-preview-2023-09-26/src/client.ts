/**
 * Zero-dependency TypeScript SDK for the Azure API Management policy
 * restriction validation API (2023-09-01-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ErrorAdditionalInfo {
  info?: Record<string, unknown>;
  type?: string;
}

export interface ErrorDetail {
  additionalInfo?: ErrorAdditionalInfo[];
  code?: string;
  details?: ErrorDetail[];
  message?: string;
  target?: string;
}

export interface ErrorResponseBody {
  error?: ErrorDetail;
}

export interface OperationResultError {
  code?: string;
  details?: string;
  message?: string;
}

export interface OperationResultContract {
  actionLog?: Array<Record<string, unknown>>;
  error?: OperationResultError;
  id?: string;
  resultInfo?: string;
  started?: string;
  status?: string;
  updated?: string;
}

export interface ValidatePoliciesParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
  body?: Record<string, unknown>;
}

export interface ValidationOutcome {
  status: number;
  accepted: boolean;
  location?: string;
  result?: OperationResultContract;
  error?: ErrorDetail;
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

export const DEFAULT_API_VERSION = "2023-09-01-preview";

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/validatePolicies";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: POLICIES_PATH, operationId: "PolicyRestrictionValidations_ByService" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  if (/[/\\?#]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid ${name}: path traversal characters are not allowed`);
  }
  return encodeURIComponent(value);
}

function expandPath(path: string, params: Record<string, string>): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(value, name);
  });
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

export class ApiManagementClient {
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

  private buildHeaders(): Headers {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private async send(
    method: string,
    url: string,
    body: Record<string, unknown> | undefined
  ): Promise<Response> {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = this.buildHeaders();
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
        return response;
      } catch (error) {
        lastError = error;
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

  /** Validate all policies of an API Management service (POST .../validatePolicies). */
  async validatePolicies(params: ValidatePoliciesParams): Promise<ValidationOutcome> {
    const path = expandPath(POLICIES_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const url = buildUrl(this.baseUrl, path, {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    const response = await this.send("POST", url, params.body);
    const text = await response.text();
    const parsed = parseBody(text);
    const location = response.headers.get("location") ?? undefined;

    if (response.ok) {
      const outcome: ValidationOutcome = { status: response.status, accepted: false };
      if (response.status === 202) {
        return { ...outcome, accepted: true, location };
      }
      const result = asRecord(parsed) as OperationResultContract;
      return { ...outcome, result };
    }

    const error = asRecord(asRecord(parsed).error) as ErrorDetail;
    if (response.status === 202) {
      return { status: response.status, accepted: true, location };
    }
    throw new ApiError(
      error.message ? `HTTP ${response.status}: ${error.message}` : `HTTP ${response.status}`,
      response.status,
      parsed
    );
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
