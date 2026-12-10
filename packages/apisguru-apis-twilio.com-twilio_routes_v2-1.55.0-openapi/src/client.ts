/**
 * Zero-dependency TypeScript SDK for the Twilio Routes API
 * (`apisguru-apis-twilio.com-twilio_routes_v2-1.55.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Authentication is HTTP Basic (`accountSid_authToken`).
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
  { method: "POST", path: "/v2/PhoneNumbers/{PhoneNumber}", operationId: "UpdatePhoneNumber" },
  { method: "GET", path: "/v2/SipDomains/{SipDomain}", operationId: "FetchSipDomain" },
  { method: "POST", path: "/v2/SipDomains/{SipDomain}", operationId: "UpdateSipDomain" },
  { method: "GET", path: "/v2/Trunks/{SipTrunkDomain}", operationId: "FetchTrunks" },
  { method: "POST", path: "/v2/Trunks/{SipTrunkDomain}", operationId: "UpdateTrunks" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** `routes.v2.phone_number` resource. */
export interface PhoneNumberResource {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly phone_number?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
  readonly voice_region?: string | null;
}

/** `routes.v2.sip_domain` resource. */
export interface SipDomainResource {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly sid?: string | null;
  readonly sip_domain?: string | null;
  readonly url?: string | null;
  readonly voice_region?: string | null;
}

/** `routes.v2.trunks` resource. */
export interface TrunkResource {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly sid?: string | null;
  readonly sip_trunk_domain?: string | null;
  readonly url?: string | null;
  readonly voice_region?: string | null;
}

/** Form fields accepted by the `Update*` operations. */
export interface UpdatePhoneNumberParams {
  FriendlyName?: string;
  VoiceRegion?: string;
}

/** Form fields accepted by `UpdateSipDomain`. */
export interface UpdateSipDomainParams {
  FriendlyName?: string;
  VoiceRegion?: string;
}

/** Form fields accepted by `UpdateTrunks`. */
export interface UpdateTrunksParams {
  FriendlyName?: string;
  VoiceRegion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Twilio account SID used for HTTP Basic authentication. */
  accountSid?: string;
  /** Twilio auth token used for HTTP Basic authentication. */
  authToken?: string;
  /** Pre-encoded `Authorization` header value, overrides SID/token. */
  authorization?: string;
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

const DEFAULT_BASE_URL = "https://routes.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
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

function formBody(fields: Record<string, string | undefined>): string | undefined {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) {
      params.set(key, value);
    }
  }
  const encoded = params.toString();
  return encoded.length > 0 ? encoded : undefined;
}

function basicAuth(accountSid: string, authToken: string): string {
  const bytes = new TextEncoder().encode(`${accountSid}:${authToken}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/**
 * Typed client for the Twilio Routes API.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const trunk = await client.fetchTrunks("https://example.pstn.twilio.com");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    if (options.authorization !== undefined) {
      this.authorization = sanitizeHeaderValue(options.authorization);
    } else if (options.accountSid !== undefined && options.authToken !== undefined) {
      this.authorization = basicAuth(options.accountSid, options.authToken);
    } else {
      this.authorization = undefined;
    }
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v2/PhoneNumbers/{PhoneNumber}` — fetch a phone number's routing config. */
  async fetchPhoneNumber(phoneNumber: string, options: RequestOptions = {}): Promise<PhoneNumberResource> {
    return this.request<PhoneNumberResource>(
      "GET",
      `/v2/PhoneNumbers/${encodePathSegment(phoneNumber)}`,
      options
    );
  }

  /** `POST /v2/PhoneNumbers/{PhoneNumber}` — assign an Inbound Processing Region. */
  async updatePhoneNumber(
    phoneNumber: string,
    params: UpdatePhoneNumberParams = {},
    options: RequestOptions = {}
  ): Promise<PhoneNumberResource> {
    return this.request<PhoneNumberResource>(
      "POST",
      `/v2/PhoneNumbers/${encodePathSegment(phoneNumber)}`,
      options,
      formBody({ FriendlyName: params.FriendlyName, VoiceRegion: params.VoiceRegion })
    );
  }

  /** `GET /v2/SipDomains/{SipDomain}` — fetch a SIP domain's routing config. */
  async fetchSipDomain(sipDomain: string, options: RequestOptions = {}): Promise<SipDomainResource> {
    return this.request<SipDomainResource>("GET", `/v2/SipDomains/${encodePathSegment(sipDomain)}`, options);
  }

  /** `POST /v2/SipDomains/{SipDomain}` — assign an Inbound Processing Region. */
  async updateSipDomain(
    sipDomain: string,
    params: UpdateSipDomainParams = {},
    options: RequestOptions = {}
  ): Promise<SipDomainResource> {
    return this.request<SipDomainResource>(
      "POST",
      `/v2/SipDomains/${encodePathSegment(sipDomain)}`,
      options,
      formBody({ FriendlyName: params.FriendlyName, VoiceRegion: params.VoiceRegion })
    );
  }

  /** `GET /v2/Trunks/{SipTrunkDomain}` — fetch a SIP trunk's routing config. */
  async fetchTrunks(sipTrunkDomain: string, options: RequestOptions = {}): Promise<TrunkResource> {
    return this.request<TrunkResource>("GET", `/v2/Trunks/${encodePathSegment(sipTrunkDomain)}`, options);
  }

  /** `POST /v2/Trunks/{SipTrunkDomain}` — assign an Inbound Processing Region. */
  async updateTrunks(
    sipTrunkDomain: string,
    params: UpdateTrunksParams = {},
    options: RequestOptions = {}
  ): Promise<TrunkResource> {
    return this.request<TrunkResource>(
      "POST",
      `/v2/Trunks/${encodePathSegment(sipTrunkDomain)}`,
      options,
      formBody({ FriendlyName: params.FriendlyName, VoiceRegion: params.VoiceRegion })
    );
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: string
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
