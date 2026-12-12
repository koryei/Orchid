/**
 * Public types of the AWS IoT Things Graph SDK.
 *
 * Every declaration here is erased at build time, so it costs nothing in the
 * shipped bundle; the runtime lives in `client.ts`.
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

/** Identifier of one operation. */
export type OperationId = string;

/** One decoded row of the operation table. */
export interface Operation {
  readonly operationId: OperationId;
  readonly paging: boolean;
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

/** One typed SDK method: the operation it calls plus its shapes. */
export interface OperationMethod<In extends JsonObject, Out> {
  (body?: In, options?: RequestOptions): Promise<Out>;
}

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

/** The typed method of every operation, merged onto the client class. */
export interface ThingsGraphOperations {
  associateEntityToThing: OperationMethod<AssociateEntityToThingInput, EmptyResult>;
  createFlowTemplate: OperationMethod<CreateFlowTemplateInput, CreateFlowTemplateOutput>;
  createSystemInstance: OperationMethod<CreateSystemInstanceInput, CreateSystemInstanceOutput>;
  createSystemTemplate: OperationMethod<CreateSystemTemplateInput, CreateSystemTemplateOutput>;
  deleteFlowTemplate: OperationMethod<DeleteFlowTemplateInput, EmptyResult>;
  deleteNamespace: OperationMethod<DeleteNamespaceInput, DeleteNamespaceOutput>;
  deleteSystemInstance: OperationMethod<DeleteSystemInstanceInput, EmptyResult>;
  deleteSystemTemplate: OperationMethod<DeleteSystemTemplateInput, EmptyResult>;
  deploySystemInstance: OperationMethod<DeploySystemInstanceInput, DeploySystemInstanceOutput>;
  deprecateFlowTemplate: OperationMethod<DeprecateFlowTemplateInput, EmptyResult>;
  deprecateSystemTemplate: OperationMethod<DeprecateSystemTemplateInput, EmptyResult>;
  describeNamespace: OperationMethod<DescribeNamespaceInput, DescribeNamespaceOutput>;
  dissociateEntityFromThing: OperationMethod<DissociateEntityFromThingInput, EmptyResult>;
  getEntities: OperationMethod<GetEntitiesInput, GetEntitiesOutput>;
  getFlowTemplate: OperationMethod<GetFlowTemplateInput, GetFlowTemplateOutput>;
  getFlowTemplateRevisions: OperationMethod<
    GetFlowTemplateRevisionsInput,
    GetFlowTemplateRevisionsOutput
  >;
  getNamespaceDeletionStatus: OperationMethod<
    GetNamespaceDeletionStatusInput,
    GetNamespaceDeletionStatusOutput
  >;
  getSystemInstance: OperationMethod<GetSystemInstanceInput, GetSystemInstanceOutput>;
  getSystemTemplate: OperationMethod<GetSystemTemplateInput, GetSystemTemplateOutput>;
  getSystemTemplateRevisions: OperationMethod<
    GetSystemTemplateRevisionsInput,
    GetSystemTemplateRevisionsOutput
  >;
  getUploadStatus: OperationMethod<GetUploadStatusInput, GetUploadStatusOutput>;
  listFlowExecutionMessages: OperationMethod<
    ListFlowExecutionMessagesInput,
    ListFlowExecutionMessagesOutput
  >;
  listTagsForResource: OperationMethod<ListTagsForResourceInput, ListTagsForResourceOutput>;
  searchEntities: OperationMethod<SearchEntitiesInput, SearchEntitiesOutput>;
  searchFlowExecutions: OperationMethod<SearchFlowExecutionsInput, SearchFlowExecutionsOutput>;
  searchFlowTemplates: OperationMethod<SearchFlowTemplatesInput, SearchFlowTemplatesOutput>;
  searchSystemInstances: OperationMethod<SearchSystemInstancesInput, SearchSystemInstancesOutput>;
  searchSystemTemplates: OperationMethod<SearchSystemTemplatesInput, SearchSystemTemplatesOutput>;
  searchThings: OperationMethod<SearchThingsInput, SearchThingsOutput>;
  tagResource: OperationMethod<TagResourceInput, EmptyResult>;
  undeploySystemInstance: OperationMethod<UndeploySystemInstanceInput, UndeploySystemInstanceOutput>;
  untagResource: OperationMethod<UntagResourceInput, EmptyResult>;
  updateFlowTemplate: OperationMethod<UpdateFlowTemplateInput, UpdateFlowTemplateOutput>;
  updateSystemTemplate: OperationMethod<UpdateSystemTemplateInput, UpdateSystemTemplateOutput>;
  uploadEntityDefinitions: OperationMethod<
    UploadEntityDefinitionsInput,
    UploadEntityDefinitionsOutput
  >;
}
