/**
 * Zero-dependency TypeScript SDK for the Twilio Lookups v2 API
 * (`apisguru-apis-twilio.com-twilio_lookups_v2-1.55.0-openapi`).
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
  { method: "GET", path: "/v2/PhoneNumbers/{PhoneNumber}", operationId: "FetchPhoneNumber" },
];

/** Default API root taken from the server list of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://lookups.twilio.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Reason why a phone number could not be validated. */
export type ValidationError =
  | "TOO_SHORT"
  | "TOO_LONG"
  | "INVALID_BUT_POSSIBLE"
  | "INVALID_COUNTRY_CODE"
  | "INVALID_LENGTH"
  | "NOT_A_NUMBER";

/** Line type enumeration of the API. */
export type PhoneNumberType = "landline" | "mobile" | "voip";

/** Optional data packages that can be requested through `Fields`. */
export interface LookupFields {
  readonly validation?: boolean;
  readonly caller_name?: boolean;
  readonly sim_swap?: boolean;
  readonly call_forwarding?: boolean;
  readonly line_status?: boolean;
  readonly line_type_intelligence?: boolean;
  readonly identity_match?: boolean;
  readonly reassigned_number?: boolean;
  readonly sms_pumping_risk?: boolean;
  readonly phone_number_quality_score?: boolean;
}

/** Identity data compared against authoritative sources. */
export interface IdentityMatchInput {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly addressLine1?: string;
  readonly addressLine2?: string;
  readonly city?: string;
  readonly state?: string;
  readonly postalCode?: string;
  readonly addressCountryCode?: string;
  readonly nationalId?: string;
  readonly dateOfBirth?: string;
}

/** Parameters accepted by {@link LookupsClient.fetchPhoneNumber}. */
export interface FetchPhoneNumberParams extends IdentityMatchInput {
  /** Comma-separated list of data packages to return. */
  readonly fields?: string | readonly (keyof LookupFields)[];
  /** ISO 3166-1 alpha-2 country code used for national-format numbers. */
  readonly countryCode?: string;
  /** Date consent was obtained, used by the reassigned_number package. */
  readonly lastVerifiedDate?: string;
}

/** Phone number payload returned by the API. */
export interface PhoneNumber {
  readonly calling_country_code?: string | null;
  readonly country_code?: string | null;
  readonly phone_number?: string | null;
  readonly national_format?: string | null;
  readonly valid?: boolean | null;
  readonly validation_errors?: readonly ValidationError[] | null;
  readonly url?: string | null;
  readonly caller_name?: unknown;
  readonly sim_swap?: unknown;
  readonly call_forwarding?: unknown;
  readonly line_status?: unknown;
  readonly line_type_intelligence?: unknown;
  readonly identity_match?: unknown;
  readonly reassigned_number?: unknown;
  readonly sms_pumping_risk?: unknown;
  readonly phone_number_quality_score?: unknown;
}

/** Constructor options for {@link LookupsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Basic auth user (Twilio account SID). */
  username?: string;
  /** Basic auth password (Twilio auth token). */
  password?: string;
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

/** Error thrown for non-2xx responses or malformed payloads. */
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PHONE_PATTERN = /^\+?[0-9A-Za-z ().-]{2,32}$/;
const COUNTRY_CODE_PATTERN = /^[A-Za-z]{2}$/;
const DATE_PATTERN = /^\d{4}-?\d{2}-?\d{2}$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value).trim();
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Keep only defined, non-empty query values. */
function compact(query: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text.length === 0) continue;
    out[key] = text;
  }
  return out;
}

/**
 * Typed client for the Twilio Lookups v2 API.
 *
 * @example
 * const client = new LookupsClient({ username: sid, password: token });
 * const info = await client.fetchPhoneNumber("+15108675310", { fields: ["validation"] });
 */
export class LookupsClient {
  readonly baseUrl: string;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.username = options.username;
    this.password = options.password;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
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
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(compact(query ?? {}))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /**
   * `GET /v2/PhoneNumbers/{PhoneNumber}` — query information on a phone number
   * so that you can make a trusted interaction with your user.
   */
  async fetchPhoneNumber(
    phoneNumber: string,
    params: FetchPhoneNumberParams = {},
    options: RequestOptions = {}
  ): Promise<PhoneNumber> {
    const number = String(phoneNumber).trim();
    if (number.includes("..") || number.includes("/") || number.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${number}`);
    }
    if (!PHONE_PATTERN.test(number)) {
      throw new Error(`Invalid phone number: ${phoneNumber}`);
    }
    const countryCode = params.countryCode;
    if (countryCode !== undefined && !COUNTRY_CODE_PATTERN.test(countryCode)) {
      throw new Error(`Invalid country code: ${countryCode}`);
    }
    const fields = Array.isArray(params.fields)
      ? params.fields.join(",")
      : typeof params.fields === "string"
        ? params.fields
        : undefined;
    if (params.lastVerifiedDate !== undefined && !DATE_PATTERN.test(params.lastVerifiedDate)) {
      throw new Error(`Invalid last verified date: ${params.lastVerifiedDate}`);
    }
    const query: Record<string, QueryValue> = {
      Fields: fields,
      CountryCode: countryCode,
      FirstName: params.firstName,
      LastName: params.lastName,
      AddressLine1: params.addressLine1,
      AddressLine2: params.addressLine2,
      City: params.city,
      State: params.state,
      PostalCode: params.postalCode,
      AddressCountryCode: params.addressCountryCode,
      NationalId: params.nationalId,
      DateOfBirth: params.dateOfBirth,
      LastVerifiedDate: params.lastVerifiedDate,
    };
    return this.request<PhoneNumber>(
      "GET",
      "/v2/PhoneNumbers/{PhoneNumber}",
      { PhoneNumber: number },
      query,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.username !== undefined && this.password !== undefined) {
          const user = sanitizeHeaderValue(this.username);
          const pass = sanitizeHeaderValue(this.password);
          headers.set("Authorization", `Basic ${btoa(`${user}:${pass}`)}`);
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new LookupsClient(options)`. */
export function createClient(options: ClientOptions = {}): LookupsClient {
  return new LookupsClient(options);
}
