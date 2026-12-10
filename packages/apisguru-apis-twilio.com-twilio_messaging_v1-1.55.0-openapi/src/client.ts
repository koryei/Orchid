/**
 * Zero-dependency TypeScript SDK for the Twilio Messaging REST API.
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `AbortController`), so the same code runs in browsers, Bun, Deno
 * and Node 18+ without polyfills.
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
  readonly first_page_url?: string;
  readonly key?: string;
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

export interface ChannelSenderListResponse {
  readonly meta?: PageMeta;
  readonly senders?: readonly Resource[];
}

export interface UsAppToPersonListResponse {
  readonly meta?: PageMeta;
  readonly compliance?: readonly Resource[];
}

export interface AlphaSenderListResponse {
  readonly meta?: PageMeta;
  readonly alpha_senders?: readonly Resource[];
}

export interface PhoneNumberListResponse {
  readonly meta?: PageMeta;
  readonly phone_numbers?: readonly Resource[];
}

export interface ShortCodeListResponse {
  readonly meta?: PageMeta;
  readonly short_codes?: readonly Resource[];
}

export interface TollfreeVerificationListResponse {
  readonly meta?: PageMeta;
  readonly verifications?: readonly Resource[];
}

export interface BrandRegistrationsListResponse {
  readonly meta?: PageMeta;
  readonly data?: readonly Resource[];
}

export interface BrandVettingListResponse {
  readonly meta?: PageMeta;
  readonly data?: readonly Resource[];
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

export interface RequestOptions {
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

export type CreateServiceParams = FormBody & { readonly FriendlyName: string };
export type CreateExternalCampaignParams = FormBody & {
  readonly CampaignId: string;
  readonly MessagingServiceSid: string;
};
export type CreateAlphaSenderParams = FormBody & { readonly AlphaSender: string };
export type CreatePhoneNumberParams = FormBody & { readonly PhoneNumberSid: string };
export type CreateShortCodeParams = FormBody & { readonly ShortCodeSid: string };
export type CreateBrandVettingParams = FormBody & { readonly VettingProvider: string };
export type CreateBrandRegistrationsParams = FormBody & {
  readonly CustomerProfileBundleSid: string;
  readonly A2PProfileBundleSid: string;
};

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

const DEFAULT_BASE_URL = "https://messaging.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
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

function encodeForm(body: FormBody): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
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

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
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
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Every `(METHOD, path)` pair defined by the Twilio Messaging OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/Deactivations", operationId: "FetchDeactivation" },
  { method: "DELETE", path: "/v1/LinkShortening/Domains/{DomainSid}/Certificate", operationId: "DeleteDomainCertV4" },
  { method: "GET", path: "/v1/LinkShortening/Domains/{DomainSid}/Certificate", operationId: "FetchDomainCertV4" },
  { method: "POST", path: "/v1/LinkShortening/Domains/{DomainSid}/Certificate", operationId: "UpdateDomainCertV4" },
  { method: "GET", path: "/v1/LinkShortening/Domains/{DomainSid}/Config", operationId: "FetchDomainConfig" },
  { method: "POST", path: "/v1/LinkShortening/Domains/{DomainSid}/Config", operationId: "UpdateDomainConfig" },
  {
    method: "DELETE",
    path: "/v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid}",
    operationId: "DeleteLinkshorteningMessagingService",
  },
  {
    method: "POST",
    path: "/v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid}",
    operationId: "CreateLinkshorteningMessagingService",
  },
  {
    method: "GET",
    path: "/v1/LinkShortening/MessagingService/{MessagingServiceSid}/DomainConfig",
    operationId: "FetchDomainConfigMessagingService",
  },
  {
    method: "GET",
    path: "/v1/LinkShortening/MessagingServices/{MessagingServiceSid}/Domain",
    operationId: "FetchLinkshorteningMessagingServiceDomainAssociation",
  },
  { method: "GET", path: "/v1/Services", operationId: "ListService" },
  { method: "POST", path: "/v1/Services", operationId: "CreateService" },
  { method: "POST", path: "/v1/Services/PreregisteredUsa2p", operationId: "CreateExternalCampaign" },
  { method: "GET", path: "/v1/Services/Usecases", operationId: "FetchUsecase" },
  { method: "GET", path: "/v1/Services/{MessagingServiceSid}/ChannelSenders", operationId: "ListChannelSender" },
  {
    method: "GET",
    path: "/v1/Services/{MessagingServiceSid}/ChannelSenders/{Sid}",
    operationId: "FetchChannelSender",
  },
  { method: "GET", path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p", operationId: "ListUsAppToPerson" },
  { method: "POST", path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p", operationId: "CreateUsAppToPerson" },
  {
    method: "GET",
    path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/Usecases",
    operationId: "FetchUsAppToPersonUsecase",
  },
  {
    method: "DELETE",
    path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}",
    operationId: "DeleteUsAppToPerson",
  },
  {
    method: "GET",
    path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}",
    operationId: "FetchUsAppToPerson",
  },
  {
    method: "POST",
    path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}",
    operationId: "UpdateUsAppToPerson",
  },
  { method: "GET", path: "/v1/Services/{ServiceSid}/AlphaSenders", operationId: "ListAlphaSender" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/AlphaSenders", operationId: "CreateAlphaSender" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/AlphaSenders/{Sid}", operationId: "DeleteAlphaSender" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/AlphaSenders/{Sid}", operationId: "FetchAlphaSender" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/PhoneNumbers", operationId: "ListPhoneNumber" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/PhoneNumbers", operationId: "CreatePhoneNumber" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}", operationId: "DeletePhoneNumber" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}", operationId: "FetchPhoneNumber" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/ShortCodes", operationId: "ListShortCode" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/ShortCodes", operationId: "CreateShortCode" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/ShortCodes/{Sid}", operationId: "DeleteShortCode" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/ShortCodes/{Sid}", operationId: "FetchShortCode" },
  { method: "DELETE", path: "/v1/Services/{Sid}", operationId: "DeleteService" },
  { method: "GET", path: "/v1/Services/{Sid}", operationId: "FetchService" },
  { method: "POST", path: "/v1/Services/{Sid}", operationId: "UpdateService" },
  { method: "GET", path: "/v1/Tollfree/Verifications", operationId: "ListTollfreeVerification" },
  { method: "POST", path: "/v1/Tollfree/Verifications", operationId: "CreateTollfreeVerification" },
  { method: "DELETE", path: "/v1/Tollfree/Verifications/{Sid}", operationId: "DeleteTollfreeVerification" },
  { method: "GET", path: "/v1/Tollfree/Verifications/{Sid}", operationId: "FetchTollfreeVerification" },
  { method: "POST", path: "/v1/Tollfree/Verifications/{Sid}", operationId: "UpdateTollfreeVerification" },
  { method: "GET", path: "/v1/a2p/BrandRegistrations", operationId: "ListBrandRegistrations" },
  { method: "POST", path: "/v1/a2p/BrandRegistrations", operationId: "CreateBrandRegistrations" },
  {
    method: "POST",
    path: "/v1/a2p/BrandRegistrations/{BrandRegistrationSid}/SmsOtp",
    operationId: "CreateBrandRegistrationOtp",
  },
  { method: "GET", path: "/v1/a2p/BrandRegistrations/{BrandSid}/Vettings", operationId: "ListBrandVetting" },
  { method: "POST", path: "/v1/a2p/BrandRegistrations/{BrandSid}/Vettings", operationId: "CreateBrandVetting" },
  {
    method: "GET",
    path: "/v1/a2p/BrandRegistrations/{BrandSid}/Vettings/{BrandVettingSid}",
    operationId: "FetchBrandVetting",
  },
  { method: "GET", path: "/v1/a2p/BrandRegistrations/{Sid}", operationId: "FetchBrandRegistrations" },
  { method: "POST", path: "/v1/a2p/BrandRegistrations/{Sid}", operationId: "UpdateBrandRegistrations" },
];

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
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.accountSid && config.authToken) {
      headers.Authorization = `Basic ${encodeBase64(`${config.accountSid}:${config.authToken}`)}`;
    }
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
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
      if (options?.form !== undefined) {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        body = encodeForm(options.form);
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
        const payload = parseBody(text);
        if (response.ok) return payload;
        if (response.status >= 300 && response.status < 400 && payload !== undefined) return payload;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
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

  private async call<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    return (await this.send(method, pathTemplate, pathParams, options)) as T;
  }

  /** `GET /v1/Deactivations` */
  fetchDeactivation(params?: { readonly date?: string }): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/Deactivations", undefined, { query: { Date: params?.date } });
  }

  /** `DELETE /v1/LinkShortening/Domains/{DomainSid}/Certificate` */
  deleteDomainCertV4(domainSid: string): Promise<void> {
    return this.call<void>("DELETE", "/v1/LinkShortening/Domains/{DomainSid}/Certificate", {
      DomainSid: domainSid,
    });
  }

  /** `GET /v1/LinkShortening/Domains/{DomainSid}/Certificate` */
  fetchDomainCertV4(domainSid: string): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/LinkShortening/Domains/{DomainSid}/Certificate", {
      DomainSid: domainSid,
    });
  }

  /** `POST /v1/LinkShortening/Domains/{DomainSid}/Certificate` */
  updateDomainCertV4(domainSid: string, body: FormBody & { readonly TlsCert: string }): Promise<Resource> {
    return this.call<Resource>(
      "POST",
      "/v1/LinkShortening/Domains/{DomainSid}/Certificate",
      { DomainSid: domainSid },
      { form: body }
    );
  }

  /** `GET /v1/LinkShortening/Domains/{DomainSid}/Config` */
  fetchDomainConfig(domainSid: string): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/LinkShortening/Domains/{DomainSid}/Config", { DomainSid: domainSid });
  }

  /** `POST /v1/LinkShortening/Domains/{DomainSid}/Config` */
  updateDomainConfig(domainSid: string, body?: FormBody): Promise<Resource> {
    return this.call<Resource>("POST", "/v1/LinkShortening/Domains/{DomainSid}/Config", { DomainSid: domainSid }, {
      form: body,
    });
  }

  /** `DELETE /v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid}` */
  deleteLinkshorteningMessagingService(domainSid: string, messagingServiceSid: string): Promise<void> {
    return this.call<void>(
      "DELETE",
      "/v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid}",
      { DomainSid: domainSid, MessagingServiceSid: messagingServiceSid }
    );
  }

  /** `POST /v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid}` */
  createLinkshorteningMessagingService(domainSid: string, messagingServiceSid: string): Promise<Resource> {
    return this.call<Resource>(
      "POST",
      "/v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid}",
      { DomainSid: domainSid, MessagingServiceSid: messagingServiceSid }
    );
  }

  /** `GET /v1/LinkShortening/MessagingService/{MessagingServiceSid}/DomainConfig` */
  fetchDomainConfigMessagingService(messagingServiceSid: string): Promise<Resource> {
    return this.call<Resource>(
      "GET",
      "/v1/LinkShortening/MessagingService/{MessagingServiceSid}/DomainConfig",
      { MessagingServiceSid: messagingServiceSid }
    );
  }

  /** `GET /v1/LinkShortening/MessagingServices/{MessagingServiceSid}/Domain` */
  fetchLinkshorteningMessagingServiceDomainAssociation(messagingServiceSid: string): Promise<Resource> {
    return this.call<Resource>(
      "GET",
      "/v1/LinkShortening/MessagingServices/{MessagingServiceSid}/Domain",
      { MessagingServiceSid: messagingServiceSid }
    );
  }

  /** `GET /v1/Services` */
  listService(params?: PageParams): Promise<ServiceListResponse> {
    return this.call<ServiceListResponse>("GET", "/v1/Services", undefined, { query: pageQuery(params) });
  }

  /** `POST /v1/Services` */
  createService(body: CreateServiceParams): Promise<MessagingService> {
    return this.call<MessagingService>("POST", "/v1/Services", undefined, { form: body });
  }

  /** `POST /v1/Services/PreregisteredUsa2p` */
  createExternalCampaign(body: CreateExternalCampaignParams): Promise<Resource> {
    return this.call<Resource>("POST", "/v1/Services/PreregisteredUsa2p", undefined, { form: body });
  }

  /** `GET /v1/Services/Usecases` */
  fetchUsecase(): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/Services/Usecases");
  }

  /** `GET /v1/Services/{MessagingServiceSid}/ChannelSenders` */
  listChannelSender(messagingServiceSid: string, params?: PageParams): Promise<ChannelSenderListResponse> {
    return this.call<ChannelSenderListResponse>(
      "GET",
      "/v1/Services/{MessagingServiceSid}/ChannelSenders",
      { MessagingServiceSid: messagingServiceSid },
      { query: pageQuery(params) }
    );
  }

  /** `GET /v1/Services/{MessagingServiceSid}/ChannelSenders/{Sid}` */
  fetchChannelSender(messagingServiceSid: string, sid: string): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/Services/{MessagingServiceSid}/ChannelSenders/{Sid}", {
      MessagingServiceSid: messagingServiceSid,
      Sid: sid,
    });
  }

  /** `GET /v1/Services/{MessagingServiceSid}/Compliance/Usa2p` */
  listUsAppToPerson(messagingServiceSid: string, params?: PageParams): Promise<UsAppToPersonListResponse> {
    return this.call<UsAppToPersonListResponse>(
      "GET",
      "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p",
      { MessagingServiceSid: messagingServiceSid },
      { query: pageQuery(params) }
    );
  }

  /** `POST /v1/Services/{MessagingServiceSid}/Compliance/Usa2p` */
  createUsAppToPerson(messagingServiceSid: string, body: FormBody): Promise<Resource> {
    return this.call<Resource>(
      "POST",
      "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p",
      { MessagingServiceSid: messagingServiceSid },
      { form: body }
    );
  }

  /** `GET /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/Usecases` */
  fetchUsAppToPersonUsecase(messagingServiceSid: string, brandRegistrationSid?: string): Promise<Resource> {
    return this.call<Resource>(
      "GET",
      "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/Usecases",
      { MessagingServiceSid: messagingServiceSid },
      { query: { BrandRegistrationSid: brandRegistrationSid } }
    );
  }

  /** `DELETE /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}` */
  deleteUsAppToPerson(messagingServiceSid: string, sid: string): Promise<void> {
    return this.call<void>("DELETE", "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}", {
      MessagingServiceSid: messagingServiceSid,
      Sid: sid,
    });
  }

  /** `GET /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}` */
  fetchUsAppToPerson(messagingServiceSid: string, sid: string): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}", {
      MessagingServiceSid: messagingServiceSid,
      Sid: sid,
    });
  }

  /** `POST /v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}` */
  updateUsAppToPerson(messagingServiceSid: string, sid: string, body: FormBody): Promise<Resource> {
    return this.call<Resource>(
      "POST",
      "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}",
      { MessagingServiceSid: messagingServiceSid, Sid: sid },
      { form: body }
    );
  }

  /** `GET /v1/Services/{ServiceSid}/AlphaSenders` */
  listAlphaSender(serviceSid: string, params?: PageParams): Promise<AlphaSenderListResponse> {
    return this.call<AlphaSenderListResponse>(
      "GET",
      "/v1/Services/{ServiceSid}/AlphaSenders",
      { ServiceSid: serviceSid },
      { query: pageQuery(params) }
    );
  }

  /** `POST /v1/Services/{ServiceSid}/AlphaSenders` */
  createAlphaSender(serviceSid: string, body: CreateAlphaSenderParams): Promise<Resource> {
    return this.call<Resource>("POST", "/v1/Services/{ServiceSid}/AlphaSenders", { ServiceSid: serviceSid }, {
      form: body,
    });
  }

  /** `DELETE /v1/Services/{ServiceSid}/AlphaSenders/{Sid}` */
  deleteAlphaSender(serviceSid: string, sid: string): Promise<void> {
    return this.call<void>("DELETE", "/v1/Services/{ServiceSid}/AlphaSenders/{Sid}", {
      ServiceSid: serviceSid,
      Sid: sid,
    });
  }

  /** `GET /v1/Services/{ServiceSid}/AlphaSenders/{Sid}` */
  fetchAlphaSender(serviceSid: string, sid: string): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/Services/{ServiceSid}/AlphaSenders/{Sid}", {
      ServiceSid: serviceSid,
      Sid: sid,
    });
  }

  /** `GET /v1/Services/{ServiceSid}/PhoneNumbers` */
  listPhoneNumber(serviceSid: string, params?: PageParams): Promise<PhoneNumberListResponse> {
    return this.call<PhoneNumberListResponse>(
      "GET",
      "/v1/Services/{ServiceSid}/PhoneNumbers",
      { ServiceSid: serviceSid },
      { query: pageQuery(params) }
    );
  }

  /** `POST /v1/Services/{ServiceSid}/PhoneNumbers` */
  createPhoneNumber(serviceSid: string, body: CreatePhoneNumberParams): Promise<Resource> {
    return this.call<Resource>("POST", "/v1/Services/{ServiceSid}/PhoneNumbers", { ServiceSid: serviceSid }, {
      form: body,
    });
  }

  /** `DELETE /v1/Services/{ServiceSid}/PhoneNumbers/{Sid}` */
  deletePhoneNumber(serviceSid: string, sid: string): Promise<void> {
    return this.call<void>("DELETE", "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}", {
      ServiceSid: serviceSid,
      Sid: sid,
    });
  }

  /** `GET /v1/Services/{ServiceSid}/PhoneNumbers/{Sid}` */
  fetchPhoneNumber(serviceSid: string, sid: string): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}", {
      ServiceSid: serviceSid,
      Sid: sid,
    });
  }

  /** `GET /v1/Services/{ServiceSid}/ShortCodes` */
  listShortCode(serviceSid: string, params?: PageParams): Promise<ShortCodeListResponse> {
    return this.call<ShortCodeListResponse>(
      "GET",
      "/v1/Services/{ServiceSid}/ShortCodes",
      { ServiceSid: serviceSid },
      { query: pageQuery(params) }
    );
  }

  /** `POST /v1/Services/{ServiceSid}/ShortCodes` */
  createShortCode(serviceSid: string, body: CreateShortCodeParams): Promise<Resource> {
    return this.call<Resource>("POST", "/v1/Services/{ServiceSid}/ShortCodes", { ServiceSid: serviceSid }, {
      form: body,
    });
  }

  /** `DELETE /v1/Services/{ServiceSid}/ShortCodes/{Sid}` */
  deleteShortCode(serviceSid: string, sid: string): Promise<void> {
    return this.call<void>("DELETE", "/v1/Services/{ServiceSid}/ShortCodes/{Sid}", {
      ServiceSid: serviceSid,
      Sid: sid,
    });
  }

  /** `GET /v1/Services/{ServiceSid}/ShortCodes/{Sid}` */
  fetchShortCode(serviceSid: string, sid: string): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/Services/{ServiceSid}/ShortCodes/{Sid}", {
      ServiceSid: serviceSid,
      Sid: sid,
    });
  }

  /** `DELETE /v1/Services/{Sid}` */
  deleteService(sid: string): Promise<void> {
    return this.call<void>("DELETE", "/v1/Services/{Sid}", { Sid: sid });
  }

  /** `GET /v1/Services/{Sid}` */
  fetchService(sid: string): Promise<MessagingService> {
    return this.call<MessagingService>("GET", "/v1/Services/{Sid}", { Sid: sid });
  }

  /** `POST /v1/Services/{Sid}` */
  updateService(sid: string, body?: FormBody): Promise<MessagingService> {
    return this.call<MessagingService>("POST", "/v1/Services/{Sid}", { Sid: sid }, { form: body });
  }

  /** `GET /v1/Tollfree/Verifications` */
  listTollfreeVerification(params?: {
    readonly tollfreePhoneNumberSid?: string;
    readonly status?: string;
    readonly pageSize?: number;
    readonly page?: number;
    readonly pageToken?: string;
  }): Promise<TollfreeVerificationListResponse> {
    return this.call<TollfreeVerificationListResponse>("GET", "/v1/Tollfree/Verifications", undefined, {
      query: {
        TollfreePhoneNumberSid: params?.tollfreePhoneNumberSid,
        Status: params?.status,
        ...pageQuery(params),
      },
    });
  }

  /** `POST /v1/Tollfree/Verifications` */
  createTollfreeVerification(body: FormBody): Promise<Resource> {
    return this.call<Resource>("POST", "/v1/Tollfree/Verifications", undefined, { form: body });
  }

  /** `DELETE /v1/Tollfree/Verifications/{Sid}` */
  deleteTollfreeVerification(sid: string): Promise<void> {
    return this.call<void>("DELETE", "/v1/Tollfree/Verifications/{Sid}", { Sid: sid });
  }

  /** `GET /v1/Tollfree/Verifications/{Sid}` */
  fetchTollfreeVerification(sid: string): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/Tollfree/Verifications/{Sid}", { Sid: sid });
  }

  /** `POST /v1/Tollfree/Verifications/{Sid}` */
  updateTollfreeVerification(sid: string, body?: FormBody): Promise<Resource> {
    return this.call<Resource>("POST", "/v1/Tollfree/Verifications/{Sid}", { Sid: sid }, { form: body });
  }

  /** `GET /v1/a2p/BrandRegistrations` */
  listBrandRegistrations(params?: PageParams): Promise<BrandRegistrationsListResponse> {
    return this.call<BrandRegistrationsListResponse>("GET", "/v1/a2p/BrandRegistrations", undefined, {
      query: pageQuery(params),
    });
  }

  /** `POST /v1/a2p/BrandRegistrations` */
  createBrandRegistrations(body: CreateBrandRegistrationsParams): Promise<Resource> {
    return this.call<Resource>("POST", "/v1/a2p/BrandRegistrations", undefined, { form: body });
  }

  /** `POST /v1/a2p/BrandRegistrations/{BrandRegistrationSid}/SmsOtp` */
  createBrandRegistrationOtp(brandRegistrationSid: string): Promise<Resource> {
    return this.call<Resource>("POST", "/v1/a2p/BrandRegistrations/{BrandRegistrationSid}/SmsOtp", {
      BrandRegistrationSid: brandRegistrationSid,
    });
  }

  /** `GET /v1/a2p/BrandRegistrations/{BrandSid}/Vettings` */
  listBrandVetting(
    brandSid: string,
    params?: {
      readonly vettingProvider?: string;
      readonly pageSize?: number;
      readonly page?: number;
      readonly pageToken?: string;
    }
  ): Promise<BrandVettingListResponse> {
    return this.call<BrandVettingListResponse>(
      "GET",
      "/v1/a2p/BrandRegistrations/{BrandSid}/Vettings",
      { BrandSid: brandSid },
      { query: { VettingProvider: params?.vettingProvider, ...pageQuery(params) } }
    );
  }

  /** `POST /v1/a2p/BrandRegistrations/{BrandSid}/Vettings` */
  createBrandVetting(brandSid: string, body: CreateBrandVettingParams): Promise<Resource> {
    return this.call<Resource>("POST", "/v1/a2p/BrandRegistrations/{BrandSid}/Vettings", { BrandSid: brandSid }, {
      form: body,
    });
  }

  /** `GET /v1/a2p/BrandRegistrations/{BrandSid}/Vettings/{BrandVettingSid}` */
  fetchBrandVetting(brandSid: string, brandVettingSid: string): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/a2p/BrandRegistrations/{BrandSid}/Vettings/{BrandVettingSid}", {
      BrandSid: brandSid,
      BrandVettingSid: brandVettingSid,
    });
  }

  /** `GET /v1/a2p/BrandRegistrations/{Sid}` */
  fetchBrandRegistrations(sid: string): Promise<Resource> {
    return this.call<Resource>("GET", "/v1/a2p/BrandRegistrations/{Sid}", { Sid: sid });
  }

  /** `POST /v1/a2p/BrandRegistrations/{Sid}` */
  updateBrandRegistrations(sid: string): Promise<Resource> {
    return this.call<Resource>("POST", "/v1/a2p/BrandRegistrations/{Sid}", { Sid: sid });
  }
}

export function createClient(config: ClientConfig = {}): TwilioMessagingClient {
  return new TwilioMessagingClient(config);
}
