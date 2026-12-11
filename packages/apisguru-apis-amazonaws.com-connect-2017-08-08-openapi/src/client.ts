/**
 * Zero-dependency TypeScript SDK for Amazon Connect (2017-08-08).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Amazon Connect speaks the AWS REST-JSON protocol, so every
 * operation is a plain HTTP request against a region-scoped endpoint with an
 * optional JSON body.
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

/** Per-call input: path parameters, query parameters and JSON body. */
export interface OperationInput extends RequestOptions {
  path?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: JsonObject;
}

/** Configuration for {@link ConnectClient}. */
export interface ConnectClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ConnectApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ConnectApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://connect.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_NAME = "connect";

/** Identifier of one operation exposed by this SDK. */
export type OperationId = string;

/** Replacement pattern for `{name}` placeholders inside endpoint paths. */
const PATH_PARAM = /\{([^}]+)\}/g;

/**
 * Fills every `{name}` placeholder of `template` with an encoded path
 * parameter. Missing values are rejected instead of producing a broken URL.
 */
export function fillPath(template: string, params: Record<string, string> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing value for path parameter "${name}" in ${template}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Inserts query parameters before the `#fragment` of `path` so fragment-based
 * selectors stay intact. `undefined` and empty values are dropped.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape it (SSRF guard).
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

/**
 * One `METHOD path operationId` per line, in specification order. Kept as a
 * compact literal so the full surface stays auditable in one place.
 */
const OPS_SOURCE = `POST /evaluation-forms/{InstanceId}/{EvaluationFormId}/activate ActivateEvaluationForm
PUT /instance/{InstanceId}/approved-origin AssociateApprovedOrigin
POST /instance/{InstanceId}/bot DisassociateBot
PUT /instance/{InstanceId}/bot AssociateBot
PUT /default-vocabulary/{InstanceId}/{LanguageCode} AssociateDefaultVocabulary
PUT /instance/{InstanceId}/storage-config AssociateInstanceStorageConfig
PUT /instance/{InstanceId}/lambda-function AssociateLambdaFunction
PUT /instance/{InstanceId}/lex-bot AssociateLexBot
PUT /phone-number/{PhoneNumberId}/contact-flow AssociatePhoneNumberContactFlow
POST /queues/{InstanceId}/{QueueId}/associate-quick-connects AssociateQueueQuickConnects
POST /routing-profiles/{InstanceId}/{RoutingProfileId}/associate-queues AssociateRoutingProfileQueues
PUT /instance/{InstanceId}/security-key AssociateSecurityKey
POST /phone-number/claim ClaimPhoneNumber
GET /agent-status/{InstanceId} ListAgentStatuses
PUT /agent-status/{InstanceId} CreateAgentStatus
PUT /contact-flows/{InstanceId} CreateContactFlow
PUT /contact-flow-modules/{InstanceId} CreateContactFlowModule
GET /evaluation-forms/{InstanceId} ListEvaluationForms
PUT /evaluation-forms/{InstanceId} CreateEvaluationForm
PUT /hours-of-operations/{InstanceId} CreateHoursOfOperation
GET /instance ListInstances
PUT /instance CreateInstance
GET /instance/{InstanceId}/integration-associations ListIntegrationAssociations
PUT /instance/{InstanceId}/integration-associations CreateIntegrationAssociation
POST /contact/create-participant CreateParticipant
PUT /prompts/{InstanceId} CreatePrompt
PUT /queues/{InstanceId} CreateQueue
GET /quick-connects/{InstanceId} ListQuickConnects
PUT /quick-connects/{InstanceId} CreateQuickConnect
PUT /routing-profiles/{InstanceId} CreateRoutingProfile
GET /rules/{InstanceId} ListRules
POST /rules/{InstanceId} CreateRule
PUT /security-profiles/{InstanceId} CreateSecurityProfile
GET /instance/{InstanceId}/task/template ListTaskTemplates
PUT /instance/{InstanceId}/task/template CreateTaskTemplate
PUT /traffic-distribution-group CreateTrafficDistributionGroup
GET /instance/{InstanceId}/integration-associations/{IntegrationAssociationId}/use-cases ListUseCases
PUT /instance/{InstanceId}/integration-associations/{IntegrationAssociationId}/use-cases CreateUseCase
PUT /users/{InstanceId} CreateUser
PUT /user-hierarchy-groups/{InstanceId} CreateUserHierarchyGroup
POST /vocabulary/{InstanceId} CreateVocabulary
POST /evaluation-forms/{InstanceId}/{EvaluationFormId}/deactivate DeactivateEvaluationForm
GET /contact-evaluations/{InstanceId}/{EvaluationId} DescribeContactEvaluation
POST /contact-evaluations/{InstanceId}/{EvaluationId} UpdateContactEvaluation
DELETE /contact-evaluations/{InstanceId}/{EvaluationId} DeleteContactEvaluation
GET /contact-flows/{InstanceId}/{ContactFlowId} DescribeContactFlow
DELETE /contact-flows/{InstanceId}/{ContactFlowId} DeleteContactFlow
GET /contact-flow-modules/{InstanceId}/{ContactFlowModuleId} DescribeContactFlowModule
DELETE /contact-flow-modules/{InstanceId}/{ContactFlowModuleId} DeleteContactFlowModule
GET /evaluation-forms/{InstanceId}/{EvaluationFormId} DescribeEvaluationForm
PUT /evaluation-forms/{InstanceId}/{EvaluationFormId} UpdateEvaluationForm
DELETE /evaluation-forms/{InstanceId}/{EvaluationFormId} DeleteEvaluationForm
GET /hours-of-operations/{InstanceId}/{HoursOfOperationId} DescribeHoursOfOperation
POST /hours-of-operations/{InstanceId}/{HoursOfOperationId} UpdateHoursOfOperation
DELETE /hours-of-operations/{InstanceId}/{HoursOfOperationId} DeleteHoursOfOperation
GET /instance/{InstanceId} DescribeInstance
DELETE /instance/{InstanceId} DeleteInstance
DELETE /instance/{InstanceId}/integration-associations/{IntegrationAssociationId} DeleteIntegrationAssociation
GET /prompts/{InstanceId}/{PromptId} DescribePrompt
POST /prompts/{InstanceId}/{PromptId} UpdatePrompt
DELETE /prompts/{InstanceId}/{PromptId} DeletePrompt
GET /queues/{InstanceId}/{QueueId} DescribeQueue
DELETE /queues/{InstanceId}/{QueueId} DeleteQueue
GET /quick-connects/{InstanceId}/{QuickConnectId} DescribeQuickConnect
DELETE /quick-connects/{InstanceId}/{QuickConnectId} DeleteQuickConnect
GET /routing-profiles/{InstanceId}/{RoutingProfileId} DescribeRoutingProfile
DELETE /routing-profiles/{InstanceId}/{RoutingProfileId} DeleteRoutingProfile
GET /rules/{InstanceId}/{RuleId} DescribeRule
PUT /rules/{InstanceId}/{RuleId} UpdateRule
DELETE /rules/{InstanceId}/{RuleId} DeleteRule
GET /security-profiles/{InstanceId}/{SecurityProfileId} DescribeSecurityProfile
POST /security-profiles/{InstanceId}/{SecurityProfileId} UpdateSecurityProfile
DELETE /security-profiles/{InstanceId}/{SecurityProfileId} DeleteSecurityProfile
GET /instance/{InstanceId}/task/template/{TaskTemplateId} GetTaskTemplate
POST /instance/{InstanceId}/task/template/{TaskTemplateId} UpdateTaskTemplate
DELETE /instance/{InstanceId}/task/template/{TaskTemplateId} DeleteTaskTemplate
GET /traffic-distribution-group/{TrafficDistributionGroupId} DescribeTrafficDistributionGroup
DELETE /traffic-distribution-group/{TrafficDistributionGroupId} DeleteTrafficDistributionGroup
DELETE /instance/{InstanceId}/integration-associations/{IntegrationAssociationId}/use-cases/{UseCaseId} DeleteUseCase
GET /users/{InstanceId}/{UserId} DescribeUser
DELETE /users/{InstanceId}/{UserId} DeleteUser
GET /user-hierarchy-groups/{InstanceId}/{HierarchyGroupId} DescribeUserHierarchyGroup
DELETE /user-hierarchy-groups/{InstanceId}/{HierarchyGroupId} DeleteUserHierarchyGroup
POST /vocabulary-remove/{InstanceId}/{VocabularyId} DeleteVocabulary
GET /agent-status/{InstanceId}/{AgentStatusId} DescribeAgentStatus
POST /agent-status/{InstanceId}/{AgentStatusId} UpdateAgentStatus
GET /contacts/{InstanceId}/{ContactId} DescribeContact
POST /contacts/{InstanceId}/{ContactId} UpdateContact
GET /instance/{InstanceId}/attribute/{AttributeType} DescribeInstanceAttribute
POST /instance/{InstanceId}/attribute/{AttributeType} UpdateInstanceAttribute
GET /instance/{InstanceId}/storage-config/{AssociationId}#resourceType DescribeInstanceStorageConfig
POST /instance/{InstanceId}/storage-config/{AssociationId}#resourceType UpdateInstanceStorageConfig
DELETE /instance/{InstanceId}/storage-config/{AssociationId}#resourceType DisassociateInstanceStorageConfig
GET /phone-number/{PhoneNumberId} DescribePhoneNumber
PUT /phone-number/{PhoneNumberId} UpdatePhoneNumber
DELETE /phone-number/{PhoneNumberId} ReleasePhoneNumber
GET /user-hierarchy-structure/{InstanceId} DescribeUserHierarchyStructure
POST /user-hierarchy-structure/{InstanceId} UpdateUserHierarchyStructure
GET /vocabulary/{InstanceId}/{VocabularyId} DescribeVocabulary
DELETE /instance/{InstanceId}/approved-origin#origin DisassociateApprovedOrigin
DELETE /instance/{InstanceId}/lambda-function#functionArn DisassociateLambdaFunction
DELETE /instance/{InstanceId}/lex-bot#botName&lexRegion DisassociateLexBot
DELETE /phone-number/{PhoneNumberId}/contact-flow#instanceId DisassociatePhoneNumberContactFlow
POST /queues/{InstanceId}/{QueueId}/disassociate-quick-connects DisassociateQueueQuickConnects
POST /routing-profiles/{InstanceId}/{RoutingProfileId}/disassociate-queues DisassociateRoutingProfileQueues
DELETE /instance/{InstanceId}/security-key/{AssociationId} DisassociateSecurityKey
POST /users/{InstanceId}/{UserId}/contact DismissUserContact
GET /contact/attributes/{InstanceId}/{InitialContactId} GetContactAttributes
POST /metrics/current/{InstanceId} GetCurrentMetricData
POST /metrics/userdata/{InstanceId} GetCurrentUserData
GET /user/federate/{InstanceId} GetFederationToken
POST /metrics/historical/{InstanceId} GetMetricData
POST /metrics/data GetMetricDataV2
GET /prompts/{InstanceId}/{PromptId}/file GetPromptFile
GET /traffic-distribution/{Id} GetTrafficDistribution
PUT /traffic-distribution/{Id} UpdateTrafficDistribution
GET /instance/{InstanceId}/approved-origins ListApprovedOrigins
GET /instance/{InstanceId}/bots#lexVersion ListBots
GET /contact-evaluations/{InstanceId}#contactId ListContactEvaluations
GET /contact-flow-modules-summary/{InstanceId} ListContactFlowModules
GET /contact-flows-summary/{InstanceId} ListContactFlows
GET /contact/references/{InstanceId}/{ContactId}#referenceTypes ListContactReferences
POST /default-vocabulary-summary/{InstanceId} ListDefaultVocabularies
GET /evaluation-forms/{InstanceId}/{EvaluationFormId}/versions ListEvaluationFormVersions
GET /hours-of-operations-summary/{InstanceId} ListHoursOfOperations
GET /instance/{InstanceId}/attributes ListInstanceAttributes
GET /instance/{InstanceId}/storage-configs#resourceType ListInstanceStorageConfigs
GET /instance/{InstanceId}/lambda-functions ListLambdaFunctions
GET /instance/{InstanceId}/lex-bots ListLexBots
GET /phone-numbers-summary/{InstanceId} ListPhoneNumbers
POST /phone-number/list ListPhoneNumbersV2
GET /prompts-summary/{InstanceId} ListPrompts
GET /queues/{InstanceId}/{QueueId}/quick-connects ListQueueQuickConnects
GET /queues-summary/{InstanceId} ListQueues
GET /routing-profiles/{InstanceId}/{RoutingProfileId}/queues ListRoutingProfileQueues
POST /routing-profiles/{InstanceId}/{RoutingProfileId}/queues UpdateRoutingProfileQueues
GET /routing-profiles-summary/{InstanceId} ListRoutingProfiles
GET /instance/{InstanceId}/security-keys ListSecurityKeys
GET /security-profiles-permissions/{InstanceId}/{SecurityProfileId} ListSecurityProfilePermissions
GET /security-profiles-summary/{InstanceId} ListSecurityProfiles
GET /tags/{resourceArn} ListTagsForResource
POST /tags/{resourceArn} TagResource
GET /traffic-distribution-groups ListTrafficDistributionGroups
GET /user-hierarchy-groups-summary/{InstanceId} ListUserHierarchyGroups
GET /users-summary/{InstanceId} ListUsers
POST /contact/monitor MonitorContact
PUT /users/{InstanceId}/{UserId}/status PutUserStatus
POST /instance/{InstanceId}/replicate ReplicateInstance
POST /contact/resume-recording ResumeContactRecording
POST /phone-number/search-available SearchAvailablePhoneNumbers
POST /search-hours-of-operations SearchHoursOfOperations
POST /search-prompts SearchPrompts
POST /search-queues SearchQueues
POST /search-quick-connects SearchQuickConnects
POST /search-resource-tags SearchResourceTags
POST /search-routing-profiles SearchRoutingProfiles
POST /search-security-profiles SearchSecurityProfiles
POST /search-users SearchUsers
POST /vocabulary-summary/{InstanceId} SearchVocabularies
PUT /contact/chat StartChatContact
PUT /contact-evaluations/{InstanceId} StartContactEvaluation
POST /contact/start-recording StartContactRecording
POST /contact/start-streaming StartContactStreaming
PUT /contact/outbound-voice StartOutboundVoiceContact
PUT /contact/task StartTaskContact
POST /contact/stop StopContact
POST /contact/stop-recording StopContactRecording
POST /contact/stop-streaming StopContactStreaming
POST /contact-evaluations/{InstanceId}/{EvaluationId}/submit SubmitContactEvaluation
POST /contact/suspend-recording SuspendContactRecording
POST /contact/transfer TransferContact
DELETE /tags/{resourceArn}#tagKeys UntagResource
POST /contact/attributes UpdateContactAttributes
POST /contact-flows/{InstanceId}/{ContactFlowId}/content UpdateContactFlowContent
POST /contact-flows/{InstanceId}/{ContactFlowId}/metadata UpdateContactFlowMetadata
POST /contact-flow-modules/{InstanceId}/{ContactFlowModuleId}/content UpdateContactFlowModuleContent
POST /contact-flow-modules/{InstanceId}/{ContactFlowModuleId}/metadata UpdateContactFlowModuleMetadata
POST /contact-flows/{InstanceId}/{ContactFlowId}/name UpdateContactFlowName
POST /contact/schedule UpdateContactSchedule
PUT /contact/participant-role-config/{InstanceId}/{ContactId} UpdateParticipantRoleConfig
POST /queues/{InstanceId}/{QueueId}/hours-of-operation UpdateQueueHoursOfOperation
POST /queues/{InstanceId}/{QueueId}/max-contacts UpdateQueueMaxContacts
POST /queues/{InstanceId}/{QueueId}/name UpdateQueueName
POST /queues/{InstanceId}/{QueueId}/outbound-caller-config UpdateQueueOutboundCallerConfig
POST /queues/{InstanceId}/{QueueId}/status UpdateQueueStatus
POST /quick-connects/{InstanceId}/{QuickConnectId}/config UpdateQuickConnectConfig
POST /quick-connects/{InstanceId}/{QuickConnectId}/name UpdateQuickConnectName
POST /routing-profiles/{InstanceId}/{RoutingProfileId}/agent-availability-timer UpdateRoutingProfileAgentAvailabilityTimer
POST /routing-profiles/{InstanceId}/{RoutingProfileId}/concurrency UpdateRoutingProfileConcurrency
POST /routing-profiles/{InstanceId}/{RoutingProfileId}/default-outbound-queue UpdateRoutingProfileDefaultOutboundQueue
POST /routing-profiles/{InstanceId}/{RoutingProfileId}/name UpdateRoutingProfileName
POST /users/{InstanceId}/{UserId}/hierarchy UpdateUserHierarchy
POST /user-hierarchy-groups/{InstanceId}/{HierarchyGroupId}/name UpdateUserHierarchyGroupName
POST /users/{InstanceId}/{UserId}/identity-info UpdateUserIdentityInfo
POST /users/{InstanceId}/{UserId}/phone-config UpdateUserPhoneConfig
POST /users/{InstanceId}/{UserId}/routing-profile UpdateUserRoutingProfile
POST /users/{InstanceId}/{UserId}/security-profiles UpdateUserSecurityProfiles`;

function parseOperations(source: string): EndpointSpec[] {
  const operations: EndpointSpec[] = [];
  for (const line of source.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      continue;
    }
    const firstSpace = trimmed.indexOf(" ");
    const secondSpace = trimmed.indexOf(" ", firstSpace + 1);
    operations.push({
      method: trimmed.slice(0, firstSpace),
      path: trimmed.slice(firstSpace + 1, secondSpace),
      operationId: trimmed.slice(secondSpace + 1),
    });
  }
  return operations;
}

/** Every (method, path) pair exposed by this SDK, in specification order. */
export const SDK_ENDPOINTS: EndpointSpec[] = parseOperations(OPS_SOURCE);

/** Operation identifiers in the same order as {@link SDK_ENDPOINTS}. */
export const OPERATION_IDS: string[] = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);

/** Looks up an endpoint descriptor by operation identifier. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Client for Amazon Connect.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every operation stays a thin, typed dispatch.
 */
export class ConnectClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ConnectClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://connect.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path template of one operation, or `undefined` for unknown operations. */
  endpointPath(operationId: OperationId): string | undefined {
    return findEndpoint(operationId)?.path;
  }

  /** Dispatches one operation with path, query and body parameters. */
  async call<T = JsonObject>(operationId: OperationId, input: OperationInput = {}): Promise<T> {
    const endpoint = findEndpoint(operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const filled = fillPath(endpoint.path, input.path ?? {});
    const path = appendQuery(filled, input.query ?? {});
    const url = this.buildUrl(path);
    const payload = input.body === undefined ? undefined : JSON.stringify(input.body);
    const external = input.signal ?? this.signal;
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: endpoint.method,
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
        throw new ConnectApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ConnectApiError || external?.aborted === true) {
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

  /** Returns a bound callable for one operation, e.g. `client.operation("ListUsers")`. */
  operation<T = JsonObject>(operationId: OperationId): (input?: OperationInput) => Promise<T> {
    return (input: OperationInput = {}) => this.call<T>(operationId, input);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ConnectClientConfig = {}): ConnectClient {
  return new ConnectClient(config);
}
