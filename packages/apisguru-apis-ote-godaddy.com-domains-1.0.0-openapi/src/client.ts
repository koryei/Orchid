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

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly headers?: { readonly [key: string]: string };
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
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfterSec: number | undefined;

  constructor(message: string, status: number, body: unknown, retryAfterSec?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryAfterSec = retryAfterSec;
  }
}

const DEFAULT_BASE_URL = "https://api.ote-godaddy.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function encodePathSegment(name: string, value: string): string {
  if (value.length === 0) throw new Error(`Empty path parameter: ${name}`);
  if (value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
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
    return encodePathSegment(key, value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        const joined = (value as readonly QueryScalar[]).map((item) => String(item)).join(",");
        if (joined.length > 0) url.searchParams.set(key, joined);
      } else {
        url.searchParams.set(key, String(value as QueryScalar));
      }
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/domains", operationId: "list" },
  { method: "GET", path: "/v1/domains/agreements", operationId: "getAgreement" },
  { method: "GET", path: "/v1/domains/available", operationId: "available" },
  { method: "POST", path: "/v1/domains/available", operationId: "availableBulk" },
  { method: "POST", path: "/v1/domains/contacts/validate", operationId: "ContactsValidate" },
  { method: "POST", path: "/v1/domains/purchase", operationId: "purchase" },
  { method: "GET", path: "/v1/domains/purchase/schema/{tld}", operationId: "schema" },
  { method: "POST", path: "/v1/domains/purchase/validate", operationId: "validate" },
  { method: "GET", path: "/v1/domains/suggest", operationId: "suggest" },
  { method: "GET", path: "/v1/domains/tlds", operationId: "tlds" },
  { method: "DELETE", path: "/v1/domains/{domain}", operationId: "cancel" },
  { method: "GET", path: "/v1/domains/{domain}", operationId: "get" },
  { method: "PATCH", path: "/v1/domains/{domain}", operationId: "update" },
  { method: "PATCH", path: "/v1/domains/{domain}/contacts", operationId: "updateContacts" },
  { method: "DELETE", path: "/v1/domains/{domain}/privacy", operationId: "cancelPrivacy" },
  { method: "POST", path: "/v1/domains/{domain}/privacy/purchase", operationId: "purchasePrivacy" },
  { method: "PATCH", path: "/v1/domains/{domain}/records", operationId: "recordAdd" },
  { method: "PUT", path: "/v1/domains/{domain}/records", operationId: "recordReplace" },
  { method: "PUT", path: "/v1/domains/{domain}/records/{type}", operationId: "recordReplaceType" },
  { method: "DELETE", path: "/v1/domains/{domain}/records/{type}/{name}", operationId: "recordDeleteTypeName" },
  { method: "GET", path: "/v1/domains/{domain}/records/{type}/{name}", operationId: "recordGet" },
  { method: "PUT", path: "/v1/domains/{domain}/records/{type}/{name}", operationId: "recordReplaceTypeName" },
  { method: "POST", path: "/v1/domains/{domain}/renew", operationId: "renew" },
  { method: "POST", path: "/v1/domains/{domain}/transfer", operationId: "transferIn" },
  { method: "POST", path: "/v1/domains/{domain}/verifyRegistrantEmail", operationId: "verifyEmail" },
  { method: "DELETE", path: "/v2/customers/{customerId}/domains/forwards/{fqdn}", operationId: "domainsForwardsDelete" },
  { method: "GET", path: "/v2/customers/{customerId}/domains/forwards/{fqdn}", operationId: "domainsForwardsGet" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/forwards/{fqdn}", operationId: "domainsForwardsPost" },
  { method: "PUT", path: "/v2/customers/{customerId}/domains/forwards/{fqdn}", operationId: "domainsForwardsPut" },
  { method: "GET", path: "/v2/customers/{customerId}/domains/notifications", operationId: "getNextNotification" },
  { method: "GET", path: "/v2/customers/{customerId}/domains/notifications/optIn", operationId: "getOptedInNotificationTypes" },
  { method: "PUT", path: "/v2/customers/{customerId}/domains/notifications/optIn", operationId: "optInNotifications" },
  { method: "GET", path: "/v2/customers/{customerId}/domains/notifications/schemas/{type}", operationId: "getNotificationSchema" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/notifications/{notificationId}/acknowledge", operationId: "acknowledgeNotification" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/register", operationId: "register" },
  { method: "GET", path: "/v2/customers/{customerId}/domains/register/schema/{tld}", operationId: "registerSchema" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/register/validate", operationId: "registerValidate" },
  { method: "GET", path: "/v2/customers/{customerId}/domains/{domain}", operationId: "getV2" },
  { method: "GET", path: "/v2/customers/{customerId}/domains/{domain}/actions", operationId: "listActions" },
  { method: "DELETE", path: "/v2/customers/{customerId}/domains/{domain}/actions/{type}", operationId: "cancelAction" },
  { method: "GET", path: "/v2/customers/{customerId}/domains/{domain}/actions/{type}", operationId: "getAction" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/{domain}/redeem", operationId: "redeem" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/{domain}/renew", operationId: "renewV2" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/{domain}/transfer", operationId: "transferInV2" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/{domain}/transferInAccept", operationId: "transferInAccept" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/{domain}/transferInCancel", operationId: "transferInCancel" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/{domain}/transferInRestart", operationId: "transferInRestart" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/{domain}/transferInRetry", operationId: "transferInRetry" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/{domain}/transferOut", operationId: "transferOut" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/{domain}/transferOutAccept", operationId: "transferOutAccept" },
  { method: "POST", path: "/v2/customers/{customerId}/domains/{domain}/transferOutReject", operationId: "transferOutReject" },
  { method: "GET", path: "/v2/domains/maintenances", operationId: "listMaintenances" },
  { method: "GET", path: "/v2/domains/maintenances/{maintenanceId}", operationId: "getMaintenance" },
];

export class GoDaddyDomainsClient {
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
    if (config.accessToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    } else if (config.apiKey && config.apiSecret) {
      const credential = `${assertSafeHeader("apiKey", config.apiKey)}:${assertSafeHeader("apiSecret", config.apiSecret)}`;
      headers.Authorization = `sso-key ${credential}`;
    }
    if (config.shopperId) headers["X-Shopper-Id"] = assertSafeHeader("X-Shopper-Id", config.shopperId);
    this.defaultHeaders = headers;
  }

  async send(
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
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok || response.status === 203) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `GoDaddy request failed with status ${response.status}`,
          response.status,
          parseBody(text),
          Number(response.headers.get("retry-after") ?? "0") || undefined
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

  private async call<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    return (await this.send(method, pathTemplate, pathParams, options)) as T;
  }

  listDomains(params?: {
    readonly statuses?: readonly string[];
    readonly statusGroups?: readonly string[];
    readonly limit?: number;
    readonly marker?: string;
    readonly includes?: readonly string[];
    readonly modifiedDate?: string;
  }): Promise<DomainSummary[]> {
    return this.call<DomainSummary[]>("GET", "/v1/domains", undefined, {
      query: {
        statuses: params?.statuses,
        statusGroups: params?.statusGroups,
        limit: params?.limit,
        marker: params?.marker,
        includes: params?.includes,
        modifiedDate: params?.modifiedDate,
      },
    });
  }

  getAgreements(params: {
    readonly tlds: readonly string[];
    readonly privacy: boolean;
    readonly forTransfer?: boolean;
    readonly marketId?: string;
  }): Promise<LegalAgreement[]> {
    return this.call<LegalAgreement[]>("GET", "/v1/domains/agreements", undefined, {
      query: { tlds: params.tlds, privacy: params.privacy, forTransfer: params.forTransfer },
      headers: params.marketId ? { "X-Market-Id": params.marketId } : undefined,
    });
  }

  checkAvailability(params: {
    readonly domain: string;
    readonly checkType?: string;
    readonly forTransfer?: boolean;
  }): Promise<DomainAvailableResponse> {
    return this.call<DomainAvailableResponse>("GET", "/v1/domains/available", undefined, {
      query: { domain: params.domain, checkType: params.checkType, forTransfer: params.forTransfer },
    });
  }

  checkAvailabilityBulk(domains: readonly string[], checkType?: string): Promise<DomainAvailableBulk> {
    return this.call<DomainAvailableBulk>("POST", "/v1/domains/available", undefined, {
      query: { checkType },
      body: domains,
    });
  }

  validateContacts(payload: unknown, params?: { readonly marketId?: string; readonly privateLabelId?: number }): Promise<unknown> {
    return this.call<unknown>("POST", "/v1/domains/contacts/validate", undefined, {
      query: { marketId: params?.marketId },
      headers: params?.privateLabelId === undefined ? undefined : { "X-Private-Label-Id": String(params.privateLabelId) },
      body: payload,
    });
  }

  purchaseDomain(payload: unknown, shopperId?: string): Promise<DomainPurchaseResponse> {
    return this.call<DomainPurchaseResponse>("POST", "/v1/domains/purchase", undefined, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
      body: payload,
    });
  }

  getPurchaseSchema(tld: string): Promise<JsonSchema> {
    return this.call<JsonSchema>("GET", "/v1/domains/purchase/schema/{tld}", { tld });
  }

  validatePurchase(payload: unknown): Promise<unknown> {
    return this.call<unknown>("POST", "/v1/domains/purchase/validate", undefined, { body: payload });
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
    return this.call<DomainSuggestion[]>("GET", "/v1/domains/suggest", undefined, {
      query: {
        query: params?.query,
        country: params?.country,
        city: params?.city,
        sources: params?.sources,
        tlds: params?.tlds,
        lengthMax: params?.lengthMax,
        lengthMin: params?.lengthMin,
        limit: params?.limit,
        waitMs: params?.waitMs,
      },
      headers: params?.shopperId ? { "X-Shopper-Id": params.shopperId } : undefined,
    });
  }

  listTlds(): Promise<TldSummary[]> {
    return this.call<TldSummary[]>("GET", "/v1/domains/tlds");
  }

  cancelDomain(domain: string): Promise<void> {
    return this.call<void>("DELETE", "/v1/domains/{domain}", { domain });
  }

  getDomain(domain: string, shopperId?: string): Promise<DomainDetail> {
    return this.call<DomainDetail>("GET", "/v1/domains/{domain}", { domain }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
    });
  }

  updateDomain(domain: string, payload: DomainUpdate, shopperId?: string): Promise<void> {
    return this.call<void>("PATCH", "/v1/domains/{domain}", { domain }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
      body: payload,
    });
  }

  updateContacts(domain: string, payload: DomainContacts, shopperId?: string): Promise<void> {
    return this.call<void>("PATCH", "/v1/domains/{domain}/contacts", { domain }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
      body: payload,
    });
  }

  cancelPrivacy(domain: string, shopperId?: string): Promise<void> {
    return this.call<void>("DELETE", "/v1/domains/{domain}/privacy", { domain }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
    });
  }

  purchasePrivacy(domain: string, payload: unknown, shopperId?: string): Promise<DomainPurchaseResponse> {
    return this.call<DomainPurchaseResponse>("POST", "/v1/domains/{domain}/privacy/purchase", { domain }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
      body: payload,
    });
  }

  addRecords(domain: string, records: readonly DNSRecord[], shopperId?: string): Promise<void> {
    return this.call<void>("PATCH", "/v1/domains/{domain}/records", { domain }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
      body: records,
    });
  }

  replaceRecords(domain: string, records: readonly DNSRecord[], shopperId?: string): Promise<void> {
    return this.call<void>("PUT", "/v1/domains/{domain}/records", { domain }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
      body: records,
    });
  }

  replaceRecordsByType(domain: string, type: string, records: readonly DNSRecordCreate[], shopperId?: string): Promise<void> {
    return this.call<void>("PUT", "/v1/domains/{domain}/records/{type}", { domain, type }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
      body: records,
    });
  }

  deleteRecordsByTypeName(domain: string, type: string, name: string, shopperId?: string): Promise<void> {
    return this.call<void>("DELETE", "/v1/domains/{domain}/records/{type}/{name}", { domain, type, name }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
    });
  }

  getRecordsByTypeName(
    domain: string,
    type: string,
    name: string,
    params?: { readonly offset?: number; readonly limit?: number; readonly shopperId?: string }
  ): Promise<DNSRecord[]> {
    return this.call<DNSRecord[]>("GET", "/v1/domains/{domain}/records/{type}/{name}", { domain, type, name }, {
      query: { offset: params?.offset, limit: params?.limit },
      headers: params?.shopperId ? { "X-Shopper-Id": params.shopperId } : undefined,
    });
  }

  replaceRecordsByTypeName(
    domain: string,
    type: string,
    name: string,
    records: readonly DNSRecordCreate[],
    shopperId?: string
  ): Promise<void> {
    return this.call<void>("PUT", "/v1/domains/{domain}/records/{type}/{name}", { domain, type, name }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
      body: records,
    });
  }

  renewDomain(domain: string, payload?: unknown, shopperId?: string): Promise<DomainPurchaseResponse> {
    return this.call<DomainPurchaseResponse>("POST", "/v1/domains/{domain}/renew", { domain }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
      body: payload,
    });
  }

  transferIn(domain: string, payload: unknown, shopperId?: string): Promise<DomainPurchaseResponse> {
    return this.call<DomainPurchaseResponse>("POST", "/v1/domains/{domain}/transfer", { domain }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
      body: payload,
    });
  }

  verifyRegistrantEmail(domain: string, shopperId?: string): Promise<void> {
    return this.call<void>("POST", "/v1/domains/{domain}/verifyRegistrantEmail", { domain }, {
      headers: shopperId ? { "X-Shopper-Id": shopperId } : undefined,
    });
  }

  deleteForwarding(customerId: string, fqdn: string): Promise<void> {
    return this.call<void>("DELETE", "/v2/customers/{customerId}/domains/forwards/{fqdn}", { customerId, fqdn });
  }

  getForwarding(customerId: string, fqdn: string, includeSubs?: boolean): Promise<DomainForwarding[]> {
    return this.call<DomainForwarding[]>("GET", "/v2/customers/{customerId}/domains/forwards/{fqdn}", { customerId, fqdn }, {
      query: { includeSubs },
    });
  }

  createForwarding(customerId: string, fqdn: string, payload: DomainForwardingCreate): Promise<void> {
    return this.call<void>("POST", "/v2/customers/{customerId}/domains/forwards/{fqdn}", { customerId, fqdn }, { body: payload });
  }

  putForwarding(customerId: string, fqdn: string, payload: DomainForwardingCreate): Promise<void> {
    return this.call<void>("PUT", "/v2/customers/{customerId}/domains/forwards/{fqdn}", { customerId, fqdn }, { body: payload });
  }

  getNextNotification(customerId: string, requestId?: string): Promise<DomainNotification> {
    return this.call<DomainNotification>("GET", "/v2/customers/{customerId}/domains/notifications", { customerId }, {
      headers: requestId ? { "X-Request-Id": requestId } : undefined,
    });
  }

  getOptedInNotificationTypes(customerId: string, requestId?: string): Promise<DomainNotification[]> {
    return this.call<DomainNotification[]>(
      "GET",
      "/v2/customers/{customerId}/domains/notifications/optIn",
      { customerId },
      { headers: requestId ? { "X-Request-Id": requestId } : undefined }
    );
  }

  optInNotificationTypes(customerId: string, types: readonly string[], requestId?: string): Promise<void> {
    return this.call<void>("PUT", "/v2/customers/{customerId}/domains/notifications/optIn", { customerId }, {
      query: { types },
      headers: requestId ? { "X-Request-Id": requestId } : undefined,
    });
  }

  getNotificationSchema(customerId: string, type: string, requestId?: string): Promise<JsonSchema> {
    return this.call<JsonSchema>(
      "GET",
      "/v2/customers/{customerId}/domains/notifications/schemas/{type}",
      { customerId, type },
      { headers: requestId ? { "X-Request-Id": requestId } : undefined }
    );
  }

  acknowledgeNotification(customerId: string, notificationId: string, requestId?: string): Promise<void> {
    return this.call<void>(
      "POST",
      "/v2/customers/{customerId}/domains/notifications/{notificationId}/acknowledge",
      { customerId, notificationId },
      { headers: requestId ? { "X-Request-Id": requestId } : undefined }
    );
  }

  registerDomain(customerId: string, payload: DomainPurchaseV2, requestId?: string): Promise<void> {
    return this.call<void>("POST", "/v2/customers/{customerId}/domains/register", { customerId }, {
      headers: requestId ? { "X-Request-Id": requestId } : undefined,
      body: payload,
    });
  }

  getRegisterSchema(customerId: string, tld: string): Promise<JsonSchema> {
    return this.call<JsonSchema>("GET", "/v2/customers/{customerId}/domains/register/schema/{tld}", { customerId, tld });
  }

  validateRegistration(customerId: string, payload: DomainPurchaseV2): Promise<void> {
    return this.call<void>("POST", "/v2/customers/{customerId}/domains/register/validate", { customerId }, { body: payload });
  }

  getDomainV2(customerId: string, domain: string, includes?: readonly string[]): Promise<DomainDetailV2> {
    return this.call<DomainDetailV2>("GET", "/v2/customers/{customerId}/domains/{domain}", { customerId, domain }, {
      query: { includes },
    });
  }

  listActions(customerId: string, domain: string): Promise<Action[]> {
    return this.call<Action[]>("GET", "/v2/customers/{customerId}/domains/{domain}/actions", { customerId, domain });
  }

  cancelAction(customerId: string, domain: string, type: string): Promise<void> {
    return this.call<void>("DELETE", "/v2/customers/{customerId}/domains/{domain}/actions/{type}", {
      customerId,
      domain,
      type,
    });
  }

  getAction(customerId: string, domain: string, type: string): Promise<Action> {
    return this.call<Action>("GET", "/v2/customers/{customerId}/domains/{domain}/actions/{type}", {
      customerId,
      domain,
      type,
    });
  }

  redeemDomain(customerId: string, domain: string, payload?: unknown): Promise<void> {
    return this.call<void>("POST", "/v2/customers/{customerId}/domains/{domain}/redeem", { customerId, domain }, {
      body: payload,
    });
  }

  renewDomainV2(customerId: string, domain: string, payload: unknown): Promise<void> {
    return this.call<void>("POST", "/v2/customers/{customerId}/domains/{domain}/renew", { customerId, domain }, {
      body: payload,
    });
  }

  transferInV2(customerId: string, domain: string, payload: unknown): Promise<void> {
    return this.call<void>("POST", "/v2/customers/{customerId}/domains/{domain}/transfer", { customerId, domain }, {
      body: payload,
    });
  }

  acceptTransferIn(customerId: string, domain: string, payload: DomainTransferAuthCode): Promise<void> {
    return this.call<void>(
      "POST",
      "/v2/customers/{customerId}/domains/{domain}/transferInAccept",
      { customerId, domain },
      { body: payload }
    );
  }

  cancelTransferIn(customerId: string, domain: string): Promise<void> {
    return this.call<void>("POST", "/v2/customers/{customerId}/domains/{domain}/transferInCancel", { customerId, domain });
  }

  restartTransferIn(customerId: string, domain: string): Promise<void> {
    return this.call<void>("POST", "/v2/customers/{customerId}/domains/{domain}/transferInRestart", { customerId, domain });
  }

  retryTransferIn(customerId: string, domain: string, payload: DomainTransferAuthCode): Promise<void> {
    return this.call<void>(
      "POST",
      "/v2/customers/{customerId}/domains/{domain}/transferInRetry",
      { customerId, domain },
      { body: payload }
    );
  }

  transferOut(customerId: string, domain: string, registrar: string): Promise<void> {
    return this.call<void>("POST", "/v2/customers/{customerId}/domains/{domain}/transferOut", { customerId, domain }, {
      query: { registrar },
    });
  }

  acceptTransferOut(customerId: string, domain: string): Promise<void> {
    return this.call<void>("POST", "/v2/customers/{customerId}/domains/{domain}/transferOutAccept", { customerId, domain });
  }

  rejectTransferOut(customerId: string, domain: string, reason?: string): Promise<void> {
    return this.call<void>("POST", "/v2/customers/{customerId}/domains/{domain}/transferOutReject", { customerId, domain }, {
      query: { reason },
    });
  }

  listMaintenances(params?: {
    readonly status?: string;
    readonly modifiedAtAfter?: string;
    readonly startsAtAfter?: string;
    readonly limit?: number;
  }): Promise<Maintenance> {
    return this.call<Maintenance>("GET", "/v2/domains/maintenances", undefined, {
      query: {
        status: params?.status,
        modifiedAtAfter: params?.modifiedAtAfter,
        startsAtAfter: params?.startsAtAfter,
        limit: params?.limit,
      },
    });
  }

  getMaintenance(maintenanceId: string): Promise<MaintenanceDetail> {
    return this.call<MaintenanceDetail>("GET", "/v2/domains/maintenances/{maintenanceId}", { maintenanceId });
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
