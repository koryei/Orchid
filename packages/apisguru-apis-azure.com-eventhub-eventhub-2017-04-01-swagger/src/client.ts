/**
 * Zero-dependency TypeScript SDK for the Azure Event Hubs management API
 * (`apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every caller-supplied value (base URL, path parameters, query values,
 * headers, payloads, tokens) is validated by `./security` before it is used.
 *
 * Bundle discipline: every path template is declared once, the endpoint
 * manifest is derived from those same constants, headers are built once per
 * client, and all operations funnel through one positional dispatch core.
 */

import {
  CONTROL_CHARS,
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

const P = "/providers/Microsoft.EventHub";
const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const NAMESPACES = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}${P}/namespaces/{namespaceName}`;
const EVENT_HUBS = `${NAMESPACES}/eventhubs`;
const CONSUMER_GROUPS = `${EVENT_HUBS}/{eventHubName}/consumergroups`;
const NAMESPACE_RULES = `${NAMESPACES}/AuthorizationRules`;
const EVENT_HUB_RULES = `${EVENT_HUBS}/{eventHubName}/authorizationRules`;
const DISASTER_RECOVERY = `${NAMESPACES}/disasterRecoveryConfigs`;
const DISASTER_RECOVERY_RULES = `${DISASTER_RECOVERY}/{alias}/AuthorizationRules`;
const OPERATIONS = `${P}/operations`;
const CHECK_NAME = `${SUBSCRIPTIONS}${P}/CheckNameAvailability`;
const NAMESPACE_COLLECTION = `${SUBSCRIPTIONS}${P}/namespaces`;
const REGIONS = `${SUBSCRIPTIONS}${P}/sku/{sku}/regions`;
const GROUP_NAMESPACE_COLLECTION = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}${P}/namespaces`;
const RULE = "{authorizationRuleName}";
const NAMESPACE_RULE = `${NAMESPACE_RULES}/${RULE}`;
const NAMESPACE_KEYS = `${NAMESPACE_RULE}/listKeys`;
const NAMESPACE_REGENERATE = `${NAMESPACE_RULE}/regenerateKeys`;
const ALIAS = `${DISASTER_RECOVERY}/{alias}`;
const ALIAS_RULE = `${DISASTER_RECOVERY_RULES}/${RULE}`;
const ALIAS_KEYS = `${ALIAS_RULE}/listKeys`;
const BREAK_PAIRING = `${ALIAS}/breakPairing`;
const FAIL_OVER = `${ALIAS}/failover`;
const CHECK_ALIAS_NAME = `${DISASTER_RECOVERY}/CheckNameAvailability`;
const EVENT_HUB = `${EVENT_HUBS}/{eventHubName}`;
const EVENT_HUB_RULE = `${EVENT_HUB_RULES}/${RULE}`;
const EVENT_HUB_KEYS = `${EVENT_HUB_RULE}/ListKeys`;
const EVENT_HUB_REGENERATE = `${EVENT_HUB_RULE}/regenerateKeys`;
const CONSUMER_GROUP = `${CONSUMER_GROUPS}/{consumerGroupName}`;
const MESSAGING_PLAN = `${NAMESPACES}/messagingplan`;
const NETWORK_RULE_SETS = `${NAMESPACES}/networkRuleSets`;
const NETWORK_RULE_SET = `${NETWORK_RULE_SETS}/default`;

/** Compact `[method, path, operationId]` manifest of the OpenAPI document. */
const TABLE: readonly (readonly [string, string, string])[] = [
  ["GET", OPERATIONS, "Operations_List"],
  ["POST", CHECK_NAME, "Namespaces_CheckNameAvailability"],
  ["GET", NAMESPACE_COLLECTION, "Namespaces_List"],
  ["GET", REGIONS, "Regions_ListBySku"],
  ["GET", GROUP_NAMESPACE_COLLECTION, "Namespaces_ListByResourceGroup"],
  ["DELETE", NAMESPACES, "Namespaces_Delete"],
  ["GET", NAMESPACES, "Namespaces_Get"],
  ["PATCH", NAMESPACES, "Namespaces_Update"],
  ["PUT", NAMESPACES, "Namespaces_CreateOrUpdate"],
  ["GET", NAMESPACE_RULES, "Namespaces_ListAuthorizationRules"],
  ["DELETE", NAMESPACE_RULE, "Namespaces_DeleteAuthorizationRule"],
  ["GET", NAMESPACE_RULE, "Namespaces_GetAuthorizationRule"],
  ["PUT", NAMESPACE_RULE, "Namespaces_CreateOrUpdateAuthorizationRule"],
  ["POST", NAMESPACE_KEYS, "Namespaces_ListKeys"],
  ["POST", NAMESPACE_REGENERATE, "Namespaces_RegenerateKeys"],
  ["GET", DISASTER_RECOVERY, "DisasterRecoveryConfigs_List"],
  ["POST", CHECK_ALIAS_NAME, "DisasterRecoveryConfigs_CheckNameAvailability"],
  ["DELETE", ALIAS, "DisasterRecoveryConfigs_Delete"],
  ["GET", ALIAS, "DisasterRecoveryConfigs_Get"],
  ["PUT", ALIAS, "DisasterRecoveryConfigs_CreateOrUpdate"],
  ["GET", DISASTER_RECOVERY_RULES, "DisasterRecoveryConfigs_ListAuthorizationRules"],
  ["GET", ALIAS_RULE, "DisasterRecoveryConfigs_GetAuthorizationRule"],
  ["POST", ALIAS_KEYS, "DisasterRecoveryConfigs_ListKeys"],
  ["POST", BREAK_PAIRING, "DisasterRecoveryConfigs_BreakPairing"],
  ["POST", FAIL_OVER, "DisasterRecoveryConfigs_FailOver"],
  ["GET", EVENT_HUBS, "EventHubs_ListByNamespace"],
  ["DELETE", EVENT_HUB, "EventHubs_Delete"],
  ["GET", EVENT_HUB, "EventHubs_Get"],
  ["PUT", EVENT_HUB, "EventHubs_CreateOrUpdate"],
  ["GET", EVENT_HUB_RULES, "EventHubs_ListAuthorizationRules"],
  ["DELETE", EVENT_HUB_RULE, "EventHubs_DeleteAuthorizationRule"],
  ["GET", EVENT_HUB_RULE, "EventHubs_GetAuthorizationRule"],
  ["PUT", EVENT_HUB_RULE, "EventHubs_CreateOrUpdateAuthorizationRule"],
  ["POST", EVENT_HUB_KEYS, "EventHubs_ListKeys"],
  ["POST", EVENT_HUB_REGENERATE, "EventHubs_RegenerateKeys"],
  ["GET", CONSUMER_GROUPS, "ConsumerGroups_ListByEventHub"],
  ["DELETE", CONSUMER_GROUP, "ConsumerGroups_Delete"],
  ["GET", CONSUMER_GROUP, "ConsumerGroups_Get"],
  ["PUT", CONSUMER_GROUP, "ConsumerGroups_CreateOrUpdate"],
  ["GET", MESSAGING_PLAN, "Namespaces_GetMessagingPlan"],
  ["GET", NETWORK_RULE_SETS, "Namespaces_ListNetworkRuleSets"],
  ["GET", NETWORK_RULE_SET, "Namespaces_GetNetworkRuleSet"],
  ["PUT", NETWORK_RULE_SET, "Namespaces_CreateOrUpdateNetworkRuleSet"],
];

/** 100% of the operations defined in the Event Hubs OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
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
  const seconds = Number(trimmed);
  if (trimmed.length > 0 && Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1_000 : undefined;
  }
  const date = Date.parse(trimmed);
  const delta = date - Date.now();
  return Number.isNaN(date) || delta <= 0 ? undefined : delta;
}

function abortReason(signal: AbortSignal, method: string, path: string): Error {
  const reason: unknown = signal.reason;
  return reason instanceof Error ? reason : new Error(`Request aborted: ${method} ${path}`);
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
  private readonly o: string;
  private readonly t: string | TokenProvider | undefined;
  private readonly hd: Headers;
  private readonly tm: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly md: number;
  private readonly f: FetchLike;
  private r: Promise<string> | null = null;
  private c: string | null = null;
  private s: string | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.o = parseBaseUrl(this.baseUrl).origin;
    this.apiVersion = sanitizeHeaderValue(options.apiVersion ?? DEFAULT_API_VERSION);
    if (typeof options.token === "string") {
      sanitizeHeaderValue(options.token);
    }
    this.t = options.token;
    const headers = new Headers();
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      assertSafeKey(key);
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    this.hd = headers;
    this.tm = options.timeoutMs ?? 15_000;
    this.mr = options.maxRetries ?? 2;
    this.bd = options.baseDelayMs ?? 50;
    this.md = options.maxDelayMs ?? 30_000;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = normalizePath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== this.o) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL_CHARS.test(text) || text.length > 2_048) {
          throw new Error("Invalid query parameter value");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Mark a token as rejected (e.g. after a 401) so the next resolve refreshes it. */
  invalidateToken(token: string | undefined): void {
    if (token !== undefined && this.t !== undefined && typeof this.t !== "string") {
      this.s = token;
    }
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into a single
   * in-flight request so a token race can never issue parallel refreshes or
   * hand a half-refreshed token to a request.
   */
  private async tok(): Promise<string | undefined> {
    const source = this.t;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.c !== null && this.c !== this.s) {
      return this.c;
    }
    if (this.r === null) {
      const pending: Promise<string> = Promise.resolve()
        .then(() => source())
        .then((value) => sanitizeHeaderValue(value));
      this.r = pending;
      try {
        const token = await pending;
        this.c = token;
        this.s = null;
        return token;
      } finally {
        if (this.r === pending) {
          this.r = null;
        }
      }
    }
    return this.r;
  }

  /** Exponential backoff capped at `maxDelayMs`, honouring `Retry-After` when present. */
  private backoff(retryAfter: string | null, attempt: number): number {
    const hinted = parseRetryAfter(retryAfter);
    return Math.min(hinted === undefined ? this.bd * 2 ** attempt : hinted, this.md);
  }

  /**
   * Single dispatch core. Path parameters are positional, so an operation only
   * names its method, template and values instead of building a descriptor.
   */
  private async send<T>(
    method: string,
    template: string,
    values: readonly string[],
    options: RequestOptions,
    body?: unknown,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    let index = 0;
    const path = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      const value = values[index];
      index += 1;
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(key, value);
    });
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const safeBody = body === undefined ? undefined : assertSafeJson(body);
    const bodyText = safeBody === undefined ? undefined : JSON.stringify(safeBody);
    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      throw new Error(`Request aborted before send: ${method} ${path}`);
    }

    for (let attempt = 0; ; attempt += 1) {
      const token = await this.tok();
      if (callerSignal?.aborted) {
        throw abortReason(callerSignal, method, path);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.tm);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(this.hd);
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.f(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.invalidateToken(token);
        }
        if (RETRYABLE.has(response.status) && attempt < this.mr) {
          await sleep(this.backoff(response.headers.get("Retry-After"), attempt));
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
        if (callerSignal?.aborted) {
          throw abortReason(callerSignal, method, path);
        }
        const failure = timedOut
          ? new TimeoutError(this.tm)
          : error instanceof Error
            ? new Error(redactSecrets(error.message, token))
            : new Error("Network request failed");
        if (attempt >= this.mr) {
          throw failure;
        }
        await sleep(this.backoff(null, attempt));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** `GET /providers/Microsoft.EventHub/operations` - list every Event Hub REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send("GET", OPERATIONS, [], options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability`. */
  async checkNameAvailability(
    subscriptionId: string,
    body: CheckNameAvailabilityParameter,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.send("POST", CHECK_NAME, [subscriptionId], options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces`. */
  async listNamespaces(subscriptionId: string, options: RequestOptions = {}): Promise<EHNamespaceListResult> {
    return this.send("GET", NAMESPACE_COLLECTION, [subscriptionId], options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/sku/{sku}/regions`. */
  async listRegionsBySku(
    subscriptionId: string,
    sku: string,
    options: RequestOptions = {}
  ): Promise<MessagingRegionsListResult> {
    return this.send("GET", REGIONS, [subscriptionId, sku], options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces`. */
  async listNamespacesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<EHNamespaceListResult> {
    return this.send("GET", GROUP_NAMESPACE_COLLECTION, [subscriptionId, resourceGroupName], options);
  }

  /** `DELETE .../namespaces/{namespaceName}` - deletes a namespace and every child resource. */
  async deleteNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", NAMESPACES, [subscriptionId, resourceGroupName, namespaceName], options);
  }

  /** `GET .../namespaces/{namespaceName}`. */
  async getNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    return this.send("GET", NAMESPACES, [subscriptionId, resourceGroupName, namespaceName], options);
  }

  /** `PATCH .../namespaces/{namespaceName}` - updates namespace tags and SKU. */
  async updateNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    return this.send("PATCH", NAMESPACES, [subscriptionId, resourceGroupName, namespaceName], options, body);
  }

  /** `PUT .../namespaces/{namespaceName}` - creates or updates a namespace. */
  async createOrUpdateNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options: RequestOptions = {}
  ): Promise<EHNamespace> {
    return this.send("PUT", NAMESPACES, [subscriptionId, resourceGroupName, namespaceName], options, body);
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules`. */
  async listNamespaceAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.send("GET", NAMESPACE_RULES, [subscriptionId, resourceGroupName, namespaceName], options);
  }

  /** `DELETE .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  async deleteNamespaceAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "DELETE",
      NAMESPACE_RULE,
      [subscriptionId, resourceGroupName, namespaceName, authorizationRuleName],
      options
    );
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  async getNamespaceAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.send(
      "GET",
      NAMESPACE_RULE,
      [subscriptionId, resourceGroupName, namespaceName, authorizationRuleName],
      options
    );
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
    return this.send(
      "PUT",
      NAMESPACE_RULE,
      [subscriptionId, resourceGroupName, namespaceName, authorizationRuleName],
      options,
      body
    );
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys`. */
  async listNamespaceKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options: RequestOptions = {}
  ): Promise<AccessKeys> {
    return this.send(
      "POST",
      NAMESPACE_KEYS,
      [subscriptionId, resourceGroupName, namespaceName, authorizationRuleName],
      options
    );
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
    return this.send(
      "POST",
      NAMESPACE_REGENERATE,
      [subscriptionId, resourceGroupName, namespaceName, authorizationRuleName],
      options,
      body
    );
  }

  /** `GET .../namespaces/{namespaceName}/disasterRecoveryConfigs`. */
  async listDisasterRecoveryConfigs(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<ArmDisasterRecoveryListResult> {
    return this.send("GET", DISASTER_RECOVERY, [subscriptionId, resourceGroupName, namespaceName], options);
  }

  /** `POST .../disasterRecoveryConfigs/CheckNameAvailability`. */
  async checkDisasterRecoveryNameAvailability(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: CheckNameAvailabilityParameter,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.send(
      "POST",
      CHECK_ALIAS_NAME,
      [subscriptionId, resourceGroupName, namespaceName],
      options,
      body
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
    await this.send("DELETE", ALIAS, [subscriptionId, resourceGroupName, namespaceName, alias], options);
  }

  /** `GET .../disasterRecoveryConfigs/{alias}`. */
  async getDisasterRecoveryConfig(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options: RequestOptions = {}
  ): Promise<ArmDisasterRecovery> {
    return this.send("GET", ALIAS, [subscriptionId, resourceGroupName, namespaceName, alias], options);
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
    return this.send("PUT", ALIAS, [subscriptionId, resourceGroupName, namespaceName, alias], options, body);
  }

  /** `GET .../disasterRecoveryConfigs/{alias}/AuthorizationRules`. */
  async listDisasterRecoveryAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.send(
      "GET",
      DISASTER_RECOVERY_RULES,
      [subscriptionId, resourceGroupName, namespaceName, alias],
      options
    );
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
    return this.send(
      "GET",
      ALIAS_RULE,
      [subscriptionId, resourceGroupName, namespaceName, alias, authorizationRuleName],
      options
    );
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
    return this.send(
      "POST",
      ALIAS_KEYS,
      [subscriptionId, resourceGroupName, namespaceName, alias, authorizationRuleName],
      options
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
    await this.send("POST", BREAK_PAIRING, [subscriptionId, resourceGroupName, namespaceName, alias], options);
  }

  /** `POST .../disasterRecoveryConfigs/{alias}/failover`. */
  async failOverDisasterRecovery(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("POST", FAIL_OVER, [subscriptionId, resourceGroupName, namespaceName, alias], options);
  }

  /** `GET .../namespaces/{namespaceName}/eventhubs`. */
  async listEventHubs(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<EventHubListResult> {
    return this.send(
      "GET",
      EVENT_HUBS,
      [subscriptionId, resourceGroupName, namespaceName],
      options,
      undefined,
      { $skip: list.skip, $top: list.top }
    );
  }

  /** `DELETE .../eventhubs/{eventHubName}`. */
  async deleteEventHub(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", EVENT_HUB, [subscriptionId, resourceGroupName, namespaceName, eventHubName], options);
  }

  /** `GET .../eventhubs/{eventHubName}`. */
  async getEventHub(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options: RequestOptions = {}
  ): Promise<Eventhub> {
    return this.send("GET", EVENT_HUB, [subscriptionId, resourceGroupName, namespaceName, eventHubName], options);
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
    return this.send(
      "PUT",
      EVENT_HUB,
      [subscriptionId, resourceGroupName, namespaceName, eventHubName],
      options,
      body
    );
  }

  /** `GET .../eventhubs/{eventHubName}/authorizationRules`. */
  async listEventHubAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.send(
      "GET",
      EVENT_HUB_RULES,
      [subscriptionId, resourceGroupName, namespaceName, eventHubName],
      options
    );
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
    await this.send(
      "DELETE",
      EVENT_HUB_RULE,
      [subscriptionId, resourceGroupName, namespaceName, eventHubName, authorizationRuleName],
      options
    );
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
    return this.send(
      "GET",
      EVENT_HUB_RULE,
      [subscriptionId, resourceGroupName, namespaceName, eventHubName, authorizationRuleName],
      options
    );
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
    return this.send(
      "PUT",
      EVENT_HUB_RULE,
      [subscriptionId, resourceGroupName, namespaceName, eventHubName, authorizationRuleName],
      options,
      body
    );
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
    return this.send(
      "POST",
      EVENT_HUB_KEYS,
      [subscriptionId, resourceGroupName, namespaceName, eventHubName, authorizationRuleName],
      options
    );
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
    return this.send(
      "POST",
      EVENT_HUB_REGENERATE,
      [subscriptionId, resourceGroupName, namespaceName, eventHubName, authorizationRuleName],
      options,
      body
    );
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
    return this.send(
      "GET",
      CONSUMER_GROUPS,
      [subscriptionId, resourceGroupName, namespaceName, eventHubName],
      options,
      undefined,
      { $skip: list.skip, $top: list.top }
    );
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
    await this.send(
      "DELETE",
      CONSUMER_GROUP,
      [subscriptionId, resourceGroupName, namespaceName, eventHubName, consumerGroupName],
      options
    );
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
    return this.send(
      "GET",
      CONSUMER_GROUP,
      [subscriptionId, resourceGroupName, namespaceName, eventHubName, consumerGroupName],
      options
    );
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
    return this.send(
      "PUT",
      CONSUMER_GROUP,
      [subscriptionId, resourceGroupName, namespaceName, eventHubName, consumerGroupName],
      options,
      body
    );
  }

  /** `GET .../namespaces/{namespaceName}/messagingplan`. */
  async getMessagingPlan(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<MessagingPlan> {
    return this.send("GET", MESSAGING_PLAN, [subscriptionId, resourceGroupName, namespaceName], options);
  }

  /** `GET .../namespaces/{namespaceName}/networkRuleSets`. */
  async listNetworkRuleSets(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<NetworkRuleSetListResult> {
    return this.send("GET", NETWORK_RULE_SETS, [subscriptionId, resourceGroupName, namespaceName], options);
  }

  /** `GET .../namespaces/{namespaceName}/networkRuleSets/default`. */
  async getNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options: RequestOptions = {}
  ): Promise<NetworkRuleSet> {
    return this.send("GET", NETWORK_RULE_SET, [subscriptionId, resourceGroupName, namespaceName], options);
  }

  /** `PUT .../namespaces/{namespaceName}/networkRuleSets/default`. */
  async createOrUpdateNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: NetworkRuleSet,
    options: RequestOptions = {}
  ): Promise<NetworkRuleSet> {
    return this.send("PUT", NETWORK_RULE_SET, [subscriptionId, resourceGroupName, namespaceName], options, body);
  }
}

/** Convenience factory mirroring `new EventHubClient(options)`. */
export function createClient(options: ClientOptions = {}): EventHubClient {
  return new EventHubClient(options);
}
