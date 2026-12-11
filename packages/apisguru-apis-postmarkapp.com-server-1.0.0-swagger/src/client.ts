/**
 * Zero-dependency TypeScript SDK for the Postmark server API
 * (`apisguru-apis-postmarkapp.com-server-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described by one compact row of {@link ROUTES} and the
 * typed methods are installed from that table, which keeps the bundle tiny
 * while preserving 100% of the OpenAPI operations.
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

/**
 * Every operation as `<METHOD> <path> <flag> <operationId>`, where the flag is
 * `Q` for query parameters, `B` for a JSON body and `-` for neither.
 */
export const ROUTES: readonly string[] = [
  "GET /bounces Q getBounces",
  "GET /bounces/{bounceid} - getSingleBounce",
  "PUT /bounces/{bounceid}/activate - activateBounce",
  "GET /bounces/{bounceid}/dump - getBounceDump",
  "GET /deliverystats - getDeliveryStats",
  "POST /email B sendEmail",
  "POST /email/batch B sendEmailBatch",
  "POST /email/batchWithTemplates B sendEmailBatchWithTemplates",
  "POST /email/withTemplate B sendEmailWithTemplate",
  "GET /messages/inbound Q searchInboundMessages",
  "PUT /messages/inbound/{messageid}/bypass - bypassRulesForInboundMessage",
  "GET /messages/inbound/{messageid}/details - getInboundMessageDetails",
  "PUT /messages/inbound/{messageid}/retry - retryInboundMessageProcessing",
  "GET /messages/outbound Q searchOutboundMessages",
  "GET /messages/outbound/clicks Q searchClicksForOutboundMessages",
  "GET /messages/outbound/clicks/{messageid} Q getClicksForSingleOutboundMessage",
  "GET /messages/outbound/opens Q searchOpensForOutboundMessages",
  "GET /messages/outbound/opens/{messageid} Q getOpensForSingleOutboundMessage",
  "GET /messages/outbound/{messageid}/details - getOutboundMessageDetails",
  "GET /messages/outbound/{messageid}/dump - getOutboundMessageDump",
  "GET /server - getCurrentServerConfiguration",
  "PUT /server B editCurrentServerConfiguration",
  "GET /stats/outbound Q getOutboundOverviewStatistics",
  "GET /stats/outbound/bounces Q getBounceCounts",
  "GET /stats/outbound/clicks Q getOutboundClickCounts",
  "GET /stats/outbound/clicks/browserfamilies Q getOutboundClickCountsByBrowserFamily",
  "GET /stats/outbound/clicks/location Q getOutboundClickCountsByLocation",
  "GET /stats/outbound/clicks/platforms Q getOutboundClickCountsByPlatform",
  "GET /stats/outbound/opens Q getOutboundOpenCounts",
  "GET /stats/outbound/opens/emailclients Q getOutboundOpenCountsByEmailClient",
  "GET /stats/outbound/opens/platforms Q getOutboundOpenCountsByPlatform",
  "GET /stats/outbound/sends Q getSentCounts",
  "GET /stats/outbound/spam Q getSpamComplaints",
  "GET /stats/outbound/tracked Q getTrackedEmailCounts",
  "GET /templates Q listTemplates",
  "POST /templates B createTemplate",
  "POST /templates/validate B testTemplateContent",
  "DELETE /templates/{templateIdOrAlias} - deleteTemplate",
  "GET /templates/{templateIdOrAlias} - getSingleTemplate",
  "PUT /templates/{templateIdOrAlias} B updateTemplate",
  "GET /triggers/inboundrules Q listInboundRules",
  "POST /triggers/inboundrules B createInboundRule",
  "DELETE /triggers/inboundrules/{triggerid} - deleteInboundRule",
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

/** Request inputs assembled by the route dispatcher. */
interface CallParts {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

const DEFAULT_BASE_URL = "https://api.postmarkapp.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const QUERY_KEY = /^[A-Za-z0-9_.-]+$/;
const PARAM = /\{([^}]+)\}/g;

/** Every operation of the OpenAPI document, parsed from {@link ROUTES}. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => {
  const [method, path, , operationId] = row.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
});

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

  /**
   * Dispatch one route row `<method> <path> <flag>` with the positional
   * arguments the generated method received: path parameters first, then the
   * query object or the body, then the per-call options.
   */
  dispatch(row: string, args: readonly unknown[]): Promise<unknown> {
    const [method = "", path = "", flag = "-"] = row.split(" ");
    const parts: CallParts = {};
    const names = [...path.matchAll(PARAM)].map((match) => match[1] ?? "");
    if (names.length > 0) {
      const pathParams: Record<string, string | number> = {};
      names.forEach((name, index) => {
        pathParams[name] = args[index] as string | number;
      });
      parts.pathParams = pathParams;
    }
    if (flag === "Q") {
      parts.query = (args[names.length] ?? {}) as Record<string, QueryValue>;
    } else if (flag === "B") {
      parts.body = args[names.length];
    }
    const options = (args[names.length + (flag === "-" ? 0 : 1)] ?? {}) as RequestOptions;
    return this.request(method, path, parts, options);
  }

  private fillPath(path: string, params: Record<string, string | number> | undefined): string {
    return path.replace(PARAM, (_match, key: string) => {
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
    init: CallParts = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(this.fillPath(path, init.pathParams), init.query);
    const payload = this.serialize(init.body);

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

/** A generated operation method. */
type Operation = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

for (const row of ROUTES) {
  const operationId = row.split(" ")[3] ?? "";
  const operation: Operation = function generated(this: OrchidClient, ...args: unknown[]) {
    return this.dispatch(row, args);
  };
  Object.defineProperty(OrchidClient.prototype, operationId, {
    value: operation,
    writable: true,
    configurable: true,
  });
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export * from "./index-tail";

/**
 * Typed surface of the generated operations. This interface merges into
 * {@link OrchidClient} at compile time only: the runtime methods are the
 * table-driven closures installed above, so the declarations cost nothing in
 * the bundle while keeping every call fully typed.
 */
export interface OrchidClient {
  getBounces(params: BouncesListParams, options?: RequestOptions): Promise<BounceSearchResponse>;
  getSingleBounce(bounceid: number, options?: RequestOptions): Promise<BounceInfo>;
  activateBounce(bounceid: number, options?: RequestOptions): Promise<BounceActivationResponse>;
  getBounceDump(bounceid: number, options?: RequestOptions): Promise<MessageDumpResponse>;
  getDeliveryStats(options?: RequestOptions): Promise<DeliveryStatsResponse>;
  sendEmail(body: SendEmailRequest, options?: RequestOptions): Promise<SendEmailResponse>;
  sendEmailBatch(body: SendEmailRequest[], options?: RequestOptions): Promise<SendEmailResponse[]>;
  sendEmailBatchWithTemplates(body: SendEmailTemplatedBatchRequest, options?: RequestOptions): Promise<SendEmailResponse[]>;
  sendEmailWithTemplate(body: EmailWithTemplateRequest, options?: RequestOptions): Promise<SendEmailResponse>;
  searchInboundMessages(params: InboundSearchParams, options?: RequestOptions): Promise<InboundSearchResponse>;
  bypassRulesForInboundMessage(messageid: string, options?: RequestOptions): Promise<StandardResponse>;
  getInboundMessageDetails(messageid: string, options?: RequestOptions): Promise<JsonObject>;
  retryInboundMessageProcessing(messageid: string, options?: RequestOptions): Promise<StandardResponse>;
  searchOutboundMessages(params: OutboundSearchParams, options?: RequestOptions): Promise<OutboundSearchResponse>;
  searchClicksForOutboundMessages(params: EventSearchParams, options?: RequestOptions): Promise<MessageClickSearchResponse>;
  getClicksForSingleOutboundMessage(
    messageid: string,
    params: MessageEventParams,
    options?: RequestOptions
  ): Promise<MessageClickSearchResponse>;
  searchOpensForOutboundMessages(params: EventSearchParams, options?: RequestOptions): Promise<MessageOpenSearchResponse>;
  getOpensForSingleOutboundMessage(
    messageid: string,
    params: MessageEventParams,
    options?: RequestOptions
  ): Promise<MessageOpenSearchResponse>;
  getOutboundMessageDetails(messageid: string, options?: RequestOptions): Promise<JsonObject>;
  getOutboundMessageDump(messageid: string, options?: RequestOptions): Promise<MessageDumpResponse>;
  getCurrentServerConfiguration(options?: RequestOptions): Promise<ServerConfiguration>;
  editCurrentServerConfiguration(body: ServerConfigurationEdit, options?: RequestOptions): Promise<ServerConfiguration>;
  getOutboundOverviewStatistics(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  getBounceCounts(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  getOutboundClickCounts(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  getOutboundClickCountsByBrowserFamily(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  getOutboundClickCountsByLocation(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  getOutboundClickCountsByPlatform(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  getOutboundOpenCounts(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  getOutboundOpenCountsByEmailClient(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  getOutboundOpenCountsByPlatform(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  getSentCounts(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  getSpamComplaints(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  getTrackedEmailCounts(params?: StatsRangeParams, options?: RequestOptions): Promise<JsonObject>;
  listTemplates(params: PageParams, options?: RequestOptions): Promise<TemplateListing>;
  createTemplate(body: TemplateRequest, options?: RequestOptions): Promise<TemplateRecord>;
  testTemplateContent(body: TemplateValidationRequest, options?: RequestOptions): Promise<TemplateValidation>;
  deleteTemplate(templateIdOrAlias: string, options?: RequestOptions): Promise<TemplateDetail>;
  getSingleTemplate(templateIdOrAlias: string, options?: RequestOptions): Promise<TemplateDetail>;
  updateTemplate(templateIdOrAlias: string, body: TemplateRequest, options?: RequestOptions): Promise<TemplateRecord>;
  listInboundRules(params: PageParams, options?: RequestOptions): Promise<InboundRuleList>;
  createInboundRule(body: { Rule: string }, options?: RequestOptions): Promise<InboundRule>;
  deleteInboundRule(triggerid: number, options?: RequestOptions): Promise<StandardResponse>;
}
