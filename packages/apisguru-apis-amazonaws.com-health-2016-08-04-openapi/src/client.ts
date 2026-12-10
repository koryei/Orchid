/**
 * Zero-dependency TypeScript SDK for the AWS Health APIs and Notifications
 * service (2016-08-04).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers,
 * AbortController and Web Crypto (for optional SigV4 request signing). Every
 * operation is a JSON POST whose path selects the operation, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-health-2016-08-04-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  query?: Record<string, string | number | undefined>;
}

/** Long-lived or temporary AWS credentials used for SigV4 signing. */
export interface AwsCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
}

/** Configuration for {@link HealthClient}. */
export interface HealthClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  credentials?: AwsCredentials;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  now?: () => Date;
}

/** Error thrown for every non-2xx response. */
export class HealthApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "HealthApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_NAME = "health";
export const TARGET_PREFIX = "AWSHealth_20160804";
export const DEFAULT_BASE_URL = `https://health.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Event status code. */
export type EventStatusCode = "open" | "closed" | "upcoming";
/** Event type category. */
export type EventTypeCategory = "issue" | "accountNotification" | "scheduledChange" | "investigation";
/** Scope of an event. */
export type EventScopeCode = "PUBLIC" | "ACCOUNT_SPECIFIC" | "NONE";
/** Entity status code. */
export type EntityStatusCode = "IMPAIRED" | "UNIMPAIRED" | "UNKNOWN";
/** Aggregate field supported by DescribeEventAggregates. */
export type EventAggregateField = "eventTypeCategory";
/** Opaque pagination token. */
export type NextToken = string;
/** Event ARN identifier. */
export type EventArn = string;
/** 12 digit AWS account identifier. */
export type AccountId = string;

/** A time range used to filter events and entities. */
export interface DateTimeRange {
  from?: string;
  to?: string;
}

/** Filter values for DescribeAffectedEntities. */
export interface EntityFilter {
  eventArns: EventArn[];
  entityArns?: string[];
  entityValues?: string[];
  lastUpdatedTimes?: DateTimeRange[];
  tags?: Array<Record<string, string>>;
  statusCodes?: EntityStatusCode[];
}

/** Filter values for DescribeEvents and DescribeEventAggregates. */
export interface EventFilter {
  eventArns?: EventArn[];
  eventTypeCodes?: string[];
  services?: string[];
  regions?: string[];
  availabilityZones?: string[];
  startTimes?: DateTimeRange[];
  endTimes?: DateTimeRange[];
  lastUpdatedTimes?: DateTimeRange[];
  entityArns?: string[];
  entityValues?: string[];
  eventTypeCategories?: EventTypeCategory[];
  tags?: Array<Record<string, string>>;
  eventStatusCodes?: EventStatusCode[];
}

/** Filter values for DescribeEventTypes. */
export interface EventTypeFilter {
  eventTypeCodes?: string[];
  services?: string[];
  eventTypeCategories?: EventTypeCategory[];
}

/** Filter values for DescribeEventsForOrganization. */
export interface OrganizationEventFilter {
  eventTypeCodes?: string[];
  awsAccountIds?: AccountId[];
  services?: string[];
  regions?: string[];
  startTime?: DateTimeRange;
  endTime?: DateTimeRange;
  lastUpdatedTime?: DateTimeRange;
  entityArns?: string[];
  entityValues?: string[];
  eventTypeCategories?: EventTypeCategory[];
  eventStatusCodes?: EventStatusCode[];
}

/** Account scoped event selector used by the organization operations. */
export interface EventAccountFilter {
  eventArn: EventArn;
  awsAccountId?: AccountId;
}

/** Summary information about a Health event. */
export interface Event {
  arn?: EventArn;
  service?: string;
  eventTypeCode?: string;
  eventTypeCategory?: EventTypeCategory;
  region?: string;
  availabilityZone?: string;
  startTime?: string;
  endTime?: string;
  lastUpdatedTime?: string;
  statusCode?: EventStatusCode;
  eventScopeCode?: EventScopeCode;
}

/** Summary information about an event returned for an organization. */
export interface OrganizationEvent {
  arn?: EventArn;
  service?: string;
  eventTypeCode?: string;
  eventTypeCategory?: EventTypeCategory;
  eventScopeCode?: EventScopeCode;
  region?: string;
  startTime?: string;
  endTime?: string;
  lastUpdatedTime?: string;
  statusCode?: EventStatusCode;
}

/** An entity affected by a Health event. */
export interface AffectedEntity {
  entityArn?: string;
  eventArn?: EventArn;
  entityValue?: string;
  entityUrl?: string;
  awsAccountId?: AccountId;
  lastUpdatedTime?: string;
  statusCode?: EntityStatusCode;
  tags?: Record<string, string>;
}

/** Detailed description of an event. */
export interface EventDescription {
  latestDescription?: string;
}

/** Detailed information about a single event. */
export interface EventDetails {
  event?: Event;
  eventDescription?: EventDescription;
  eventMetadata?: Record<string, string>;
}

/** Detailed information about an organization event. */
export interface OrganizationEventDetails {
  awsAccountId?: AccountId;
  event?: Event;
  eventDescription?: EventDescription;
  eventMetadata?: Record<string, string>;
}

/** Error entry for events that could not be retrieved. */
export interface EventDetailsErrorItem {
  eventArn?: EventArn;
  errorName?: string;
  errorMessage?: string;
}

/** Error entry for organization entities that could not be processed. */
export interface OrganizationAffectedEntitiesErrorItem {
  awsAccountId?: AccountId;
  eventArn?: EventArn;
  errorName?: string;
  errorMessage?: string;
}

/** Metadata about a Health event type. */
export interface EventType {
  service?: string;
  code?: string;
  category?: EventTypeCategory;
}

/** Number of entities affected by an event. */
export interface EntityAggregate {
  eventArn?: EventArn;
  count?: number;
}

/** Number of events of an aggregate value. */
export interface EventAggregate {
  aggregateValue?: string;
  count?: number;
}

export interface DescribeAffectedAccountsForOrganizationRequest extends JsonObject {
  eventArn: EventArn;
  nextToken?: NextToken;
  maxResults?: number;
}

export interface DescribeAffectedAccountsForOrganizationResponse extends JsonObject {
  affectedAccounts?: AccountId[];
  eventScopeCode?: EventScopeCode;
  nextToken?: NextToken;
}

export interface DescribeAffectedEntitiesRequest extends JsonObject {
  filter: EntityFilter;
  locale?: string;
  nextToken?: NextToken;
  maxResults?: number;
}

export interface DescribeAffectedEntitiesResponse extends JsonObject {
  entities?: AffectedEntity[];
  nextToken?: NextToken;
}

export interface DescribeAffectedEntitiesForOrganizationRequest extends JsonObject {
  organizationEntityFilters: EventAccountFilter[];
  locale?: string;
  nextToken?: NextToken;
  maxResults?: number;
}

export interface DescribeAffectedEntitiesForOrganizationResponse extends JsonObject {
  entities?: AffectedEntity[];
  failedSet?: OrganizationAffectedEntitiesErrorItem[];
  nextToken?: NextToken;
}

export interface DescribeEntityAggregatesRequest extends JsonObject {
  eventArns?: EventArn[];
}

export interface DescribeEntityAggregatesResponse extends JsonObject {
  entityAggregates?: EntityAggregate[];
}

export interface DescribeEventAggregatesRequest extends JsonObject {
  filter?: EventFilter;
  aggregateField: EventAggregateField;
  maxResults?: number;
  nextToken?: NextToken;
}

export interface DescribeEventAggregatesResponse extends JsonObject {
  eventAggregates?: EventAggregate[];
  nextToken?: NextToken;
}

export interface DescribeEventDetailsRequest extends JsonObject {
  eventArns: EventArn[];
  locale?: string;
}

export interface DescribeEventDetailsResponse extends JsonObject {
  successfulSet?: EventDetails[];
  failedSet?: EventDetailsErrorItem[];
}

export interface DescribeEventDetailsForOrganizationRequest extends JsonObject {
  organizationEventDetailFilters: EventAccountFilter[];
  locale?: string;
}

export interface DescribeEventDetailsForOrganizationResponse extends JsonObject {
  successfulSet?: OrganizationEventDetails[];
  failedSet?: Array<{
    awsAccountId?: AccountId;
    eventArn?: EventArn;
    errorName?: string;
    errorMessage?: string;
  }>;
}

export interface DescribeEventTypesRequest extends JsonObject {
  filter?: EventTypeFilter;
  locale?: string;
  nextToken?: NextToken;
  maxResults?: number;
}

export interface DescribeEventTypesResponse extends JsonObject {
  eventTypes?: EventType[];
  nextToken?: NextToken;
}

export interface DescribeEventsRequest extends JsonObject {
  filter?: EventFilter;
  nextToken?: NextToken;
  maxResults?: number;
  locale?: string;
}

export interface DescribeEventsResponse extends JsonObject {
  events?: Event[];
  nextToken?: NextToken;
}

export interface DescribeEventsForOrganizationRequest extends JsonObject {
  filter?: OrganizationEventFilter;
  nextToken?: NextToken;
  maxResults?: number;
  locale?: string;
}

export interface DescribeEventsForOrganizationResponse extends JsonObject {
  events?: OrganizationEvent[];
  nextToken?: NextToken;
}

export interface DescribeHealthServiceStatusForOrganizationRequest extends JsonObject {
  [key: string]: unknown;
}

export interface DescribeHealthServiceStatusForOrganizationResponse extends JsonObject {
  healthServiceAccessStatusForOrganization?: string;
}

/** Body of the DisableHealthServiceAccessForOrganization operation. */
export type DisableHealthServiceAccessForOrganizationRequest = JsonObject;
/** Response of the DisableHealthServiceAccessForOrganization operation. */
export type DisableHealthServiceAccessForOrganizationResponse = JsonObject;
/** Body of the EnableHealthServiceAccessForOrganization operation. */
export type EnableHealthServiceAccessForOrganizationRequest = JsonObject;
/** Response of the EnableHealthServiceAccessForOrganization operation. */
export type EnableHealthServiceAccessForOrganizationResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeAffectedAccountsForOrganization",
    operationId: "DescribeAffectedAccountsForOrganization",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeAffectedEntities",
    operationId: "DescribeAffectedEntities",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeAffectedEntitiesForOrganization",
    operationId: "DescribeAffectedEntitiesForOrganization",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEntityAggregates",
    operationId: "DescribeEntityAggregates",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEventAggregates",
    operationId: "DescribeEventAggregates",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEventDetails",
    operationId: "DescribeEventDetails",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEventDetailsForOrganization",
    operationId: "DescribeEventDetailsForOrganization",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEventTypes",
    operationId: "DescribeEventTypes",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEvents",
    operationId: "DescribeEvents",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEventsForOrganization",
    operationId: "DescribeEventsForOrganization",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeHealthServiceStatusForOrganization",
    operationId: "DescribeHealthServiceStatusForOrganization",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DisableHealthServiceAccessForOrganization",
    operationId: "DisableHealthServiceAccessForOrganization",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.EnableHealthServiceAccessForOrganization",
    operationId: "EnableHealthServiceAccessForOrganization",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const encoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) {
    out += byte.toString(16).padStart(2, "0");
  }
  return out;
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", encoder.encode(input));
  return toHex(new Uint8Array(digest));
}

async function hmac(key: Uint8Array, data: string): Promise<Uint8Array> {
  const raw = new Uint8Array(key);
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    "raw",
    raw,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await globalThis.crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data));
  return new Uint8Array(signature);
}

function amzDate(date: Date): string {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, "");
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS Health APIs and Notifications service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, SigV4
 * signing) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class HealthClient {
  private readonly baseUrl: string;
  private readonly region: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly credentials: AwsCredentials | undefined;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly now: () => Date;

  constructor(config: HealthClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.region = region;
    this.baseUrl = (config.baseUrl ?? `https://health.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.credentials = config.credentials;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.now = config.now ?? (() => new Date());
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: Record<string, string | number | undefined>): string {
    const withQuery = query === undefined ? path : appendQuery(path, query);
    return resolveSameOrigin(this.baseUrl, withQuery);
  }

  /**
   * Signs a request with AWS Signature Version 4 using Web Crypto.
   *
   * The canonical URI and query are taken from the URL components that are
   * actually transmitted on the wire (the `X-Amz-Target` fragment is not).
   */
  async signRequest(
    method: string,
    url: string,
    headers: Headers,
    body: string,
    credentials: AwsCredentials
  ): Promise<void> {
    const parsed = new URL(url);
    const stamp = amzDate(this.now());
    const day = stamp.slice(0, 8);
    const payloadHash = await sha256Hex(body);

    headers.set("X-Amz-Date", stamp);
    headers.set("X-Amz-Content-Sha256", payloadHash);
    if (credentials.sessionToken !== undefined) {
      headers.set("X-Amz-Security-Token", credentials.sessionToken);
    }
    headers.set("Host", parsed.host);

    const signedHeaderNames = [...headers.keys()]
      .map((name) => name.toLowerCase())
      .filter((name) => name === "content-type" || name === "host" || name.startsWith("x-amz-"))
      .sort();
    const canonicalHeaders = signedHeaderNames
      .map((name) => `${name}:${(headers.get(name) ?? "").trim()}\n`)
      .join("");
    const signedHeaders = signedHeaderNames.join(";");
    const canonicalRequest = [
      method,
      parsed.pathname === "" ? "/" : parsed.pathname,
      parsed.search.replace(/^\?/, ""),
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join("\n");

    const scope = `${day}/${this.region}/${SERVICE_NAME}/aws4_request`;
    const stringToSign = ["AWS4-HMAC-SHA256", stamp, scope, await sha256Hex(canonicalRequest)].join(
      "\n"
    );
    const kDate = await hmac(encoder.encode(`AWS4${credentials.secretAccessKey}`), day);
    const kRegion = await hmac(kDate, this.region);
    const kService = await hmac(kRegion, SERVICE_NAME);
    const kSigning = await hmac(kService, "aws4_request");
    const signature = toHex(await hmac(kSigning, stringToSign));

    headers.set(
      "Authorization",
      `AWS4-HMAC-SHA256 Credential=${credentials.accessKeyId}/${scope}, ` +
        `SignedHeaders=${signedHeaders}, Signature=${signature}`
    );
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, options?.query);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        if (this.credentials !== undefined) {
          await this.signRequest("POST", url, headers, payload, this.credentials);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new HealthApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof HealthApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Returns the accounts in an organization affected by an event. */
  describeAffectedAccountsForOrganization(
    body: DescribeAffectedAccountsForOrganizationRequest,
    options?: RequestOptions
  ): Promise<DescribeAffectedAccountsForOrganizationResponse> {
    return this.request<DescribeAffectedAccountsForOrganizationResponse>(
      "DescribeAffectedAccountsForOrganization",
      "/#X-Amz-Target=AWSHealth_20160804.DescribeAffectedAccountsForOrganization",
      body,
      options
    );
  }

  /** Returns entities affected by the specified events. */
  describeAffectedEntities(
    body: DescribeAffectedEntitiesRequest,
    options?: RequestOptions
  ): Promise<DescribeAffectedEntitiesResponse> {
    return this.request<DescribeAffectedEntitiesResponse>(
      "DescribeAffectedEntities",
      "/#X-Amz-Target=AWSHealth_20160804.DescribeAffectedEntities",
      body,
      options
    );
  }

  /** Returns entities affected by events across an organization. */
  describeAffectedEntitiesForOrganization(
    body: DescribeAffectedEntitiesForOrganizationRequest,
    options?: RequestOptions
  ): Promise<DescribeAffectedEntitiesForOrganizationResponse> {
    return this.request<DescribeAffectedEntitiesForOrganizationResponse>(
      "DescribeAffectedEntitiesForOrganization",
      "/#X-Amz-Target=AWSHealth_20160804.DescribeAffectedEntitiesForOrganization",
      body,
      options
    );
  }

  /** Returns the number of entities affected by each specified event. */
  describeEntityAggregates(
    body: DescribeEntityAggregatesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeEntityAggregatesResponse> {
    return this.request<DescribeEntityAggregatesResponse>(
      "DescribeEntityAggregates",
      "/#X-Amz-Target=AWSHealth_20160804.DescribeEntityAggregates",
      body,
      options
    );
  }

  /** Returns the number of events of each event type category. */
  describeEventAggregates(
    body: DescribeEventAggregatesRequest,
    options?: RequestOptions
  ): Promise<DescribeEventAggregatesResponse> {
    return this.request<DescribeEventAggregatesResponse>(
      "DescribeEventAggregates",
      "/#X-Amz-Target=AWSHealth_20160804.DescribeEventAggregates",
      body,
      options
    );
  }

  /** Returns detailed information about one or more events. */
  describeEventDetails(
    body: DescribeEventDetailsRequest,
    options?: RequestOptions
  ): Promise<DescribeEventDetailsResponse> {
    return this.request<DescribeEventDetailsResponse>(
      "DescribeEventDetails",
      "/#X-Amz-Target=AWSHealth_20160804.DescribeEventDetails",
      body,
      options
    );
  }

  /** Returns detailed information about events for organization accounts. */
  describeEventDetailsForOrganization(
    body: DescribeEventDetailsForOrganizationRequest,
    options?: RequestOptions
  ): Promise<DescribeEventDetailsForOrganizationResponse> {
    return this.request<DescribeEventDetailsForOrganizationResponse>(
      "DescribeEventDetailsForOrganization",
      "/#X-Amz-Target=AWSHealth_20160804.DescribeEventDetailsForOrganization",
      body,
      options
    );
  }

  /** Returns the event types that meet the specified filter criteria. */
  describeEventTypes(
    body: DescribeEventTypesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeEventTypesResponse> {
    return this.request<DescribeEventTypesResponse>(
      "DescribeEventTypes",
      "/#X-Amz-Target=AWSHealth_20160804.DescribeEventTypes",
      body,
      options
    );
  }

  /** Returns information about events that meet the filter criteria. */
  describeEvents(
    body: DescribeEventsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeEventsResponse> {
    return this.request<DescribeEventsResponse>(
      "DescribeEvents",
      "/#X-Amz-Target=AWSHealth_20160804.DescribeEvents",
      body,
      options
    );
  }

  /** Returns information about events across an organization. */
  describeEventsForOrganization(
    body: DescribeEventsForOrganizationRequest = {},
    options?: RequestOptions
  ): Promise<DescribeEventsForOrganizationResponse> {
    return this.request<DescribeEventsForOrganizationResponse>(
      "DescribeEventsForOrganization",
      "/#X-Amz-Target=AWSHealth_20160804.DescribeEventsForOrganization",
      body,
      options
    );
  }

  /** Reports whether Health organizational view is enabled for the account. */
  describeHealthServiceStatusForOrganization(
    body: DescribeHealthServiceStatusForOrganizationRequest = {},
    options?: RequestOptions
  ): Promise<DescribeHealthServiceStatusForOrganizationResponse> {
    return this.request<DescribeHealthServiceStatusForOrganizationResponse>(
      "DescribeHealthServiceStatusForOrganization",
      "/#X-Amz-Target=AWSHealth_20160804.DescribeHealthServiceStatusForOrganization",
      body,
      options
    );
  }

  /** Disables Health from working with Organizations. */
  disableHealthServiceAccessForOrganization(
    body: DisableHealthServiceAccessForOrganizationRequest = {},
    options?: RequestOptions
  ): Promise<DisableHealthServiceAccessForOrganizationResponse> {
    return this.request<DisableHealthServiceAccessForOrganizationResponse>(
      "DisableHealthServiceAccessForOrganization",
      "/#X-Amz-Target=AWSHealth_20160804.DisableHealthServiceAccessForOrganization",
      body,
      options
    );
  }

  /** Enables Health to work with Organizations. */
  enableHealthServiceAccessForOrganization(
    body: EnableHealthServiceAccessForOrganizationRequest = {},
    options?: RequestOptions
  ): Promise<EnableHealthServiceAccessForOrganizationResponse> {
    return this.request<EnableHealthServiceAccessForOrganizationResponse>(
      "EnableHealthServiceAccessForOrganization",
      "/#X-Amz-Target=AWSHealth_20160804.EnableHealthServiceAccessForOrganization",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: HealthClientConfig = {}): HealthClient {
  return new HealthClient(config);
}
