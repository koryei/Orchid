/**
 * Zero-dependency TypeScript SDK for the TrapStreet API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 *
 * TrapStreet detects trap streets (fictitious roads published by map
 * providers as copyright traps) in Google Maps, Bing Maps and OpenStreetMap
 * data for a given address.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Response body returned by `GET /{address}`. */
export interface AddressTrapResult {
  /** Human readable description of the queried address. */
  description?: string;
  /** True when the address resolves onto a trap street. */
  trap?: boolean;
}

export interface AddressParams {
  /** Address to inspect, for example "1600 Amphitheatre Parkway". */
  address: string;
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
  { method: "GET", path: "/{address}", operationId: "getAddress" },
];

const DEFAULT_BASE_URL = "https://api.trapstreet.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return encodeURIComponent(value);
}

function buildUrl(baseUrl: string, path: string, params: Record<string, string>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  let resolved = path;
  for (const [key, value] of Object.entries(params)) {
    resolved = resolved.split(`{${key}}`).join(encodeSegment(value));
  }
  if (resolved.includes("{") || resolved.includes("}")) {
    throw new Error("Unresolved path template parameter");
  }
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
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

export class TrapStreetClient {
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
    params: Record<string, string>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, params);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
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
              ? Math.min(retryAfter * 1000, 2_000)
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

  /** Inspect an address for trap streets (GET /{address}). */
  async getAddress(params: AddressParams): Promise<AddressTrapResult> {
    if (!params.address || params.address.trim().length === 0) {
      throw new Error("address is required");
    }
    return this.request<AddressTrapResult>("GET", "/{address}", {
      address: params.address,
    });
  }
}

export function createClient(options: ClientOptions = {}): TrapStreetClient {
  return new TrapStreetClient(options);
}
