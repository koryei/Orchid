/**
 * Zero-dependency TypeScript SDK for the Azure Event Hubs management API
 * (`apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every caller-supplied value (base URL, path parameters, query values,
 * headers, payloads, tokens) is validated by `./security` before it is used.
 */

import {
  assertSafeJson,
  assertSafeKey,
  encodeSegment,
  normalizePath,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const NAMESPACES = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}`;
const EVENT_HUBS = `${NAMESPACES}/eventhubs`;
const CONSUMER_GROUPS = `${EVENT_HUBS}/{eventHubName}/consumergroups`;
const NAMESPACE_RULES = `${NAMESPACES}/AuthorizationRules`;
const EVENT_HUB_RULES = `${EVENT_HUBS}/{eventHubName}/authorizationRules`;
const DISASTER_RECOVERY = `${NAMESPACES}/disasterRecoveryConfigs`;
const DISASTER_RECOVERY_RULES = `${DISASTER_RECOVERY}/{alias}/AuthorizationRules`;

/** 100% of the operations defined in the Event Hubs OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.EventHub/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.EventHub/CheckNameAvailability`,
    operationId: "Namespaces_CheckNameAvailability",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.EventHub/namespaces`,
    operationId: "Namespaces_List",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.EventHub/sku/{sku}/regions`,
    operationId: "Regions_ListBySku",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces`,
    operationId: "Namespaces_ListByResourceGroup",
  },
  { method: "DELETE", path: NAMESPACES, operationId: "Namespaces_Delete" },
  { method: "GET", path: NAMESPACES, operationId: "Namespaces_Get" },
  { method: "PATCH", path: NAMESPACES, operationId: "Namespaces_Update" },
  { method: "PUT", path: NAMESPACES, operationId: "Namespaces_CreateOrUpdate" },
  { method: "GET", path: NAMESPACE_RULES, operationId: "Namespaces_ListAuthorizationRules" },
  {
    method: "DELETE",
    path: `${NAMESPACE_RULES}/{authorizationRuleName}`,
    operationId: "Namespaces_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: `${NAMESPACE_RULES}/{authorizationRuleName}`,
    operationId: "Namespaces_GetAuthorizationRule",
  },
  {
    method: "PUT",
    path: `${NAMESPACE_RULES}/{authorizationRuleName}`,
    operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: `${NAMESPACE_RULES}/{authorizationRuleName}/listKeys`,
    operationId: "Namespaces_ListKeys",
  },
  {
    method: "POST",
    path: `${NAMESPACE_RULES}/{authorizationRuleName}/regenerateKeys`,
    operationId: "Namespaces_RegenerateKeys",
  },
  { method: "GET", path: DISASTER_RECOVERY, operationId: "DisasterRecoveryConfigs_List" },
  {
    method: "POST",
    path: `${DISASTER_RECOVERY}/CheckNameAvailability`,
    operationId: "DisasterRecoveryConfigs_CheckNameAvailability",
  },
  { method: "DELETE", path: `${DISASTER_RECOVERY}/{alias}`, operationId: "DisasterRecoveryConfigs_Delete" },
  { method: "GET", path: `${DISASTER_RECOVERY}/{alias}`, operationId: "DisasterRecoveryConfigs_Get" },
  {
    method: "PUT",
    path: `${DISASTER_RECOVERY}/{alias}`,
    operationId: "DisasterRecoveryConfigs_CreateOrUpdate",
  },
  {
    method: "GET",
    path: DISASTER_RECOVERY_RULES,
    operationId: "DisasterRecoveryConfigs_ListAuthorizationRules",
  },
  {
    method: "GET",
    path: `${DISASTER_RECOVERY_RULES}/{authorizationRuleName}`,
    operationId: "DisasterRecoveryConfigs_GetAuthorizationRule",
  },
  {
    method: "POST",
    path: `${DISASTER_RECOVERY_RULES}/{authorizationRuleName}/listKeys`,
    operationId: "DisasterRecoveryConfigs_ListKeys",
  },
  {
    method: "POST",
    path: `${DISASTER_RECOVERY}/{alias}/breakPairing`,
    operationId: "DisasterRecoveryConfigs_BreakPairing",
  },
  {
    method: "POST",
    path: `${DISASTER_RECOVERY}/{alias}/failover`,
    operationId: "DisasterRecoveryConfigs_FailOver",
  },
  { method: "GET", path: EVENT_HUBS, operationId: "EventHubs_ListByNamespace" },
  { method: "DELETE", path: `${EVENT_HUBS}/{eventHubName}`, operationId: "EventHubs_Delete" },
  { method: "GET", path: `${EVENT_HUBS}/{eventHubName}`, operationId: "EventHubs_Get" },
  { method: "PUT", path: `${EVENT_HUBS}/{eventHubName}`, operationId: "EventHubs_CreateOrUpdate" },
  { method: "GET", path: EVENT_HUB_RULES, operationId: "EventHubs_ListAuthorizationRules" },
  {
    method: "DELETE",
    path: `${EVENT_HUB_RULES}/{authorizationRuleName}`,
    operationId: "EventHubs_DeleteAuthorizationRule",
  },
  {
    method: "GET",
    path: `${EVENT_HUB_RULES}/{authorizationRuleName}`,
    operationId: "EventHubs_GetAuthorizationRule",
  },
  {
    method: "PUT",
    path: `${EVENT_HUB_RULES}/{authorizationRuleName}`,
    operationId: "EventHubs_CreateOrUpdateAuthorizationRule",
  },
  {
    method: "POST",
    path: `${EVENT_HUB_RULES}/{authorizationRuleName}/ListKeys`,
    operationId: "EventHubs_ListKeys",
  },
  {
    method: "POST",
    path: `${EVENT_HUB_RULES}/{authorizationRuleName}/regenerateKeys`,
    operationId: "EventHubs_RegenerateKeys",
  },
  { method: "GET", path: CONSUMER_GROUPS, operationId: "ConsumerGroups_ListByEventHub" },
  {
    method: "DELETE",
    path: `${CONSUMER_GROUPS}/{consumerGroupName}`,
    operationId: "ConsumerGroups_Delete",
  },
  { method: "GET", path: `${CONSUMER_GROUPS}/{consumerGroupName}`, operationId: "ConsumerGroups_Get" },
  {
    method: "PUT",
    path: `${CONSUMER_GROUPS}/{consumerGroupName}`,
    operationId: "ConsumerGroups_CreateOrUpdate",
  },
  { method: "GET", path: `${NAMESPACES}/messagingplan`, operationId: "Namespaces_GetMessagingPlan" },
  { method: "GET", path: `${NAMESPACES}/networkRuleSets`, operationId: "Namespaces_ListNetworkRuleSets" },
  {
    method: "GET",
    path: `${NAMESPACES}/networkRuleSets/default`,
    operationId: "Namespaces_GetNetworkRuleSet",
  },
  {
    method: "PUT",
    path: `${NAMESPACES}/networkRuleSets/default`,
    operationId: "Namespaces_CreateOrUpdateNetworkRuleSet",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/**
 * Bearer-token source. Returning a promise lets a caller plug in an OAuth
 * refresh; concurrent requests share a single in-flight refresh.
 */
export type TokenProvider = () => string | Promise<string>;

/** Base Azure resource shape. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Azure resource with location and tags. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** SKU of a namespace. */
export interface Sku {
  readonly capacity?: number;
  readonly name?: "Basic" | "Standard";
  readonly tier?: "Basic" | "Standard";
}

/** Properties of an Event Hubs namespace. */
export interface EHNamespaceProperties {
  readonly createdAt?: string;
  readonly isAutoInflateEnabled?: boolean;
  readonly kafkaEnabled?: boolean;
  readonly maximumThroughputUnits?: number;
  readonly metricId?: string;
  readonly provisioningState?: string;
  readonly serviceBusEndpoint?: string;
  readonly updatedAt?: string;
}

/** An Event Hubs namespace. */
export interface EHNamespace extends TrackedResource {
  readonly properties?: EHNamespaceProperties;
  readonly sku?: Sku;
}

/** A page of namespaces. */
export interface EHNamespaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly EHNamespace[];
}

/** Payload of the name-availability check. */
export interface CheckNameAvailabilityParameter {
  readonly name?: string;
}

/** Why a namespace name is unavailable. */
export type UnavailableReason =
  | "None"
  | "InvalidName"
  | "SubscriptionIsDisabled"
  | "NameInUse"
  | "NameInLockdown"
  | "TooManyNamespaceInCurrentSubscription";

/** Result of the name-availability check. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: UnavailableReason;
}

/** Namespace or Event Hub connection strings. */
export interface AccessKeys {
  readonly aliasPrimaryConnectionString?: string;
  readonly aliasSecondaryConnectionString?: string;
  readonly keyName?: string;
  readonly primaryConnectionString?: string;
  readonly primaryKey?: string;
  readonly secondaryConnectionString?: string;
  readonly secondaryKey?: string;
}

/** Access right granted by an authorization rule. */
export type AccessRight = "Manage" | "Send" | "Listen";

/** A shared-access authorization rule. */
export interface AuthorizationRule extends Resource {
  readonly properties?: { readonly rights: readonly AccessRight[] };
}

/** A page of authorization rules. */
export interface AuthorizationRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly AuthorizationRule[];
}

/** Which key the regenerate-keys call rotates. */
export type KeyType = "PrimaryKey" | "SecondaryKey";

/** Payload of the regenerate-keys call. */
export interface RegenerateAccessKeyParameters {
  readonly key?: string;
  readonly keyType: KeyType;
}

/** Properties of a disaster recovery alias. */
export interface ArmDisasterRecoveryProperties {
  readonly alternateName?: string;
  readonly partnerNamespace?: string;
  readonly pendingReplicationOperationsCount?: number;
  readonly provisioningState?: "Accepted" | "Succeeded" | "Failed";
  readonly role?: "Primary" | "PrimaryNotReplicating" | "Secondary";
}

/** A disaster recovery (Geo-DR) alias. */
export interface ArmDisasterRecovery extends Resource {
  readonly properties?: ArmDisasterRecoveryProperties;
}

/** A page of disaster recovery aliases. */
export interface ArmDisasterRecoveryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ArmDisasterRecovery[];
}

/** Capture destination of an Event Hub. */
export interface Destination {
  readonly name?: string;
  readonly properties?: {
    readonly archiveNameFormat?: string;
    readonly blobContainer?: string;
    readonly storageAccountResourceId?: string;
  };
}

/** Capture configuration of an Event Hub. */
export interface CaptureDescription {
  readonly destination?: Destination;
  readonly enabled?: boolean;
  readonly encoding?: "Avro" | "AvroDeflate";
  readonly intervalInSeconds?: number;
  readonly sizeLimitInBytes?: number;
  readonly skipEmptyArchives?: boolean;
}

/** Status of an Event Hub entity. */
export type EntityStatus =
  | "Active"
  | "Disabled"
  | "Restoring"
  | "SendDisabled"
  | "ReceiveDisabled"
  | "Creating"
  | "Deleting"
  | "Renaming"
  | "Unknown";

/** Properties of an Event Hub. */
export interface EventhubProperties {
  readonly captureDescription?: CaptureDescription;
  readonly createdAt?: string;
  readonly messageRetentionInDays?: number;
  readonly partitionCount?: number;
  readonly partitionIds?: readonly string[];
  readonly status?: EntityStatus;
  readonly updatedAt?: string;
}

/** An Event Hub entity. */
export interface Eventhub extends Resource {
  readonly properties?: EventhubProperties;
}

/** A page of Event Hubs. */
export interface EventHubListResult {
  readonly nextLink?: string;
  readonly value?: readonly Eventhub[];
}

/** Properties of a consumer group. */
export interface ConsumerGroupProperties {
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly userMetadata?: string;
}

/** A consumer group of an Event Hub. */
export interface ConsumerGroup extends Resource {
  readonly properties?: ConsumerGroupProperties;
}

/** A page of consumer groups. */
export interface ConsumerGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ConsumerGroup[];
}

/** Messaging plan of a namespace. */
export interface MessagingPlan extends TrackedResource {
  readonly properties?: {
    readonly revision?: number;
    readonly selectedEventHubUnit?: number;
    readonly sku?: number;
    readonly updatedAt?: string;
  };
}

/** A messaging region. */
export interface MessagingRegions extends TrackedResource {
  readonly properties?: { readonly code?: string; readonly fullName?: string };
}

/** A page of messaging regions. */
export interface MessagingRegionsListResult {
  readonly nextLink?: string;
  readonly value?: readonly MessagingRegions[];
}

/** One IP filter rule of a network rule set. */
export interface NWRuleSetIpRules {
  readonly action?: "Allow";
  readonly ipMask?: string;
}

/** Virtual network subnet referenced by a network rule set. */
export interface Subnet {
  readonly id: string;
}

/** One virtual network rule of a network rule set. */
export interface NWRuleSetVirtualNetworkRules {
  readonly ignoreMissingVnetServiceEndpoint?: boolean;
  readonly subnet?: Subnet;
}

/** Network rule set of a namespace. */
export interface NetworkRuleSet extends Resource {
  readonly properties?: {
    readonly defaultAction?: "Allow" | "Deny";
    readonly ipRules?: readonly NWRuleSetIpRules[];
    readonly virtualNetworkRules?: readonly NWRuleSetVirtualNetworkRules[];
  };
}

/** A page of network rule sets. */
export interface NetworkRuleSetListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkRuleSet[];
}

/** One Event Hub REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** A page of Event Hub REST API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Error envelope returned by the Event Hubs service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link EventHubClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-04-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token (or a refresh function) sent as `Authorization: Bearer <token>`. */
  token?: string | TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound of a single backoff sleep in milliseconds (default 30000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Paging parameters of the list operations. */
export interface ListOptions {
  readonly skip?: number;
  readonly top?: number;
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

/** Error thrown when an attempt exceeds `timeoutMs`. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-04-01";
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_DELAY_MS = 30_000;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_QUERY_LENGTH = 2_048;

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly params?: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.trim().length === 0) {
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

/** Parse `Retry-After` as delta-seconds or an HTTP-date into milliseconds. */
function parseRetryAfter(header: string | null): number | undefined {
  if (header === null) {
    return undefined;
  }
  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1_000 : undefined;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return undefined;
  }
  const delta = date - Date.now();
  return delta > 0 ? delta : undefined;
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function abortReason(signal: AbortSignal, method: string, path: string): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  return new Error(`Request aborted: ${method} ${path}`);
}

/**
 * Typed client for the Azure Event Hubs management API.
 *
 * @example
 * const client = new EventHubClient({ token: process.env.AZURE_TOKEN });
 * const namespaces = await client.listNamespaces("sub-id");
 */
export class EventHubClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly origin: string;
  private readonly tokenSource: string | TokenProvider | undefined;
  private refresh: Promise<string> | null = null;
  private cachedToken: string | null = null;
  private staleToken: string | null = null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const base = parseBaseUrl(this.baseUrl);
    this.origin = base.origin;
    this.apiVersion = sanitizeHeaderValue(options.apiVersion ?? DEFAULT_API_VERSION);
    if (typeof options.token === "string") {
      sanitizeHeaderValue(options.token);
    }
    this.tokenSource = options.token;
    const validatedHeaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      assertSafeKey(key);
      validatedHeaders[sanitizeHeaderName(key)] = sanitizeHeaderValue(value);
    }
    this.headers = validatedHeaders;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = normalizePath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (/[\u0000-\u001f\u007f]/.test(text) || text.length > MAX_QUERY_LENGTH) {
          throw new Error("Invalid query parameter value");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Mark a token as rejected (e.g. after a 401) so the next resolve refreshes it. */
  invalidateToken(token: string | undefined): void {
    if (token !== undefined && this.tokenSource !== undefined && typeof this.tokenSource !== "string") {
      this.staleToken = token;
    }
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into a single
   * in-flight request so a token race can never issue parallel refreshes or
   * hand a half-refreshed token to a request.
   */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.tokenSource;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.cachedToken !== null && this.cachedToken !== this.staleToken) {
      return this.cachedToken;
    }
    if (this.refresh === null) {
      const pending: Promise<string> = Promise.resolve()
        .then(() => source())
        .then((value) => sanitizeHeaderValue(value));
      this.refresh = pending;
      try {
        const token = await pending;
        this.cachedToken = token;
        this.staleToken = null;
        return token;
      } finally {
        if (this.refresh === pending) {
          this.refresh = null;
        }
      }
    }
    return this.refresh;
  }

  private async send<T>(method: string, template: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, template, options);
    return result.data as T;
  }

  private async sendRaw(method: string, template: string, options: SendOptions): Promise<RawResult> {
    const path = fillPath(template, options.params ?? {});
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const safeBody = options.body === undefined ? undefined : assertSafeJson(options.body);
    const bodyText = safeBody === undefined ? undefined : JSON.stringify(safeBody);
    const callerSignal = options.signal;
    if (isAborted(callerSignal) && callerSignal !== undefined) {
      throw new Error(`Request aborted before send: ${method} ${path}`);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const token = await this.resolveToken();
      if (isAborted(callerSignal) && callerSignal !== undefined) {
        throw abortReason(callerSignal, method, path);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (response.status === 401) {
          this.invalidateToken(token);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response.headers.get("Retry-After"), attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(callerSignal) && callerSignal !== undefined) {
          throw abortReason(callerSignal, method, path);
        }
        const failure = timedOut
          ? new TimeoutError(this.timeoutMs)
          : error instanceof Error
            ? new Error(redactSecrets(error.message, token))
            : new Error("Network request failed");
        lastError = failure;
        if (attempt < this.maxRetries) {
          await sleep(this.backoff(attempt));
          continue;
        }
        throw failure;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Exponential backoff with a hard ceiling, used for network and timeout retries. */
  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }

  /** Honour `Retry-After` (seconds or HTTP-date) when present, else exponential backoff. */
  private retryDelay(retryAfter: string | null, attempt: number): number {
    const hinted = parseRetryAfter(retryAfter);
    if (hinted !== undefined) {
      return Math.min(hinted, this.maxDelayMs);
    }
    return this.backoff(attempt);
  }

  /** `GET /providers/Microsoft.EventHub/operations` - list every Event Hub REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.EventHub/operations", {
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability`. */
  async checkNameAvailability(
    subscriptionId: string,
    body: CheckNameAvailabilityParameter,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.send<CheckNameAvailabilityResult>(
      "POST",
      `${SUBSCRIPTIONS}/providers/Microsoft.EventHub/CheckNameAvailability`,
      { params: { subscriptionId }, body, signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces`. */
  async listNamespaces(subscriptionId: string, options: RequestOptions = {}): Promise<EHNamespaceListResult> {
    return this.send<EHNamespaceListResult>(
      "GET",
      `${SUBSCRIPTIONS}/providers/Microsoft.EventHub/namespaces`,
      { params: { subscriptionId }, signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/sku/{sku}/regions`. */
  async listRegionsBySku(
    subscriptionId: string,
    sku: string,
    options: RequestOptions = {}
  ): Promise<MessagingRegionsListResult> {
    return this.send<MessagingRegionsListResult>(
      "GET",
      `${SUBSCRIPTIONS}/providers/Microsoft.EventHub/sku/{sku}/regions`,
      { params: { subscriptionId, sku }, signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces`. */
  async listNamespacesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<EHNamespaceListResult> {
    return this.send<EHNamespaceListResult>(
      "GET",
      `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces`,
      { params: { subscriptionId, resourceGroupName }, signal: options.signal }
    );
  }

  /** `DELETE .../namespaces/{namespaceName}` - deletes a namespace and every child resource. */
  async deleteNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", NAMESPACES, {
      params: { subscriptionId, resourceGroupName, namespaceName },
      signal: options.signal,
    });
  }

  /** `GET .../namespaces/{namespaceName}`. */
  async getNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    return this.send<EHNamespace>("GET", NAMESPACES, {
      params: { subscriptionId, resourceGroupName, namespaceName },
      signal: options.signal,
    });
  }

  /** `PATCH .../namespaces/{namespaceName}` - updates namespace tags and SKU. */
  async updateNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    return this.send<EHNamespace>("PATCH", NAMESPACES, {
      params: { subscriptionId, resourceGroupName, namespaceName },
      body,
      signal: options.signal,
    });
  }

  /** `PUT .../namespaces/{namespaceName}` - creates or updates a namespace. */
  async createOrUpdateNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    return this.send<EHNamespace>("PUT", NAMESPACES, {
      params: { subscriptionId, resourceGroupName, namespaceName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules`. */
  async listNamespaceAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.send<AuthorizationRuleListResult>("GET", NAMESPACE_RULES, {
      params: { subscriptionId, resourceGroupName, namespaceName },
      signal: options.signal,
    });
  }

  /** `DELETE .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  async deleteNamespaceAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", `${NAMESPACE_RULES}/{authorizationRuleName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, authorizationRuleName },
      signal: options.signal,
    });
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  async getNamespaceAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.send<AuthorizationRule>("GET", `${NAMESPACE_RULES}/{authorizationRuleName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, authorizationRuleName },
      signal: options.signal,
    });
  }

  /** `PUT .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  async createOrUpdateNamespaceAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    body: AuthorizationRule,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.send<AuthorizationRule>("PUT", `${NAMESPACE_RULES}/{authorizationRuleName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, authorizationRuleName },
      body,
      signal: options.signal,
    });
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys`. */
  async listNamespaceKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.send<AccessKeys>("POST", `${NAMESPACE_RULES}/{authorizationRuleName}/listKeys`, {
      params: { subscriptionId, resourceGroupName, namespaceName, authorizationRuleName },
      signal: options.signal,
    });
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys`. */
  async regenerateNamespaceKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    body: RegenerateAccessKeyParameters,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.send<AccessKeys>("POST", `${NAMESPACE_RULES}/{authorizationRuleName}/regenerateKeys`, {
      params: { subscriptionId, resourceGroupName, namespaceName, authorizationRuleName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../namespaces/{namespaceName}/disasterRecoveryConfigs`. */
  async listDisasterRecoveryConfigs(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<ArmDisasterRecoveryListResult> {
    return this.send<ArmDisasterRecoveryListResult>("GET", DISASTER_RECOVERY, {
      params: { subscriptionId, resourceGroupName, namespaceName },
      signal: options.signal,
    });
  }

  /** `POST .../disasterRecoveryConfigs/CheckNameAvailability`. */
  async checkDisasterRecoveryNameAvailability(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: CheckNameAvailabilityParameter,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.send<CheckNameAvailabilityResult>(
      "POST",
      `${DISASTER_RECOVERY}/CheckNameAvailability`,
      { params: { subscriptionId, resourceGroupName, namespaceName }, body, signal: options.signal }
    );
  }

  /** `DELETE .../disasterRecoveryConfigs/{alias}`. */
  async deleteDisasterRecoveryConfig(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", `${DISASTER_RECOVERY}/{alias}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, alias },
      signal: options.signal,
    });
  }

  /** `GET .../disasterRecoveryConfigs/{alias}`. */
  async getDisasterRecoveryConfig(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options: RequestOptions = {}
  ): Promise<ArmDisasterRecovery> {
    return this.send<ArmDisasterRecovery>("GET", `${DISASTER_RECOVERY}/{alias}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, alias },
      signal: options.signal,
    });
  }

  /** `PUT .../disasterRecoveryConfigs/{alias}`. */
  async createOrUpdateDisasterRecoveryConfig(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    body: ArmDisasterRecovery,
    options: RequestOptions = {}
  ): Promise<ArmDisasterRecovery> {
    return this.send<ArmDisasterRecovery>("PUT", `${DISASTER_RECOVERY}/{alias}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, alias },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../disasterRecoveryConfigs/{alias}/AuthorizationRules`. */
  async listDisasterRecoveryAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.send<AuthorizationRuleListResult>("GET", DISASTER_RECOVERY_RULES, {
      params: { subscriptionId, resourceGroupName, namespaceName, alias },
      signal: options.signal,
    });
  }

  /** `GET .../disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}`. */
  async getDisasterRecoveryAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    authorizationRuleName: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.send<AuthorizationRule>("GET", `${DISASTER_RECOVERY_RULES}/{authorizationRuleName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, alias, authorizationRuleName },
      signal: options.signal,
    });
  }

  /** `POST .../disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}/listKeys`. */
  async listDisasterRecoveryKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    authorizationRuleName: string,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.send<AccessKeys>(
      "POST",
      `${DISASTER_RECOVERY_RULES}/{authorizationRuleName}/listKeys`,
      {
        params: { subscriptionId, resourceGroupName, namespaceName, alias, authorizationRuleName },
        signal: options.signal,
      }
    );
  }

  /** `POST .../disasterRecoveryConfigs/{alias}/breakPairing`. */
  async breakPairing(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("POST", `${DISASTER_RECOVERY}/{alias}/breakPairing`, {
      params: { subscriptionId, resourceGroupName, namespaceName, alias },
      signal: options.signal,
    });
  }

  /** `POST .../disasterRecoveryConfigs/{alias}/failover`. */
  async failOverDisasterRecovery(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("POST", `${DISASTER_RECOVERY}/{alias}/failover`, {
      params: { subscriptionId, resourceGroupName, namespaceName, alias },
      signal: options.signal,
    });
  }

  /** `GET .../namespaces/{namespaceName}/eventhubs`. */
  async listEventHubs(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<EventHubListResult> {
    return this.send<EventHubListResult>("GET", EVENT_HUBS, {
      params: { subscriptionId, resourceGroupName, namespaceName },
      query: { $skip: list.skip, $top: list.top },
      signal: options.signal,
    });
  }

  /** `DELETE .../eventhubs/{eventHubName}`. */
  async deleteEventHub(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", `${EVENT_HUBS}/{eventHubName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName },
      signal: options.signal,
    });
  }

  /** `GET .../eventhubs/{eventHubName}`. */
  async getEventHub(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options: RequestOptions = {}
  ): Promise<Eventhub> {
    return this.send<Eventhub>("GET", `${EVENT_HUBS}/{eventHubName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName },
      signal: options.signal,
    });
  }

  /** `PUT .../eventhubs/{eventHubName}`. */
  async createOrUpdateEventHub(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    body: Eventhub,
    options: RequestOptions = {}
  ): Promise<Eventhub> {
    return this.send<Eventhub>("PUT", `${EVENT_HUBS}/{eventHubName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../eventhubs/{eventHubName}/authorizationRules`. */
  async listEventHubAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.send<AuthorizationRuleListResult>("GET", EVENT_HUB_RULES, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName },
      signal: options.signal,
    });
  }

  /** `DELETE .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  async deleteEventHubAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", `${EVENT_HUB_RULES}/{authorizationRuleName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName, authorizationRuleName },
      signal: options.signal,
    });
  }

  /** `GET .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  async getEventHubAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.send<AuthorizationRule>("GET", `${EVENT_HUB_RULES}/{authorizationRuleName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName, authorizationRuleName },
      signal: options.signal,
    });
  }

  /** `PUT .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  async createOrUpdateEventHubAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    body: AuthorizationRule,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.send<AuthorizationRule>("PUT", `${EVENT_HUB_RULES}/{authorizationRuleName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName, authorizationRuleName },
      body,
      signal: options.signal,
    });
  }

  /** `POST .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}/ListKeys`. */
  async listEventHubKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.send<AccessKeys>("POST", `${EVENT_HUB_RULES}/{authorizationRuleName}/ListKeys`, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName, authorizationRuleName },
      signal: options.signal,
    });
  }

  /** `POST .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  async regenerateEventHubKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    body: RegenerateAccessKeyParameters,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.send<AccessKeys>("POST", `${EVENT_HUB_RULES}/{authorizationRuleName}/regenerateKeys`, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName, authorizationRuleName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../eventhubs/{eventHubName}/consumergroups`. */
  async listConsumerGroups(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ConsumerGroupListResult> {
    return this.send<ConsumerGroupListResult>("GET", CONSUMER_GROUPS, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName },
      query: { $skip: list.skip, $top: list.top },
      signal: options.signal,
    });
  }

  /** `DELETE .../consumergroups/{consumerGroupName}`. */
  async deleteConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    consumerGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", `${CONSUMER_GROUPS}/{consumerGroupName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName, consumerGroupName },
      signal: options.signal,
    });
  }

  /** `GET .../consumergroups/{consumerGroupName}`. */
  async getConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    consumerGroupName: string,
    options: RequestOptions = {}
  ): Promise<ConsumerGroup> {
    return this.send<ConsumerGroup>("GET", `${CONSUMER_GROUPS}/{consumerGroupName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName, consumerGroupName },
      signal: options.signal,
    });
  }

  /** `PUT .../consumergroups/{consumerGroupName}`. */
  async createOrUpdateConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    consumerGroupName: string,
    body: ConsumerGroup,
    options: RequestOptions = {}
  ): Promise<ConsumerGroup> {
    return this.send<ConsumerGroup>("PUT", `${CONSUMER_GROUPS}/{consumerGroupName}`, {
      params: { subscriptionId, resourceGroupName, namespaceName, eventHubName, consumerGroupName },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../namespaces/{namespaceName}/messagingplan`. */
  async getMessagingPlan(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<MessagingPlan> {
    return this.send<MessagingPlan>("GET", `${NAMESPACES}/messagingplan`, {
      params: { subscriptionId, resourceGroupName, namespaceName },
      signal: options.signal,
    });
  }

  /** `GET .../namespaces/{namespaceName}/networkRuleSets`. */
  async listNetworkRuleSets(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<NetworkRuleSetListResult> {
    return this.send<NetworkRuleSetListResult>("GET", `${NAMESPACES}/networkRuleSets`, {
      params: { subscriptionId, resourceGroupName, namespaceName },
      signal: options.signal,
    });
  }

  /** `GET .../namespaces/{namespaceName}/networkRuleSets/default`. */
  async getNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<NetworkRuleSet> {
    return this.send<NetworkRuleSet>("GET", `${NAMESPACES}/networkRuleSets/default`, {
      params: { subscriptionId, resourceGroupName, namespaceName },
      signal: options.signal,
    });
  }

  /** `PUT .../namespaces/{namespaceName}/networkRuleSets/default`. */
  async createOrUpdateNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: NetworkRuleSet,
    options: RequestOptions = {}
  ): Promise<NetworkRuleSet> {
    return this.send<NetworkRuleSet>("PUT", `${NAMESPACES}/networkRuleSets/default`, {
      params: { subscriptionId, resourceGroupName, namespaceName },
      body,
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new EventHubClient(options)`. */
export function createClient(options: ClientOptions = {}): EventHubClient {
  return new EventHubClient(options);
}
