/**
 * Zero-dependency TypeScript SDK for the Azure Service Bus management API
 * (`apisguru-apis-azure.com-servicebus-2017-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { encodePathParam, ownValue, sanitizeHeaderValue } from "./security";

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

/** Arbitrary JSON document returned by the management API. */
export type JsonObject = Record<string, unknown>;

/** A paged list payload: `{ value: [...], nextLink?: string }`. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Name availability verdict returned by the check-name endpoints. */
export interface NameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Keys of a shared access authorization rule. */
export interface AccessKeys {
  readonly aliasPrimaryConnectionString?: string;
  readonly aliasSecondaryConnectionString?: string;
  readonly keyName?: string;
  readonly primaryConnectionString?: string;
  readonly primaryKey?: string;
  readonly secondaryConnectionString?: string;
  readonly secondaryKey?: string;
}

/** Base shape shared by every ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Service Bus namespace description. */
export interface SBNamespace extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: JsonObject;
  readonly properties?: JsonObject;
}

/** Migration configuration properties. */
export interface MigrationConfigProperties extends Resource {
  readonly properties?: JsonObject;
}

/**
 * OAuth access-token source. `token` is consulted first; `getToken` may be
 * async and is invoked single-flight (one refresh shared by every concurrent
 * request) when `token` is empty.
 */
export interface AccessTokenProvider {
  readonly token?: string;
  readonly getToken?: () => string | Promise<string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Single-flight OAuth token source (takes precedence over `accessToken`). */
  tokenProvider?: AccessTokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable sleep implementation (default `setTimeout`). */
  sleep?: (ms: number) => Promise<void>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options shared by the list operations supporting `$skip` and `$top`. */
export interface PagingParams {
  skip?: number;
  top?: number;
  apiVersion?: string;
}

/** Options accepted by `Operations_List`. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Options accepted by `Namespaces_CheckNameAvailability`. */
export interface CheckNameAvailabilityParams extends ApiVersionParams {
  subscriptionId: string;
  name: string;
}

/** Options accepted by subscription-scoped list operations. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Options accepted by `Regions_ListBySku`. */
export interface RegionsListBySkuParams extends SubscriptionParams {
  sku: string;
}

/** Options accepted by resource-group-scoped list operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by namespace-scoped operations. */
export interface NamespaceParams extends ResourceGroupParams {
  namespaceName: string;
}

/** Options accepted by namespace list operations with paging. */
export interface NamespaceListParams extends NamespaceParams, PagingParams {}

/** Options accepted by authorization-rule-scoped namespace operations. */
export interface NamespaceAuthorizationRuleParams extends NamespaceParams {
  authorizationRuleName: string;
}

/** Options accepted by alias (disaster recovery) scoped operations. */
export interface AliasParams extends NamespaceParams {
  alias: string;
}

/** Options accepted by alias authorization rule operations. */
export interface AliasAuthorizationRuleParams extends AliasParams {
  authorizationRuleName: string;
}

/** Options accepted by migration-configuration operations. */
export interface MigrationConfigParams extends NamespaceParams {
  configName: string;
}

/** Options accepted by queue operations. */
export interface QueueParams extends NamespaceParams {
  queueName: string;
}

/** Options accepted by queue list operations with paging. */
export interface QueueListParams extends QueueParams, PagingParams {}

/** Options accepted by queue authorization rule operations. */
export interface QueueAuthorizationRuleParams extends QueueParams {
  authorizationRuleName: string;
}

/** Options accepted by topic operations. */
export interface TopicParams extends NamespaceParams {
  topicName: string;
}

/** Options accepted by topic list operations with paging. */
export interface TopicListParams extends TopicParams, PagingParams {}

/** Options accepted by topic authorization rule operations. */
export interface TopicAuthorizationRuleParams extends TopicParams {
  authorizationRuleName: string;
}

/** Options accepted by subscription (entity) operations. */
export interface EntitySubscriptionParams extends TopicParams {
  subscriptionName: string;
}

/** Options accepted by entity subscription list operations with paging. */
export interface EntitySubscriptionListParams extends EntitySubscriptionParams, PagingParams {}

/** Options accepted by rule operations. */
export interface RuleParams extends EntitySubscriptionParams {
  ruleName: string;
}

/** Options accepted by rule list operations with paging. */
export interface RuleListParams extends EntitySubscriptionParams, PagingParams {}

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

/** Shared path prefixes keeping the route table compact. */
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces";
const SB = `${RG}/{namespaceName}`;
const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus";
const AR = "/AuthorizationRules/{authorizationRuleName}";
const ar = "/authorizationRules/{authorizationRuleName}";
const DR = "/disasterRecoveryConfigs/{alias}";
const MC = `${SB}/migrationConfigurations/{configName}`;
const NR = `${SB}/networkRuleSets`;
const Q = `${SB}/queues/{queueName}`;
const T = `${SB}/topics/{topicName}`;
const S = `${T}/subscriptions/{subscriptionName}`;

/** `[method, path, operationId]` for every OpenAPI operation. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", "/providers/Microsoft.ServiceBus/operations", "Operations_List"],
  ["POST", `${SUB}/CheckNameAvailability`, "Namespaces_CheckNameAvailability"],
  ["GET", `${SUB}/namespaces`, "Namespaces_List"],
  ["GET", `${SUB}/premiumMessagingRegions`, "PremiumMessagingRegions_List"],
  ["GET", `${SUB}/sku/{sku}/regions`, "Regions_ListBySku"],
  ["GET", RG, "Namespaces_ListByResourceGroup"],
  ["DELETE", SB, "Namespaces_Delete"],
  ["GET", SB, "Namespaces_Get"],
  ["PATCH", SB, "Namespaces_Update"],
  ["PUT", SB, "Namespaces_CreateOrUpdate"],
  ["GET", `${SB}/AuthorizationRules`, "Namespaces_ListAuthorizationRules"],
  ["DELETE", `${SB}${AR}`, "Namespaces_DeleteAuthorizationRule"],
  ["GET", `${SB}${AR}`, "Namespaces_GetAuthorizationRule"],
  ["PUT", `${SB}${AR}`, "Namespaces_CreateOrUpdateAuthorizationRule"],
  ["POST", `${SB}${AR}/listKeys`, "Namespaces_ListKeys"],
  ["POST", `${SB}${AR}/regenerateKeys`, "Namespaces_RegenerateKeys"],
  ["GET", `${SB}/disasterRecoveryConfigs`, "DisasterRecoveryConfigs_List"],
  ["POST", `${SB}/disasterRecoveryConfigs/CheckNameAvailability`, "DisasterRecoveryConfigs_CheckNameAvailability"],
  ["DELETE", `${SB}${DR}`, "DisasterRecoveryConfigs_Delete"],
  ["GET", `${SB}${DR}`, "DisasterRecoveryConfigs_Get"],
  ["PUT", `${SB}${DR}`, "DisasterRecoveryConfigs_CreateOrUpdate"],
  ["GET", `${SB}${DR}/AuthorizationRules`, "DisasterRecoveryConfigs_ListAuthorizationRules"],
  ["GET", `${SB}${DR}${AR}`, "DisasterRecoveryConfigs_GetAuthorizationRule"],
  ["POST", `${SB}${DR}${AR}/listKeys`, "DisasterRecoveryConfigs_ListKeys"],
  ["POST", `${SB}${DR}/breakPairing`, "DisasterRecoveryConfigs_BreakPairing"],
  ["POST", `${SB}${DR}/failover`, "DisasterRecoveryConfigs_FailOver"],
  ["GET", `${SB}/eventhubs`, "EventHubs_ListByNamespace"],
  ["POST", `${SB}/migrate`, "Namespaces_Migrate"],
  ["GET", `${SB}/migrationConfigurations`, "MigrationConfigs_List"],
  ["DELETE", MC, "MigrationConfigs_Delete"],
  ["GET", MC, "MigrationConfigs_Get"],
  ["PUT", MC, "MigrationConfigs_CreateAndStartMigration"],
  ["POST", `${MC}/revert`, "MigrationConfigs_Revert"],
  ["POST", `${MC}/upgrade`, "MigrationConfigs_CompleteMigration"],
  ["GET", NR, "Namespaces_ListNetworkRuleSets"],
  ["GET", `${NR}/default`, "Namespaces_GetNetworkRuleSet"],
  ["PUT", `${NR}/default`, "Namespaces_CreateOrUpdateNetworkRuleSet"],
  ["GET", `${SB}/queues`, "Queues_ListByNamespace"],
  ["DELETE", Q, "Queues_Delete"],
  ["GET", Q, "Queues_Get"],
  ["PUT", Q, "Queues_CreateOrUpdate"],
  ["GET", `${Q}/authorizationRules`, "Queues_ListAuthorizationRules"],
  ["DELETE", `${Q}${ar}`, "Queues_DeleteAuthorizationRule"],
  ["GET", `${Q}${ar}`, "Queues_GetAuthorizationRule"],
  ["PUT", `${Q}${ar}`, "Queues_CreateOrUpdateAuthorizationRule"],
  ["POST", `${Q}${ar}/ListKeys`, "Queues_ListKeys"],
  ["POST", `${Q}${ar}/regenerateKeys`, "Queues_RegenerateKeys"],
  ["GET", `${SB}/topics`, "Topics_ListByNamespace"],
  ["DELETE", T, "Topics_Delete"],
  ["GET", T, "Topics_Get"],
  ["PUT", T, "Topics_CreateOrUpdate"],
  ["GET", `${T}/authorizationRules`, "Topics_ListAuthorizationRules"],
  ["DELETE", `${T}${ar}`, "Topics_DeleteAuthorizationRule"],
  ["GET", `${T}${ar}`, "Topics_GetAuthorizationRule"],
  ["PUT", `${T}${ar}`, "Topics_CreateOrUpdateAuthorizationRule"],
  ["POST", `${T}${ar}/ListKeys`, "Topics_ListKeys"],
  ["POST", `${T}${ar}/regenerateKeys`, "Topics_RegenerateKeys"],
  ["GET", `${T}/subscriptions`, "Subscriptions_ListByTopic"],
  ["DELETE", S, "Subscriptions_Delete"],
  ["GET", S, "Subscriptions_Get"],
  ["PUT", S, "Subscriptions_CreateOrUpdate"],
  ["GET", `${S}/rules`, "Rules_ListBySubscriptions"],
  ["DELETE", `${S}/rules/{ruleName}`, "Rules_Delete"],
  ["GET", `${S}/rules/{ruleName}`, "Rules_Get"],
  ["PUT", `${S}/rules/{ruleName}`, "Rules_CreateOrUpdate"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const ROUTE_INDEX = new Map(ROUTES.map((route, index) => [route[2], index]));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-04-01";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const TEMPLATE = /\{(\w+)\}/g;

/**
 * Substitute and percent-encode every `{placeholder}` of a route path.
 *
 * Only own properties of `params` are consulted (an inherited
 * `__proto__`/`constructor` value can never be substituted) and values
 * carrying NUL bytes, backslashes or already-encoded traversal sequences are
 * refused outright.
 */
function fill(path: string, params: object): string {
  return path.replace(TEMPLATE, (_match: string, name: string) => {
    const value = ownValue(params, name);
    if (value === undefined || value === null || `${value}`.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathParam(name, `${value}`);
  });
}

function defaultSleep(ms: number): Promise<void> {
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

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * Typed client for the Azure Service Bus management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.operationsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly provider: AccessTokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly sleepFn: (ms: number) => Promise<void>;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private pendingToken: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.provider =
      options.tokenProvider ??
      (options.accessToken === undefined ? undefined : { token: options.accessToken });
    this.cachedToken = this.provider?.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.sleepFn = options.sleep ?? defaultSleep;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Bearer token resolved single-flight: concurrent callers share one refresh. */
  async accessToken(): Promise<string | undefined> {
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    const getToken = this.provider?.getToken;
    if (getToken === undefined) {
      return undefined;
    }
    if (this.pendingToken === undefined) {
      this.pendingToken = Promise.resolve()
        .then(() => getToken())
        .then(
          (token) => {
            this.cachedToken = token;
            this.pendingToken = undefined;
            return token;
          },
          (error: unknown) => {
            this.pendingToken = undefined;
            throw error;
          }
        );
    }
    return this.pendingToken;
  }

  /** Drop the cached token so the next call performs a fresh refresh. */
  invalidateToken(): void {
    this.cachedToken = undefined;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one operation id through the compact route table. */
  private async call<T>(
    operationId: string,
    params: object,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const index = ROUTE_INDEX.get(operationId);
    const route = index === undefined ? undefined : ROUTES[index];
    if (!route) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const paging = params as PagingParams;
    return this.request<T>(route[0], fill(route[1], params), {
      "api-version": paging.apiVersion ?? this.apiVersion,
      "$skip": paging.skip,
      "$top": paging.top,
    }, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const token = await this.accessToken();
    if (options.signal?.aborted) {
      throw options.signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
    }
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await this.sleepFn(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted && !isAbortError(error)) {
          throw error;
        }
        if (options.signal?.aborted || isAbortError(error) || attempt >= this.maxRetries) {
          throw error;
        }
        await this.sleepFn(Math.min(this.baseDelayMs * (attempt + 1), this.maxDelayMs));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private delay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    const wait = retryAfter > 0 ? retryAfter * 1000 : this.baseDelayMs * (attempt + 1);
    return Math.min(wait, this.maxDelayMs);
  }

  /** `GET /providers/Microsoft.ServiceBus/operations` */
  operationsList(p: ApiVersionParams = {}, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("Operations_List", p, undefined, o);
  }

  /** `POST .../CheckNameAvailability` */
  namespacesCheckNameAvailability(p: CheckNameAvailabilityParams, o?: RequestOptions): Promise<NameAvailabilityResult> {
    return this.call("Namespaces_CheckNameAvailability", p, { name: p.name }, o);
  }

  /** `GET .../namespaces` */
  namespacesList(p: SubscriptionParams, o?: RequestOptions): Promise<ListResult<SBNamespace>> {
    return this.call("Namespaces_List", p, undefined, o);
  }

  /** `GET .../premiumMessagingRegions` */
  premiumMessagingRegionsList(p: SubscriptionParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("PremiumMessagingRegions_List", p, undefined, o);
  }

  /** `GET .../sku/{sku}/regions` */
  regionsListBySku(p: RegionsListBySkuParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("Regions_ListBySku", p, undefined, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces` */
  namespacesListByResourceGroup(p: ResourceGroupParams, o?: RequestOptions): Promise<ListResult<SBNamespace>> {
    return this.call("Namespaces_ListByResourceGroup", p, undefined, o);
  }

  /** `DELETE .../namespaces/{namespaceName}` */
  namespacesDelete(p: NamespaceParams, o?: RequestOptions): Promise<undefined> {
    return this.call("Namespaces_Delete", p, undefined, o);
  }

  /** `GET .../namespaces/{namespaceName}` */
  namespacesGet(p: NamespaceParams, o?: RequestOptions): Promise<SBNamespace> {
    return this.call("Namespaces_Get", p, undefined, o);
  }

  /** `PATCH .../namespaces/{namespaceName}` */
  namespacesUpdate(p: NamespaceParams, body: JsonObject, o?: RequestOptions): Promise<SBNamespace> {
    return this.call("Namespaces_Update", p, body, o);
  }

  /** `PUT .../namespaces/{namespaceName}` */
  namespacesCreateOrUpdate(p: NamespaceParams, body: JsonObject, o?: RequestOptions): Promise<SBNamespace> {
    return this.call("Namespaces_CreateOrUpdate", p, body, o);
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` */
  namespacesListAuthorizationRules(p: NamespaceParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("Namespaces_ListAuthorizationRules", p, undefined, o);
  }

  /** `DELETE .../AuthorizationRules/{authorizationRuleName}` */
  namespacesDeleteAuthorizationRule(p: NamespaceAuthorizationRuleParams, o?: RequestOptions): Promise<undefined> {
    return this.call("Namespaces_DeleteAuthorizationRule", p, undefined, o);
  }

  /** `GET .../AuthorizationRules/{authorizationRuleName}` */
  namespacesGetAuthorizationRule(p: NamespaceAuthorizationRuleParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Namespaces_GetAuthorizationRule", p, undefined, o);
  }

  /** `PUT .../AuthorizationRules/{authorizationRuleName}` */
  namespacesCreateOrUpdateAuthorizationRule(
    p: NamespaceAuthorizationRuleParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("Namespaces_CreateOrUpdateAuthorizationRule", p, body, o);
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/listKeys` */
  namespacesListKeys(p: NamespaceAuthorizationRuleParams, o?: RequestOptions): Promise<AccessKeys> {
    return this.call("Namespaces_ListKeys", p, undefined, o);
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/regenerateKeys` */
  namespacesRegenerateKeys(p: NamespaceAuthorizationRuleParams, body: JsonObject, o?: RequestOptions): Promise<AccessKeys> {
    return this.call("Namespaces_RegenerateKeys", p, body, o);
  }

  /** `GET .../disasterRecoveryConfigs` */
  disasterRecoveryConfigsList(p: NamespaceParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("DisasterRecoveryConfigs_List", p, undefined, o);
  }

  /** `POST .../disasterRecoveryConfigs/CheckNameAvailability` */
  disasterRecoveryConfigsCheckNameAvailability(
    p: NamespaceParams & { name: string },
    o?: RequestOptions
  ): Promise<NameAvailabilityResult> {
    return this.call("DisasterRecoveryConfigs_CheckNameAvailability", p, { name: p.name }, o);
  }

  /** `DELETE .../disasterRecoveryConfigs/{alias}` */
  disasterRecoveryConfigsDelete(p: AliasParams, o?: RequestOptions): Promise<undefined> {
    return this.call("DisasterRecoveryConfigs_Delete", p, undefined, o);
  }

  /** `GET .../disasterRecoveryConfigs/{alias}` */
  disasterRecoveryConfigsGet(p: AliasParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DisasterRecoveryConfigs_Get", p, undefined, o);
  }

  /** `PUT .../disasterRecoveryConfigs/{alias}` */
  disasterRecoveryConfigsCreateOrUpdate(p: AliasParams, body: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DisasterRecoveryConfigs_CreateOrUpdate", p, body, o);
  }

  /** `GET .../disasterRecoveryConfigs/{alias}/AuthorizationRules` */
  disasterRecoveryConfigsListAuthorizationRules(p: AliasParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("DisasterRecoveryConfigs_ListAuthorizationRules", p, undefined, o);
  }

  /** `GET .../disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}` */
  disasterRecoveryConfigsGetAuthorizationRule(
    p: AliasAuthorizationRuleParams,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DisasterRecoveryConfigs_GetAuthorizationRule", p, undefined, o);
  }

  /** `POST .../disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}/listKeys` */
  disasterRecoveryConfigsListKeys(p: AliasAuthorizationRuleParams, o?: RequestOptions): Promise<AccessKeys> {
    return this.call("DisasterRecoveryConfigs_ListKeys", p, undefined, o);
  }

  /** `POST .../disasterRecoveryConfigs/{alias}/breakPairing` */
  disasterRecoveryConfigsBreakPairing(p: AliasParams, o?: RequestOptions): Promise<undefined> {
    return this.call("DisasterRecoveryConfigs_BreakPairing", p, undefined, o);
  }

  /** `POST .../disasterRecoveryConfigs/{alias}/failover` */
  disasterRecoveryConfigsFailOver(p: AliasParams, o?: RequestOptions): Promise<undefined> {
    return this.call("DisasterRecoveryConfigs_FailOver", p, undefined, o);
  }

  /** `GET .../namespaces/{namespaceName}/eventhubs` */
  eventHubsListByNamespace(p: NamespaceParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("EventHubs_ListByNamespace", p, undefined, o);
  }

  /** `POST .../namespaces/{namespaceName}/migrate` */
  namespacesMigrate(p: NamespaceParams, body: JsonObject, o?: RequestOptions): Promise<undefined> {
    return this.call("Namespaces_Migrate", p, body, o);
  }

  /** `GET .../migrationConfigurations` */
  migrationConfigsList(p: NamespaceParams, o?: RequestOptions): Promise<ListResult<MigrationConfigProperties>> {
    return this.call("MigrationConfigs_List", p, undefined, o);
  }

  /** `DELETE .../migrationConfigurations/{configName}` */
  migrationConfigsDelete(p: MigrationConfigParams, o?: RequestOptions): Promise<undefined> {
    return this.call("MigrationConfigs_Delete", p, undefined, o);
  }

  /** `GET .../migrationConfigurations/{configName}` */
  migrationConfigsGet(p: MigrationConfigParams, o?: RequestOptions): Promise<MigrationConfigProperties> {
    return this.call("MigrationConfigs_Get", p, undefined, o);
  }

  /** `PUT .../migrationConfigurations/{configName}` */
  migrationConfigsCreateAndStartMigration(
    p: MigrationConfigParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<MigrationConfigProperties> {
    return this.call("MigrationConfigs_CreateAndStartMigration", p, body, o);
  }

  /** `POST .../migrationConfigurations/{configName}/revert` */
  migrationConfigsRevert(p: MigrationConfigParams, o?: RequestOptions): Promise<undefined> {
    return this.call("MigrationConfigs_Revert", p, undefined, o);
  }

  /** `POST .../migrationConfigurations/{configName}/upgrade` */
  migrationConfigsCompleteMigration(p: MigrationConfigParams, o?: RequestOptions): Promise<undefined> {
    return this.call("MigrationConfigs_CompleteMigration", p, undefined, o);
  }

  /** `GET .../networkRuleSets` */
  namespacesListNetworkRuleSets(p: NamespaceParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("Namespaces_ListNetworkRuleSets", p, undefined, o);
  }

  /** `GET .../networkRuleSets/default` */
  namespacesGetNetworkRuleSet(p: NamespaceParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Namespaces_GetNetworkRuleSet", p, undefined, o);
  }

  /** `PUT .../networkRuleSets/default` */
  namespacesCreateOrUpdateNetworkRuleSet(p: NamespaceParams, body: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Namespaces_CreateOrUpdateNetworkRuleSet", p, body, o);
  }

  /** `GET .../namespaces/{namespaceName}/queues` */
  queuesListByNamespace(p: NamespaceListParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("Queues_ListByNamespace", p, undefined, o);
  }

  /** `DELETE .../queues/{queueName}` */
  queuesDelete(p: QueueParams, o?: RequestOptions): Promise<undefined> {
    return this.call("Queues_Delete", p, undefined, o);
  }

  /** `GET .../queues/{queueName}` */
  queuesGet(p: QueueParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Queues_Get", p, undefined, o);
  }

  /** `PUT .../queues/{queueName}` */
  queuesCreateOrUpdate(p: QueueParams, body: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Queues_CreateOrUpdate", p, body, o);
  }

  /** `GET .../queues/{queueName}/authorizationRules` */
  queuesListAuthorizationRules(p: QueueParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("Queues_ListAuthorizationRules", p, undefined, o);
  }

  /** `DELETE .../queues/{queueName}/authorizationRules/{authorizationRuleName}` */
  queuesDeleteAuthorizationRule(p: QueueAuthorizationRuleParams, o?: RequestOptions): Promise<undefined> {
    return this.call("Queues_DeleteAuthorizationRule", p, undefined, o);
  }

  /** `GET .../queues/{queueName}/authorizationRules/{authorizationRuleName}` */
  queuesGetAuthorizationRule(p: QueueAuthorizationRuleParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Queues_GetAuthorizationRule", p, undefined, o);
  }

  /** `PUT .../queues/{queueName}/authorizationRules/{authorizationRuleName}` */
  queuesCreateOrUpdateAuthorizationRule(
    p: QueueAuthorizationRuleParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("Queues_CreateOrUpdateAuthorizationRule", p, body, o);
  }

  /** `POST .../queues/{queueName}/authorizationRules/{authorizationRuleName}/ListKeys` */
  queuesListKeys(p: QueueAuthorizationRuleParams, o?: RequestOptions): Promise<AccessKeys> {
    return this.call("Queues_ListKeys", p, undefined, o);
  }

  /** `POST .../queues/{queueName}/authorizationRules/{authorizationRuleName}/regenerateKeys` */
  queuesRegenerateKeys(p: QueueAuthorizationRuleParams, body: JsonObject, o?: RequestOptions): Promise<AccessKeys> {
    return this.call("Queues_RegenerateKeys", p, body, o);
  }

  /** `GET .../namespaces/{namespaceName}/topics` */
  topicsListByNamespace(p: NamespaceListParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("Topics_ListByNamespace", p, undefined, o);
  }

  /** `DELETE .../topics/{topicName}` */
  topicsDelete(p: TopicParams, o?: RequestOptions): Promise<undefined> {
    return this.call("Topics_Delete", p, undefined, o);
  }

  /** `GET .../topics/{topicName}` */
  topicsGet(p: TopicParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Topics_Get", p, undefined, o);
  }

  /** `PUT .../topics/{topicName}` */
  topicsCreateOrUpdate(p: TopicParams, body: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Topics_CreateOrUpdate", p, body, o);
  }

  /** `GET .../topics/{topicName}/authorizationRules` */
  topicsListAuthorizationRules(p: TopicParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("Topics_ListAuthorizationRules", p, undefined, o);
  }

  /** `DELETE .../topics/{topicName}/authorizationRules/{authorizationRuleName}` */
  topicsDeleteAuthorizationRule(p: TopicAuthorizationRuleParams, o?: RequestOptions): Promise<undefined> {
    return this.call("Topics_DeleteAuthorizationRule", p, undefined, o);
  }

  /** `GET .../topics/{topicName}/authorizationRules/{authorizationRuleName}` */
  topicsGetAuthorizationRule(p: TopicAuthorizationRuleParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Topics_GetAuthorizationRule", p, undefined, o);
  }

  /** `PUT .../topics/{topicName}/authorizationRules/{authorizationRuleName}` */
  topicsCreateOrUpdateAuthorizationRule(
    p: TopicAuthorizationRuleParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("Topics_CreateOrUpdateAuthorizationRule", p, body, o);
  }

  /** `POST .../topics/{topicName}/authorizationRules/{authorizationRuleName}/ListKeys` */
  topicsListKeys(p: TopicAuthorizationRuleParams, o?: RequestOptions): Promise<AccessKeys> {
    return this.call("Topics_ListKeys", p, undefined, o);
  }

  /** `POST .../topics/{topicName}/authorizationRules/{authorizationRuleName}/regenerateKeys` */
  topicsRegenerateKeys(p: TopicAuthorizationRuleParams, body: JsonObject, o?: RequestOptions): Promise<AccessKeys> {
    return this.call("Topics_RegenerateKeys", p, body, o);
  }

  /** `GET .../topics/{topicName}/subscriptions` */
  subscriptionsListByTopic(p: TopicListParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("Subscriptions_ListByTopic", p, undefined, o);
  }

  /** `DELETE .../topics/{topicName}/subscriptions/{subscriptionName}` */
  subscriptionsDelete(p: EntitySubscriptionParams, o?: RequestOptions): Promise<undefined> {
    return this.call("Subscriptions_Delete", p, undefined, o);
  }

  /** `GET .../topics/{topicName}/subscriptions/{subscriptionName}` */
  subscriptionsGet(p: EntitySubscriptionParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Subscriptions_Get", p, undefined, o);
  }

  /** `PUT .../topics/{topicName}/subscriptions/{subscriptionName}` */
  subscriptionsCreateOrUpdate(
    p: EntitySubscriptionParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("Subscriptions_CreateOrUpdate", p, body, o);
  }

  /** `GET .../subscriptions/{subscriptionName}/rules` */
  rulesListBySubscriptions(p: EntitySubscriptionListParams, o?: RequestOptions): Promise<ListResult<JsonObject>> {
    return this.call("Rules_ListBySubscriptions", p, undefined, o);
  }

  /** `DELETE .../subscriptions/{subscriptionName}/rules/{ruleName}` */
  rulesDelete(p: RuleParams, o?: RequestOptions): Promise<undefined> {
    return this.call("Rules_Delete", p, undefined, o);
  }

  /** `GET .../subscriptions/{subscriptionName}/rules/{ruleName}` */
  rulesGet(p: RuleParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Rules_Get", p, undefined, o);
  }

  /** `PUT .../subscriptions/{subscriptionName}/rules/{ruleName}` */
  rulesCreateOrUpdate(p: RuleParams, body: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call("Rules_CreateOrUpdate", p, body, o);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
