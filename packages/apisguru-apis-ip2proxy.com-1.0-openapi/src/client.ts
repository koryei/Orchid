/**
 * Zero-dependency TypeScript SDK for the IP2Proxy proxy detection API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** PX1..PX11 database packages offered by IP2Proxy. */
export type ProxyPackage =
  | "PX1"
  | "PX2"
  | "PX3"
  | "PX4"
  | "PX5"
  | "PX6"
  | "PX7"
  | "PX8"
  | "PX9"
  | "PX10"
  | "PX11";

export type ResponseFormat = "json" | "xml";

/** Search result returned by the IP2Proxy web service. */
export interface ProxyLookup {
  response?: string;
  countryCode?: string;
  countryName?: string;
  regionName?: string;
  cityName?: string;
  isp?: string;
  domain?: string;
  usageType?: string;
  asn?: string;
  as?: string;
  lastSeen?: string;
  proxyType?: string;
  isProxy?: string;
  threat?: string;
  provider?: string;
}

export interface ProxyLookupParams {
  /** API key issued by ip2location.com. */
  key: string;
  /** IPv4 address to look up. */
  ip: string;
  /** Package name from PX1 to PX11. Defaults to the PX1 package. */
  package?: ProxyPackage;
  /** Response format. Defaults to json. */
  format?: ResponseFormat;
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
  { method: "GET", path: "/", operationId: "getProxyInformation" },
];

const DEFAULT_BASE_URL: string = "https://api.ip2proxy.com";

function toBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = toBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(name, value);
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

function isProxyLookup(value: unknown): value is ProxyLookup {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class Ip2ProxyClient {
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

  private async request(method: string, path: string, query: Record<string, string | undefined>): Promise<ProxyLookup> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        if (response.ok) {
          if (text.trim().length === 0) {
            return {};
          }
          try {
            const parsed: unknown = JSON.parse(text);
            if (isProxyLookup(parsed)) {
              return parsed;
            }
            return { response: text };
          } catch {
            return { response: text };
          }
        }
        let body: unknown = text;
        try {
          body = JSON.parse(text);
        } catch {
          body = text;
        }
        const retryable = response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, body);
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

  /** Check if an IP address is a proxy (GET /). */
  async lookup(params: ProxyLookupParams): Promise<ProxyLookup> {
    if (!params.key) {
      throw new Error("key is required");
    }
    if (!params.ip) {
      throw new Error("ip is required");
    }
    return this.request("GET", "/", {
      key: params.key,
      ip: params.ip,
      package: params.package,
      format: params.format,
    });
  }
}

export function createClient(options: ClientOptions = {}): Ip2ProxyClient {
  return new Ip2ProxyClient(options);
}
