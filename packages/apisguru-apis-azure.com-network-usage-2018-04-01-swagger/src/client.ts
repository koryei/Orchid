/**
 * Zero-dependency TypeScript SDK for the Azure Network Usages REST API (2018-04-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Unit of measurement accepted by the usages resource. */
export type UsageUnit = "Count";

export interface UsageName {
  /** A localized string describing the resource name. */
  localizedValue?: string;
  /** A string describing the resource name. */
  value?: string;
}

export interface Usage {
  /** The current value of the usage. */
  currentValue?: number;
  /** Resource identifier. */
  id?: string;
  /** The limit of usage. */
  limit?: number;
  /** The usage names. */
  name?: UsageName;
  /** An enum describing the unit of measurement. */
  unit?: UsageUnit;
}

export interface UsagesListResult {
  /** URL to get the next set of results. */
  nextLink?: string;
  /** The list network resource usages. */
  value?: Usage[];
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

export interface SubscriptionLocationScope {
  subscriptionId: string;
  location: string;
}

export interface ListUsagesParams extends SubscriptionLocationScope {
  /** Client API version override for this call only. */
  apiVersion?: string;
}

export interface ListAllUsagesParams extends ListUsagesParams {
  /** Safety bound on the number of pages followed through `nextLink`. */
  maxPages?: number;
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
const DEFAULT_API_VERSION = "2018-04-01";
const USAGES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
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

export class NetworkUsageClient {
  readonly baseUrl: string;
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

  private baseOrigin(): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    return base.origin;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const origin = this.baseOrigin();
    const basePath = new URL(this.baseUrl).pathname.replace(/\/+$/, "");
    const url = new URL(`${origin}${basePath}${path}`);
    if (url.origin !== origin) {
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

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      if (/[\r\n]/.test(value)) {
        throw new Error("Invalid CRLF sequence in header value");
      }
      headers.set(key, value);
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async send<T>(method: string, url: string): Promise<T> {
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = this.buildHeaders();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const jitter = Math.floor(Math.random() * this.baseDelayMs);
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) + jitter : this.baseDelayMs * (attempt + 1) + jitter;
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError) {
          if (!RETRYABLE_STATUS.has(error.status) || attempt >= this.maxRetries) {
            throw error;
          }
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const aborted = error instanceof Error && error.name === "AbortError";
        if (attempt >= this.maxRetries) {
          if (aborted) {
            throw new ApiError("Request timed out", 408, undefined);
          }
          throw error;
        }
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /**
   * List network usages for a subscription.
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages`
   */
  async listUsages(params: ListUsagesParams): Promise<UsagesListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const location = requireValue("location", params.location);
    const path = buildPath(USAGES_PATH, { subscriptionId, location });
    const url = this.buildUrl(path, { "api-version": params.apiVersion });
    return this.send<UsagesListResult | undefined>("GET", url);
  }

  /**
   * List every usage page for a subscription by following `nextLink`,
   * bounded by `maxPages` so a hostile server cannot loop forever.
   */
  async listAllUsages(params: ListAllUsagesParams): Promise<Usage[]> {
    const maxPages = params.maxPages ?? 50;
    if (maxPages < 1) {
      throw new Error("maxPages must be >= 1");
    }
    const collected: Usage[] = [];
    let page = await this.listUsages(params);
    let pages = 0;
    while (page !== undefined && pages < maxPages) {
      if (page.value !== undefined) {
        collected.push(...page.value);
      }
      pages++;
      const next = page.nextLink;
      if (next === undefined || next.length === 0) {
        break;
      }
      const origin = this.baseOrigin();
      const nextUrl = new URL(next, origin);
      if (nextUrl.origin !== origin) {
        throw new Error("nextLink origin mismatch (SSRF blocked)");
      }
      page = await this.send<UsagesListResult | undefined>("GET", nextUrl.toString());
    }
    return collected;
  }
}

export function createClient(options: ClientOptions = {}): NetworkUsageClient {
  return new NetworkUsageClient(options);
}
