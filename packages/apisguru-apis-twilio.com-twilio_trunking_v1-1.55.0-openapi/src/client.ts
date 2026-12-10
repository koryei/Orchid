/**
 * Zero-dependency TypeScript SDK for the Twilio Trunking REST API.
 *
 * Only Web Standards are used (`fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`), so the client runs unchanged in browsers, Bun, Deno and
 * Node 18+ without polyfills or runtime npm dependencies.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type FormValue = string | number | boolean | undefined | null;

export type FormBody = { readonly [key: string]: FormValue };

export type QueryParams = FormBody;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface Trunk {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly domain_name?: string | null;
  readonly friendly_name?: string | null;
  readonly auth_type?: string | null;
  readonly auth_type_set?: readonly string[] | null;
  readonly cnam_lookup_enabled?: boolean | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly disaster_recovery_method?: string | null;
  readonly disaster_recovery_url?: string | null;
  readonly recording?: Json;
  readonly secure?: boolean | null;
  readonly transfer_caller_id?: string | null;
  readonly transfer_mode?: string | null;
  readonly links?: { readonly [key: string]: Json } | null;
  readonly url?: string | null;
}

export interface CredentialList {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly trunk_sid?: string | null;
  readonly friendly_name?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly url?: string | null;
}

export interface IpAccessControlList {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly trunk_sid?: string | null;
  readonly friendly_name?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly url?: string | null;
}

export interface OriginationUrl {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly trunk_sid?: string | null;
  readonly friendly_name?: string | null;
  readonly sip_url?: string | null;
  readonly priority?: number | null;
  readonly weight?: number | null;
  readonly enabled?: boolean | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly url?: string | null;
}

export interface PhoneNumber {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly trunk_sid?: string | null;
  readonly friendly_name?: string | null;
  readonly phone_number?: string | null;
  readonly api_version?: string | null;
  readonly beta?: boolean | null;
  readonly capabilities?: { readonly [key: string]: Json } | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly address_requirements?: string | null;
  readonly voice_caller_id_lookup?: boolean | null;
  readonly voice_url?: string | null;
  readonly voice_method?: string | null;
  readonly voice_fallback_url?: string | null;
  readonly voice_fallback_method?: string | null;
  readonly status_callback?: string | null;
  readonly status_callback_method?: string | null;
  readonly sms_url?: string | null;
  readonly sms_method?: string | null;
  readonly sms_fallback_url?: string | null;
  readonly sms_fallback_method?: string | null;
  readonly sms_application_sid?: string | null;
  readonly voice_application_sid?: string | null;
  readonly links?: { readonly [key: string]: Json } | null;
  readonly url?: string | null;
}

export interface Recording {
  readonly mode?: string | null;
  readonly trim?: string | null;
}

export interface Meta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

export interface TrunkPage {
  readonly trunks?: readonly Trunk[];
  readonly meta?: Meta;
}

export interface CredentialListPage {
  readonly credential_lists?: readonly CredentialList[];
  readonly meta?: Meta;
}

export interface IpAccessControlListPage {
  readonly ip_access_control_lists?: readonly IpAccessControlList[];
  readonly meta?: Meta;
}

export interface OriginationUrlPage {
  readonly origination_urls?: readonly OriginationUrl[];
  readonly meta?: Meta;
}

export interface PhoneNumberPage {
  readonly phone_numbers?: readonly PhoneNumber[];
  readonly meta?: Meta;
}

export type PageQuery = {
  readonly PageSize?: number;
  readonly Page?: number;
  readonly PageToken?: string;
};

export type TrunkForm = {
  readonly FriendlyName?: string;
  readonly DomainName?: string;
  readonly DisasterRecoveryUrl?: string;
  readonly DisasterRecoveryMethod?: string;
  readonly TransferMode?: string;
  readonly TransferCallerId?: string;
  readonly CnamLookupEnabled?: boolean;
  readonly Secure?: boolean;
};

export type RecordingForm = {
  readonly Mode?: string;
  readonly Trim?: string;
};

export type OriginationUrlForm = {
  readonly Weight?: number;
  readonly Priority?: number;
  readonly Enabled?: boolean;
  readonly FriendlyName?: string;
  readonly SipUrl?: string;
};

export interface RequestOptions {
  readonly form?: FormBody;
  readonly query?: QueryParams;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly accountSid?: string;
  readonly authToken?: string;
  readonly username?: string;
  readonly password?: string;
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
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://trunking.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toForm(form: FormBody | undefined): string | undefined {
  if (!form) return undefined;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    if (value !== undefined && value !== null) search.set(key, String(value));
  }
  return search.toString();
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/Trunks", operationId: "ListTrunk" },
  { method: "POST", path: "/v1/Trunks", operationId: "CreateTrunk" },
  { method: "DELETE", path: "/v1/Trunks/{Sid}", operationId: "DeleteTrunk" },
  { method: "GET", path: "/v1/Trunks/{Sid}", operationId: "FetchTrunk" },
  { method: "POST", path: "/v1/Trunks/{Sid}", operationId: "UpdateTrunk" },
  { method: "GET", path: "/v1/Trunks/{TrunkSid}/CredentialLists", operationId: "ListCredentialList" },
  { method: "POST", path: "/v1/Trunks/{TrunkSid}/CredentialLists", operationId: "CreateCredentialList" },
  { method: "DELETE", path: "/v1/Trunks/{TrunkSid}/CredentialLists/{Sid}", operationId: "DeleteCredentialList" },
  { method: "GET", path: "/v1/Trunks/{TrunkSid}/CredentialLists/{Sid}", operationId: "FetchCredentialList" },
  { method: "GET", path: "/v1/Trunks/{TrunkSid}/IpAccessControlLists", operationId: "ListIpAccessControlList" },
  { method: "POST", path: "/v1/Trunks/{TrunkSid}/IpAccessControlLists", operationId: "CreateIpAccessControlList" },
  { method: "DELETE", path: "/v1/Trunks/{TrunkSid}/IpAccessControlLists/{Sid}", operationId: "DeleteIpAccessControlList" },
  { method: "GET", path: "/v1/Trunks/{TrunkSid}/IpAccessControlLists/{Sid}", operationId: "FetchIpAccessControlList" },
  { method: "GET", path: "/v1/Trunks/{TrunkSid}/OriginationUrls", operationId: "ListOriginationUrl" },
  { method: "POST", path: "/v1/Trunks/{TrunkSid}/OriginationUrls", operationId: "CreateOriginationUrl" },
  { method: "DELETE", path: "/v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}", operationId: "DeleteOriginationUrl" },
  { method: "GET", path: "/v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}", operationId: "FetchOriginationUrl" },
  { method: "POST", path: "/v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}", operationId: "UpdateOriginationUrl" },
  { method: "GET", path: "/v1/Trunks/{TrunkSid}/PhoneNumbers", operationId: "ListPhoneNumber" },
  { method: "POST", path: "/v1/Trunks/{TrunkSid}/PhoneNumbers", operationId: "CreatePhoneNumber" },
  { method: "DELETE", path: "/v1/Trunks/{TrunkSid}/PhoneNumbers/{Sid}", operationId: "DeletePhoneNumber" },
  { method: "GET", path: "/v1/Trunks/{TrunkSid}/PhoneNumbers/{Sid}", operationId: "FetchPhoneNumber" },
  { method: "GET", path: "/v1/Trunks/{TrunkSid}/Recording", operationId: "FetchRecording" },
  { method: "POST", path: "/v1/Trunks/{TrunkSid}/Recording", operationId: "UpdateRecording" },
];

export class TwilioTrunkingClient {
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
      headers[key] = assertSafeHeader(key, value);
    }
    const username = config.username ?? config.accountSid;
    const password = config.password ?? config.authToken;
    if (username !== undefined || password !== undefined) {
      const pair = assertSafeHeader("Authorization", `${username ?? ""}:${password ?? ""}`);
      headers.Authorization = `Basic ${encodeBase64(pair)}`;
    }
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      const encoded = toForm(options?.form);
      if (encoded !== undefined) {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        body = encoded;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `Twilio Trunking request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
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

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  listTrunks(params?: PageQuery): Promise<TrunkPage> {
    return this.request<TrunkPage>("GET", "/v1/Trunks", undefined, { query: params });
  }

  createTrunk(form?: TrunkForm): Promise<Trunk> {
    return this.request<Trunk>("POST", "/v1/Trunks", undefined, { form });
  }

  deleteTrunk(sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Trunks/{Sid}", { Sid: sid });
  }

  fetchTrunk(sid: string): Promise<Trunk> {
    return this.request<Trunk>("GET", "/v1/Trunks/{Sid}", { Sid: sid });
  }

  updateTrunk(sid: string, form?: TrunkForm): Promise<Trunk> {
    return this.request<Trunk>("POST", "/v1/Trunks/{Sid}", { Sid: sid }, { form });
  }

  listCredentialLists(trunkSid: string, params?: PageQuery): Promise<CredentialListPage> {
    return this.request<CredentialListPage>("GET", "/v1/Trunks/{TrunkSid}/CredentialLists", { TrunkSid: trunkSid }, {
      query: params,
    });
  }

  createCredentialList(trunkSid: string, credentialListSid: string): Promise<CredentialList> {
    return this.request<CredentialList>(
      "POST",
      "/v1/Trunks/{TrunkSid}/CredentialLists",
      { TrunkSid: trunkSid },
      { form: { CredentialListSid: credentialListSid } }
    );
  }

  deleteCredentialList(trunkSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Trunks/{TrunkSid}/CredentialLists/{Sid}", {
      TrunkSid: trunkSid,
      Sid: sid,
    });
  }

  fetchCredentialList(trunkSid: string, sid: string): Promise<CredentialList> {
    return this.request<CredentialList>("GET", "/v1/Trunks/{TrunkSid}/CredentialLists/{Sid}", {
      TrunkSid: trunkSid,
      Sid: sid,
    });
  }

  listIpAccessControlLists(trunkSid: string, params?: PageQuery): Promise<IpAccessControlListPage> {
    return this.request<IpAccessControlListPage>(
      "GET",
      "/v1/Trunks/{TrunkSid}/IpAccessControlLists",
      { TrunkSid: trunkSid },
      { query: params }
    );
  }

  createIpAccessControlList(trunkSid: string, ipAccessControlListSid: string): Promise<IpAccessControlList> {
    return this.request<IpAccessControlList>(
      "POST",
      "/v1/Trunks/{TrunkSid}/IpAccessControlLists",
      { TrunkSid: trunkSid },
      { form: { IpAccessControlListSid: ipAccessControlListSid } }
    );
  }

  deleteIpAccessControlList(trunkSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Trunks/{TrunkSid}/IpAccessControlLists/{Sid}", {
      TrunkSid: trunkSid,
      Sid: sid,
    });
  }

  fetchIpAccessControlList(trunkSid: string, sid: string): Promise<IpAccessControlList> {
    return this.request<IpAccessControlList>("GET", "/v1/Trunks/{TrunkSid}/IpAccessControlLists/{Sid}", {
      TrunkSid: trunkSid,
      Sid: sid,
    });
  }

  listOriginationUrls(trunkSid: string, params?: PageQuery): Promise<OriginationUrlPage> {
    return this.request<OriginationUrlPage>(
      "GET",
      "/v1/Trunks/{TrunkSid}/OriginationUrls",
      { TrunkSid: trunkSid },
      { query: params }
    );
  }

  createOriginationUrl(trunkSid: string, form: OriginationUrlForm): Promise<OriginationUrl> {
    return this.request<OriginationUrl>(
      "POST",
      "/v1/Trunks/{TrunkSid}/OriginationUrls",
      { TrunkSid: trunkSid },
      { form }
    );
  }

  deleteOriginationUrl(trunkSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}", {
      TrunkSid: trunkSid,
      Sid: sid,
    });
  }

  fetchOriginationUrl(trunkSid: string, sid: string): Promise<OriginationUrl> {
    return this.request<OriginationUrl>("GET", "/v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}", {
      TrunkSid: trunkSid,
      Sid: sid,
    });
  }

  updateOriginationUrl(trunkSid: string, sid: string, form?: OriginationUrlForm): Promise<OriginationUrl> {
    return this.request<OriginationUrl>(
      "POST",
      "/v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}",
      { TrunkSid: trunkSid, Sid: sid },
      { form }
    );
  }

  listPhoneNumbers(trunkSid: string, params?: PageQuery): Promise<PhoneNumberPage> {
    return this.request<PhoneNumberPage>("GET", "/v1/Trunks/{TrunkSid}/PhoneNumbers", { TrunkSid: trunkSid }, {
      query: params,
    });
  }

  createPhoneNumber(trunkSid: string, phoneNumberSid: string): Promise<PhoneNumber> {
    return this.request<PhoneNumber>(
      "POST",
      "/v1/Trunks/{TrunkSid}/PhoneNumbers",
      { TrunkSid: trunkSid },
      { form: { PhoneNumberSid: phoneNumberSid } }
    );
  }

  deletePhoneNumber(trunkSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/Trunks/{TrunkSid}/PhoneNumbers/{Sid}", {
      TrunkSid: trunkSid,
      Sid: sid,
    });
  }

  fetchPhoneNumber(trunkSid: string, sid: string): Promise<PhoneNumber> {
    return this.request<PhoneNumber>("GET", "/v1/Trunks/{TrunkSid}/PhoneNumbers/{Sid}", {
      TrunkSid: trunkSid,
      Sid: sid,
    });
  }

  fetchRecording(trunkSid: string): Promise<Recording> {
    return this.request<Recording>("GET", "/v1/Trunks/{TrunkSid}/Recording", { TrunkSid: trunkSid });
  }

  updateRecording(trunkSid: string, form?: RecordingForm): Promise<Recording> {
    return this.request<Recording>("POST", "/v1/Trunks/{TrunkSid}/Recording", { TrunkSid: trunkSid }, { form });
  }
}

export function createClient(config: ClientConfig = {}): TwilioTrunkingClient {
  return new TwilioTrunkingClient(config);
}
