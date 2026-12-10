/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (Microsoft.Network operation list, api-version 2019-06-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Availability {
  blobDuration?: string;
  retention?: string;
  timeGrain?: string;
}

export interface Dimension {
  displayName?: string;
  internalName?: string;
  name?: string;
}

export interface LogSpecification {
  blobDuration?: string;
  displayName?: string;
  name?: string;
}

export interface MetricSpecification {
  aggregationType?: string;
  availabilities?: Availability[];
  dimensions?: Dimension[];
  displayDescription?: string;
  displayName?: string;
  enableRegionalMdmAccount?: boolean;
  fillGapWithZero?: boolean;
  isInternal?: boolean;
  metricFilterPattern?: string;
  name?: string;
  resourceIdDimensionNameOverride?: string;
  sourceMdmAccount?: string;
  sourceMdmNamespace?: string;
  unit?: string;
}

export interface ServiceSpecification {
  logSpecifications?: LogSpecification[];
  metricSpecifications?: MetricSpecification[];
}

export interface OperationPropertiesFormat {
  serviceSpecification?: ServiceSpecification;
}

export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface NetworkOperation {
  display?: OperationDisplay;
  name?: string;
  origin?: string;
  properties?: OperationPropertiesFormat;
}

export interface OperationListResult {
  nextLink?: string;
  value?: NetworkOperation[];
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

export interface ListOperationsParams {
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
    path: "/providers/Microsoft.Network/operations",
    operationId: "Operations_List",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class NetworkOperationsClient {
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

  private origin(): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    return base.origin;
  }

  private buildUrl(path: string, query: Record<string, string | undefined>): string {
    const origin = this.origin();
    const base = new URL(this.baseUrl);
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${origin}${basePath}${path}`);
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private resolveNextLink(nextLink: string): string {
    const origin = this.origin();
    const resolved = new URL(nextLink, this.baseUrl);
    if (resolved.origin !== origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    if (resolved.protocol !== "https:" && resolved.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${resolved.protocol}`);
    }
    return resolved.toString();
  }

  private async request<T>(method: string, url: string): Promise<T> {
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      headers.set("Accept", "application/json");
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

  /** Lists all of the available Network REST API operations. */
  async listOperations(params: ListOperationsParams = {}): Promise<OperationListResult | undefined> {
    const url = this.buildUrl("/providers/Microsoft.Network/operations", {
      "api-version": params.apiVersion ?? this.apiVersion,
    });
    return this.request<OperationListResult | undefined>("GET", url);
  }

  /** Follows `nextLink` until every page of operations has been collected. */
  async listAllOperations(params: ListOperationsParams = {}): Promise<NetworkOperation[]> {
    const collected: NetworkOperation[] = [];
    let page = await this.listOperations(params);
    let guard = 0;
    while (page !== undefined) {
      if (Array.isArray(page.value)) {
        collected.push(...page.value);
      }
      if (!page.nextLink) {
        break;
      }
      guard += 1;
      if (guard > 1000) {
        throw new Error("nextLink pagination exceeded the safety limit");
      }
      page = await this.request<OperationListResult | undefined>("GET", this.resolveNextLink(page.nextLink));
    }
    return collected;
  }
}

export function createClient(options: ClientOptions = {}): NetworkOperationsClient {
  return new NetworkOperationsClient(options);
}
