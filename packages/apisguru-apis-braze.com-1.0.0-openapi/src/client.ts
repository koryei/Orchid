/**
 * Zero-dependency TypeScript SDK for the Braze REST API (v1.0.0).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  BrazeMessage,
  CampaignDataSeriesResponse,
  CampaignDetailsResponse,
  CampaignListResponse,
  CanvasDataSeriesResponse,
  CanvasDataSummaryResponse,
  CanvasDetailsResponse,
  CanvasListResponse,
  ContentBlockInfoResponse,
  ContentBlockListResponse,
  EmailTemplateInfoResponse,
  EmailTemplateListResponse,
  EmailUnsubscribeResponse,
  EventDataSeriesResponse,
  EventListResponse,
  FeedDataSeriesResponse,
  FeedDetailsResponse,
  FeedListResponse,
  HardBounceResponse,
  KpiDataSeriesResponse,
  ScheduleCanvasRequest,
  ScheduleResponse,
  ScheduledBroadcastsResponse,
  SegmentDataSeriesResponse,
  SegmentDetailsResponse,
  SegmentListResponse,
  SendDataSeriesResponse,
  SessionDataSeriesResponse,
  SubscriptionStatusResponse,
  SubscriptionUserStatusResponse,
} from "./types";

/** Default API origin (Braze US-01 cluster). */
export const DEFAULT_BASE_URL = "https://rest.iad-01.braze.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A Braze REST API key, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Scalar query parameter value. */
export type QueryScalar = string | number | boolean;

/** Query parameter value: a scalar or a list serialized as repeated params. */
export type QueryValue = QueryScalar | readonly QueryScalar[];

/** Loosely typed query bag, one entry per documented parameter. */
export type Params<K extends string> = Partial<Record<K, QueryValue>>;

/** Configuration for {@link BrazeClient}. */
export interface BrazeClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Braze REST API key or a provider function invoked per request. */
  token?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
  query?: Record<string, QueryValue | undefined>;
  body?: unknown;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const spec = (method: string, path: string, operationId: string): EndpointSpec => ({
  method,
  path,
  operationId,
});

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  spec("GET", "/campaigns/data_series", "campaignAnalytics"),
  spec("GET", "/campaigns/details", "campaignDetails"),
  spec("GET", "/campaigns/list", "campaignList"),
  spec("GET", "/canvas/data_series", "canvasDataSeriesAnalytics"),
  spec("GET", "/canvas/data_summary", "canvasDataAnalyticsSummary"),
  spec("GET", "/canvas/details", "canvasDetails"),
  spec("GET", "/canvas/list", "canvasList"),
  spec("POST", "/canvas/trigger/schedule/create", "scheduleApiTriggeredCanvases"),
  spec("GET", "/content_blocks/info", "seeContentBlockInformation"),
  spec("GET", "/content_blocks/list", "listAvailableContentBlocks"),
  spec("GET", "/email/hard_bounces", "queryHardBouncedEmails"),
  spec("GET", "/email/unsubscribes", "queryListOfUnsubscribedEmailAddresses"),
  spec("GET", "/events/data_series", "customEventsAnalytics"),
  spec("GET", "/events/list", "customEventsList"),
  spec("GET", "/feed/data_series", "newsFeedCardAnalytics"),
  spec("GET", "/feed/details", "newsFeedCardsDetails"),
  spec("GET", "/feed/list", "newsFeedCardsList"),
  spec("GET", "/kpi/dau/data_series", "dailyActiveUsersByDate"),
  spec("GET", "/kpi/mau/data_series", "monthlyActiveUsersForLast30Days"),
  spec("GET", "/kpi/new_users/data_series", "dailyNewUsersByDate"),
  spec("GET", "/kpi/uninstalls/data_series", "kpIsForDailyAppUninstallsByDate"),
  spec("GET", "/messages/scheduled_broadcasts", "getUpcomingScheduledCampaignsAndCanvases"),
  spec("GET", "/segments/data_series", "segmentAnalytics"),
  spec("GET", "/segments/details", "segmentDetails"),
  spec("GET", "/segments/list", "segmentList"),
  spec("GET", "/sends/data_series", "sendAnalytics"),
  spec("GET", "/sessions/data_series", "appSessionsByTime"),
  spec("GET", "/subscription/status/get", "listUser'sSubscriptionGroupStatusSms"),
  spec("GET", "/subscription/user/status", "listUser'sSubscriptionGroupSms"),
  spec("GET", "/templates/email/info", "seeEmailTemplateInformation"),
  spec("GET", "/templates/email/list", "listAvailableEmailTemplates"),
];

const ENDPOINT_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]),
);

function endpoint(operationId: string): EndpointSpec {
  const found = ENDPOINT_BY_ID.get(operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as BrazeMessage).message;
    if (typeof message === "string" && message.length > 0 && message !== "success") {
      return message;
    }
  }
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: unknown }).error;
    if (typeof error === "string" && error.length > 0) {
      return error;
    }
  }
  return undefined;
}

/** Client for the Braze REST API. */
export class BrazeClient {
  readonly baseUrl: string;
  private readonly config: BrazeClientConfig;

  constructor(config: BrazeClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(path: string, query?: Record<string, QueryValue | undefined>): string {
    if (!path.startsWith("/")) {
      throw new Error(`Invalid endpoint path: ${path}`);
    }
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const url = new URL(`${this.baseUrl}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request(endpointSpec: EndpointSpec, options: RequestOptions = {}): Promise<unknown> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(endpointSpec.path, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (payload !== undefined) headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpointSpec.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  private async get<K extends string, T>(
    operationId: string,
    query: Params<K>,
    options?: RequestOptions,
  ): Promise<T> {
    return (await this.request(endpoint(operationId), { ...options, query })) as T;
  }

  /** Campaign Analytics: daily series of campaign statistics. */
  campaignAnalytics<T = CampaignDataSeriesResponse>(
    query: Params<"campaign_id" | "length" | "ending_at"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("campaignAnalytics", query, options);
  }

  /** Campaign Details: metadata and message variations of a campaign. */
  campaignDetails<T = CampaignDetailsResponse>(
    query: Params<"campaign_id"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("campaignDetails", query, options);
  }

  /** Campaign List: paged list of campaigns with their API identifiers. */
  campaignList<T = CampaignListResponse>(
    query: Params<"page" | "include_archived" | "sort_direction" | "last_edit.time[gt]"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("campaignList", query, options);
  }

  /** Canvas Data Series Analytics: time series statistics for a Canvas. */
  canvasDataSeriesAnalytics<T = CanvasDataSeriesResponse>(
    query: Params<
      | "canvas_id"
      | "ending_at"
      | "starting_at"
      | "length"
      | "include_variant_breakdown"
      | "include_step_breakdown"
      | "include_deleted_step_data"
    > = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("canvasDataSeriesAnalytics", query, options);
  }

  /** Canvas Data Analytics Summary: rolled-up statistics for a Canvas. */
  canvasDataAnalyticsSummary<T = CanvasDataSummaryResponse>(
    query: Params<
      | "canvas_id"
      | "ending_at"
      | "starting_at"
      | "length"
      | "include_variant_breakdown"
      | "include_step_breakdown"
      | "include_deleted_step_data"
    > = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("canvasDataAnalyticsSummary", query, options);
  }

  /** Canvas Details: metadata for a single Canvas. */
  canvasDetails<T = CanvasDetailsResponse>(
    query: Params<"canvas_id"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("canvasDetails", query, options);
  }

  /** Canvas List: paged list of Canvases. */
  canvasList<T = CanvasListResponse>(
    query: Params<"page" | "include_archived" | "sort_direction" | "last_edit.time[gt]"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("canvasList", query, options);
  }

  /** Schedule API Triggered Canvases: queues an API-triggered Canvas message. */
  async scheduleApiTriggeredCanvases<T = ScheduleResponse>(
    body: ScheduleCanvasRequest = {},
    options?: RequestOptions,
  ): Promise<T> {
    return (await this.request(endpoint("scheduleApiTriggeredCanvases"), { ...options, body })) as T;
  }

  /** See Content Block Information: metadata of one content block. */
  seeContentBlockInformation<T = ContentBlockInfoResponse>(
    query: Params<"content_block_id" | "include_inclusion_data"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("seeContentBlockInformation", query, options);
  }

  /** List Available Content Blocks: paged content block inventory. */
  listAvailableContentBlocks<T = ContentBlockListResponse>(
    query: Params<"modified_after" | "modified_before" | "limit" | "offset"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("listAvailableContentBlocks", query, options);
  }

  /** Query Hard Bounced Emails: emails that hard bounced in a window. */
  queryHardBouncedEmails<T = HardBounceResponse>(
    query: Params<"start_date" | "end_date" | "limit" | "offset" | "email"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("queryHardBouncedEmails", query, options);
  }

  /** Query List of Unsubscribed Email Addresses: unsubscribes in a window. */
  queryListOfUnsubscribedEmailAddresses<T = EmailUnsubscribeResponse>(
    query: Params<"start_date" | "end_date" | "limit" | "offset" | "sort_direction" | "email"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("queryListOfUnsubscribedEmailAddresses", query, options);
  }

  /** Custom Events Analytics: occurrence series of one custom event. */
  customEventsAnalytics<T = EventDataSeriesResponse>(
    query: Params<"event" | "length" | "unit" | "ending_at" | "app_id" | "segment_id"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("customEventsAnalytics", query, options);
  }

  /** Custom Events List: names of the custom events recorded for the app. */
  customEventsList<T = EventListResponse>(query: Params<"page"> = {}, options?: RequestOptions): Promise<T> {
    return this.get("customEventsList", query, options);
  }

  /** News Feed Card Analytics: engagement series for one card. */
  newsFeedCardAnalytics<T = FeedDataSeriesResponse>(
    query: Params<"card_id" | "length" | "unit" | "ending_at"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("newsFeedCardAnalytics", query, options);
  }

  /** News Feed Cards Details: metadata of one news feed card. */
  newsFeedCardsDetails<T = FeedDetailsResponse>(
    query: Params<"card_id"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("newsFeedCardsDetails", query, options);
  }

  /** News Feed Cards List: paged list of news feed cards. */
  newsFeedCardsList<T = FeedListResponse>(
    query: Params<"page" | "include_archived" | "sort_direction"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("newsFeedCardsList", query, options);
  }

  /** Daily Active Users by Date: DAU series. */
  dailyActiveUsersByDate<T = KpiDataSeriesResponse>(
    query: Params<"length" | "ending_at" | "app_id"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("dailyActiveUsersByDate", query, options);
  }

  /** Monthly Active Users for Last 30 Days: MAU series. */
  monthlyActiveUsersForLast30Days<T = KpiDataSeriesResponse>(
    query: Params<"length" | "ending_at" | "app_id"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("monthlyActiveUsersForLast30Days", query, options);
  }

  /** Daily New Users by Date: new user series. */
  dailyNewUsersByDate<T = KpiDataSeriesResponse>(
    query: Params<"length" | "ending_at" | "app_id"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("dailyNewUsersByDate", query, options);
  }

  /** KPIs for Daily App Uninstalls by Date: uninstall series. */
  kpisForDailyAppUninstallsByDate<T = KpiDataSeriesResponse>(
    query: Params<"length" | "ending_at" | "app_id"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("kpIsForDailyAppUninstallsByDate", query, options);
  }

  /** Get Upcoming Scheduled Campaigns and Canvases. */
  getUpcomingScheduledCampaignsAndCanvases<T = ScheduledBroadcastsResponse>(
    query: Params<"end_time"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("getUpcomingScheduledCampaignsAndCanvases", query, options);
  }

  /** Segment Analytics: size of a segment over time. */
  segmentAnalytics<T = SegmentDataSeriesResponse>(
    query: Params<"segment_id" | "length" | "ending_at"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("segmentAnalytics", query, options);
  }

  /** Segment Details: metadata of one segment. */
  segmentDetails<T = SegmentDetailsResponse>(
    query: Params<"segment_id"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("segmentDetails", query, options);
  }

  /** Segment List: paged list of segments. */
  segmentList<T = SegmentListResponse>(
    query: Params<"page" | "sort_direction"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("segmentList", query, options);
  }

  /** Send Analytics: daily series for one tracked send identifier. */
  sendAnalytics<T = SendDataSeriesResponse>(
    query: Params<"campaign_id" | "send_id" | "length" | "ending_at"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("sendAnalytics", query, options);
  }

  /** App Sessions by Time: session count series. */
  appSessionsByTime<T = SessionDataSeriesResponse>(
    query: Params<"length" | "unit" | "ending_at" | "app_id" | "segment_id"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("appSessionsByTime", query, options);
  }

  /** Subscription Group Status (SMS): state of a user in a subscription group. */
  subscriptionGroupStatus<T = SubscriptionStatusResponse>(
    query: Params<"subscription_group_id" | "external_id" | "phone"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("listUser'sSubscriptionGroupStatusSms", query, options);
  }

  /** Subscription Group (SMS): subscription groups of a user. */
  subscriptionUserStatus<T = SubscriptionUserStatusResponse>(
    query: Params<"external_id" | "limit" | "offset" | "phone"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("listUser'sSubscriptionGroupSms", query, options);
  }

  /** See Email Template Information: metadata of one email template. */
  seeEmailTemplateInformation<T = EmailTemplateInfoResponse>(
    query: Params<"email_template_id"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("seeEmailTemplateInformation", query, options);
  }

  /** List Available Email Templates: paged email template inventory. */
  listAvailableEmailTemplates<T = EmailTemplateListResponse>(
    query: Params<"modified_after" | "modified_before" | "limit" | "offset"> = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.get("listAvailableEmailTemplates", query, options);
  }
}

/** Create a {@link BrazeClient}. */
export function createClient(config: BrazeClientConfig = {}): BrazeClient {
  return new BrazeClient(config);
}
