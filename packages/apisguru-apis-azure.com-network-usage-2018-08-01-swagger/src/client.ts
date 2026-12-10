/**
 * Zero-dependency TypeScript SDK for the Azure Network Management usage API
 * (Microsoft.Network 2018-08-01). Uses only Web Standards: fetch, URL,
 * Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface UsageName {
  /** A localized string describing the resource name. */
  localizedValue?: string;
  /** A string describing the resource name. */
  value?: string;
}

export type UsageUnit = "Count";

export interface Usage {
  /** The current value of the usage. */
  currentValue: number;
  /** Resource identifier. */
  id?: string;
  /** The limit of usage. */
  limit: number;
  /** The name of the usage. */
  name: UsageName;
  /** An enum describing the unit of measurement. */
  unit: UsageUnit;
}

export interface UsagesListResult {
  /** URL to get the next set of results. */
  nextLink?: string;
  /** The list of network resource usages. */
  value?: Usage[];
}

export interface RetryOptions {
  /** Maximum number of retries after the first attempt. */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  /** API host, defaults to https://management.azure.com. */
  baseUrl?: string;
  /** Fetch implementation, defaults to the global fetch. */
  fetch?: typeof globalThis.fetch;
  /** Static headers sent with every request. */
  headers?: Record<string, string>;
  /** Value of the required api-version query parameter. */
  apiVersion?: string;
  /** Bearer token used for the azure_auth security scheme. */
  bearerToken?: string;
}

export interface UsagesListParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The location where resource usage is queried. */
  location: string;
  /** Client API version, defaults to the client apiVersion. */
  apiVersion?: string;
  /** Abort signal for the request. */
  signal?: AbortSignal;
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
    operationId: "Usages_List",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-08-01";

/** Azure location names allow letters, digits, dashes, underscores, dots and spaces. */
const LOCATION_PATTERN = /^[-\w._ ]+$/;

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

export function parseLocation(location: string): string {
  const value = requireValue("location", location);
  if (!LOCATION_PATTERN.test(value)) {
    throw new Error(`Invalid location: ${value}`);
  }
  return value;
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

export class NetworkUsageClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;
  private readonly bearerToken: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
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
    body?: unknown,
    signal?: AbortSignal
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (this.bearerToken !== undefined) {
        if (/[\r\n]/.test(this.bearerToken)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set("Authorization", `Bearer ${this.bearerToken}`);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (signal) {
        if (signal.aborted) controller.abort();
        else signal.addEventListener("abort", onAbort, { once: true });
      }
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
        if (signal) signal.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /**
   * Lists network usages for a subscription in a given location.
   * GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages
   */
  async listUsages(params: UsagesListParams): Promise<UsagesListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const location = parseLocation(params.location);
    const apiVersion = params.apiVersion ?? this.apiVersion;
    return this.request<UsagesListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages", {
        subscriptionId,
        location,
      }),
      { "api-version": apiVersion },
      undefined,
      params.signal
    );
  }
}

export function createClient(options: ClientOptions = {}): NetworkUsageClient {
  return new NetworkUsageClient(options);
}
