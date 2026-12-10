/**
 * Zero-dependency TypeScript SDK for the Greip API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Response payload returned by the Greip API. */
export type GreipResult = Record<string, unknown>;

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

export interface AsnLookupParams {
  key: string;
  asn: string;
  isList?: string;
  format?: string;
}

export interface BinLookupParams {
  key: string;
  bin: string;
  format?: string;
}

export interface BulkLookupParams {
  key: string;
  ips: string;
  params?: string;
  lang?: string;
  format?: string;
}

export interface CountryParams {
  key: string;
  CountryCode: string;
  params?: string;
  lang?: string;
  format?: string;
}

export interface GeoIpParams {
  key: string;
  params?: string;
  lang?: string;
  format?: string;
}

export interface IpLookupParams {
  key: string;
  ip: string;
  params?: string;
  lang?: string;
  format?: string;
}

export interface BadWordsParams {
  key: string;
  text: string;
  listBadWords?: string;
  scoreOnly?: string;
  format?: string;
}

export interface ValidateEmailParams {
  key: string;
  email: string;
  format?: string;
}

export interface ValidatePhoneParams {
  key: string;
  phone: string;
  countryCode: string;
  format?: string;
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
  { method: "GET", path: "/ASNLookup", operationId: "getAsnLookup" },
  { method: "GET", path: "/BINLookup", operationId: "getBinLookup" },
  { method: "GET", path: "/BulkLookup", operationId: "getBulkLookup" },
  { method: "GET", path: "/Country", operationId: "getCountry" },
  { method: "GET", path: "/GeoIP", operationId: "getGeoIp" },
  { method: "GET", path: "/IPLookup", operationId: "getIpLookup" },
  { method: "GET", path: "/badWords", operationId: "getBadWords" },
  { method: "GET", path: "/validateEmail", operationId: "getValidateEmail" },
  { method: "GET", path: "/validatePhone", operationId: "getValidatePhone" },
];

const DEFAULT_BASE_URL = "https://gregeoip.com";

type Query = Record<string, string | undefined>;

function buildUrl(baseUrl: string, path: string, query: Query): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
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

function requireValue(name: string, value: string): void {
  if (!value) {
    throw new Error(`${name} is required`);
  }
}

export class GreipClient {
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

  private async request(method: string, path: string, query: Query): Promise<GreipResult> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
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
          return parsed as GreipResult;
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

  /** GET /ASNLookup - look up an AS Number and its organisation details. */
  async asnLookup(params: AsnLookupParams): Promise<GreipResult> {
    requireValue("key", params.key);
    requireValue("asn", params.asn);
    return this.request("GET", "/ASNLookup", {
      key: params.key,
      asn: params.asn,
      isList: params.isList,
      format: params.format,
    });
  }

  /** GET /BINLookup - validate a BIN/IIN number and return bank details. */
  async binLookup(params: BinLookupParams): Promise<GreipResult> {
    requireValue("key", params.key);
    requireValue("bin", params.bin);
    return this.request("GET", "/BINLookup", {
      key: params.key,
      bin: params.bin,
      format: params.format,
    });
  }

  /** GET /BulkLookup - geolocation data for multiple IP addresses. */
  async bulkLookup(params: BulkLookupParams): Promise<GreipResult> {
    requireValue("key", params.key);
    requireValue("ips", params.ips);
    return this.request("GET", "/BulkLookup", {
      key: params.key,
      ips: params.ips,
      params: params.params,
      lang: params.lang,
      format: params.format,
    });
  }

  /** GET /Country - information about a specific country. */
  async country(params: CountryParams): Promise<GreipResult> {
    requireValue("key", params.key);
    requireValue("CountryCode", params.CountryCode);
    return this.request("GET", "/Country", {
      key: params.key,
      CountryCode: params.CountryCode,
      params: params.params,
      lang: params.lang,
      format: params.format,
    });
  }

  /** GET /GeoIP - geolocation data of the requesting visitor. */
  async geoIp(params: GeoIpParams): Promise<GreipResult> {
    requireValue("key", params.key);
    return this.request("GET", "/GeoIP", {
      key: params.key,
      params: params.params,
      lang: params.lang,
      format: params.format,
    });
  }

  /** GET /IPLookup - geolocation data of a specific IP address. */
  async ipLookup(params: IpLookupParams): Promise<GreipResult> {
    requireValue("key", params.key);
    requireValue("ip", params.ip);
    return this.request("GET", "/IPLookup", {
      key: params.key,
      ip: params.ip,
      params: params.params,
      lang: params.lang,
      format: params.format,
    });
  }

  /** GET /badWords - profanity detection for arbitrary text. */
  async badWords(params: BadWordsParams): Promise<GreipResult> {
    requireValue("key", params.key);
    requireValue("text", params.text);
    return this.request("GET", "/badWords", {
      key: params.key,
      text: params.text,
      listBadWords: params.listBadWords,
      scoreOnly: params.scoreOnly,
      format: params.format,
    });
  }

  /** GET /validateEmail - validates an email address. */
  async validateEmail(params: ValidateEmailParams): Promise<GreipResult> {
    requireValue("key", params.key);
    requireValue("email", params.email);
    return this.request("GET", "/validateEmail", {
      key: params.key,
      email: params.email,
      format: params.format,
    });
  }

  /** GET /validatePhone - validates a phone number for a country. */
  async validatePhone(params: ValidatePhoneParams): Promise<GreipResult> {
    requireValue("key", params.key);
    requireValue("phone", params.phone);
    requireValue("countryCode", params.countryCode);
    return this.request("GET", "/validatePhone", {
      key: params.key,
      phone: params.phone,
      countryCode: params.countryCode,
      format: params.format,
    });
  }
}

export function createClient(options: ClientOptions = {}): GreipClient {
  return new GreipClient(options);
}
