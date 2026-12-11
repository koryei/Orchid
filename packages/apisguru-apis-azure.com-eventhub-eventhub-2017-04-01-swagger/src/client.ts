/**
 * Zero-dependency TypeScript SDK for the Azure Event Hubs management API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every caller-supplied value (base URL, path parameters, query values,
 * headers, payloads, tokens) is validated by `./security` before it is used.
 *
 * Bundle discipline: one compact route table drives both the `SDK_ENDPOINTS`
 * manifest and the prototype methods, so a new operation costs one table row
 * instead of a hand-written wrapper. All operations funnel through a single
 * positional dispatch core.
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

const P = "/providers/Microsoft.EventHub";
const S = "/subscriptions/{subscriptionId}";
const N = `${S}/resourceGroups/{resourceGroupName}${P}/namespaces/{namespaceName}`;
const H = `${N}/eventhubs`;
const HUB = `${H}/{eventHubName}`;
const RULE = `${N}/AuthorizationRules/{authorizationRuleName}`;
const D = `${N}/disasterRecoveryConfigs`;
const ALIAS = `${D}/{alias}`;
const ALIAS_RULE = `${ALIAS}/AuthorizationRules/{authorizationRuleName}`;
const HUB_RULE = `${HUB}/authorizationRules/{authorizationRuleName}`;
const GROUP = `${HUB}/consumergroups/{consumerGroupName}`;
const NETWORK = `${N}/networkRuleSets`;

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-04-01";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Argument shape of a route: 0 = plain, 1 = JSON body, 2 = paged list. */
const PLAIN = 0;
const BODY = 1;
const PAGED = 2;

/**
 * Single source of truth: `[methodName, httpMethod, pathTemplate, shape, operationId]`.
 * Every row becomes one prototype method and one `SDK_ENDPOINTS` entry.
 */
const ROUTES: readonly (readonly [string, string, string, number, string])[] = [
  ["listOperations", "GET", `${P}/operations`, PLAIN, "Operations_List"],
  ["checkNameAvailability", "POST", `${S}${P}/CheckNameAvailability`, BODY, "Namespaces_CheckNameAvailability"],
  ["listNamespaces", "GET", `${S}${P}/namespaces`, PLAIN, "Namespaces_List"],
  ["listRegionsBySku", "GET", `${S}${P}/sku/{sku}/regions`, PLAIN, "Regions_ListBySku"],
  [
    "listNamespacesByResourceGroup",
    "GET",
    `${S}/resourceGroups/{resourceGroupName}${P}/namespaces`,
    PLAIN,
    "Namespaces_ListByResourceGroup",
  ],
  ["deleteNamespace", "DELETE", N, PLAIN, "Namespaces_Delete"],
  ["getNamespace", "GET", N, PLAIN, "Namespaces_Get"],
  ["updateNamespace", "PATCH", N, BODY, "Namespaces_Update"],
  ["createOrUpdateNamespace", "PUT", N, BODY, "Namespaces_CreateOrUpdate"],
  ["listNamespaceAuthorizationRules", "GET", `${N}/AuthorizationRules`, PLAIN, "Namespaces_ListAuthorizationRules"],
  ["deleteNamespaceAuthorizationRule", "DELETE", RULE, PLAIN, "Namespaces_DeleteAuthorizationRule"],
  ["getNamespaceAuthorizationRule", "GET", RULE, PLAIN, "Namespaces_GetAuthorizationRule"],
  ["createOrUpdateNamespaceAuthorizationRule", "PUT", RULE, BODY, "Namespaces_CreateOrUpdateAuthorizationRule"],
  ["listNamespaceKeys", "POST", `${RULE}/listKeys`, PLAIN, "Namespaces_ListKeys"],
  ["regenerateNamespaceKeys", "POST", `${RULE}/regenerateKeys`, BODY, "Namespaces_RegenerateKeys"],
  ["listDisasterRecoveryConfigs", "GET", D, PLAIN, "DisasterRecoveryConfigs_List"],
  [
    "checkDisasterRecoveryNameAvailability",
    "POST",
    `${D}/CheckNameAvailability`,
    BODY,
    "DisasterRecoveryConfigs_CheckNameAvailability",
  ],
  ["deleteDisasterRecoveryConfig", "DELETE", ALIAS, PLAIN, "DisasterRecoveryConfigs_Delete"],
  ["getDisasterRecoveryConfig", "GET", ALIAS, PLAIN, "DisasterRecoveryConfigs_Get"],
  ["createOrUpdateDisasterRecoveryConfig", "PUT", ALIAS, BODY, "DisasterRecoveryConfigs_CreateOrUpdate"],
  [
    "listDisasterRecoveryAuthorizationRules",
    "GET",
    `${ALIAS}/AuthorizationRules`,
    PLAIN,
    "DisasterRecoveryConfigs_ListAuthorizationRules",
  ],
  [
    "getDisasterRecoveryAuthorizationRule",
    "GET",
    ALIAS_RULE,
    PLAIN,
    "DisasterRecoveryConfigs_GetAuthorizationRule",
  ],
  ["listDisasterRecoveryKeys", "POST", `${ALIAS_RULE}/listKeys`, PLAIN, "DisasterRecoveryConfigs_ListKeys"],
  ["breakPairing", "POST", `${ALIAS}/breakPairing`, PLAIN, "DisasterRecoveryConfigs_BreakPairing"],
  ["failOverDisasterRecovery", "POST", `${ALIAS}/failover`, PLAIN, "DisasterRecoveryConfigs_FailOver"],
  ["listEventHubs", "GET", H, PAGED, "EventHubs_ListByNamespace"],
  ["deleteEventHub", "DELETE", HUB, PLAIN, "EventHubs_Delete"],
  ["getEventHub", "GET", HUB, PLAIN, "EventHubs_Get"],
  ["createOrUpdateEventHub", "PUT", HUB, BODY, "EventHubs_CreateOrUpdate"],
  ["listEventHubAuthorizationRules", "GET", `${HUB}/authorizationRules`, PLAIN, "EventHubs_ListAuthorizationRules"],
  ["deleteEventHubAuthorizationRule", "DELETE", HUB_RULE, PLAIN, "EventHubs_DeleteAuthorizationRule"],
  ["getEventHubAuthorizationRule", "GET", HUB_RULE, PLAIN, "EventHubs_GetAuthorizationRule"],
  ["createOrUpdateEventHubAuthorizationRule", "PUT", HUB_RULE, BODY, "EventHubs_CreateOrUpdateAuthorizationRule"],
  ["listEventHubKeys", "POST", `${HUB_RULE}/ListKeys`, PLAIN, "EventHubs_ListKeys"],
  ["regenerateEventHubKeys", "POST", `${HUB_RULE}/regenerateKeys`, BODY, "EventHubs_RegenerateKeys"],
  ["listConsumerGroups", "GET", `${HUB}/consumergroups`, PAGED, "ConsumerGroups_ListByEventHub"],
  ["deleteConsumerGroup", "DELETE", GROUP, PLAIN, "ConsumerGroups_Delete"],
  ["getConsumerGroup", "GET", GROUP, PLAIN, "ConsumerGroups_Get"],
  ["createOrUpdateConsumerGroup", "PUT", GROUP, BODY, "ConsumerGroups_CreateOrUpdate"],
  ["getMessagingPlan", "GET", `${N}/messagingplan`, PLAIN, "Namespaces_GetMessagingPlan"],
  ["listNetworkRuleSets", "GET", NETWORK, PLAIN, "Namespaces_ListNetworkRuleSets"],
  ["getNetworkRuleSet", "GET", `${NETWORK}/default`, PLAIN, "Namespaces_GetNetworkRuleSet"],
  ["createOrUpdateNetworkRuleSet", "PUT", `${NETWORK}/default`, BODY, "Namespaces_CreateOrUpdateNetworkRuleSet"],
];

/** 100% of the operations defined in the Event Hubs OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([, method, path, , operationId]) => ({
  method,
  path,
  operationId,
}));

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
  /** API root used to build every request URL. */
  readonly baseUrl: string;
  /** `api-version` query value sent with every request. */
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

  /**
   * Generate one prototype method per route: path parameters are positional
   * (in template order), then the optional JSON body or paging object, then
   * the per-call options.
   */
  static {
    const proto = EventHubClient.prototype as unknown as Record<string, unknown>;
    for (const [name, method, path, shape] of ROUTES) {
      const slots = path.split("{").length - 1;
      proto[name] = function (this: EventHubClient, ...args: unknown[]): Promise<unknown> {
        const rest = args.slice(slots);
        const paged = shape === PAGED ? ((rest[0] ?? {}) as ListOptions) : undefined;
        const options = (rest[shape === PLAIN ? 0 : 1] ?? {}) as RequestOptions;
        return this.send(
          method,
          path,
          args.slice(0, slots) as string[],
          options,
          shape === BODY ? rest[0] : undefined,
          paged === undefined ? undefined : { $skip: paged.skip, $top: paged.top }
        );
      };
    }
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
}

/**
 * Typed surface of {@link EventHubClient}. Every method is generated at class
 * initialisation from the route table; this declaration only states its types.
 */
export interface EventHubClient {
  /** `GET /providers/Microsoft.EventHub/operations` - list every Event Hub REST operation. */
  listOperations(options?: RequestOptions): Promise<OperationListResult>;
  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability`. */
  checkNameAvailability(
    subscriptionId: string,
    body: CheckNameAvailabilityParameter,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityResult>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces`. */
  listNamespaces(subscriptionId: string, options?: RequestOptions): Promise<EHNamespaceListResult>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/sku/{sku}/regions`. */
  listRegionsBySku(
    subscriptionId: string,
    sku: string,
    options?: RequestOptions
  ): Promise<MessagingRegionsListResult>;
  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces`. */
  listNamespacesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<EHNamespaceListResult>;
  /** `DELETE .../namespaces/{namespaceName}` - deletes a namespace and every child resource. */
  deleteNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../namespaces/{namespaceName}`. */
  getNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<EHNamespace>;
  /** `PATCH .../namespaces/{namespaceName}` - updates namespace tags and SKU. */
  updateNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options?: RequestOptions
  ): Promise<EHNamespace>;
  /** `PUT .../namespaces/{namespaceName}` - creates or updates a namespace. */
  createOrUpdateNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options?: RequestOptions
  ): Promise<EHNamespace>;
  /** `GET .../namespaces/{namespaceName}/AuthorizationRules`. */
  listNamespaceAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<AuthorizationRuleListResult>;
  /** `DELETE .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  deleteNamespaceAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  getNamespaceAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AuthorizationRule>;
  /** `PUT .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  createOrUpdateNamespaceAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    body: AuthorizationRule,
    options?: RequestOptions
  ): Promise<AuthorizationRule>;
  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys`. */
  listNamespaceKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AccessKeys>;
  /** `POST .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys`. */
  regenerateNamespaceKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    body: RegenerateAccessKeyParameters,
    options?: RequestOptions
  ): Promise<AccessKeys>;
  /** `GET .../namespaces/{namespaceName}/disasterRecoveryConfigs`. */
  listDisasterRecoveryConfigs(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<ArmDisasterRecoveryListResult>;
  /** `POST .../disasterRecoveryConfigs/CheckNameAvailability`. */
  checkDisasterRecoveryNameAvailability(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: CheckNameAvailabilityParameter,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityResult>;
  /** `DELETE .../disasterRecoveryConfigs/{alias}`. */
  deleteDisasterRecoveryConfig(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../disasterRecoveryConfigs/{alias}`. */
  getDisasterRecoveryConfig(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options?: RequestOptions
  ): Promise<ArmDisasterRecovery>;
  /** `PUT .../disasterRecoveryConfigs/{alias}`. */
  createOrUpdateDisasterRecoveryConfig(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    body: ArmDisasterRecovery,
    options?: RequestOptions
  ): Promise<ArmDisasterRecovery>;
  /** `GET .../disasterRecoveryConfigs/{alias}/AuthorizationRules`. */
  listDisasterRecoveryAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options?: RequestOptions
  ): Promise<AuthorizationRuleListResult>;
  /** `GET .../disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}`. */
  getDisasterRecoveryAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AuthorizationRule>;
  /** `POST .../disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}/listKeys`. */
  listDisasterRecoveryKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AccessKeys>;
  /** `POST .../disasterRecoveryConfigs/{alias}/breakPairing`. */
  breakPairing(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `POST .../disasterRecoveryConfigs/{alias}/failover`. */
  failOverDisasterRecovery(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../namespaces/{namespaceName}/eventhubs`. */
  listEventHubs(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<EventHubListResult>;
  /** `DELETE .../eventhubs/{eventHubName}`. */
  deleteEventHub(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../eventhubs/{eventHubName}`. */
  getEventHub(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options?: RequestOptions
  ): Promise<Eventhub>;
  /** `PUT .../eventhubs/{eventHubName}`. */
  createOrUpdateEventHub(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    body: Eventhub,
    options?: RequestOptions
  ): Promise<Eventhub>;
  /** `GET .../eventhubs/{eventHubName}/authorizationRules`. */
  listEventHubAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options?: RequestOptions
  ): Promise<AuthorizationRuleListResult>;
  /** `DELETE .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  deleteEventHubAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  getEventHubAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AuthorizationRule>;
  /** `PUT .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  createOrUpdateEventHubAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    body: AuthorizationRule,
    options?: RequestOptions
  ): Promise<AuthorizationRule>;
  /** `POST .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}/ListKeys`. */
  listEventHubKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AccessKeys>;
  /** `POST .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  regenerateEventHubKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    body: RegenerateAccessKeyParameters,
    options?: RequestOptions
  ): Promise<AccessKeys>;
  /** `GET .../eventhubs/{eventHubName}/consumergroups`. */
  listConsumerGroups(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<ConsumerGroupListResult>;
  /** `DELETE .../consumergroups/{consumerGroupName}`. */
  deleteConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    consumerGroupName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../consumergroups/{consumerGroupName}`. */
  getConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    consumerGroupName: string,
    options?: RequestOptions
  ): Promise<ConsumerGroup>;
  /** `PUT .../consumergroups/{consumerGroupName}`. */
  createOrUpdateConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    consumerGroupName: string,
    body: ConsumerGroup,
    options?: RequestOptions
  ): Promise<ConsumerGroup>;
  /** `GET .../namespaces/{namespaceName}/messagingplan`. */
  getMessagingPlan(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<MessagingPlan>;
  /** `GET .../namespaces/{namespaceName}/networkRuleSets`. */
  listNetworkRuleSets(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<NetworkRuleSetListResult>;
  /** `GET .../namespaces/{namespaceName}/networkRuleSets/default`. */
  getNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<NetworkRuleSet>;
  /** `PUT .../namespaces/{namespaceName}/networkRuleSets/default`. */
  createOrUpdateNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: NetworkRuleSet,
    options?: RequestOptions
  ): Promise<NetworkRuleSet>;
}

/** Convenience factory mirroring `new EventHubClient(options)`. */
export function createClient(options: ClientOptions = {}): EventHubClient {
  return new EventHubClient(options);
}
