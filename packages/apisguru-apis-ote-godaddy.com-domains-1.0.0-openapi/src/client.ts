/**
 * Zero-dependency TypeScript SDK for the GoDaddy Domains API (OTE).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryScalar = string | number | boolean;
export type QueryValue = QueryScalar | readonly QueryScalar[] | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };
export type PathParams = { readonly [key: string]: string };
export type HeaderMap = { readonly [key: string]: string };

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly headers?: HeaderMap;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly apiSecret?: string;
  readonly accessToken?: string;
  readonly shopperId?: string;
  readonly fetch?: FetchLike;
  readonly headers?: HeaderMap;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
    readonly retryAfterSec?: number
  ) {
    super(`HTTP ${status}`);
    this.name = "ApiError";
  }
}

const DEFAULT_BASE_URL = "https://api.ote-godaddy.com";
const RETRYABLE = [429, 502, 503, 504];
const UNSAFE = /[\r\n\0]/;

function safeHeader(name: string, value: string): string {
  if (UNSAFE.test(value)) throw new Error(`Unsafe header ${name}`);
  return value;
}

function segment(name: string, value: string): string {
  if (value.length === 0) throw new Error(`Empty path parameter ${name}`);
  if (value.includes("..") || /[\\/]/.test(value) || UNSAFE.test(value)) {
    throw new Error(`Unsafe path parameter ${name}`);
  }
  return encodeURIComponent(value);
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

export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: PathParams, query?: QueryParams): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter ${key}`);
    return segment(key, value);
  });
  const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        const joined = (value as readonly QueryScalar[]).map(String).join(",");
        if (joined.length > 0) url.searchParams.set(key, joined);
      } else {
        url.searchParams.set(key, String(value as QueryScalar));
      }
    }
  }
  return url;
}

const ROUTES = `GET /v1/domains list
GET /v1/domains/agreements getAgreement
GET /v1/domains/available available
POST /v1/domains/available availableBulk
POST /v1/domains/contacts/validate ContactsValidate
POST /v1/domains/purchase purchase
GET /v1/domains/purchase/schema/{tld} schema
POST /v1/domains/purchase/validate validate
GET /v1/domains/suggest suggest
GET /v1/domains/tlds tlds
DELETE /v1/domains/{domain} cancel
GET /v1/domains/{domain} get
PATCH /v1/domains/{domain} update
PATCH /v1/domains/{domain}/contacts updateContacts
DELETE /v1/domains/{domain}/privacy cancelPrivacy
POST /v1/domains/{domain}/privacy/purchase purchasePrivacy
PATCH /v1/domains/{domain}/records recordAdd
PUT /v1/domains/{domain}/records recordReplace
PUT /v1/domains/{domain}/records/{type} recordReplaceType
DELETE /v1/domains/{domain}/records/{type}/{name} recordDeleteTypeName
GET /v1/domains/{domain}/records/{type}/{name} recordGet
PUT /v1/domains/{domain}/records/{type}/{name} recordReplaceTypeName
POST /v1/domains/{domain}/renew renew
POST /v1/domains/{domain}/transfer transferIn
POST /v1/domains/{domain}/verifyRegistrantEmail verifyEmail
DELETE /v2/customers/{customerId}/domains/forwards/{fqdn} domainsForwardsDelete
GET /v2/customers/{customerId}/domains/forwards/{fqdn} domainsForwardsGet
POST /v2/customers/{customerId}/domains/forwards/{fqdn} domainsForwardsPost
PUT /v2/customers/{customerId}/domains/forwards/{fqdn} domainsForwardsPut
GET /v2/customers/{customerId}/domains/notifications getNextNotification
GET /v2/customers/{customerId}/domains/notifications/optIn getOptedInNotificationTypes
PUT /v2/customers/{customerId}/domains/notifications/optIn optInNotifications
GET /v2/customers/{customerId}/domains/notifications/schemas/{type} getNotificationSchema
POST /v2/customers/{customerId}/domains/notifications/{notificationId}/acknowledge acknowledgeNotification
POST /v2/customers/{customerId}/domains/register register
GET /v2/customers/{customerId}/domains/register/schema/{tld} registerSchema
POST /v2/customers/{customerId}/domains/register/validate registerValidate
GET /v2/customers/{customerId}/domains/{domain} getV2
GET /v2/customers/{customerId}/domains/{domain}/actions listActions
DELETE /v2/customers/{customerId}/domains/{domain}/actions/{type} cancelAction
GET /v2/customers/{customerId}/domains/{domain}/actions/{type} getAction
POST /v2/customers/{customerId}/domains/{domain}/redeem redeem
POST /v2/customers/{customerId}/domains/{domain}/renew renewV2
POST /v2/customers/{customerId}/domains/{domain}/transfer transferInV2
POST /v2/customers/{customerId}/domains/{domain}/transferInAccept transferInAccept
POST /v2/customers/{customerId}/domains/{domain}/transferInCancel transferInCancel
POST /v2/customers/{customerId}/domains/{domain}/transferInRestart transferInRestart
POST /v2/customers/{customerId}/domains/{domain}/transferInRetry transferInRetry
POST /v2/customers/{customerId}/domains/{domain}/transferOut transferOut
POST /v2/customers/{customerId}/domains/{domain}/transferOutAccept transferOutAccept
POST /v2/customers/{customerId}/domains/{domain}/transferOutReject transferOutReject
GET /v2/domains/maintenances listMaintenances
GET /v2/domains/maintenances/{maintenanceId} getMaintenance`;

export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.split("\n").map((line) => {
  const [method, path, operationId] = line.split(" ") as [HttpMethod, string, string];
  return { method, path, operationId };
});

export class GoDaddyDomainsClient {
  readonly baseUrl: string;
  private readonly f: FetchLike;
  private readonly h: HeaderMap;
  private readonly t: number;
  private readonly r: number;
  private readonly d: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.f = config.fetch ?? ((input, init) => fetch(input, init));
    this.t = config.timeoutMs ?? 15_000;
    this.r = config.maxRetries ?? 2;
    this.d = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) headers[key] = safeHeader(key, value);
    if (config.accessToken) {
      headers.Authorization = `Bearer ${safeHeader("Authorization", config.accessToken)}`;
    } else if (config.apiKey && config.apiSecret) {
      headers.Authorization = `sso-key ${safeHeader("apiKey", config.apiKey)}:${safeHeader("apiSecret", config.apiSecret)}`;
    }
    if (config.shopperId) headers["X-Shopper-Id"] = safeHeader("X-Shopper-Id", config.shopperId);
    this.h = headers;
  }

  async send(method: HttpMethod, pathTemplate: string, pathParams?: PathParams, options?: RequestOptions): Promise<unknown> {
    const url = `${buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query)}`;
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.h);
      for (const [key, value] of Object.entries(options?.headers ?? {})) headers.set(key, safeHeader(key, value));
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.t);
      const outer = options?.signal;
      if (outer) outer.aborted ? controller.abort() : outer.addEventListener("abort", () => controller.abort(), { once: true });
      try {
        const response = await this.f(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok || response.status === 203) return parseBody(text);
        const retryAfter = Number(response.headers.get("retry-after") ?? "0");
        if (RETRYABLE.includes(response.status) && attempt < this.r) {
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.d * 2 ** attempt);
          attempt += 1;
          continue;
        }
        throw new ApiError(response.status, parseBody(text), retryAfter || undefined);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.r) throw error;
        await sleep(this.d * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private req<T>(
    method: HttpMethod,
    path: string,
    pathParams?: PathParams,
    query?: QueryParams,
    body?: unknown,
    shopperId?: string
  ): Promise<T> {
    return this.send(method, path, pathParams, {
      query,
      body,
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
    }) as Promise<T>;
  }

  private rid<T>(
    method: HttpMethod,
    path: string,
    pathParams: PathParams,
    requestId?: string,
    query?: QueryParams,
    body?: unknown
  ): Promise<T> {
    return this.send(method, path, pathParams, {
      query,
      body,
      headers: requestId ? { "X-Request-Id": requestId } : undefined,
    }) as Promise<T>;
  }

  listDomains(params?: {
    readonly statuses?: readonly string[];
    readonly statusGroups?: readonly string[];
    readonly limit?: number;
    readonly marker?: string;
    readonly includes?: readonly string[];
    readonly modifiedDate?: string;
  }): Promise<DomainSummary[]> {
    return this.req<DomainSummary[]>("GET", "/v1/domains", undefined, params as QueryParams);
  }

  getAgreements(params: {
    readonly tlds: readonly string[];
    readonly privacy: boolean;
    readonly forTransfer?: boolean;
    readonly marketId?: string;
  }): Promise<LegalAgreement[]> {
    return this.send("GET", "/v1/domains/agreements", undefined, {
      query: { tlds: params.tlds, privacy: params.privacy, forTransfer: params.forTransfer },
      headers: params.marketId ? { "X-Market-Id": params.marketId } : undefined,
    }) as Promise<LegalAgreement[]>;
  }

  checkAvailability(params: {
    readonly domain: string;
    readonly checkType?: string;
    readonly forTransfer?: boolean;
  }): Promise<DomainAvailableResponse> {
    return this.req<DomainAvailableResponse>("GET", "/v1/domains/available", undefined, params);
  }

  checkAvailabilityBulk(domains: readonly string[], checkType?: string): Promise<DomainAvailableBulk> {
    return this.req<DomainAvailableBulk>("POST", "/v1/domains/available", undefined, { checkType }, domains);
  }

  validateContacts(
    payload: unknown,
    params?: { readonly marketId?: string; readonly privateLabelId?: number }
  ): Promise<unknown> {
    return this.send("POST", "/v1/domains/contacts/validate", undefined, {
      query: { marketId: params?.marketId },
      headers: params?.privateLabelId === undefined ? undefined : { "X-Private-Label-Id": String(params.privateLabelId) },
      body: payload,
    });
  }

  purchaseDomain(payload: unknown, shopperId?: string): Promise<DomainPurchaseResponse> {
    return this.req<DomainPurchaseResponse>("POST", "/v1/domains/purchase", undefined, undefined, payload, shopperId);
  }

  getPurchaseSchema(tld: string): Promise<JsonSchema> {
    return this.req<JsonSchema>("GET", "/v1/domains/purchase/schema/{tld}", { tld });
  }

  validatePurchase(payload: unknown): Promise<unknown> {
    return this.req<unknown>("POST", "/v1/domains/purchase/validate", undefined, undefined, payload);
  }

  suggestDomains(params?: {
    readonly query?: string;
    readonly country?: string;
    readonly city?: string;
    readonly sources?: readonly string[];
    readonly tlds?: readonly string[];
    readonly lengthMax?: number;
    readonly lengthMin?: number;
    readonly limit?: number;
    readonly waitMs?: number;
    readonly shopperId?: string;
  }): Promise<DomainSuggestion[]> {
    const shopper = params?.shopperId;
    return this.req<DomainSuggestion[]>(
      "GET",
      "/v1/domains/suggest",
      undefined,
      params as QueryParams,
      undefined,
      shopper
    );
  }

  listTlds(): Promise<TldSummary[]> {
    return this.req<TldSummary[]>("GET", "/v1/domains/tlds");
  }

  cancelDomain(domain: string): Promise<void> {
    return this.req<void>("DELETE", "/v1/domains/{domain}", { domain });
  }

  getDomain(domain: string, shopperId?: string): Promise<DomainDetail> {
    return this.req<DomainDetail>("GET", "/v1/domains/{domain}", { domain }, undefined, undefined, shopperId);
  }

  updateDomain(domain: string, payload: DomainUpdate, shopperId?: string): Promise<void> {
    return this.req<void>("PATCH", "/v1/domains/{domain}", { domain }, undefined, payload, shopperId);
  }

  updateContacts(domain: string, payload: DomainContacts, shopperId?: string): Promise<void> {
    return this.req<void>("PATCH", "/v1/domains/{domain}/contacts", { domain }, undefined, payload, shopperId);
  }

  cancelPrivacy(domain: string, shopperId?: string): Promise<void> {
    return this.req<void>("DELETE", "/v1/domains/{domain}/privacy", { domain }, undefined, undefined, shopperId);
  }

  purchasePrivacy(domain: string, payload: unknown, shopperId?: string): Promise<DomainPurchaseResponse> {
    return this.req<DomainPurchaseResponse>(
      "POST",
      "/v1/domains/{domain}/privacy/purchase",
      { domain },
      undefined,
      payload,
      shopperId
    );
  }

  addRecords(domain: string, records: readonly DNSRecord[], shopperId?: string): Promise<void> {
    return this.req<void>("PATCH", "/v1/domains/{domain}/records", { domain }, undefined, records, shopperId);
  }

  replaceRecords(domain: string, records: readonly DNSRecord[], shopperId?: string): Promise<void> {
    return this.req<void>("PUT", "/v1/domains/{domain}/records", { domain }, undefined, records, shopperId);
  }

  replaceRecordsByType(
    domain: string,
    type: string,
    records: readonly DNSRecordCreate[],
    shopperId?: string
  ): Promise<void> {
    return this.req<void>("PUT", "/v1/domains/{domain}/records/{type}", { domain, type }, undefined, records, shopperId);
  }

  deleteRecordsByTypeName(domain: string, type: string, name: string, shopperId?: string): Promise<void> {
    return this.req<void>(
      "DELETE",
      "/v1/domains/{domain}/records/{type}/{name}",
      { domain, type, name },
      undefined,
      undefined,
      shopperId
    );
  }

  getRecordsByTypeName(
    domain: string,
    type: string,
    name: string,
    params?: { readonly offset?: number; readonly limit?: number; readonly shopperId?: string }
  ): Promise<DNSRecord[]> {
    return this.req<DNSRecord[]>(
      "GET",
      "/v1/domains/{domain}/records/{type}/{name}",
      { domain, type, name },
      { offset: params?.offset, limit: params?.limit },
      undefined,
      params?.shopperId
    );
  }

  replaceRecordsByTypeName(
    domain: string,
    type: string,
    name: string,
    records: readonly DNSRecordCreate[],
    shopperId?: string
  ): Promise<void> {
    return this.req<void>(
      "PUT",
      "/v1/domains/{domain}/records/{type}/{name}",
      { domain, type, name },
      undefined,
      records,
      shopperId
    );
  }

  renewDomain(domain: string, payload?: unknown, shopperId?: string): Promise<DomainPurchaseResponse> {
    return this.req<DomainPurchaseResponse>("POST", "/v1/domains/{domain}/renew", { domain }, undefined, payload, shopperId);
  }

  transferIn(domain: string, payload: unknown, shopperId?: string): Promise<DomainPurchaseResponse> {
    return this.req<DomainPurchaseResponse>(
      "POST",
      "/v1/domains/{domain}/transfer",
      { domain },
      undefined,
      payload,
      shopperId
    );
  }

  verifyRegistrantEmail(domain: string, shopperId?: string): Promise<void> {
    return this.req<void>("POST", "/v1/domains/{domain}/verifyRegistrantEmail", { domain }, undefined, undefined, shopperId);
  }

  deleteForwarding(customerId: string, fqdn: string): Promise<void> {
    return this.req<void>("DELETE", "/v2/customers/{customerId}/domains/forwards/{fqdn}", { customerId, fqdn });
  }

  getForwarding(customerId: string, fqdn: string, includeSubs?: boolean): Promise<DomainForwarding[]> {
    return this.req<DomainForwarding[]>(
      "GET",
      "/v2/customers/{customerId}/domains/forwards/{fqdn}",
      { customerId, fqdn },
      { includeSubs }
    );
  }

  createForwarding(customerId: string, fqdn: string, payload: DomainForwardingCreate): Promise<void> {
    return this.req<void>(
      "POST",
      "/v2/customers/{customerId}/domains/forwards/{fqdn}",
      { customerId, fqdn },
      undefined,
      payload
    );
  }

  putForwarding(customerId: string, fqdn: string, payload: DomainForwardingCreate): Promise<void> {
    return this.req<void>(
      "PUT",
      "/v2/customers/{customerId}/domains/forwards/{fqdn}",
      { customerId, fqdn },
      undefined,
      payload
    );
  }

  getNextNotification(customerId: string, requestId?: string): Promise<DomainNotification> {
    return this.rid<DomainNotification>("GET", "/v2/customers/{customerId}/domains/notifications", { customerId }, requestId);
  }

  getOptedInNotificationTypes(customerId: string, requestId?: string): Promise<DomainNotification[]> {
    return this.rid<DomainNotification[]>(
      "GET",
      "/v2/customers/{customerId}/domains/notifications/optIn",
      { customerId },
      requestId
    );
  }

  optInNotificationTypes(customerId: string, types: readonly string[], requestId?: string): Promise<void> {
    return this.rid<void>(
      "PUT",
      "/v2/customers/{customerId}/domains/notifications/optIn",
      { customerId },
      requestId,
      { types }
    );
  }

  getNotificationSchema(customerId: string, type: string, requestId?: string): Promise<JsonSchema> {
    return this.rid<JsonSchema>(
      "GET",
      "/v2/customers/{customerId}/domains/notifications/schemas/{type}",
      { customerId, type },
      requestId
    );
  }

  acknowledgeNotification(customerId: string, notificationId: string, requestId?: string): Promise<void> {
    return this.rid<void>(
      "POST",
      "/v2/customers/{customerId}/domains/notifications/{notificationId}/acknowledge",
      { customerId, notificationId },
      requestId
    );
  }

  registerDomain(customerId: string, payload: DomainPurchaseV2, requestId?: string): Promise<void> {
    return this.rid<void>(
      "POST",
      "/v2/customers/{customerId}/domains/register",
      { customerId },
      requestId,
      undefined,
      payload
    );
  }

  getRegisterSchema(customerId: string, tld: string): Promise<JsonSchema> {
    return this.req<JsonSchema>("GET", "/v2/customers/{customerId}/domains/register/schema/{tld}", { customerId, tld });
  }

  validateRegistration(customerId: string, payload: DomainPurchaseV2): Promise<void> {
    return this.req<void>(
      "POST",
      "/v2/customers/{customerId}/domains/register/validate",
      { customerId },
      undefined,
      payload
    );
  }

  getDomainV2(customerId: string, domain: string, includes?: readonly string[]): Promise<DomainDetailV2> {
    return this.req<DomainDetailV2>(
      "GET",
      "/v2/customers/{customerId}/domains/{domain}",
      { customerId, domain },
      { includes }
    );
  }

  listActions(customerId: string, domain: string): Promise<Action[]> {
    return this.req<Action[]>("GET", "/v2/customers/{customerId}/domains/{domain}/actions", { customerId, domain });
  }

  cancelAction(customerId: string, domain: string, type: string): Promise<void> {
    return this.req<void>("DELETE", "/v2/customers/{customerId}/domains/{domain}/actions/{type}", {
      customerId,
      domain,
      type,
    });
  }

  getAction(customerId: string, domain: string, type: string): Promise<Action> {
    return this.req<Action>("GET", "/v2/customers/{customerId}/domains/{domain}/actions/{type}", {
      customerId,
      domain,
      type,
    });
  }

  redeemDomain(customerId: string, domain: string, payload?: unknown): Promise<void> {
    return this.req<void>(
      "POST",
      "/v2/customers/{customerId}/domains/{domain}/redeem",
      { customerId, domain },
      undefined,
      payload
    );
  }

  renewDomainV2(customerId: string, domain: string, payload: unknown): Promise<void> {
    return this.req<void>(
      "POST",
      "/v2/customers/{customerId}/domains/{domain}/renew",
      { customerId, domain },
      undefined,
      payload
    );
  }

  transferInV2(customerId: string, domain: string, payload: unknown): Promise<void> {
    return this.req<void>(
      "POST",
      "/v2/customers/{customerId}/domains/{domain}/transfer",
      { customerId, domain },
      undefined,
      payload
    );
  }

  acceptTransferIn(customerId: string, domain: string, payload: DomainTransferAuthCode): Promise<void> {
    return this.req<void>(
      "POST",
      "/v2/customers/{customerId}/domains/{domain}/transferInAccept",
      { customerId, domain },
      undefined,
      payload
    );
  }

  cancelTransferIn(customerId: string, domain: string): Promise<void> {
    return this.req<void>("POST", "/v2/customers/{customerId}/domains/{domain}/transferInCancel", { customerId, domain });
  }

  restartTransferIn(customerId: string, domain: string): Promise<void> {
    return this.req<void>("POST", "/v2/customers/{customerId}/domains/{domain}/transferInRestart", {
      customerId,
      domain,
    });
  }

  retryTransferIn(customerId: string, domain: string, payload: DomainTransferAuthCode): Promise<void> {
    return this.req<void>(
      "POST",
      "/v2/customers/{customerId}/domains/{domain}/transferInRetry",
      { customerId, domain },
      undefined,
      payload
    );
  }

  transferOut(customerId: string, domain: string, registrar: string): Promise<void> {
    return this.req<void>(
      "POST",
      "/v2/customers/{customerId}/domains/{domain}/transferOut",
      { customerId, domain },
      { registrar }
    );
  }

  acceptTransferOut(customerId: string, domain: string): Promise<void> {
    return this.req<void>("POST", "/v2/customers/{customerId}/domains/{domain}/transferOutAccept", {
      customerId,
      domain,
    });
  }

  rejectTransferOut(customerId: string, domain: string, reason?: string): Promise<void> {
    return this.req<void>(
      "POST",
      "/v2/customers/{customerId}/domains/{domain}/transferOutReject",
      { customerId, domain },
      { reason }
    );
  }

  listMaintenances(params?: {
    readonly status?: string;
    readonly modifiedAtAfter?: string;
    readonly startsAtAfter?: string;
    readonly limit?: number;
  }): Promise<Maintenance> {
    return this.req<Maintenance>("GET", "/v2/domains/maintenances", undefined, params);
  }

  getMaintenance(maintenanceId: string): Promise<MaintenanceDetail> {
    return this.req<MaintenanceDetail>("GET", "/v2/domains/maintenances/{maintenanceId}", { maintenanceId });
  }
}

export function createClient(config: ClientConfig = {}): GoDaddyDomainsClient {
  return new GoDaddyDomainsClient(config);
}

// ---------------------------------------------------------------------------
// Schema-derived model types (structural subsets of components.schemas).
// ---------------------------------------------------------------------------

export interface Address {
  readonly address1: string;
  readonly address2?: string;
  readonly city: string;
  readonly country: string;
  readonly postalCode: string;
  readonly state: string;
}

export interface Contact {
  readonly addressMailing: Address;
  readonly email: string;
  readonly fax?: string;
  readonly jobTitle?: string;
  readonly nameFirst: string;
  readonly nameLast: string;
  readonly nameMiddle?: string;
  readonly organization?: string;
  readonly phone: string;
}

export interface DomainContacts {
  readonly contactAdmin?: Contact;
  readonly contactBilling?: Contact;
  readonly contactRegistrant?: Contact;
  readonly contactTech?: Contact;
}

export interface DNSRecord {
  readonly type?: string;
  readonly name: string;
  readonly data: string;
  readonly port?: number;
  readonly priority?: number;
  readonly protocol?: string;
  readonly service?: string;
  readonly ttl?: number;
  readonly weight?: number;
}

export type DNSRecordCreate = Omit<DNSRecord, "type">;

export interface DomainSummary {
  readonly domain: string;
  readonly domainId: number;
  readonly status: string;
  readonly createdAt: string;
  readonly expires?: string;
  readonly renewable?: boolean;
  readonly privacy?: boolean;
  readonly locked?: boolean;
  readonly nameServers?: readonly string[];
}

export interface DomainDetail extends DomainSummary {
  readonly authCode: string;
  readonly contactRegistrant?: Contact;
}

export interface DomainDetailV2 {
  readonly domain: string;
  readonly domainId: string;
  readonly status: string;
  readonly createdAt: string;
  readonly expiresAt?: string;
  readonly authCode: string;
  readonly nameServers: readonly string[];
  readonly contacts?: unknown;
  readonly actions?: readonly Action[];
}

export interface DomainUpdate {
  readonly consent?: unknown;
  readonly exposeWhois?: boolean;
  readonly locked?: boolean;
  readonly nameServers?: readonly string[];
  readonly renewAuto?: boolean;
  readonly subaccountId?: string;
}

export interface DomainAvailableResponse {
  readonly domain: string;
  readonly available: boolean;
  readonly definitive: boolean;
  readonly currency?: string;
  readonly period?: number;
  readonly price?: number;
}

export interface DomainAvailableBulk {
  readonly domains: readonly DomainAvailableResponse[];
  readonly errors?: readonly unknown[];
}

export interface DomainSuggestion {
  readonly domain: string;
}

export interface TldSummary {
  readonly name: string;
  readonly type: string;
}

export interface LegalAgreement {
  readonly agreementKey: string;
  readonly content: string;
  readonly title: string;
  readonly url?: string;
}

export interface DomainPurchaseResponse {
  readonly orderId: number;
  readonly itemCount: number;
  readonly total: number;
  readonly currency?: string;
}

export interface DomainPurchaseV2 {
  readonly domain: string;
  readonly consent?: unknown;
  readonly contacts?: unknown;
  readonly metadata?: unknown;
  readonly nameServers?: readonly string[];
  readonly period?: number;
  readonly privacy?: boolean;
  readonly renewAuto?: boolean;
}

export interface DomainTransferAuthCode {
  readonly authCode: string;
}

export interface JsonSchema {
  readonly id: string;
  readonly properties: unknown;
  readonly required: readonly string[];
  readonly models: unknown;
}

export interface Action {
  readonly type: string;
  readonly origination: string;
  readonly createdAt: string;
  readonly status: string;
  readonly requestId?: string;
  readonly reason?: unknown;
}

export interface DomainForwarding {
  readonly fqdn: string;
  readonly type: string;
  readonly url: string;
  readonly mask?: unknown;
}

export interface DomainForwardingCreate {
  readonly type: string;
  readonly url: string;
  readonly mask?: unknown;
}

export interface DomainNotification {
  readonly notificationId: string;
  readonly type: string;
  readonly resource: string;
  readonly resourceType: string;
  readonly status: string;
  readonly addedAt: string;
  readonly metadata?: unknown;
}

export interface Maintenance {
  readonly maintenanceId: string;
  readonly status: string;
  readonly type: string;
  readonly summary: string;
  readonly startsAt: string;
  readonly endsAt: string;
}

export interface MaintenanceDetail extends Maintenance {
  readonly systems?: readonly unknown[];
}
