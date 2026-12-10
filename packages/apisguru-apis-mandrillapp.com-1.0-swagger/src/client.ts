/**
 * Zero-dependency TypeScript SDK for the Mandrill transactional e-mail API
 * (`apisguru-apis-mandrillapp.com-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** JSON object accepted as a request body by every Mandrill endpoint. */
export interface JsonObject {
  readonly [key: string]: JsonValue | undefined;
}

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link MandrillClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

/** Typed method surface covering 100% of the OpenAPI operations. */
export interface MandrillMethods {
  exportsActivity(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  exportsInfo(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  exportsList(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  exportsRejects(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  exportsWhitelist(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  inboundAddDomain(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  inboundAddRoute(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  inboundCheckDomain(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  inboundDeleteDomain(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  inboundDeleteRoute(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  inboundDomains(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  inboundRoutes(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  inboundSendRaw(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  inboundUpdateRoute(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsCancelWarmup(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsCheckCustomDns(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsCreatePool(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsDeletePool(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsDelete(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsInfo(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsListPools(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsList(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsPoolInfo(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsProvision(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsSetCustomDns(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsSetPool(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  ipsStartWarmup(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  messagesCancelScheduled(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  messagesContent(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  messagesInfo(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  messagesListScheduled(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  messagesParse(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  messagesReschedule(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  messagesSearchTimeSeries(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  messagesSearch(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  messagesSendRaw(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  messagesSendTemplate(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  messagesSend(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  metadataAdd(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  metadataDelete(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  metadataList(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  metadataUpdate(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  rejectsAdd(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  rejectsDelete(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  rejectsList(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  sendersAddDomain(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  sendersCheckDomain(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  sendersDomains(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  sendersInfo(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  sendersList(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  sendersTimeSeries(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  sendersVerifyDomain(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  subaccountsAdd(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  subaccountsDelete(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  subaccountsInfo(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  subaccountsList(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  subaccountsPause(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  subaccountsResume(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  subaccountsUpdate(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  tagsAllTimeSeries(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  tagsDelete(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  tagsInfo(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  tagsList(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  tagsTimeSeries(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  templatesAdd(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  templatesDelete(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  templatesInfo(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  templatesList(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  templatesPublish(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  templatesRender(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  templatesTimeSeries(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  templatesUpdate(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  urlsAddTrackingDomain(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  urlsCheckTrackingDomain(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  urlsList(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  urlsSearch(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  urlsTimeSeries(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  urlsTrackingDomains(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  usersInfo(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  usersPing(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  usersPing2(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  usersSenders(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  webhooksAdd(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  webhooksDelete(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  webhooksInfo(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  webhooksList(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  webhooksUpdate(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  whitelistsAdd(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  whitelistsDelete(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
  whitelistsList(body?: JsonObject, options?: RequestOptions): Promise<unknown>;
}

type EndpointRow = readonly [operationId: string, method: string, path: string];

const ENDPOINT_TABLE: readonly EndpointRow[] = [
  ["exportsActivity", "POST", "/exports/activity.json"],
  ["exportsInfo", "POST", "/exports/info.json"],
  ["exportsList", "POST", "/exports/list.json"],
  ["exportsRejects", "POST", "/exports/rejects.json"],
  ["exportsWhitelist", "POST", "/exports/whitelist.json"],
  ["inboundAddDomain", "POST", "/inbound/add-domain.json"],
  ["inboundAddRoute", "POST", "/inbound/add-route.json"],
  ["inboundCheckDomain", "POST", "/inbound/check-domain.json"],
  ["inboundDeleteDomain", "POST", "/inbound/delete-domain.json"],
  ["inboundDeleteRoute", "POST", "/inbound/delete-route.json"],
  ["inboundDomains", "POST", "/inbound/domains.json"],
  ["inboundRoutes", "POST", "/inbound/routes.json"],
  ["inboundSendRaw", "POST", "/inbound/send-raw.json"],
  ["inboundUpdateRoute", "POST", "/inbound/update-route.json"],
  ["ipsCancelWarmup", "POST", "/ips/cancel-warmup.json"],
  ["ipsCheckCustomDns", "POST", "/ips/check-custom-dns.json"],
  ["ipsCreatePool", "POST", "/ips/create-pool.json"],
  ["ipsDeletePool", "POST", "/ips/delete-pool.json"],
  ["ipsDelete", "POST", "/ips/delete.json"],
  ["ipsInfo", "POST", "/ips/info.json"],
  ["ipsListPools", "POST", "/ips/list-pools.json"],
  ["ipsList", "POST", "/ips/list.json"],
  ["ipsPoolInfo", "POST", "/ips/pool-info.json"],
  ["ipsProvision", "POST", "/ips/provision.json"],
  ["ipsSetCustomDns", "POST", "/ips/set-custom-dns.json"],
  ["ipsSetPool", "POST", "/ips/set-pool.json"],
  ["ipsStartWarmup", "POST", "/ips/start-warmup.json"],
  ["messagesCancelScheduled", "POST", "/messages/cancel-scheduled.json"],
  ["messagesContent", "POST", "/messages/content.json"],
  ["messagesInfo", "POST", "/messages/info.json"],
  ["messagesListScheduled", "POST", "/messages/list-scheduled.json"],
  ["messagesParse", "POST", "/messages/parse.json"],
  ["messagesReschedule", "POST", "/messages/reschedule.json"],
  ["messagesSearchTimeSeries", "POST", "/messages/search-time-series.json"],
  ["messagesSearch", "POST", "/messages/search.json"],
  ["messagesSendRaw", "POST", "/messages/send-raw.json"],
  ["messagesSendTemplate", "POST", "/messages/send-template.json"],
  ["messagesSend", "POST", "/messages/send.json"],
  ["metadataAdd", "POST", "/metadata/add.json"],
  ["metadataDelete", "POST", "/metadata/delete.json"],
  ["metadataList", "POST", "/metadata/list.json"],
  ["metadataUpdate", "POST", "/metadata/update.json"],
  ["rejectsAdd", "POST", "/rejects/add.json"],
  ["rejectsDelete", "POST", "/rejects/delete.json"],
  ["rejectsList", "POST", "/rejects/list.json"],
  ["sendersAddDomain", "POST", "/senders/add-domain.json"],
  ["sendersCheckDomain", "POST", "/senders/check-domain.json"],
  ["sendersDomains", "POST", "/senders/domains.json"],
  ["sendersInfo", "POST", "/senders/info.json"],
  ["sendersList", "POST", "/senders/list.json"],
  ["sendersTimeSeries", "POST", "/senders/time-series.json"],
  ["sendersVerifyDomain", "POST", "/senders/verify-domain.json"],
  ["subaccountsAdd", "POST", "/subaccounts/add.json"],
  ["subaccountsDelete", "POST", "/subaccounts/delete.json"],
  ["subaccountsInfo", "POST", "/subaccounts/info.json"],
  ["subaccountsList", "POST", "/subaccounts/list.json"],
  ["subaccountsPause", "POST", "/subaccounts/pause.json"],
  ["subaccountsResume", "POST", "/subaccounts/resume.json"],
  ["subaccountsUpdate", "POST", "/subaccounts/update.json"],
  ["tagsAllTimeSeries", "POST", "/tags/all-time-series.json"],
  ["tagsDelete", "POST", "/tags/delete.json"],
  ["tagsInfo", "POST", "/tags/info.json"],
  ["tagsList", "POST", "/tags/list.json"],
  ["tagsTimeSeries", "POST", "/tags/time-series.json"],
  ["templatesAdd", "POST", "/templates/add.json"],
  ["templatesDelete", "POST", "/templates/delete.json"],
  ["templatesInfo", "POST", "/templates/info.json"],
  ["templatesList", "POST", "/templates/list.json"],
  ["templatesPublish", "POST", "/templates/publish.json"],
  ["templatesRender", "POST", "/templates/render.json"],
  ["templatesTimeSeries", "POST", "/templates/time-series.json"],
  ["templatesUpdate", "POST", "/templates/update.json"],
  ["urlsAddTrackingDomain", "POST", "/urls/add-tracking-domain.json"],
  ["urlsCheckTrackingDomain", "POST", "/urls/check-tracking-domain.json"],
  ["urlsList", "POST", "/urls/list.json"],
  ["urlsSearch", "POST", "/urls/search.json"],
  ["urlsTimeSeries", "POST", "/urls/time-series.json"],
  ["urlsTrackingDomains", "POST", "/urls/tracking-domains.json"],
  ["usersInfo", "POST", "/users/info.json"],
  ["usersPing", "POST", "/users/ping.json"],
  ["usersPing2", "POST", "/users/ping2.json"],
  ["usersSenders", "POST", "/users/senders.json"],
  ["webhooksAdd", "POST", "/webhooks/add.json"],
  ["webhooksDelete", "POST", "/webhooks/delete.json"],
  ["webhooksInfo", "POST", "/webhooks/info.json"],
  ["webhooksList", "POST", "/webhooks/list.json"],
  ["webhooksUpdate", "POST", "/webhooks/update.json"],
  ["whitelistsAdd", "POST", "/whitelists/add.json"],
  ["whitelistsDelete", "POST", "/whitelists/delete.json"],
  ["whitelistsList", "POST", "/whitelists/list.json"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://mandrillapp.com/api/1.0";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

type MethodImpl = (body?: JsonObject, options?: RequestOptions) => Promise<unknown>;

/**
 * Typed client for the Mandrill API.
 *
 * @example
 * const client = new MandrillClient();
 * const info = await client.usersInfo({ key: "..." });
 */
export class MandrillClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;

    const target = this as unknown as Record<string, MethodImpl>;
    for (const [operationId, method, path] of ENDPOINT_TABLE) {
      target[operationId] = (body, callOptions) => this.request(method, path, body, callOptions);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** Invoke one endpoint by its operation id from {@link SDK_ENDPOINTS}. */
  async call(operationId: string, body?: JsonObject, options?: RequestOptions): Promise<unknown> {
    const row = ENDPOINT_TABLE.find((entry) => entry[0] === operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request(row[1], row[2], body, options);
  }

  /** Issue one HTTP request with timeout, retry and JSON decoding. */
  async request(method: string, path: string, body?: JsonObject, options: RequestOptions = {}): Promise<unknown> {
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
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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

/** Typed method surface merged onto every {@link MandrillClient} instance. */
export interface MandrillClient extends MandrillMethods {}

/** Convenience factory mirroring `new MandrillClient(options)`. */
export function createClient(options: ClientOptions = {}): MandrillClient {
  return new MandrillClient(options);
}
