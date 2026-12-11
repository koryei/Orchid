/**
 * Zero-dependency TypeScript SDK for the Twilio Messaging REST API.
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `AbortController`), so the same code runs in browsers, Bun, Deno
 * and Node 18+ without polyfills.
 *
 * Every operation is described by one compact row of {@link ROUTES}; the
 * exported manifest, the operation lookup table and the typed helpers are all
 * derived from that single source of truth.
 *
 * Hostile input is refused before it reaches the network: path parameters are
 * restricted to plain unreserved segments, header values are CRLF-checked,
 * query/form keys are checked for prototype-pollution keys, and error messages
 * never echo credentials.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  readonly [key: string]: Json | undefined;
}

export interface PageMeta extends Resource {
  readonly next_page_url?: string;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string;
  readonly url?: string;
}

export interface MessagingService extends Resource {
  readonly sid?: string;
  readonly friendly_name?: string;
  readonly date_created?: string;
  readonly date_updated?: string;
  readonly url?: string;
}

export interface ServiceListResponse {
  readonly meta?: PageMeta;
  readonly services?: readonly MessagingService[];
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };
export type PathParams = { readonly [key: string]: string };

export type FormValue = string | number | boolean | undefined | null | readonly string[];
export type FormBody = { readonly [key: string]: FormValue };

export interface PageParams {
  readonly pageSize?: number;
  readonly page?: number;
  readonly pageToken?: string;
}

export interface CallInput {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly form?: FormBody;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly accountSid?: string;
  readonly authToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    // A hostile upstream payload never gets to poison a prototype.
    this.body = isPolluted(body) ? undefined : body;
  }
}

/** `<METHOD> <path> <operationId>` for every Twilio Messaging operation. */
const ROUTES = [
  "GET /v1/Deactivations FetchDeactivation",
  "DELETE /v1/LinkShortening/Domains/{DomainSid}/Certificate DeleteDomainCertV4",
  "GET /v1/LinkShortening/Domains/{DomainSid}/Certificate FetchDomainCertV4",
  "POST /v1/LinkShortening/Domains/{DomainSid}/Certificate UpdateDomainCertV4",
  "GET /v1/LinkShortening/Domains/{DomainSid}/Config FetchDomainConfig",
  "POST /v1/LinkShortening/Domains/{DomainSid}/Config UpdateDomainConfig",
  "DELETE /v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid} DeleteLinkshorteningMessagingService",
  "POST /v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid} CreateLinkshorteningMessagingService",
  "GET /v1/LinkShortening/MessagingService/{MessagingServiceSid}/DomainConfig FetchDomainConfigMessagingService",
  "GET /v1/LinkShortening/MessagingServices/{MessagingServiceSid}/Domain FetchLinkshorteningMessagingServiceDomainAssociation",
  "GET /v1/Services ListService",
  "POST /v1/Services CreateService",
  "POST /v1/Services/PreregisteredUsa2p CreateExternalCampaign",
  "GET /v1/Services/Usecases FetchUsecase",
  "GET /v1/Services/{MessagingServiceSid}/ChannelSenders ListChannelSender",
  "GET /v1/Services/{MessagingServiceSid}/ChannelSenders/{Sid} FetchChannelSender",
  "GET /v1/Services/{MessagingServiceSid}/Compliance/Usa2p ListUsAppToPerson",
  "POST /v1/Services/{MessagingServiceSid}/Compliance/Usa2p CreateUsAppToPerson",
  "GET /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/Usecases FetchUsAppToPersonUsecase",
  "DELETE /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid} DeleteUsAppToPerson",
  "GET /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid} FetchUsAppToPerson",
  "POST /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid} UpdateUsAppToPerson",
  "GET /v1/Services/{ServiceSid}/AlphaSenders ListAlphaSender",
  "POST /v1/Services/{ServiceSid}/AlphaSenders CreateAlphaSender",
  "DELETE /v1/Services/{ServiceSid}/AlphaSenders/{Sid} DeleteAlphaSender",
  "GET /v1/Services/{ServiceSid}/AlphaSenders/{Sid} FetchAlphaSender",
  "GET /v1/Services/{ServiceSid}/PhoneNumbers ListPhoneNumber",
  "POST /v1/Services/{ServiceSid}/PhoneNumbers CreatePhoneNumber",
  "DELETE /v1/Services/{ServiceSid}/PhoneNumbers/{Sid} DeletePhoneNumber",
  "GET /v1/Services/{ServiceSid}/PhoneNumbers/{Sid} FetchPhoneNumber",
  "GET /v1/Services/{ServiceSid}/ShortCodes ListShortCode",
  "POST /v1/Services/{ServiceSid}/ShortCodes CreateShortCode",
  "DELETE /v1/Services/{ServiceSid}/ShortCodes/{Sid} DeleteShortCode",
  "GET /v1/Services/{ServiceSid}/ShortCodes/{Sid} FetchShortCode",
  "DELETE /v1/Services/{Sid} DeleteService",
  "GET /v1/Services/{Sid} FetchService",
  "POST /v1/Services/{Sid} UpdateService",
  "GET /v1/Tollfree/Verifications ListTollfreeVerification",
  "POST /v1/Tollfree/Verifications CreateTollfreeVerification",
  "DELETE /v1/Tollfree/Verifications/{Sid} DeleteTollfreeVerification",
  "GET /v1/Tollfree/Verifications/{Sid} FetchTollfreeVerification",
  "POST /v1/Tollfree/Verifications/{Sid} UpdateTollfreeVerification",
  "GET /v1/a2p/BrandRegistrations ListBrandRegistrations",
  "POST /v1/a2p/BrandRegistrations CreateBrandRegistrations",
  "POST /v1/a2p/BrandRegistrations/{BrandRegistrationSid}/SmsOtp CreateBrandRegistrationOtp",
  "GET /v1/a2p/BrandRegistrations/{BrandSid}/Vettings ListBrandVetting",
  "POST /v1/a2p/BrandRegistrations/{BrandSid}/Vettings CreateBrandVetting",
  "GET /v1/a2p/BrandRegistrations/{BrandSid}/Vettings/{BrandVettingSid} FetchBrandVetting",
  "GET /v1/a2p/BrandRegistrations/{Sid} FetchBrandRegistrations",
  "POST /v1/a2p/BrandRegistrations/{Sid} UpdateBrandRegistrations",
] as const;

function toSpec(row: string): EndpointSpec {
  const [method = "GET", path = "/", operationId = ""] = row.split(" ");
  return { method: method as HttpMethod, path, operationId };
}

/** Every `(METHOD, path)` pair defined by the Twilio Messaging OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(toSpec);

const BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Names of the `{param}` placeholders of a path template, in order. */
export function pathParamNames(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

const DEFAULT_BASE_URL = "https://messaging.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;
/** A path parameter may only carry unreserved characters plus space, dot and dash. */
const SAFE_SEGMENT = /^[A-Za-z0-9 ._-]+$/;
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** True when a parsed value carries a prototype-polluting key. */
export function isPolluted(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(isPolluted);
  if (value === null || typeof value !== "object") return false;
  for (const [key, nested] of Object.entries(value)) {
    if (POLLUTION_KEYS.has(key)) return true;
    if (isPolluted(nested)) return true;
  }
  return false;
}

function assertSafeKey(kind: string, key: string): string {
  if (POLLUTION_KEYS.has(key)) throw new Error(`Unsafe ${kind} key: ${key}`);
  if (UNSAFE_CHARS.test(key)) throw new Error(`Unsafe characters in ${kind} key`);
  return key;
}

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

/**
 * Whitelist a path parameter: no separators, no percent-escapes, no dot
 * segments, no query/fragment delimiters, no control characters. Anything else
 * could rewrite the request target or reach another origin.
 */
function encodePathSegment(value: string): string {
  if (value.length === 0 || !SAFE_SEGMENT.test(value) || value.includes("..") || UNSAFE_CHARS.test(value)) {
    throw new Error("Unsafe path parameter: must be a single plain path segment");
  }
  return encodeURIComponent(value);
}

function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function encodeForm(body: FormBody): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    assertSafeKey("form", key);
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item);
    } else {
      params.append(key, String(value));
    }
  }
  return params.toString();
}

function pageQuery(params?: PageParams): QueryParams {
  return { PageSize: params?.pageSize, Page: params?.page, PageToken: params?.pageToken };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveBase(baseUrl: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) throw new Error("Credentials in the base URL are not allowed");
  return base;
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): URL {
  const base = resolveBase(baseUrl);
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      assertSafeKey("query", key);
      if (value === undefined || value === null) continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Table-driven Twilio Messaging client: one request engine, fifty operations. */
export class TwilioMessagingClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[assertSafeKey("header", key)] = assertSafeHeader(key, value);
    }
    if (config.accountSid && config.authToken) {
      headers.Authorization = `Basic ${encodeBase64(`${config.accountSid}:${config.authToken}`)}`;
    }
    this.defaultHeaders = headers;
  }

  /** Invoke any OpenAPI operation by its `operationId`. */
  async request<T = Resource>(operationId: string, input: CallInput = {}): Promise<T> {
    const endpoint = BY_OPERATION.get(operationId);
    if (!endpoint) throw new Error("Unknown operation");
    return (await this.send(endpoint.method, endpoint.path, input)) as T;
  }

  private async send(method: HttpMethod, pathTemplate: string, input: CallInput): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, input.path, input.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(input.headers ?? {})) {
        headers.set(assertSafeKey("header", key), assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (input.form !== undefined) {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        body = encodeForm(input.form);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (input.signal) {
        if (input.signal.aborted) controller.abort();
        else input.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const payload = parseBody(await response.text());
        if (response.ok) return payload;
        if (response.status >= 300 && response.status < 400 && payload !== undefined) return payload;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay =
            retryAfter > 0 && Number.isFinite(retryAfter)
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        // The message carries the status only: never the token or the request URL.
        throw new ApiError(`Twilio request failed with status ${response.status}`, response.status, payload);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** `GET /v1/Services` */
  listService(params?: PageParams): Promise<ServiceListResponse> {
    return this.request<ServiceListResponse>("ListService", { query: pageQuery(params) });
  }

  /** `POST /v1/Services` */
  createService(body: FormBody & { readonly FriendlyName: string }): Promise<MessagingService> {
    return this.request<MessagingService>("CreateService", { form: body });
  }

  /** `GET /v1/Services/Usecases` */
  fetchUsecase(): Promise<Resource> {
    return this.request<Resource>("FetchUsecase");
  }

  /** `GET /v1/Services/{MessagingServiceSid}/ChannelSenders/{Sid}` */
  fetchChannelSender(messagingServiceSid: string, sid: string): Promise<Resource> {
    return this.request<Resource>("FetchChannelSender", {
      path: { MessagingServiceSid: messagingServiceSid, Sid: sid },
    });
  }

  /** `GET /v1/Services/{Sid}` */
  fetchService(sid: string): Promise<MessagingService> {
    return this.request<MessagingService>("FetchService", { path: { Sid: sid } });
  }

  /** `POST /v1/Services/{MessagingServiceSid}/Compliance/Usa2p` */
  createUsAppToPerson(messagingServiceSid: string, body: FormBody): Promise<Resource> {
    return this.request<Resource>("CreateUsAppToPerson", {
      path: { MessagingServiceSid: messagingServiceSid },
      form: body,
    });
  }

  /** `DELETE /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}` */
  deleteUsAppToPerson(messagingServiceSid: string, sid: string): Promise<void> {
    return this.request<void>("DeleteUsAppToPerson", {
      path: { MessagingServiceSid: messagingServiceSid, Sid: sid },
    });
  }
}

export function createClient(config: ClientConfig = {}): TwilioMessagingClient {
  return new TwilioMessagingClient(config);
}
