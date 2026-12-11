/**
 * Zero-dependency TypeScript SDK for AWS IoT Things Graph (2018-09-06).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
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

/** Configuration for {@link ThingsGraphClient}. */
export interface ThingsGraphClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  /** Upper bound applied to any single backoff delay, in milliseconds. */
  maxRetryDelayMs?: number;
  /**
   * Called once after a 401 to obtain a fresh credential. When omitted a 401
   * is reported to the caller like any other non-retryable error.
   */
  refreshAuthorization?: () => Promise<string | undefined>;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ThingsGraphApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ThingsGraphApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://iotthingsgraph.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "IotThingsGraphFrontEndService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_MAX_RETRY_DELAY_MS = 2000;

/** Amazon Resource Name of a Things Graph resource. */
export type Arn = string;
/** Name of an AWS IoT thing. */
export type ThingName = string;
/** Thing Graph entity URN, e.g. `urn:tdm:us-east-1/123456789012/default:device:Light`. */
export type Urn = string;
/** Namespace version number. */
export type Version = number;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results per page (1-250). */
export type MaxResults = number;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Identifier returned by UploadEntityDefinitions. */
export type UploadId = string;
/** Name of a user namespace. */
export type NamespaceName = string;
/** Amazon Resource Name of a taggable resource. */
export type ResourceArn = string;
/** Key of a resource tag. */
export type TagKey = string;
/** Value of a resource tag. */
export type TagValue = string;

/** Entity kinds understood by the Things Graph namespace. */
export type EntityType =
  | "DEVICE"
  | "SERVICE"
  | "DEVICE_MODEL"
  | "CAPABILITY"
  | "STATE"
  | "ACTION"
  | "EVENT"
  | "PROPERTY"
  | "MAPPING"
  | "ENUM";

/** Deployment target of a system instance. */
export type DeploymentTarget = "GREENGRASS" | "CLOUD";

/** Language of a definition document; GRAPHQL is the only valid value. */
export type DefinitionLanguage = "GRAPHQL";

/** Status of a system instance deployment. */
export type SystemInstanceDeploymentStatus =
  | "NOT_DEPLOYED"
  | "BOOTSTRAP"
  | "DEPLOY_IN_PROGRESS"
  | "DEPLOYED_IN_TARGET"
  | "UNDEPLOY_IN_PROGRESS"
  | "FAILED"
  | "PENDING_DELETE"
  | "DELETED_IN_TARGET";

/** Status of an entity definitions upload. */
export type UploadStatus = "IN_PROGRESS" | "SUCCEEDED" | "FAILED";

/** Status of a namespace deletion task. */
export type NamespaceDeletionStatus = "IN_PROGRESS" | "SUCCEEDED" | "FAILED";

/** Status of a flow execution. */
export type FlowExecutionStatus = "RUNNING" | "ABORTED" | "SUCCEEDED" | "FAILED";

/** A document that defines an entity. */
export interface DefinitionDocument {
  language: DefinitionLanguage;
  text: string;
}

/** Metadata assigned to a resource as a key-value pair. */
export interface Tag {
  key: TagKey;
  value: TagValue;
}

/** A list of resource tags. */
export type TagList = Tag[];

/** Keys of the tags to remove from a resource. */
export type TagKeyList = TagKey[];

/** Metrics collection settings of a system instance deployment. */
export interface MetricsConfiguration {
  cloudMetricEnabled?: boolean;
  metricRuleRoleArn?: string;
}

/** Summary information about a workflow. */
export interface FlowTemplateSummary {
  id?: Urn;
  arn?: Arn;
  revisionNumber?: Version;
  createdAt?: Timestamp;
}

/** Summary information about a system. */
export interface SystemTemplateSummary {
  id?: Urn;
  arn?: Arn;
  revisionNumber?: Version;
  createdAt?: Timestamp;
}

/** Summary information about a system instance. */
export interface SystemInstanceSummary {
  id?: Urn;
  arn?: Arn;
  status?: SystemInstanceDeploymentStatus;
  target?: DeploymentTarget;
  greengrassGroupName?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  greengrassGroupId?: string;
  greengrassGroupVersionId?: string;
}

/** Description of an entity in the namespace. */
export interface EntityDescription {
  id?: Urn;
  arn?: Arn;
  type?: EntityType;
  createdAt?: Timestamp;
  definition?: DefinitionDocument;
}

/** Definition and summary of a workflow. */
export interface FlowTemplateDescription {
  summary?: FlowTemplateSummary;
  definition?: DefinitionDocument;
  validatedNamespaceVersion?: Version;
}

/** Definition and summary of a system. */
export interface SystemTemplateDescription {
  summary?: SystemTemplateSummary;
  definition?: DefinitionDocument;
  validatedNamespaceVersion?: Version;
}

/** Definition and summary of a system instance. */
export interface SystemInstanceDescription {
  summary?: SystemInstanceSummary;
  definition?: DefinitionDocument;
  s3BucketName?: string;
  metricsConfiguration?: MetricsConfiguration;
  validatedNamespaceVersion?: Version;
  validatedDependencyRevisions?: Array<{ id?: Urn; revisionNumber?: Version }>;
  flowActionsRoleArn?: string;
}

/** One message emitted by a flow execution. */
export interface FlowExecutionMessage {
  messageId?: string;
  eventType?: string;
  timestamp?: Timestamp;
  payload?: string;
}

/** Summary information about a flow execution. */
export interface FlowExecutionSummary {
  flowExecutionId?: string;
  status?: FlowExecutionStatus;
  systemInstanceId?: Urn;
  flowTemplateId?: Urn;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/** An AWS IoT thing. */
export interface Thing {
  thingArn?: Arn;
  thingName?: ThingName;
}

/** Result of an operation whose response carries no body. */
export type EmptyResult = JsonObject;

export interface AssociateEntityToThingInput extends JsonObject {
  thingName: ThingName;
  entityId: Urn;
  namespaceVersion?: Version;
}

export interface CreateFlowTemplateInput extends JsonObject {
  definition: DefinitionDocument;
  compatibleNamespaceVersion?: Version;
}

export interface CreateSystemInstanceInput extends JsonObject {
  definition: DefinitionDocument;
  target: DeploymentTarget;
  tags?: TagList;
  greengrassGroupName?: string;
  s3BucketName?: string;
  metricsConfiguration?: MetricsConfiguration;
  flowActionsRoleArn?: string;
}

export interface CreateSystemTemplateInput extends JsonObject {
  definition: DefinitionDocument;
  compatibleNamespaceVersion?: Version;
}

export interface DeleteFlowTemplateInput extends JsonObject {
  id: Urn;
}

export interface DeleteNamespaceInput extends JsonObject {
  readonly unused?: never;
}

export interface DeleteSystemInstanceInput extends JsonObject {
  id?: Urn;
}

export interface DeleteSystemTemplateInput extends JsonObject {
  id: Urn;
}

export interface DeploySystemInstanceInput extends JsonObject {
  id?: Urn;
}

export interface DeprecateFlowTemplateInput extends JsonObject {
  id: Urn;
}

export interface DeprecateSystemTemplateInput extends JsonObject {
  id: Urn;
}

export interface DescribeNamespaceInput extends JsonObject {
  namespaceName?: NamespaceName;
}

export interface DissociateEntityFromThingInput extends JsonObject {
  thingName: ThingName;
  entityType: EntityType;
}

export interface GetEntitiesInput extends JsonObject {
  ids: Urn[];
  namespaceVersion?: Version;
}

export interface GetFlowTemplateInput extends JsonObject {
  id: Urn;
  revisionNumber?: Version;
}

export interface GetFlowTemplateRevisionsInput extends JsonObject {
  id: Urn;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface GetNamespaceDeletionStatusInput extends JsonObject {
  readonly unused?: never;
}

export interface GetSystemInstanceInput extends JsonObject {
  id: Urn;
}

export interface GetSystemTemplateInput extends JsonObject {
  id: Urn;
  revisionNumber?: Version;
}

export interface GetSystemTemplateRevisionsInput extends JsonObject {
  id: Urn;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface GetUploadStatusInput extends JsonObject {
  uploadId: UploadId;
}

export interface ListFlowExecutionMessagesInput extends JsonObject {
  flowExecutionId: string;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface ListTagsForResourceInput extends JsonObject {
  resourceArn: ResourceArn;
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

export interface SearchEntitiesInput extends JsonObject {
  entityTypes: EntityType[];
  filters?: Array<{ name?: string; value?: string[] }>;
  nextToken?: NextToken;
  maxResults?: MaxResults;
  namespaceVersion?: Version;
}

export interface SearchFlowExecutionsInput extends JsonObject {
  systemInstanceId: Urn;
  flowExecutionId?: string;
  startTime?: Timestamp;
  endTime?: Timestamp;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface SearchFlowTemplatesInput extends JsonObject {
  filters?: Array<{ name: "DEVICE_MODEL_ID"; value: string[] }>;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface SearchSystemInstancesInput extends JsonObject {
  filters?: Array<{ name?: string; value?: string[] }>;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface SearchSystemTemplatesInput extends JsonObject {
  filters?: Array<{ name: "FLOW_TEMPLATE_ID"; value: string[] }>;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface SearchThingsInput extends JsonObject {
  entityId: Urn;
  nextToken?: NextToken;
  maxResults?: MaxResults;
  namespaceVersion?: Version;
}

export interface TagResourceInput extends JsonObject {
  resourceArn: ResourceArn;
  tags: TagList;
}

export interface UndeploySystemInstanceInput extends JsonObject {
  id?: Urn;
}

export interface UntagResourceInput extends JsonObject {
  resourceArn: ResourceArn;
  tagKeys: TagKeyList;
}

export interface UpdateFlowTemplateInput extends JsonObject {
  id: Urn;
  definition: DefinitionDocument;
  compatibleNamespaceVersion?: Version;
}

export interface UpdateSystemTemplateInput extends JsonObject {
  id: Urn;
  definition: DefinitionDocument;
  compatibleNamespaceVersion?: Version;
}

export interface UploadEntityDefinitionsInput extends JsonObject {
  document?: DefinitionDocument;
  syncWithPublicNamespace?: boolean;
  deprecateExistingEntities?: boolean;
}

export interface CreateFlowTemplateOutput extends JsonObject {
  summary?: FlowTemplateSummary;
}

export interface CreateSystemInstanceOutput extends JsonObject {
  summary?: SystemInstanceSummary;
}

export interface CreateSystemTemplateOutput extends JsonObject {
  summary?: SystemTemplateSummary;
}

export interface DeleteNamespaceOutput extends JsonObject {
  namespaceArn?: Arn;
  namespaceName?: NamespaceName;
}

export interface DeploySystemInstanceOutput extends JsonObject {
  summary?: SystemInstanceSummary;
  greengrassDeploymentId?: string;
}

export interface DescribeNamespaceOutput extends JsonObject {
  namespaceArn?: Arn;
  namespaceName?: NamespaceName;
  trackingNamespaceName?: NamespaceName;
  trackingNamespaceVersion?: Version;
  namespaceVersion?: Version;
}

export interface GetEntitiesOutput extends JsonObject {
  descriptions?: EntityDescription[];
}

export interface GetFlowTemplateOutput extends JsonObject {
  description?: FlowTemplateDescription;
}

export interface GetFlowTemplateRevisionsOutput extends JsonObject {
  summaries?: FlowTemplateSummary[];
  nextToken?: NextToken;
}

export interface GetNamespaceDeletionStatusOutput extends JsonObject {
  namespaceArn?: Arn;
  namespaceName?: NamespaceName;
  status?: NamespaceDeletionStatus;
  errorCode?: string;
  errorMessage?: string;
}

export interface GetSystemInstanceOutput extends JsonObject {
  description?: SystemInstanceDescription;
}

export interface GetSystemTemplateOutput extends JsonObject {
  description?: SystemTemplateDescription;
}

export interface GetSystemTemplateRevisionsOutput extends JsonObject {
  summaries?: SystemTemplateSummary[];
  nextToken?: NextToken;
}

export interface GetUploadStatusOutput extends JsonObject {
  uploadId: UploadId;
  uploadStatus: UploadStatus;
  namespaceArn?: Arn;
  namespaceName?: NamespaceName;
  namespaceVersion?: Version;
  failureReason?: string[];
  createdDate: Timestamp;
}

export interface ListFlowExecutionMessagesOutput extends JsonObject {
  messages?: FlowExecutionMessage[];
  nextToken?: NextToken;
}

export interface ListTagsForResourceOutput extends JsonObject {
  tags?: TagList;
  nextToken?: NextToken;
}

export interface SearchEntitiesOutput extends JsonObject {
  descriptions?: EntityDescription[];
  nextToken?: NextToken;
}

export interface SearchFlowExecutionsOutput extends JsonObject {
  summaries?: FlowExecutionSummary[];
  nextToken?: NextToken;
}

export interface SearchFlowTemplatesOutput extends JsonObject {
  summaries?: FlowTemplateSummary[];
  nextToken?: NextToken;
}

export interface SearchSystemInstancesOutput extends JsonObject {
  summaries?: SystemInstanceSummary[];
  nextToken?: NextToken;
}

export interface SearchSystemTemplatesOutput extends JsonObject {
  summaries?: SystemTemplateSummary[];
  nextToken?: NextToken;
}

export interface SearchThingsOutput extends JsonObject {
  things?: Thing[];
  nextToken?: NextToken;
}

export interface UndeploySystemInstanceOutput extends JsonObject {
  summary?: SystemInstanceSummary;
}

export interface UpdateFlowTemplateOutput extends JsonObject {
  summary?: FlowTemplateSummary;
}

export interface UpdateSystemTemplateOutput extends JsonObject {
  summary?: SystemTemplateSummary;
}

export interface UploadEntityDefinitionsOutput extends JsonObject {
  uploadId: UploadId;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AssociateEntityToThing",
  "CreateFlowTemplate",
  "CreateSystemInstance",
  "CreateSystemTemplate",
  "DeleteFlowTemplate",
  "DeleteNamespace",
  "DeleteSystemInstance",
  "DeleteSystemTemplate",
  "DeploySystemInstance",
  "DeprecateFlowTemplate",
  "DeprecateSystemTemplate",
  "DescribeNamespace",
  "DissociateEntityFromThing",
  "GetEntities",
  "GetFlowTemplate",
  "GetFlowTemplateRevisions",
  "GetNamespaceDeletionStatus",
  "GetSystemInstance",
  "GetSystemTemplate",
  "GetSystemTemplateRevisions",
  "GetUploadStatus",
  "ListFlowExecutionMessages",
  "ListTagsForResource",
  "SearchEntities",
  "SearchFlowExecutions",
  "SearchFlowTemplates",
  "SearchSystemInstances",
  "SearchSystemTemplates",
  "SearchThings",
  "TagResource",
  "UndeploySystemInstance",
  "UntagResource",
  "UpdateFlowTemplate",
  "UpdateSystemTemplate",
  "UploadEntityDefinitions",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: OperationId): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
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
 * Resolves `path` against `baseUrl`, refusing anything that could escape the
 * base origin: absolute URLs, protocol-relative paths and backslash-smuggled
 * paths (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (
    path.startsWith("//") ||
    path.includes("\\") ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(path)
  ) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Parses a body defensively: an empty body (204, or a bare 200) becomes `{}`,
 * valid JSON is decoded, and anything else is returned as the raw text so the
 * caller can still surface the server's message.
 */
export function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Extracts the AWS error code (`__type`) from a parsed error body. */
export function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as JsonObject)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("The operation was aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    if (signal?.aborted === true) {
      onAbort();
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Computes the delay before the next attempt.
 *
 * `Retry-After` may be a number of seconds or an HTTP date; both forms are
 * honoured, negative or unparseable values fall back to linear backoff, and
 * every delay is capped so a hostile header cannot stall the client.
 */
export function backoffMs(
  attempt: number,
  baseDelayMs: number,
  retryAfter: string | null,
  maxDelayMs: number = DEFAULT_MAX_RETRY_DELAY_MS,
  now: number = Date.now()
): number {
  let delay: number | null = null;
  if (retryAfter !== null) {
    const trimmed = retryAfter.trim();
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
      delay = Number(trimmed) * 1000;
    } else {
      const at = Date.parse(trimmed);
      if (Number.isFinite(at)) {
        delay = at - now;
      }
    }
  }
  if (delay === null || !Number.isFinite(delay) || delay < 0) {
    return baseDelayMs * (attempt + 1);
  }
  return Math.min(delay, maxDelayMs);
}

/**
 * Client for AWS IoT Things Graph.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, one-shot
 * credential refresh) live in one place so each endpoint method stays a thin,
 * typed wrapper.
 */
export class ThingsGraphClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly maxRetryDelayMs: number;
  private readonly refreshAuthorization: (() => Promise<string | undefined>) | undefined;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ThingsGraphClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://iotthingsgraph.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.maxRetryDelayMs = config.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
    this.refreshAuthorization = config.refreshAuthorization;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return operationPath(operationId);
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;
    let authRetried = false;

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
        const text = await response.text();
        if (response.ok) {
          return parseBody(text) as T;
        }
        const parsed = parseBody(text);
        if (
          response.status === 401 &&
          !authRetried &&
          this.refreshAuthorization !== undefined &&
          external?.aborted !== true
        ) {
          authRetried = true;
          const credential = await this.refreshAuthorization();
          if (credential !== undefined) {
            this.defaultHeaders["Authorization"] = credential;
            attempt -= 1;
            continue;
          }
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(
            backoffMs(attempt, 50, response.headers.get("Retry-After"), this.maxRetryDelayMs),
            external
          );
          continue;
        }
        throw new ThingsGraphApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ThingsGraphApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null, this.maxRetryDelayMs), external);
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

  /** Associates a device with a concrete thing in the user's registry. */
  associateEntityToThing(
    body: AssociateEntityToThingInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("AssociateEntityToThing", body, options);
  }

  /** Creates a workflow template in the user's namespace. */
  createFlowTemplate(
    body: CreateFlowTemplateInput,
    options?: RequestOptions
  ): Promise<CreateFlowTemplateOutput> {
    return this.invoke<CreateFlowTemplateOutput>("CreateFlowTemplate", body, options);
  }

  /** Creates a system instance and prepares its deployment resources. */
  createSystemInstance(
    body: CreateSystemInstanceInput,
    options?: RequestOptions
  ): Promise<CreateSystemInstanceOutput> {
    return this.invoke<CreateSystemInstanceOutput>("CreateSystemInstance", body, options);
  }

  /** Creates a system validated against the user's namespace. */
  createSystemTemplate(
    body: CreateSystemTemplateInput,
    options?: RequestOptions
  ): Promise<CreateSystemTemplateOutput> {
    return this.invoke<CreateSystemTemplateOutput>("CreateSystemTemplate", body, options);
  }

  /** Deletes a workflow. */
  deleteFlowTemplate(
    body: DeleteFlowTemplateInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteFlowTemplate", body, options);
  }

  /** Deletes the specified namespace and all of its entities. */
  deleteNamespace(
    body: DeleteNamespaceInput = {},
    options?: RequestOptions
  ): Promise<DeleteNamespaceOutput> {
    return this.invoke<DeleteNamespaceOutput>("DeleteNamespace", body, options);
  }

  /** Deletes a system instance that is not deployed. */
  deleteSystemInstance(
    body: DeleteSystemInstanceInput = {},
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteSystemInstance", body, options);
  }

  /** Deletes a system. */
  deleteSystemTemplate(
    body: DeleteSystemTemplateInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteSystemTemplate", body, options);
  }

  /** Deploys a system instance to its target. */
  deploySystemInstance(
    body: DeploySystemInstanceInput = {},
    options?: RequestOptions
  ): Promise<DeploySystemInstanceOutput> {
    return this.invoke<DeploySystemInstanceOutput>("DeploySystemInstance", body, options);
  }

  /** Deprecates a workflow, marking it for deletion. */
  deprecateFlowTemplate(
    body: DeprecateFlowTemplateInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeprecateFlowTemplate", body, options);
  }

  /** Deprecates a system. */
  deprecateSystemTemplate(
    body: DeprecateSystemTemplateInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeprecateSystemTemplate", body, options);
  }

  /** Describes the latest version of the user's namespace. */
  describeNamespace(
    body: DescribeNamespaceInput = {},
    options?: RequestOptions
  ): Promise<DescribeNamespaceOutput> {
    return this.invoke<DescribeNamespaceOutput>("DescribeNamespace", body, options);
  }

  /** Dissociates a device entity from a concrete thing. */
  dissociateEntityFromThing(
    body: DissociateEntityFromThingInput,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DissociateEntityFromThing", body, options);
  }

  /** Gets definitions of the specified entities. */
  getEntities(body: GetEntitiesInput, options?: RequestOptions): Promise<GetEntitiesOutput> {
    return this.invoke<GetEntitiesOutput>("GetEntities", body, options);
  }

  /** Gets the latest definition and summary of a workflow. */
  getFlowTemplate(
    body: GetFlowTemplateInput,
    options?: RequestOptions
  ): Promise<GetFlowTemplateOutput> {
    return this.invoke<GetFlowTemplateOutput>("GetFlowTemplate", body, options);
  }

  /** Gets revisions of the specified workflow. */
  getFlowTemplateRevisions(
    body: GetFlowTemplateRevisionsInput,
    options?: RequestOptions
  ): Promise<GetFlowTemplateRevisionsOutput> {
    return this.invoke<GetFlowTemplateRevisionsOutput>("GetFlowTemplateRevisions", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Gets the status of a namespace deletion task. */
  getNamespaceDeletionStatus(
    body: GetNamespaceDeletionStatusInput = {},
    options?: RequestOptions
  ): Promise<GetNamespaceDeletionStatusOutput> {
    return this.invoke<GetNamespaceDeletionStatusOutput>(
      "GetNamespaceDeletionStatus",
      body,
      options
    );
  }

  /** Gets a system instance. */
  getSystemInstance(
    body: GetSystemInstanceInput,
    options?: RequestOptions
  ): Promise<GetSystemInstanceOutput> {
    return this.invoke<GetSystemInstanceOutput>("GetSystemInstance", body, options);
  }

  /** Gets a system. */
  getSystemTemplate(
    body: GetSystemTemplateInput,
    options?: RequestOptions
  ): Promise<GetSystemTemplateOutput> {
    return this.invoke<GetSystemTemplateOutput>("GetSystemTemplate", body, options);
  }

  /** Gets revisions made to the specified system template. */
  getSystemTemplateRevisions(
    body: GetSystemTemplateRevisionsInput,
    options?: RequestOptions
  ): Promise<GetSystemTemplateRevisionsOutput> {
    return this.invoke<GetSystemTemplateRevisionsOutput>(
      "GetSystemTemplateRevisions",
      body,
      options,
      { maxResults: body.maxResults, nextToken: body.nextToken }
    );
  }

  /** Gets the status of the specified upload. */
  getUploadStatus(
    body: GetUploadStatusInput,
    options?: RequestOptions
  ): Promise<GetUploadStatusOutput> {
    return this.invoke<GetUploadStatusOutput>("GetUploadStatus", body, options);
  }

  /** Lists events of a flow execution. */
  listFlowExecutionMessages(
    body: ListFlowExecutionMessagesInput,
    options?: RequestOptions
  ): Promise<ListFlowExecutionMessagesOutput> {
    return this.invoke<ListFlowExecutionMessagesOutput>("ListFlowExecutionMessages", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Lists all tags on a Things Graph resource. */
  listTagsForResource(
    body: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.invoke<ListTagsForResourceOutput>("ListTagsForResource", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Searches for entities of the specified types. */
  searchEntities(
    body: SearchEntitiesInput,
    options?: RequestOptions
  ): Promise<SearchEntitiesOutput> {
    return this.invoke<SearchEntitiesOutput>("SearchEntities", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Searches for workflow execution instances. */
  searchFlowExecutions(
    body: SearchFlowExecutionsInput,
    options?: RequestOptions
  ): Promise<SearchFlowExecutionsOutput> {
    return this.invoke<SearchFlowExecutionsOutput>("SearchFlowExecutions", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Searches for summary information about workflows. */
  searchFlowTemplates(
    body: SearchFlowTemplatesInput = {},
    options?: RequestOptions
  ): Promise<SearchFlowTemplatesOutput> {
    return this.invoke<SearchFlowTemplatesOutput>("SearchFlowTemplates", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Searches for system instances in the user's account. */
  searchSystemInstances(
    body: SearchSystemInstancesInput = {},
    options?: RequestOptions
  ): Promise<SearchSystemInstancesOutput> {
    return this.invoke<SearchSystemInstancesOutput>("SearchSystemInstances", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Searches for systems in the user's account. */
  searchSystemTemplates(
    body: SearchSystemTemplatesInput = {},
    options?: RequestOptions
  ): Promise<SearchSystemTemplatesOutput> {
    return this.invoke<SearchSystemTemplatesOutput>("SearchSystemTemplates", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Searches for things associated with the specified entity. */
  searchThings(body: SearchThingsInput, options?: RequestOptions): Promise<SearchThingsOutput> {
    return this.invoke<SearchThingsOutput>("SearchThings", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Creates a tag for the specified resource. */
  tagResource(body: TagResourceInput, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("TagResource", body, options);
  }

  /** Removes a system instance from its target. */
  undeploySystemInstance(
    body: UndeploySystemInstanceInput = {},
    options?: RequestOptions
  ): Promise<UndeploySystemInstanceOutput> {
    return this.invoke<UndeploySystemInstanceOutput>("UndeploySystemInstance", body, options);
  }

  /** Removes a tag from the specified resource. */
  untagResource(body: UntagResourceInput, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UntagResource", body, options);
  }

  /** Updates the specified workflow. */
  updateFlowTemplate(
    body: UpdateFlowTemplateInput,
    options?: RequestOptions
  ): Promise<UpdateFlowTemplateOutput> {
    return this.invoke<UpdateFlowTemplateOutput>("UpdateFlowTemplate", body, options);
  }

  /** Updates the specified system. */
  updateSystemTemplate(
    body: UpdateSystemTemplateInput,
    options?: RequestOptions
  ): Promise<UpdateSystemTemplateOutput> {
    return this.invoke<UpdateSystemTemplateOutput>("UpdateSystemTemplate", body, options);
  }

  /** Uploads entity definitions to the user's namespace. */
  uploadEntityDefinitions(
    body: UploadEntityDefinitionsInput = {},
    options?: RequestOptions
  ): Promise<UploadEntityDefinitionsOutput> {
    return this.invoke<UploadEntityDefinitionsOutput>("UploadEntityDefinitions", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ThingsGraphClientConfig = {}): ThingsGraphClient {
  return new ThingsGraphClient(config);
}
