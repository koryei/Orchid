/**
 * Zero-dependency TypeScript SDK for the Azure Network Endpoint Services API
 * (Microsoft.Network, api-version 2018-02-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Reference to another subresource. */
export interface EndpointServiceResult {
  id?: string;
  name?: string;
  type?: string;
}

/** Response for the ListAvailableEndpointServices API service call. */
export interface EndpointServicesListResult {
  value?: EndpointServiceResult[];
  nextLink?: string;
}

export interface ListAvailableEndpointServicesParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The location to check available endpoint services, for example westus. */
  location: string;
  /** Client API version. Defaults to 2018-02-01. */
  apiVersion?: string;
  /** Optional abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: FetchLike;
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

export const DEFAULT_API_VERSION = "2018-02-01";

export const AVAILABLE_ENDPOINT_SERVICES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: AVAILABLE_ENDPOINT_SERVICES_PATH,
    operationId: "AvailableEndpointServices_List",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathSegment(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[/\\?#\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new Error("Path parameter contains forbidden characters");
  }
  if (trimmed === "." || trimmed === "..") {
    throw new Error("Path parameter must not traverse directories");
  }
  return encodeURIComponent(trimmed);
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class EndpointServicesClient {
  private readonly baseUrl: string;
  private readonly fetchFn: FetchLike;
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

  private async request<T>(method: string, url: string, signal?: AbortSignal): Promise<T> {
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onOuterAbort = (): void => controller.abort();
      if (signal) {
        if (signal.aborted) {
          controller.abort();
        } else {
          signal.addEventListener("abort", onOuterAbort, { once: true });
        }
      }
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text);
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
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onOuterAbort);
      }
    }
    throw new Error("Request failed");
  }

  /**
   * List what values of endpoint services are available for use in a location.
   * GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices
   */
  async listAvailableEndpointServices(
    params: ListAvailableEndpointServicesParams,
  ): Promise<EndpointServicesListResult> {
    const subscriptionId = encodePathSegment(params.subscriptionId);
    const location = encodePathSegment(params.location);
    const apiVersion = params.apiVersion ?? DEFAULT_API_VERSION;
    const url = buildUrl(
      this.baseUrl,
      `/subscriptions/${subscriptionId}/providers/Microsoft.Network/locations/${location}/virtualNetworkAvailableEndpointServices`,
      { "api-version": apiVersion },
    );
    return this.request<EndpointServicesListResult>("GET", url, params.signal);
  }

  /** List every page of available endpoint services, following `nextLink`. */
  async listAllAvailableEndpointServices(
    params: ListAvailableEndpointServicesParams,
  ): Promise<EndpointServiceResult[]> {
    const collected: EndpointServiceResult[] = [];
    let page = await this.listAvailableEndpointServices(params);
    collected.push(...(page.value ?? []));
    let guard = 0;
    while (page.nextLink !== undefined && guard < 100) {
      guard += 1;
      const next = page.nextLink;
      page = await this.requestPage(next, params.signal);
      collected.push(...(page.value ?? []));
    }
    return collected;
  }

  private async requestPage(
    nextLink: string,
    signal?: AbortSignal,
  ): Promise<EndpointServicesListResult> {
    const target = new URL(nextLink);
    const base = assertSafeBaseUrl(this.baseUrl);
    if (target.origin !== base.origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    const rawUrl = `${target.origin}${target.pathname}${target.search}`;
    return this.request<EndpointServicesListResult>("GET", rawUrl, signal);
  }
}

export function createClient(options: ClientOptions = {}): EndpointServicesClient {
  return new EndpointServicesClient(options);
}
