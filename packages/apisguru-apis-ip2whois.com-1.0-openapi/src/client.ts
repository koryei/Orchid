/**
 * Zero-dependency TypeScript SDK for the IP2WHOIS Domain Lookup API
 * (`apisguru-apis-ip2whois.com-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/", operationId: "lookupDomain" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Response format accepted by the lookup endpoint. */
export type WhoisFormat = "json" | "xml";

/** Parameters of `GET /`. */
export interface LookupParams {
  /** Domain name for lookup purpose. */
  readonly domain: string;
  /** API key. */
  readonly key: string;
  /** Returns the API response in json (default) or xml format. */
  readonly format?: WhoisFormat;
}

/** WHOIS record returned by the API (every field is optional in practice). */
export interface WhoisRecord {
  readonly response?: string;
  readonly domain?: string;
  readonly domain_id?: string;
  readonly status?: string;
  readonly create_date?: string;
  readonly update_date?: string;
  readonly expire_date?: string;
  readonly domain_age?: number | string;
  readonly whois_server?: string;
  readonly registrar_iana_id?: string;
  readonly registrar_name?: string;
  readonly registrar_url?: string;
  readonly registrant_name?: string;
  readonly registrant_organization?: string;
  readonly registrant_street_address?: string;
  readonly registrant_city?: string;
  readonly registrant_region?: string;
  readonly registrant_zip_code?: string;
  readonly registrant_country?: string;
  readonly registrant_phone?: string;
  readonly registrant_fax?: string;
  readonly registrant_email?: string;
  readonly admin_name?: string;
  readonly admin_organization?: string;
  readonly admin_street_address?: string;
  readonly admin_city?: string;
  readonly admin_region?: string;
  readonly admin_zip_code?: string;
  readonly admin_country?: string;
  readonly admin_phone?: string;
  readonly admin_fax?: string;
  readonly admin_email?: string;
  readonly tech_name?: string;
  readonly tech_organization?: string;
  readonly tech_street_address?: string;
  readonly tech_city?: string;
  readonly tech_region?: string;
  readonly tech_zip_code?: string;
  readonly tech_country?: string;
  readonly tech_phone?: string;
  readonly tech_fax?: string;
  readonly tech_email?: string;
  readonly billing_name?: string;
  readonly billing_organization?: string;
  readonly billing_street_address?: string;
  readonly billing_city?: string;
  readonly billing_region?: string;
  readonly billing_zip_code?: string;
  readonly billing_country?: string;
  readonly billing_phone?: string;
  readonly billing_fax?: string;
  readonly billing_email?: string;
  readonly name_servers?: readonly string[] | string;
  readonly error_code?: number | string;
  readonly error_message?: string;
}

/** Decoded result of a lookup. */
export interface WhoisLookupResult {
  /** Body exactly as returned by the API. */
  readonly raw: string;
  /** Parsed JSON record, or `null` when the body is XML or not valid JSON. */
  readonly record: WhoisRecord | null;
  /** `true` when the API reported `error_code`/`error_message`. */
  readonly isError: boolean;
}

/** Constructor options for {@link Ip2WhoisClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://api.ip2whois.com/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORMATS: ReadonlySet<string> = new Set<WhoisFormat>(["json", "xml"]);
const DOMAIN_PATTERN =
  /^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeQueryValue(name: string, value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${name}`);
  }
  return value;
}

function sanitizeDomain(domain: string): string {
  const trimmed = domain.trim();
  if (!DOMAIN_PATTERN.test(trimmed)) {
    throw new Error(`Invalid domain: ${domain}`);
  }
  return trimmed.toLowerCase();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isWhoisRecord(value: unknown): value is WhoisRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decode(raw: string): WhoisLookupResult {
  let record: WhoisRecord | null = null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isWhoisRecord(parsed)) {
      record = parsed;
    }
  } catch {
    record = null;
  }
  const isError =
    record !== null &&
    ((record.error_code !== undefined &&
      record.error_code !== 0 &&
      record.error_code !== "" &&
      record.error_code !== "0") ||
      (record.error_message !== undefined && record.error_message.length > 0));
  return { raw, record, isError };
}

/**
 * Typed client for the IP2WHOIS Domain Lookup API.
 *
 * @example
 * const client = new Ip2WhoisClient();
 * const result = await client.lookup({ domain: "example.com", key: process.env.IP2WHOIS_KEY ?? "" });
 */
export class Ip2WhoisClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, string | undefined>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(key, value));
      }
    }
    return url;
  }

  /** `GET /` — lookup WHOIS information for a domain. */
  async lookup(params: LookupParams, options: RequestOptions = {}): Promise<WhoisLookupResult> {
    const domain = sanitizeDomain(params.domain);
    if (params.key.trim().length === 0) {
      throw new Error("API key must not be empty");
    }
    if (params.format !== undefined && !FORMATS.has(params.format)) {
      throw new Error(`Unsupported format: ${String(params.format)}`);
    }
    const raw = await this.request(
      "/",
      { domain, key: params.key, format: params.format },
      options
    );
    return decode(raw);
  }

  private async request(
    path: string,
    query: Record<string, string | undefined>,
    options: RequestOptions
  ): Promise<string> {
    const url = this.buildUrl(path, {}, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json, application/xml, text/plain");

        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          return text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, text);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new Ip2WhoisClient(options)`. */
export function createClient(options: ClientOptions = {}): Ip2WhoisClient {
  return new Ip2WhoisClient(options);
}
