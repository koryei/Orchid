/**
 * Zero-dependency TypeScript SDK for the Fun Generators Fake Identity API
 * (`apisguru-apis-fungenerators.com-fake-identity-1.5-swagger`).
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
  { method: "GET", path: "/identity/company", operationId: "getCompanyIdentity" },
  { method: "GET", path: "/identity/company/address", operationId: "getCompanyAddresses" },
  { method: "GET", path: "/identity/company/name", operationId: "getCompanyNames" },
  { method: "GET", path: "/identity/company/phonenumber", operationId: "getCompanyPhoneNumbers" },
  { method: "GET", path: "/identity/person", operationId: "getPersonIdentity" },
  { method: "GET", path: "/identity/person/address", operationId: "getPersonAddresses" },
  { method: "GET", path: "/identity/person/creditcard", operationId: "getPersonCreditCards" },
  { method: "GET", path: "/identity/person/email", operationId: "getPersonEmails" },
  { method: "GET", path: "/identity/person/name", operationId: "getPersonNames" },
  { method: "GET", path: "/identity/person/name/first", operationId: "getPersonFirstNames" },
  { method: "GET", path: "/identity/person/name/last", operationId: "getPersonLastNames" },
  { method: "GET", path: "/identity/person/phonenumber", operationId: "getPersonPhoneNumbers" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Postal address returned by the address generators. */
export interface PostalAddress {
  readonly address?: string;
  readonly city?: string;
  readonly state?: string;
  readonly country?: string;
  readonly postalcode?: string;
}

/** Company identity returned by `GET /identity/company`. */
export interface CompanyIdentity {
  readonly name?: string;
  readonly phone?: string;
  readonly domain?: string;
  readonly email?: string;
  readonly address?: PostalAddress;
}

/** Full name object returned by `GET /identity/person`. */
export interface PersonName {
  readonly first?: string;
  readonly last?: string;
  readonly full?: string;
}

/** Credit card details returned by the credit card generator. */
export interface CreditCard {
  readonly name?: string;
  readonly type?: string;
  readonly number?: string;
  readonly expiration?: string;
}

/** Person identity returned by `GET /identity/person`. */
export interface PersonIdentity {
  readonly name?: PersonName;
  readonly phone?: string;
  readonly email?: string;
  readonly birthday?: string;
  readonly address?: PostalAddress;
  readonly "credit-card"?: CreditCard;
}

/** Contents of a generated address collection. */
export interface AddressList {
  readonly addresses?: readonly PostalAddress[];
}

/** Contents of a generated name collection. */
export interface NameList {
  readonly names?: readonly string[];
}

/** Contents of a generated phone number collection. */
export interface PhoneNumberList {
  readonly phonenumbers?: readonly string[];
}

/** Contents of a generated email collection. */
export interface EmailList {
  readonly emails?: readonly string[];
}

/** Contents of a generated credit card collection. */
export interface CreditCardList {
  readonly creditcards?: readonly CreditCard[];
}

/** Envelope wrapping every successful response of the API. */
export interface IdentityEnvelope<T> {
  readonly success?: { readonly total?: number | string };
  readonly contents?: T;
  readonly copyright?: string;
}

/** Query parameters accepted by the count-based generators. */
export interface LimitParams {
  /** Number of entries to return. Defaults to 1. */
  readonly limit?: number;
}

/** Query parameters accepted by the name generators. */
export interface NameParams extends LimitParams {
  /** Gender of the generated names. Both genders are used when omitted. */
  readonly gender?: string;
}

/** Constructor options for {@link FakeIdentityClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Secret sent as `X-Fungenerators-Api-Secret`. */
  apiSecret?: string;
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

const DEFAULT_BASE_URL = "https://api.fungenerators.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const API_SECRET_HEADER = "X-Fungenerators-Api-Secret";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function normalizeLimit(limit: number | undefined): number | undefined {
  if (limit === undefined) {
    return undefined;
  }
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error(`limit must be a positive integer, got ${limit}`);
  }
  return limit;
}

function normalizeGender(gender: string | undefined): string | undefined {
  if (gender === undefined) {
    return undefined;
  }
  const trimmed = gender.trim();
  if (trimmed.length === 0) {
    throw new Error("gender must not be empty");
  }
  if (!/^[A-Za-z]+$/.test(trimmed)) {
    throw new Error(`Invalid gender: ${gender}`);
  }
  return trimmed.toLowerCase();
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

/**
 * Typed client for the Fun Generators Fake Identity API.
 *
 * @example
 * const client = new FakeIdentityClient({ apiSecret: process.env.FUNGEN_SECRET });
 * const person = await client.getPersonIdentity();
 */
export class FakeIdentityClient {
  readonly baseUrl: string;
  private readonly apiSecret: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiSecret = options.apiSecret;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /identity/company` — generate a full company identity. */
  async getCompanyIdentity(options: RequestOptions = {}): Promise<IdentityEnvelope<CompanyIdentity>> {
    return this.request<IdentityEnvelope<CompanyIdentity>>("/identity/company", undefined, options);
  }

  /** `GET /identity/company/address` — generate company postal addresses. */
  async getCompanyAddresses(
    params: LimitParams = {},
    options: RequestOptions = {}
  ): Promise<IdentityEnvelope<AddressList>> {
    return this.request<IdentityEnvelope<AddressList>>(
      "/identity/company/address",
      { limit: normalizeLimit(params.limit) },
      options
    );
  }

  /** `GET /identity/company/name` — generate company names. */
  async getCompanyNames(
    params: LimitParams = {},
    options: RequestOptions = {}
  ): Promise<IdentityEnvelope<NameList>> {
    return this.request<IdentityEnvelope<NameList>>(
      "/identity/company/name",
      { limit: normalizeLimit(params.limit) },
      options
    );
  }

  /** `GET /identity/company/phonenumber` — generate company phone numbers. */
  async getCompanyPhoneNumbers(
    params: LimitParams = {},
    options: RequestOptions = {}
  ): Promise<IdentityEnvelope<PhoneNumberList>> {
    return this.request<IdentityEnvelope<PhoneNumberList>>(
      "/identity/company/phonenumber",
      { limit: normalizeLimit(params.limit) },
      options
    );
  }

  /** `GET /identity/person` — generate a full person identity. */
  async getPersonIdentity(options: RequestOptions = {}): Promise<IdentityEnvelope<PersonIdentity>> {
    return this.request<IdentityEnvelope<PersonIdentity>>("/identity/person", undefined, options);
  }

  /** `GET /identity/person/address` — generate person postal addresses. */
  async getPersonAddresses(
    params: LimitParams = {},
    options: RequestOptions = {}
  ): Promise<IdentityEnvelope<AddressList>> {
    return this.request<IdentityEnvelope<AddressList>>(
      "/identity/person/address",
      { limit: normalizeLimit(params.limit) },
      options
    );
  }

  /** `GET /identity/person/creditcard` — generate credit card details. */
  async getPersonCreditCards(
    params: LimitParams = {},
    options: RequestOptions = {}
  ): Promise<IdentityEnvelope<CreditCardList>> {
    return this.request<IdentityEnvelope<CreditCardList>>(
      "/identity/person/creditcard",
      { limit: normalizeLimit(params.limit) },
      options
    );
  }

  /** `GET /identity/person/email` — generate email addresses. */
  async getPersonEmails(
    params: LimitParams = {},
    options: RequestOptions = {}
  ): Promise<IdentityEnvelope<EmailList>> {
    return this.request<IdentityEnvelope<EmailList>>(
      "/identity/person/email",
      { limit: normalizeLimit(params.limit) },
      options
    );
  }

  /** `GET /identity/person/name` — generate full names. */
  async getPersonNames(
    params: NameParams = {},
    options: RequestOptions = {}
  ): Promise<IdentityEnvelope<NameList>> {
    return this.request<IdentityEnvelope<NameList>>(
      "/identity/person/name",
      { gender: normalizeGender(params.gender), limit: normalizeLimit(params.limit) },
      options
    );
  }

  /** `GET /identity/person/name/first` — generate first names. */
  async getPersonFirstNames(
    params: NameParams = {},
    options: RequestOptions = {}
  ): Promise<IdentityEnvelope<NameList>> {
    return this.request<IdentityEnvelope<NameList>>(
      "/identity/person/name/first",
      { gender: normalizeGender(params.gender), limit: normalizeLimit(params.limit) },
      options
    );
  }

  /** `GET /identity/person/name/last` — generate last names. */
  async getPersonLastNames(
    params: LimitParams = {},
    options: RequestOptions = {}
  ): Promise<IdentityEnvelope<NameList>> {
    return this.request<IdentityEnvelope<NameList>>(
      "/identity/person/name/last",
      { limit: normalizeLimit(params.limit) },
      options
    );
  }

  /** `GET /identity/person/phonenumber` — generate person phone numbers. */
  async getPersonPhoneNumbers(
    params: LimitParams = {},
    options: RequestOptions = {}
  ): Promise<IdentityEnvelope<PhoneNumberList>> {
    return this.request<IdentityEnvelope<PhoneNumberList>>(
      "/identity/person/phonenumber",
      { limit: normalizeLimit(params.limit) },
      options
    );
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.apiSecret !== undefined) {
          headers.set(API_SECRET_HEADER, sanitizeHeaderValue(this.apiSecret));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, {
          method: "GET",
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
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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

/** Convenience factory mirroring `new FakeIdentityClient(options)`. */
export function createClient(options: ClientOptions = {}): FakeIdentityClient {
  return new FakeIdentityClient(options);
}
