/**
 * Zero-dependency TypeScript SDK for the Twilio Lookups v1 API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface CarrierInfo {
  readonly name?: string | null;
  readonly type?: string | null;
  readonly mobile_country_code?: string | null;
  readonly mobile_network_code?: string | null;
  readonly error_code?: number | null;
}

export interface CallerNameInfo {
  readonly caller_name?: string | null;
  readonly caller_type?: string | null;
  readonly error_code?: number | null;
}

export interface PhoneNumber {
  readonly add_ons?: string | null;
  readonly caller_name?: string | CallerNameInfo | null;
  readonly carrier?: CarrierInfo | null;
  readonly country_code?: string | null;
  readonly national_format?: string | null;
  readonly phone_number?: string | null;
  readonly url?: string | null;
}

export type LookupType = "carrier" | "caller-name";

export interface FetchPhoneNumberParams {
  phoneNumber: string;
  countryCode?: string;
  type?: readonly string[];
  addOns?: readonly string[];
  addOnsData?: Record<string, string>;
}

export interface AuthOptions {
  username?: string;
  password?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends AuthOptions, RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

type QueryValue = string | readonly string[] | undefined;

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
  { method: "GET", path: "/v1/PhoneNumbers/{PhoneNumber}", operationId: "FetchPhoneNumber" },
];

const DEFAULT_BASE_URL = "https://lookups.twilio.com";

function baseUrlObject(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: Record<string, string>,
  query: Record<string, QueryValue>,
): string {
  const base = baseUrlObject(baseUrl);
  let filled = path;
  for (const [key, value] of Object.entries(pathParams)) {
    filled = filled.split(`{${key}}`).join(encodeURIComponent(value));
  }
  if (/\{[A-Za-z0-9_]+\}/.test(filled)) {
    throw new Error(`Unresolved path parameter in ${filled}`);
  }
  if (filled.split("/").includes("..")) {
    throw new Error("Path traversal segment rejected");
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = filled.startsWith("/") ? filled : `/${filled}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (typeof value === "string") {
      if (value !== "") url.searchParams.set(key, value);
      continue;
    }
    for (const item of value) {
      url.searchParams.append(key, item);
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

function basicAuthToken(username: string, password: string): string {
  const raw = `${sanitizeHeaderValue(username)}:${sanitizeHeaderValue(password)}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `Basic ${btoa(binary)}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function serializeAddOnsData(data: Record<string, string> | undefined): string | undefined {
  if (!data) return undefined;
  const entries = Object.entries(data);
  if (entries.length === 0) return undefined;
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return JSON.stringify(Object.fromEntries(entries));
}

export class LookupsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.username = options.username;
    this.password = options.password;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, pathParams, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.username !== undefined && this.password !== undefined && !headers.has("Authorization")) {
        headers.set("Authorization", basicAuthToken(this.username, this.password));
      }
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

  /**
   * Fetch detailed information about a phone number.
   * GET /v1/PhoneNumbers/{PhoneNumber}
   */
  async fetchPhoneNumber(params: FetchPhoneNumberParams): Promise<PhoneNumber> {
    if (!params.phoneNumber) {
      throw new Error("phoneNumber is required");
    }
    return this.request<PhoneNumber>(
      "GET",
      "/v1/PhoneNumbers/{PhoneNumber}",
      { PhoneNumber: params.phoneNumber },
      {
        CountryCode: params.countryCode,
        Type: params.type,
        AddOns: params.addOns,
        AddOnsData: serializeAddOnsData(params.addOnsData),
      },
    );
  }
}

export function createClient(options: ClientOptions = {}): LookupsClient {
  return new LookupsClient(options);
}
