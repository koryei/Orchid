/**
 * Zero-dependency TypeScript SDK for the Azure Network Management usages API
 * (api-version 2019-04-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface UsageName {
  localizedValue?: string;
  value?: string;
}

export type UsageUnit = "Count";

export interface Usage {
  currentValue: number;
  id?: string;
  limit: number;
  name: UsageName;
  unit: UsageUnit;
}

export interface UsagesListResult {
  nextLink?: string;
  value?: Usage[];
}

export interface ListUsagesParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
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

export const API_VERSION = "2019-04-01";
export const DEFAULT_BASE_URL = "https://management.azure.com";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
    operationId: "Usages_List",
  },
];

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string, name: string): string {
  if (!value) {
    throw new Error(`${name} is required`);
  }
  return encodeURIComponent(value);
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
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

export class NetworkUsageClient {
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
    query: Record<string, string | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text
              );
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
          const wait =
            retryAfter > 0
              ? Math.min(retryAfter * 1000, 2000)
              : this.baseDelayMs * (attempt + 1);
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
   * List network usages for a subscription (GET
   * /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages).
   */
  async listUsages(params: ListUsagesParams): Promise<UsagesListResult> {
    const subscriptionId = encodeSegment(params.subscriptionId, "subscriptionId");
    const location = encodeSegment(params.location, "location");
    const apiVersion = params.apiVersion ?? API_VERSION;
    const path = `/subscriptions/${subscriptionId}/providers/Microsoft.Network/locations/${location}/usages`;
    return this.request<UsagesListResult>("GET", path, { "api-version": apiVersion });
  }
}

export function createClient(options: ClientOptions = {}): NetworkUsageClient {
  return new NetworkUsageClient(options);
}
