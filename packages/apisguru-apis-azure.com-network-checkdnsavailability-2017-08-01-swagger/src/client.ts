/**
 * Zero-dependency TypeScript SDK for the Azure Network DNS name availability API
 * (Microsoft.Network checkDnsAvailability 2017-08-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** A single documented OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Response for the CheckDnsNameAvailability API service call. */
export interface DnsNameAvailabilityResult {
  /** Domain availability (True/False). */
  available?: boolean;
}

/** Arguments for {@link NetworkDnsClient.checkDnsNameAvailability}. */
export interface CheckDnsNameAvailabilityParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The location of the domain name, for example "westus". */
  location: string;
  /** The domain name to be verified, for example "testdns". */
  domainNameLabel: string;
  /** Client API version. Defaults to the client's configured version (2017-08-01). */
  apiVersion?: string;
}

/** Retry, timeout and backoff tuning shared by every client. */
export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

/** Resolves a fresh OAuth2 bearer token for Azure Active Directory. */
export type TokenProvider = () => Promise<string>;

/** Construction options for {@link NetworkDnsClient}. */
export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  /** Static OAuth2 access token used when no token provider is configured. */
  bearerToken?: string;
  /** Called to obtain (and refresh) an OAuth2 access token. */
  tokenProvider?: TokenProvider;
  /** Default api-version query value. */
  apiVersion?: string;
}

/** Error raised for non-successful HTTP responses or unparseable payloads. */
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

/** The full OpenAPI operation manifest for this API. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
    operationId: "CheckDnsNameAvailability",
  },
];

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2017-08-01";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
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

function requireText(value: string, name: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status === 502 || status === 503 || status === 504;
}

export class NetworkDnsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly bearerToken: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly apiVersion: string;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.bearerToken = options.bearerToken;
    this.tokenProvider = options.tokenProvider;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Single-flight token acquisition so concurrent calls never double-refresh. */
  private async authorizationHeader(): Promise<string | null> {
    if (this.tokenProvider) {
      const provider = this.tokenProvider;
      const pending = this.pendingToken ?? provider();
      this.pendingToken = pending;
      try {
        const token = await pending;
        return `Bearer ${sanitizeHeaderValue(token)}`;
      } finally {
        if (this.pendingToken === pending) {
          this.pendingToken = null;
        }
      }
    }
    if (this.bearerToken) {
      return `Bearer ${sanitizeHeaderValue(this.bearerToken)}`;
    }
    return null;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let attempt = 0;
    let lastError: unknown = new Error("Request failed");

    while (attempt <= this.maxRetries) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const authorization = await this.authorizationHeader();
      if (authorization) {
        headers.set("Authorization", authorization);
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
        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const backoff = this.baseDelayMs * 2 ** attempt;
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : backoff;
          attempt++;
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !isRetryableStatus(error.status)) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        attempt++;
        await delay(this.baseDelayMs * 2 ** (attempt - 1));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /**
   * Checks whether a domain name in the cloudapp.azure.com zone is available for use.
   * GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability
   */
  async checkDnsNameAvailability(
    params: CheckDnsNameAvailabilityParams
  ): Promise<DnsNameAvailabilityResult> {
    const subscriptionId = encodeURIComponent(requireText(params.subscriptionId, "subscriptionId"));
    const location = encodeURIComponent(requireText(params.location, "location"));
    const domainNameLabel = requireText(params.domainNameLabel, "domainNameLabel");
    const path = `/subscriptions/${subscriptionId}/providers/Microsoft.Network/locations/${location}/CheckDnsNameAvailability`;
    return this.request<DnsNameAvailabilityResult>("GET", path, {
      "domainNameLabel": domainNameLabel,
      "api-version": params.apiVersion ?? this.apiVersion,
    });
  }
}

export function createClient(options: ClientOptions = {}): NetworkDnsClient {
  return new NetworkDnsClient(options);
}
