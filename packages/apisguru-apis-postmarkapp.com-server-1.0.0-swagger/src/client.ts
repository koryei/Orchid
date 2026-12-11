/**
 * Zero-dependency TypeScript SDK for the Postmark server API
 * (`apisguru-apis-postmarkapp.com-server-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every outbound request is hardened: the origin cannot be overridden, dot
 * segments are refused, headers are CRLF-checked, payloads are depth- and
 * size-bounded, prototype polluting keys are rejected and error messages never
 * contain credentials.
 */
import {
  assertPayloadSize,
  assertSafePath,
  assertSafeStructure,
  MAX_TEXT_LENGTH,
  redact,
  sanitizeHeader,
} from "./guards";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/bounces", operationId: "getBounces" },
  { method: "GET", path: "/bounces/{bounceid}", operationId: "getSingleBounce" },
  { method: "PUT", path: "/bounces/{bounceid}/activate", operationId: "activateBounce" },
  { method: "GET", path: "/bounces/{bounceid}/dump", operationId: "getBounceDump" },
  { method: "GET", path: "/deliverystats", operationId: "getDeliveryStats" },
  { method: "POST", path: "/email", operationId: "sendEmail" },
  { method: "POST", path: "/email/batch", operationId: "sendEmailBatch" },
  { method: "POST", path: "/email/batchWithTemplates", operationId: "sendEmailBatchWithTemplates" },
  { method: "POST", path: "/email/withTemplate", operationId: "sendEmailWithTemplate" },
  { method: "GET", path: "/messages/inbound", operationId: "searchInboundMessages" },
  { method: "PUT", path: "/messages/inbound/{messageid}/bypass", operationId: "bypassRulesForInboundMessage" },
  { method: "GET", path: "/messages/inbound/{messageid}/details", operationId: "getInboundMessageDetails" },
  { method: "PUT", path: "/messages/inbound/{messageid}/retry", operationId: "retryInboundMessageProcessing" },
  { method: "GET", path: "/messages/outbound", operationId: "searchOutboundMessages" },
  { method: "GET", path: "/messages/outbound/clicks", operationId: "searchClicksForOutboundMessages" },
  { method: "GET", path: "/messages/outbound/clicks/{messageid}", operationId: "getClicksForSingleOutboundMessage" },
  { method: "GET", path: "/messages/outbound/opens", operationId: "searchOpensForOutboundMessages" },
  { method: "GET", path: "/messages/outbound/opens/{messageid}", operationId: "getOpensForSingleOutboundMessage" },
  { method: "GET", path: "/messages/outbound/{messageid}/details", operationId: "getOutboundMessageDetails" },
  { method: "GET", path: "/messages/outbound/{messageid}/dump", operationId: "getOutboundMessageDump" },
  { method: "GET", path: "/server", operationId: "getCurrentServerConfiguration" },
  { method: "PUT", path: "/server", operationId: "editCurrentServerConfiguration" },
  { method: "GET", path: "/stats/outbound", operationId: "getOutboundOverviewStatistics" },
  { method: "GET", path: "/stats/outbound/bounces", operationId: "getBounceCounts" },
  { method: "GET", path: "/stats/outbound/clicks", operationId: "getOutboundClickCounts" },
  { method: "GET", path: "/stats/outbound/clicks/browserfamilies", operationId: "getOutboundClickCountsByBrowserFamily" },
  { method: "GET", path: "/stats/outbound/clicks/location", operationId: "getOutboundClickCountsByLocation" },
  { method: "GET", path: "/stats/outbound/clicks/platforms", operationId: "getOutboundClickCountsByPlatform" },
  { method: "GET", path: "/stats/outbound/opens", operationId: "getOutboundOpenCounts" },
  { method: "GET", path: "/stats/outbound/opens/emailclients", operationId: "getOutboundOpenCountsByEmailClient" },
  { method: "GET", path: "/stats/outbound/opens/platforms", operationId: "getOutboundOpenCountsByPlatform" },
  { method: "GET", path: "/stats/outbound/sends", operationId: "getSentCounts" },
  { method: "GET", path: "/stats/outbound/spam", operationId: "getSpamComplaints" },
  { method: "GET", path: "/stats/outbound/tracked", operationId: "getTrackedEmailCounts" },
  { method: "GET", path: "/templates", operationId: "listTemplates" },
  { method: "POST", path: "/templates", operationId: "createTemplate" },
  { method: "POST", path: "/templates/validate", operationId: "testTemplateContent" },
  { method: "DELETE", path: "/templates/{templateIdOrAlias}", operationId: "deleteTemplate" },
  { method: "GET", path: "/templates/{templateIdOrAlias}", operationId: "getSingleTemplate" },
  { method: "PUT", path: "/templates/{templateIdOrAlias}", operationId: "updateTemplate" },
  { method: "GET", path: "/triggers/inboundrules", operationId: "listInboundRules" },
  { method: "POST", path: "/triggers/inboundrules", operationId: "createInboundRule" },
  { method: "DELETE", path: "/triggers/inboundrules/{triggerid}", operationId: "deleteInboundRule" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value as returned by the Postmark API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object as returned by the Postmark API. */
export type JsonObject = { [key: string]: JsonValue };

/** Link-tracking mode accepted by several operations. */
export type TrackLinks = "None" | "HtmlAndText" | "HtmlOnly" | "TextOnly";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.postmarkapp.com`. */
  baseUrl?: string;
  /** Server token sent as the `X-Postmark-Server-Token` header. */
  serverToken?: string;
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

/** Standard Postmark error envelope. */
export type StandardResponse = { ErrorCode?: number; Message?: string };

/** Response returned when an email is accepted for delivery. */
export type SendEmailResponse = {
  ErrorCode?: number;
  Message?: string;
  MessageID?: string;
  SubmittedAt?: string;
  To?: string;
};

/** Attachment payload for an email. */
export type Attachment = { Name: string; Content: string; ContentType?: string; ContentID?: string };

/** Single message header. */
export type MessageHeader = { Name: string; Value: string };

/** Body of `POST /email`. */
export type SendEmailRequest = {
  From: string;
  To: string;
  Subject?: string;
  HtmlBody?: string;
  TextBody?: string;
  Cc?: string;
  Bcc?: string;
  ReplyTo?: string;
  Tag?: string;
  TrackOpens?: boolean;
  TrackLinks?: TrackLinks;
  Headers?: MessageHeader[];
  Attachments?: Attachment[];
};

/** Body of `POST /email/withTemplate`. */
export type EmailWithTemplateRequest = {
  TemplateId?: number;
  TemplateAlias?: string;
  TemplateModel: JsonObject;
  To: string;
  From: string;
  Bcc?: string;
  Cc?: string;
  ReplyTo?: string;
  Tag?: string;
  TrackOpens?: boolean;
  TrackLinks?: TrackLinks;
  InlineCss?: boolean;
  Headers?: MessageHeader[];
  Attachments?: Attachment[];
};

/** Body of `POST /email/batchWithTemplates`. */
export type SendEmailTemplatedBatchRequest = { Messages: EmailWithTemplateRequest[] };

/** Body shared by `POST /templates` and `PUT /templates/{templateIdOrAlias}`. */
export type TemplateRequest = {
  Name?: string;
  Subject?: string;
  HtmlBody?: string;
  TextBody?: string;
  Alias?: string;
};

/** Body of `POST /templates/validate`. */
export type TemplateValidationRequest = {
  Subject?: string;
  HtmlBody?: string;
  TextBody?: string;
  TestRenderModel?: JsonObject;
  InlineCssForHtmlTestRender?: boolean;
};

/** Body of `PUT /server`. */
export type ServerConfigurationEdit = {
  Name?: string;
  Color?: "purple" | "blue" | "turqoise" | "green" | "red" | "yellow" | "grey";
  SmtpApiActivated?: boolean;
  RawEmailEnabled?: boolean;
  DeliveryHookUrl?: string;
  InboundHookUrl?: string;
  BounceHookUrl?: string;
  OpenHookUrl?: string;
  ClickHookUrl?: string;
  PostFirstOpenOnly?: boolean;
  TrackOpens?: boolean;
  TrackLinks?: TrackLinks;
  InboundDomain?: string;
  InboundSpamThreshold?: number;
};

/** Bounce type filter accepted by `GET /bounces`. */
export type BounceType =
  | "HardBounce"
  | "Transient"
  | "Unsubscribe"
  | "Subscribe"
  | "AutoResponder"
  | "AddressChange"
  | "DnsError"
  | "SpamNotification"
  | "OpenRelayTest"
  | "Unknown"
  | "SoftBounce"
  | "VirusNotification"
  | "MailFrontier Matador."
  | "BadEmailAddress"
  | "SpamComplaint"
  | "ManuallyDeactivated"
  | "Unconfirmed"
  | "Blocked"
  | "SMTPApiError"
  | "InboundError"
  | "DMARCPolicy"
  | "TemplateRenderingFailed";

/** Query parameters of `GET /bounces`. */
export type BouncesListParams = {
  count: number;
  offset: number;
  type?: BounceType;
  inactive?: boolean;
  emailFilter?: string;
  messageID?: string;
  tag?: string;
  todate?: string;
  fromdate?: string;
};

/** Query parameters of `GET /messages/inbound`. */
export type InboundSearchParams = {
  count: number;
  offset: number;
  recipient?: string;
  fromemail?: string;
  subject?: string;
  mailboxhash?: string;
  tag?: string;
  status?: "blocked" | "processed" | "queued" | "failed" | "scheduled";
  todate?: string;
  fromdate?: string;
};

/** Query parameters of `GET /messages/outbound`. */
export type OutboundSearchParams = {
  count: number;
  offset: number;
  recipient?: string;
  fromemail?: string;
  tag?: string;
  status?: "queued" | "sent";
  todate?: string;
  fromdate?: string;
};

/** Query parameters shared by the click/opens search operations. */
export type EventSearchParams = {
  count: number;
  offset: number;
  recipient?: string;
  tag?: string;
  client_name?: string;
  client_company?: string;
  client_family?: string;
  os_name?: string;
  os_family?: string;
  os_company?: string;
  platform?: string;
  country?: string;
  region?: string;
  city?: string;
};

/** Query parameters for the single-message click/opens operations. */
export type MessageEventParams = { count: number; offset: number };

/** Query parameters shared by the stats operations. */
export type StatsRangeParams = { tag?: string; fromdate?: string; todate?: string };

/** Query parameters of `GET /templates` and `GET /triggers/inboundrules`. */
export type PageParams = { count: number; offset: number };

/** A Postmark bounce record. */
export type BounceInfo = {
  ID?: string;
  Type?: string;
  TypeCode?: number;
  Details?: string;
  Email?: string;
  BouncedAt?: string;
  DumpAvailable?: boolean;
  Inactive?: boolean;
  CanActivate?: boolean;
  Subject?: string;
  Content?: string;
  Name?: string;
  Tag?: string;
  MessageID?: string;
  Description?: string;
};

/** Response of `GET /bounces`. */
export type BounceSearchResponse = { TotalCount?: number; Bounces?: BounceInfo[] };

/** Response of `PUT /bounces/{bounceid}/activate`. */
export type BounceActivationResponse = { Message?: string; Bounce?: BounceInfo };

/** Response of `GET /deliverystats`. */
export type DeliveryStatsResponse = {
  InactiveMails?: number;
  Bounces?: { Name?: string; Count?: number; Type?: string }[];
};

/** Response of the inbound message search. */
export type InboundSearchResponse = { TotalCount?: number; InboundMessages?: JsonObject[] };

/** Response of the outbound message search. */
export type OutboundSearchResponse = { TotalCount?: number; Messages?: JsonObject[] };

/** Response of the message click search operations. */
export type MessageClickSearchResponse = { TotalCount?: number; Clicks?: JsonObject[] };

/** Response of the message open search operations. */
export type MessageOpenSearchResponse = { TotalCount?: number; Opens?: JsonObject[] };

/** Response of the server configuration operations. */
export type ServerConfiguration = {
  ID?: number;
  Name?: string;
  Color?: string;
  SmtpApiActivated?: boolean;
  RawEmailEnabled?: boolean;
  DeliveryHookUrl?: string;
  InboundAddress?: string;
  InboundHookUrl?: string;
  BounceHookUrl?: string;
  OpenHookUrl?: string;
  ClickHookUrl?: string;
  PostFirstOpenOnly?: boolean;
  TrackOpens?: boolean;
  TrackLinks?: string;
  InboundDomain?: string;
  InboundHash?: string;
  InboundSpamThreshold?: number;
  ApiTokens?: string[];
  ServerLink?: string;
};

/** Basic template record. */
export type TemplateRecord = { TemplateId?: number; Name?: string; Alias?: string; Active?: boolean };

/** Full template detail. */
export type TemplateDetail = TemplateRecord & {
  AssociatedServerId?: number;
  Subject?: string;
  HtmlBody?: string;
  TextBody?: string;
};

/** Response of `GET /templates`. */
export type TemplateListing = { TotalCount?: number; Templates?: TemplateRecord[] };

/** Response of `POST /templates/validate`. */
export type TemplateValidation = {
  AllContentIsValid?: boolean;
  HtmlBody?: JsonObject;
  TextBody?: JsonObject;
  Subject?: JsonObject;
  SuggestedTemplateModel?: JsonObject;
};

/** Inbound rule record. */
export type InboundRule = { ID?: number; Rule?: string };

/** Response of `GET /triggers/inboundrules`. */
export type InboundRuleList = { TotalCount?: number; InboundRules?: InboundRule[] };

/** Response of `GET /bounces/{bounceid}/dump` and the outbound dump. */
export type MessageDumpResponse = { Body?: string };

const DEFAULT_BASE_URL = "https://api.postmarkapp.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const QUERY_KEY = /^[A-Za-z0-9_.-]+$/;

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

/** Extra request inputs used by {@link OrchidClient}. */
export interface RequestInit_ {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/**
 * Typed client for the Postmark server API.
 *
 * @example
 * const client = new OrchidClient({ serverToken: process.env.POSTMARK_TOKEN });
 * const config = await client.getCurrentServerConfiguration();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly serverToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.serverToken = options.serverToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Credentials that must never appear in an error message or a log line. */
  private secrets(): string[] {
    const list: string[] = [];
    if (this.serverToken !== undefined) {
      list.push(this.serverToken);
    }
    for (const value of Object.values(this.headers)) {
      list.push(value);
    }
    return list;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects non-HTTP protocols, origin overrides, control characters, back
   * slashes and dot segments, and validates every query key and value.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertSafePath(relative);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const parsedBase = new URL(base);
    if (url.origin !== parsedBase.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const prefix = parsedBase.pathname.replace(/\/+$/, "");
    if (prefix.length > 0 && url.pathname !== prefix && !url.pathname.startsWith(`${prefix}/`)) {
      throw new Error("URL path escapes the configured base path");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        if (!QUERY_KEY.test(key)) {
          throw new Error("Invalid query parameter name");
        }
        const text = String(value);
        if (text.length > MAX_TEXT_LENGTH) {
          throw new Error("Query parameter too long");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `GET /bounces` — search the bounces of the server. */
  async getBounces(params: BouncesListParams, options: RequestOptions = {}): Promise<BounceSearchResponse> {
    return this.request<BounceSearchResponse>("GET", "/bounces", { query: params }, options);
  }

  /** `GET /bounces/{bounceid}` — retrieve a single bounce. */
  async getSingleBounce(bounceid: number, options: RequestOptions = {}): Promise<BounceInfo> {
    return this.request<BounceInfo>("GET", "/bounces/{bounceid}", { pathParams: { bounceid } }, options);
  }

  /** `PUT /bounces/{bounceid}/activate` — reactivate a bounce. */
  async activateBounce(bounceid: number, options: RequestOptions = {}): Promise<BounceActivationResponse> {
    return this.request<BounceActivationResponse>(
      "PUT",
      "/bounces/{bounceid}/activate",
      { pathParams: { bounceid } },
      options
    );
  }

  /** `GET /bounces/{bounceid}/dump` — raw SMTP dump of a bounce. */
  async getBounceDump(bounceid: number, options: RequestOptions = {}): Promise<MessageDumpResponse> {
    return this.request<MessageDumpResponse>("GET", "/bounces/{bounceid}/dump", { pathParams: { bounceid } }, options);
  }

  /** `GET /deliverystats` — delivery statistics for the server. */
  async getDeliveryStats(options: RequestOptions = {}): Promise<DeliveryStatsResponse> {
    return this.request<DeliveryStatsResponse>("GET", "/deliverystats", {}, options);
  }

  /** `POST /email` — send a single email. */
  async sendEmail(body: SendEmailRequest, options: RequestOptions = {}): Promise<SendEmailResponse> {
    return this.request<SendEmailResponse>("POST", "/email", { body }, options);
  }

  /** `POST /email/batch` — send a batch of emails. */
  async sendEmailBatch(body: SendEmailRequest[], options: RequestOptions = {}): Promise<SendEmailResponse[]> {
    return this.request<SendEmailResponse[]>("POST", "/email/batch", { body }, options);
  }

  /** `POST /email/batchWithTemplates` — send a templated batch. */
  async sendEmailBatchWithTemplates(
    body: SendEmailTemplatedBatchRequest,
    options: RequestOptions = {}
  ): Promise<SendEmailResponse[]> {
    return this.request<SendEmailResponse[]>("POST", "/email/batchWithTemplates", { body }, options);
  }

  /** `POST /email/withTemplate` — send an email rendered from a template. */
  async sendEmailWithTemplate(
    body: EmailWithTemplateRequest,
    options: RequestOptions = {}
  ): Promise<SendEmailResponse> {
    return this.request<SendEmailResponse>("POST", "/email/withTemplate", { body }, options);
  }

  /** `GET /messages/inbound` — search inbound messages. */
  async searchInboundMessages(
    params: InboundSearchParams,
    options: RequestOptions = {}
  ): Promise<InboundSearchResponse> {
    return this.request<InboundSearchResponse>("GET", "/messages/inbound", { query: params }, options);
  }

  /** `PUT /messages/inbound/{messageid}/bypass` — bypass inbound rules. */
  async bypassRulesForInboundMessage(messageid: string, options: RequestOptions = {}): Promise<StandardResponse> {
    return this.request<StandardResponse>(
      "PUT",
      "/messages/inbound/{messageid}/bypass",
      { pathParams: { messageid } },
      options
    );
  }

  /** `GET /messages/inbound/{messageid}/details` — inbound message details. */
  async getInboundMessageDetails(messageid: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/messages/inbound/{messageid}/details",
      { pathParams: { messageid } },
      options
    );
  }

  /** `PUT /messages/inbound/{messageid}/retry` — retry inbound processing. */
  async retryInboundMessageProcessing(messageid: string, options: RequestOptions = {}): Promise<StandardResponse> {
    return this.request<StandardResponse>(
      "PUT",
      "/messages/inbound/{messageid}/retry",
      { pathParams: { messageid } },
      options
    );
  }

  /** `GET /messages/outbound` — search outbound messages. */
  async searchOutboundMessages(
    params: OutboundSearchParams,
    options: RequestOptions = {}
  ): Promise<OutboundSearchResponse> {
    return this.request<OutboundSearchResponse>("GET", "/messages/outbound", { query: params }, options);
  }

  /** `GET /messages/outbound/clicks` — search click events. */
  async searchClicksForOutboundMessages(
    params: EventSearchParams,
    options: RequestOptions = {}
  ): Promise<MessageClickSearchResponse> {
    return this.request<MessageClickSearchResponse>("GET", "/messages/outbound/clicks", { query: params }, options);
  }

  /** `GET /messages/outbound/clicks/{messageid}` — clicks of one message. */
  async getClicksForSingleOutboundMessage(
    messageid: string,
    params: MessageEventParams,
    options: RequestOptions = {}
  ): Promise<MessageClickSearchResponse> {
    return this.request<MessageClickSearchResponse>(
      "GET",
      "/messages/outbound/clicks/{messageid}",
      { pathParams: { messageid }, query: params },
      options
    );
  }

  /** `GET /messages/outbound/opens` — search open events. */
  async searchOpensForOutboundMessages(
    params: EventSearchParams,
    options: RequestOptions = {}
  ): Promise<MessageOpenSearchResponse> {
    return this.request<MessageOpenSearchResponse>("GET", "/messages/outbound/opens", { query: params }, options);
  }

  /** `GET /messages/outbound/opens/{messageid}` — opens of one message. */
  async getOpensForSingleOutboundMessage(
    messageid: string,
    params: MessageEventParams,
    options: RequestOptions = {}
  ): Promise<MessageOpenSearchResponse> {
    return this.request<MessageOpenSearchResponse>(
      "GET",
      "/messages/outbound/opens/{messageid}",
      { pathParams: { messageid }, query: params },
      options
    );
  }

  /** `GET /messages/outbound/{messageid}/details` — outbound message details. */
  async getOutboundMessageDetails(messageid: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/messages/outbound/{messageid}/details",
      { pathParams: { messageid } },
      options
    );
  }

  /** `GET /messages/outbound/{messageid}/dump` — outbound message dump. */
  async getOutboundMessageDump(messageid: string, options: RequestOptions = {}): Promise<MessageDumpResponse> {
    return this.request<MessageDumpResponse>(
      "GET",
      "/messages/outbound/{messageid}/dump",
      { pathParams: { messageid } },
      options
    );
  }

  /** `GET /server` — current server configuration. */
  async getCurrentServerConfiguration(options: RequestOptions = {}): Promise<ServerConfiguration> {
    return this.request<ServerConfiguration>("GET", "/server", {}, options);
  }

  /** `PUT /server` — edit the current server configuration. */
  async editCurrentServerConfiguration(
    body: ServerConfigurationEdit,
    options: RequestOptions = {}
  ): Promise<ServerConfiguration> {
    return this.request<ServerConfiguration>("PUT", "/server", { body }, options);
  }

  /** `GET /stats/outbound` — outbound overview statistics. */
  async getOutboundOverviewStatistics(
    params: StatsRangeParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound", { query: params }, options);
  }

  /** `GET /stats/outbound/bounces` — bounce counts. */
  async getBounceCounts(params: StatsRangeParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound/bounces", { query: params }, options);
  }

  /** `GET /stats/outbound/clicks` — click counts. */
  async getOutboundClickCounts(params: StatsRangeParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound/clicks", { query: params }, options);
  }

  /** `GET /stats/outbound/clicks/browserfamilies` — clicks by browser family. */
  async getOutboundClickCountsByBrowserFamily(
    params: StatsRangeParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound/clicks/browserfamilies", { query: params }, options);
  }

  /** `GET /stats/outbound/clicks/location` — clicks by location. */
  async getOutboundClickCountsByLocation(
    params: StatsRangeParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound/clicks/location", { query: params }, options);
  }

  /** `GET /stats/outbound/clicks/platforms` — clicks by platform. */
  async getOutboundClickCountsByPlatform(
    params: StatsRangeParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound/clicks/platforms", { query: params }, options);
  }

  /** `GET /stats/outbound/opens` — open counts. */
  async getOutboundOpenCounts(params: StatsRangeParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound/opens", { query: params }, options);
  }

  /** `GET /stats/outbound/opens/emailclients` — opens by email client. */
  async getOutboundOpenCountsByEmailClient(
    params: StatsRangeParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound/opens/emailclients", { query: params }, options);
  }

  /** `GET /stats/outbound/opens/platforms` — opens by platform. */
  async getOutboundOpenCountsByPlatform(
    params: StatsRangeParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound/opens/platforms", { query: params }, options);
  }

  /** `GET /stats/outbound/sends` — sent counts. */
  async getSentCounts(params: StatsRangeParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound/sends", { query: params }, options);
  }

  /** `GET /stats/outbound/spam` — spam complaint counts. */
  async getSpamComplaints(params: StatsRangeParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound/spam", { query: params }, options);
  }

  /** `GET /stats/outbound/tracked` — tracked email counts. */
  async getTrackedEmailCounts(params: StatsRangeParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/stats/outbound/tracked", { query: params }, options);
  }

  /** `GET /templates` — list templates of the server. */
  async listTemplates(params: PageParams, options: RequestOptions = {}): Promise<TemplateListing> {
    return this.request<TemplateListing>("GET", "/templates", { query: params }, options);
  }

  /** `POST /templates` — create a template. */
  async createTemplate(body: TemplateRequest, options: RequestOptions = {}): Promise<TemplateRecord> {
    return this.request<TemplateRecord>("POST", "/templates", { body }, options);
  }

  /** `POST /templates/validate` — validate template content. */
  async testTemplateContent(
    body: TemplateValidationRequest,
    options: RequestOptions = {}
  ): Promise<TemplateValidation> {
    return this.request<TemplateValidation>("POST", "/templates/validate", { body }, options);
  }

  /** `DELETE /templates/{templateIdOrAlias}` — delete a template. */
  async deleteTemplate(templateIdOrAlias: string, options: RequestOptions = {}): Promise<TemplateDetail> {
    return this.request<TemplateDetail>(
      "DELETE",
      "/templates/{templateIdOrAlias}",
      { pathParams: { templateIdOrAlias } },
      options
    );
  }

  /** `GET /templates/{templateIdOrAlias}` — retrieve a template. */
  async getSingleTemplate(templateIdOrAlias: string, options: RequestOptions = {}): Promise<TemplateDetail> {
    return this.request<TemplateDetail>(
      "GET",
      "/templates/{templateIdOrAlias}",
      { pathParams: { templateIdOrAlias } },
      options
    );
  }

  /** `PUT /templates/{templateIdOrAlias}` — update a template. */
  async updateTemplate(
    templateIdOrAlias: string,
    body: TemplateRequest,
    options: RequestOptions = {}
  ): Promise<TemplateRecord> {
    return this.request<TemplateRecord>(
      "PUT",
      "/templates/{templateIdOrAlias}",
      { pathParams: { templateIdOrAlias }, body },
      options
    );
  }

  /** `GET /triggers/inboundrules` — list inbound rules. */
  async listInboundRules(params: PageParams, options: RequestOptions = {}): Promise<InboundRuleList> {
    return this.request<InboundRuleList>("GET", "/triggers/inboundrules", { query: params }, options);
  }

  /** `POST /triggers/inboundrules` — create an inbound rule. */
  async createInboundRule(body: { Rule: string }, options: RequestOptions = {}): Promise<InboundRule> {
    return this.request<InboundRule>("POST", "/triggers/inboundrules", { body }, options);
  }

  /** `DELETE /triggers/inboundrules/{triggerid}` — delete an inbound rule. */
  async deleteInboundRule(triggerid: number, options: RequestOptions = {}): Promise<StandardResponse> {
    return this.request<StandardResponse>(
      "DELETE",
      "/triggers/inboundrules/{triggerid}",
      { pathParams: { triggerid } },
      options
    );
  }

  private fillPath(path: string, params: Record<string, string | number> | undefined): string {
    return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params?.[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(String(value));
    });
  }

  /** Serialise and validate a request payload before it leaves the process. */
  private serialize(body: unknown): string | undefined {
    if (body === undefined) {
      return undefined;
    }
    assertSafeStructure(body);
    const payload = JSON.stringify(body);
    assertPayloadSize(payload);
    return payload;
  }

  private async request<T>(
    method: string,
    path: string,
    init: RequestInit_ = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(this.fillPath(path, init.pathParams), init.query);
    const payload = this.serialize(init.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          const safe = sanitizeHeader(key, value);
          headers.set(safe.name, safe.value);
        }
        headers.set("Accept", "application/json");
        if (this.serverToken !== undefined) {
          const safe = sanitizeHeader("X-Postmark-Server-Token", this.serverToken);
          headers.set(safe.name, safe.value);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
        throw this.redactError(error, method, path);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.redactError(lastError, method, path);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /**
   * Rebuild a transport error so that neither the message nor the cause can
   * carry a credential out of the process.
   */
  private redactError(error: unknown, method: string, path: string): Error {
    const raw = error instanceof Error ? error.message : "Request failed";
    const message = redact(raw, this.secrets());
    return new Error(`${message} (${method} ${path})`);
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

export * from "./index-tail";
