/**
 * Zero-dependency TypeScript SDK for Amazon EventBridge (2015-10-07).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation follows the AWS JSON 1.1 protocol: a POST to the service root
 * carrying an `X-Amz-Target` header that names the operation, plus a JSON body.
 */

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
}

/** Configuration for {@link EventBridgeClient}. */
export interface EventBridgeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response and every transport failure. */
export class EventBridgeApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "EventBridgeApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_TARGET_PREFIX = "AWSEvents";
export const DEFAULT_BASE_URL = `https://events.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the configured origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Result of an operation whose OpenAPI 200 response carries no body. */
export type EmptyResult = JsonObject;

/** Result of an operation whose body is not modelled field by field. */
export type OperationResult = JsonObject;

/** A key-value pair attached to an EventBridge resource. */
export interface Tag {
  Key: string;
  Value: string;
}

/** One entry of a PutEvents request. */
export interface PutEventsRequestEntry extends JsonObject {
  Time?: string;
  Source?: string;
  Resources?: string[];
  DetailType?: string;
  Detail?: string;
  EventBusName?: string;
  TraceHeader?: string;
}

/** Outcome of one submitted event. */
export interface PutEventsResultEntry extends JsonObject {
  EventId?: string;
  ErrorCode?: string;
  ErrorMessage?: string;
}

/** Response of PutEvents. */
export interface PutEventsResponse extends JsonObject {
  FailedEntryCount?: number;
  Entries?: PutEventsResultEntry[];
}

/** One entry of a PutPartnerEvents request. */
export interface PutPartnerEventsRequestEntry extends JsonObject {
  Time?: string;
  Source?: string;
  Resources?: string[];
  DetailType?: string;
  Detail?: string;
}

/** Response of PutPartnerEvents. */
export interface PutPartnerEventsResponse extends JsonObject {
  FailedEntryCount?: number;
  Entries?: PutEventsResultEntry[];
}

/** Request body of PutEvents. */
export interface PutEventsRequest extends JsonObject {
  Entries: PutEventsRequestEntry[];
  EndpointId?: string;
}

/** Request body of PutPartnerEvents. */
export interface PutPartnerEventsRequest extends JsonObject {
  Entries: PutPartnerEventsRequestEntry[];
}

/** Response of PutRule. */
export interface PutRuleResponse extends JsonObject {
  RuleArn?: string;
}

/** Request body of PutRule. */
export interface PutRuleRequest extends JsonObject {
  Name: string;
  ScheduleExpression?: string;
  EventPattern?: string;
  State?: "ENABLED" | "DISABLED";
  Description?: string;
  RoleArn?: string;
  Tags?: Tag[];
  EventBusName?: string;
}

/** Response of DescribeRule. */
export interface DescribeRuleResponse extends JsonObject {
  Name?: string;
  Arn?: string;
  EventPattern?: string;
  ScheduleExpression?: string;
  State?: "ENABLED" | "DISABLED";
  Description?: string;
  RoleArn?: string;
  ManagedBy?: string;
  EventBusName?: string;
  CreatedBy?: string;
}

/** Request body of DescribeRule. */
export interface DescribeRuleRequest extends JsonObject {
  Name: string;
  EventBusName?: string;
}

/** Summary of one rule. */
export interface Rule extends JsonObject {
  Name?: string;
  Arn?: string;
  EventPattern?: string;
  State?: "ENABLED" | "DISABLED";
  Description?: string;
  ScheduleExpression?: string;
  RoleArn?: string;
  ManagedBy?: string;
  EventBusName?: string;
}

/** Response of ListRules. */
export interface ListRulesResponse extends JsonObject {
  Rules?: Rule[];
  NextToken?: string;
}

/** Request body of ListRules. */
export interface ListRulesRequest extends JsonObject {
  NamePrefix?: string;
  EventBusName?: string;
  NextToken?: string;
  Limit?: number;
}

/** One target that failed to be added or removed. */
export interface PutTargetsResultEntry extends JsonObject {
  TargetId?: string;
  ErrorCode?: string;
  ErrorMessage?: string;
}

/** Response of PutTargets. */
export interface PutTargetsResponse extends JsonObject {
  FailedEntryCount?: number;
  FailedEntries?: PutTargetsResultEntry[];
}

/** Response of RemoveTargets. */
export interface RemoveTargetsResponse extends JsonObject {
  FailedEntryCount?: number;
  FailedEntries?: PutTargetsResultEntry[];
}

/** Request body of PutTargets. */
export interface PutTargetsRequest extends JsonObject {
  Rule: string;
  EventBusName?: string;
  Targets: JsonObject[];
}

/** Request body of RemoveTargets. */
export interface RemoveTargetsRequest extends JsonObject {
  Rule: string;
  EventBusName?: string;
  Ids: string[];
  Force?: boolean;
}

/** Response of TestEventPattern. */
export interface TestEventPatternResponse extends JsonObject {
  Result?: boolean;
}

/** Request body of TestEventPattern. */
export interface TestEventPatternRequest extends JsonObject {
  EventPattern: string;
  Event: string;
}

/** One event bus. */
export interface EventBus extends JsonObject {
  Name?: string;
  Arn?: string;
  Policy?: string;
}

/** Response of ListEventBuses. */
export interface ListEventBusesResponse extends JsonObject {
  EventBuses?: EventBus[];
  NextToken?: string;
}

/** Response of CreateEventBus. */
export interface CreateEventBusResponse extends JsonObject {
  EventBusArn?: string;
}

/** Response of DescribeEventBus. */
export interface DescribeEventBusResponse extends JsonObject {
  Name?: string;
  Arn?: string;
  Policy?: string;
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
}

/** Request body of ListTagsForResource. */
export interface ListTagsForResourceRequest extends JsonObject {
  ResourceARN: string;
}

/** Request body of TagResource. */
export interface TagResourceRequest extends JsonObject {
  ResourceARN: string;
  Tags: Tag[];
}

/** Request body of UntagResource. */
export interface UntagResourceRequest extends JsonObject {
  ResourceARN: string;
  TagKeys: string[];
}

/** Response of StartReplay. */
export interface StartReplayResponse extends JsonObject {
  ReplayArn?: string;
  State?: string;
  StateReason?: string;
  ReplayStartTime?: string;
}

/** Response of CancelReplay. */
export interface CancelReplayResponse extends JsonObject {
  ReplayArn?: string;
  State?: string;
  StateReason?: string;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "ActivateEventSource",
  "CancelReplay",
  "CreateApiDestination",
  "CreateArchive",
  "CreateConnection",
  "CreateEndpoint",
  "CreateEventBus",
  "CreatePartnerEventSource",
  "DeactivateEventSource",
  "DeauthorizeConnection",
  "DeleteApiDestination",
  "DeleteArchive",
  "DeleteConnection",
  "DeleteEndpoint",
  "DeleteEventBus",
  "DeletePartnerEventSource",
  "DeleteRule",
  "DescribeApiDestination",
  "DescribeArchive",
  "DescribeConnection",
  "DescribeEndpoint",
  "DescribeEventBus",
  "DescribeEventSource",
  "DescribePartnerEventSource",
  "DescribeReplay",
  "DescribeRule",
  "DisableRule",
  "EnableRule",
  "ListApiDestinations",
  "ListArchives",
  "ListConnections",
  "ListEndpoints",
  "ListEventBuses",
  "ListEventSources",
  "ListPartnerEventSourceAccounts",
  "ListPartnerEventSources",
  "ListReplays",
  "ListRuleNamesByTarget",
  "ListRules",
  "ListTagsForResource",
  "ListTargetsByRule",
  "PutEvents",
  "PutPartnerEvents",
  "PutPermission",
  "PutRule",
  "PutTargets",
  "RemovePermission",
  "RemoveTargets",
  "StartReplay",
  "TagResource",
  "TestEventPattern",
  "UntagResource",
  "UpdateApiDestination",
  "UpdateArchive",
  "UpdateConnection",
  "UpdateEndpoint",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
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
 * Client for Amazon EventBridge.
 *
 * Transport concerns (timeout, abort signal, retry with backoff) live in
 * {@link EventBridgeClient.invoke} so every endpoint method stays a thin,
 * typed wrapper.
 */
export class EventBridgeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: EventBridgeClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://events.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Base URL this client sends requests to. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(this.operationPath(operationId));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (external?.aborted !== true && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new EventBridgeApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof EventBridgeApiError || external?.aborted === true) {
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

  /** Activates a partner event source that has been deactivated. */
  activateEventSource(body: JsonObject, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ActivateEventSource", body, options);
  }

  /** Cancels the specified replay. */
  cancelReplay(body: JsonObject, options?: RequestOptions): Promise<CancelReplayResponse> {
    return this.invoke<CancelReplayResponse>("CancelReplay", body, options);
  }

  /** Creates an API destination used as a target for events. */
  createApiDestination(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("CreateApiDestination", body, options);
  }

  /** Creates an archive of events with the specified settings. */
  createArchive(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("CreateArchive", body, options);
  }

  /** Creates a connection with authorization parameters. */
  createConnection(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("CreateConnection", body, options);
  }

  /** Creates a global endpoint with a routing configuration. */
  createEndpoint(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("CreateEndpoint", body, options);
  }

  /** Creates a new event bus within your account. */
  createEventBus(body: JsonObject, options?: RequestOptions): Promise<CreateEventBusResponse> {
    return this.invoke<CreateEventBusResponse>("CreateEventBus", body, options);
  }

  /** Creates a partner event source; used by SaaS partners. */
  createPartnerEventSource(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("CreatePartnerEventSource", body, options);
  }

  /** Temporarily stops receiving events from a partner event source. */
  deactivateEventSource(body: JsonObject, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeactivateEventSource", body, options);
  }

  /** Removes all authorization parameters from a connection. */
  deauthorizeConnection(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DeauthorizeConnection", body, options);
  }

  /** Deletes the specified API destination. */
  deleteApiDestination(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DeleteApiDestination", body, options);
  }

  /** Deletes the specified archive. */
  deleteArchive(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DeleteArchive", body, options);
  }

  /** Deletes a connection. */
  deleteConnection(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DeleteConnection", body, options);
  }

  /** Deletes an existing global endpoint. */
  deleteEndpoint(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DeleteEndpoint", body, options);
  }

  /** Deletes the specified custom or partner event bus. */
  deleteEventBus(body: JsonObject, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteEventBus", body, options);
  }

  /** Deletes a partner event source; used by SaaS partners. */
  deletePartnerEventSource(body: JsonObject, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeletePartnerEventSource", body, options);
  }

  /** Deletes the specified rule. */
  deleteRule(body: JsonObject, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteRule", body, options);
  }

  /** Retrieves details about an API destination. */
  describeApiDestination(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DescribeApiDestination", body, options);
  }

  /** Retrieves details about an archive. */
  describeArchive(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DescribeArchive", body, options);
  }

  /** Retrieves details about a connection. */
  describeConnection(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DescribeConnection", body, options);
  }

  /** Retrieves information about a global endpoint. */
  describeEndpoint(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DescribeEndpoint", body, options);
  }

  /** Displays details about an event bus in your account. */
  describeEventBus(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<DescribeEventBusResponse> {
    return this.invoke<DescribeEventBusResponse>("DescribeEventBus", body, options);
  }

  /** Lists details about a partner event source shared with your account. */
  describeEventSource(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DescribeEventSource", body, options);
  }

  /** Lists details about a partner event source created by a partner. */
  describePartnerEventSource(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DescribePartnerEventSource", body, options);
  }

  /** Retrieves details about a replay. */
  describeReplay(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("DescribeReplay", body, options);
  }

  /** Describes the specified rule. */
  describeRule(body: DescribeRuleRequest, options?: RequestOptions): Promise<DescribeRuleResponse> {
    return this.invoke<DescribeRuleResponse>("DescribeRule", body, options);
  }

  /** Disables the specified rule. */
  disableRule(body: JsonObject, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DisableRule", body, options);
  }

  /** Enables the specified rule. */
  enableRule(body: JsonObject, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("EnableRule", body, options);
  }

  /** Retrieves a list of API destinations in the account. */
  listApiDestinations(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<OperationResult> {
    return this.invoke<OperationResult>("ListApiDestinations", body, options);
  }

  /** Lists archives, optionally filtered by name prefix. */
  listArchives(body: JsonObject = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("ListArchives", body, options);
  }

  /** Retrieves a list of connections from the account. */
  listConnections(body: JsonObject = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("ListConnections", body, options);
  }

  /** Lists the global endpoints associated with the account. */
  listEndpoints(body: JsonObject = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("ListEndpoints", body, options);
  }

  /** Lists all event buses in the account. */
  listEventBuses(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<ListEventBusesResponse> {
    return this.invoke<ListEventBusesResponse>("ListEventBuses", body, options);
  }

  /** Lists the partner event sources shared with the account. */
  listEventSources(body: JsonObject = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("ListEventSources", body, options);
  }

  /** Displays the account ID associated with a partner event source name. */
  listPartnerEventSourceAccounts(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<OperationResult> {
    return this.invoke<OperationResult>("ListPartnerEventSourceAccounts", body, options);
  }

  /** Lists the partner event source names created by a partner. */
  listPartnerEventSources(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("ListPartnerEventSources", body, options);
  }

  /** Lists replays, optionally filtered by name prefix. */
  listReplays(body: JsonObject = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("ListReplays", body, options);
  }

  /** Lists the rules that can invoke the given target. */
  listRuleNamesByTarget(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("ListRuleNamesByTarget", body, options);
  }

  /** Lists the EventBridge rules in the account. */
  listRules(body: ListRulesRequest = {}, options?: RequestOptions): Promise<ListRulesResponse> {
    return this.invoke<ListRulesResponse>("ListRules", body, options);
  }

  /** Displays the tags associated with an EventBridge resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.invoke<ListTagsForResourceResponse>("ListTagsForResource", body, options);
  }

  /** Lists the targets assigned to the specified rule. */
  listTargetsByRule(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("ListTargetsByRule", body, options);
  }

  /** Sends custom events to EventBridge so they can be matched to rules. */
  putEvents(body: PutEventsRequest, options?: RequestOptions): Promise<PutEventsResponse> {
    return this.invoke<PutEventsResponse>("PutEvents", body, options);
  }

  /** Writes events to a customer partner event bus; used by SaaS partners. */
  putPartnerEvents(
    body: PutPartnerEventsRequest,
    options?: RequestOptions
  ): Promise<PutPartnerEventsResponse> {
    return this.invoke<PutPartnerEventsResponse>("PutPartnerEvents", body, options);
  }

  /** Permits another account or organization to put events to an event bus. */
  putPermission(body: JsonObject, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("PutPermission", body, options);
  }

  /** Creates or updates the specified rule. */
  putRule(body: PutRuleRequest, options?: RequestOptions): Promise<PutRuleResponse> {
    return this.invoke<PutRuleResponse>("PutRule", body, options);
  }

  /** Adds the specified targets to the specified rule. */
  putTargets(body: PutTargetsRequest, options?: RequestOptions): Promise<PutTargetsResponse> {
    return this.invoke<PutTargetsResponse>("PutTargets", body, options);
  }

  /** Revokes the permission granted to another account to put events. */
  removePermission(body: JsonObject, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("RemovePermission", body, options);
  }

  /** Removes the specified targets from the specified rule. */
  removeTargets(
    body: RemoveTargetsRequest,
    options?: RequestOptions
  ): Promise<RemoveTargetsResponse> {
    return this.invoke<RemoveTargetsResponse>("RemoveTargets", body, options);
  }

  /** Starts the specified replay. */
  startReplay(body: JsonObject, options?: RequestOptions): Promise<StartReplayResponse> {
    return this.invoke<StartReplayResponse>("StartReplay", body, options);
  }

  /** Assigns one or more tags to the specified EventBridge resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("TagResource", body, options);
  }

  /** Tests whether the specified event pattern matches the provided event. */
  testEventPattern(
    body: TestEventPatternRequest,
    options?: RequestOptions
  ): Promise<TestEventPatternResponse> {
    return this.invoke<TestEventPatternResponse>("TestEventPattern", body, options);
  }

  /** Removes one or more tags from the specified EventBridge resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("UntagResource", body, options);
  }

  /** Updates an API destination. */
  updateApiDestination(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("UpdateApiDestination", body, options);
  }

  /** Updates the specified archive. */
  updateArchive(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("UpdateArchive", body, options);
  }

  /** Updates settings for a connection. */
  updateConnection(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("UpdateConnection", body, options);
  }

  /** Updates an existing global endpoint. */
  updateEndpoint(body: JsonObject, options?: RequestOptions): Promise<OperationResult> {
    return this.invoke<OperationResult>("UpdateEndpoint", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EventBridgeClientConfig = {}): EventBridgeClient {
  return new EventBridgeClient(config);
}
