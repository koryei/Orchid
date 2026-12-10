/**
 * Zero-dependency TypeScript SDK for Amazon Simple Systems Manager (SSM),
 * API version 2014-11-06.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. SSM speaks
 * the AWS JSON 1.1 protocol: every operation is an HTTP POST whose action is
 * named by the `X-Amz-Target` header. Each operation maps 1:1 to an entry of
 * the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-ssm-2014-11-06-openapi.json`.
 */
import { resolveSameOrigin } from "./url";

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

/** Configuration for {@link SsmClient}. */
export interface SsmClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from SSM. */
export class SsmApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SsmApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const TARGET_PREFIX = "AmazonSSM";

/** Builds the regional SSM endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://ssm.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** An SSM tag key/value pair. */
export interface Tag extends JsonObject {
  Key: string;
  Value?: string;
}

/** A `{Key: [values]}` map used by several SSM filters. */
export type StringMap = Record<string, string[]>;

/** A key/value pair returned by OpsMetadata operations. */
export interface MetadataValue extends JsonObject {
  Value?: string;
}

/** One related OpsItem reference. */
export interface RelatedOpsItem extends JsonObject {
  OpsItemId: string;
}

/** One OpsItem notification target. */
export interface OpsItemNotification extends JsonObject {
  Arn?: string;
}

/** An OpsItem event record. */
export interface OpsItemEventSummary extends JsonObject {
  OpsItemId?: string;
  EventId?: string;
  Source?: string;
  DetailType?: string;
  Detail?: string;
  CreatedBy?: JsonObject;
  CreatedTime?: number;
}

/** An OpsItem related-item summary. */
export interface OpsItemRelatedItemSummary extends JsonObject {
  OpsItemId?: string;
  AssociationId?: string;
  ResourceType?: string;
  AssociationType?: string;
  ResourceUri?: string;
  CreatedBy?: JsonObject;
  CreatedTime?: number;
  LastModifiedBy?: JsonObject;
  LastModifiedTime?: number;
}

/** An OpsMetadata object summary. */
export interface OpsMetadata extends JsonObject {
  ResourceId?: string;
  OpsMetadataArn?: string;
  LastModifiedDate?: number;
  LastModifiedUser?: string;
  CreationDate?: number;
  CreationUser?: string;
}

/** A resource policy summary. */
export interface GetResourcePoliciesResponseEntry extends JsonObject {
  PolicyId?: string;
  PolicyHash?: string;
  Policy?: string;
}

/** A service setting returned by the ServiceSetting operations. */
export interface ServiceSetting extends JsonObject {
  SettingId?: string;
  SettingValue?: string;
  LastModifiedDate?: number;
  LastModifiedUser?: string;
  ARN?: string;
  Status?: string;
}

/** A maintenance window execution summary. */
export interface MaintenanceWindowExecution extends JsonObject {
  WindowId?: string;
  WindowExecutionId?: string;
  Status?: string;
  StatusDetails?: string;
  StartTime?: number;
  EndTime?: number;
}

/** A maintenance window task execution summary. */
export interface MaintenanceWindowExecutionTaskIdentity extends JsonObject {
  WindowExecutionId?: string;
  TaskExecutionId?: string;
  Status?: string;
  TaskArn?: string;
  TaskType?: string;
  StartTime?: number;
  EndTime?: number;
  WindowId?: string;
  AlarmConfiguration?: JsonObject;
}

/** A maintenance window target identity. */
export interface MaintenanceWindowTarget extends JsonObject {
  WindowId?: string;
  WindowTargetId?: string;
  ResourceType?: string;
  Targets?: JsonObject[];
  OwnerInformation?: string;
  Name?: string;
  Description?: string;
}

/** A maintenance window task identity. */
export interface MaintenanceWindowTask extends JsonObject {
  WindowId?: string;
  WindowTaskId?: string;
  TaskArn?: string;
  Type?: string;
  Targets?: JsonObject[];
  TaskParameters?: JsonObject;
  Priority?: number;
  LoggingInfo?: JsonObject;
  ServiceRoleArn?: string;
  MaxConcurrency?: string;
  MaxErrors?: string;
  Name?: string;
  Description?: string;
  CutoffBehavior?: string;
  AlarmConfiguration?: JsonObject;
}

/** A maintenance window identity returned by the describe operations. */
export interface MaintenanceWindowIdentity extends JsonObject {
  WindowId?: string;
  Name?: string;
  Description?: string;
  Enabled?: boolean;
  Duration?: number;
  Cutoff?: number;
  Schedule?: string;
  ScheduleTimezone?: string;
  ScheduleOffset?: number;
  EndDate?: number;
  StartDate?: number;
  NextExecutionTime?: string;
}

/** A maintenance window identity with its downstream task counts. */
export interface MaintenanceWindowIdentityForTarget extends JsonObject {
  WindowId?: string;
  Name?: string;
}

/** A session summary returned by DescribeSessions. */
export interface Session extends JsonObject {
  SessionId?: string;
  Target?: string;
  Status?: string;
  StartDate?: number;
  EndDate?: number;
  DocumentName?: string;
  Owner?: string;
  Details?: string;
  OutputUrl?: JsonObject;
  MaxSessionDuration?: string;
  Reason?: string;
}

/** A patch baseline identity. */
export interface PatchBaselineIdentity extends JsonObject {
  BaselineId?: string;
  BaselineName?: string;
  OperatingSystem?: string;
  Description?: string;
  DefaultBaseline?: boolean;
}

/** A patch summary entry. */
export interface Patch extends JsonObject {
  Id?: string;
  ReleaseDate?: number;
  Title?: string;
  Description?: string;
  ContentUrl?: string;
  Vendor?: string;
  ProductFamily?: string;
  Product?: string;
  Classification?: string;
  MsrcSeverity?: string;
  KbNumber?: string;
  MsrcNumber?: string;
  Language?: string;
  AdvisoryIds?: JsonObject[];
  BugzillaIds?: JsonObject[];
  CVEIds?: JsonObject[];
  Name?: string;
  Epoch?: number;
  Version?: string;
  Release?: string;
  Arch?: string;
  Severity?: string;
  Repository?: string;
}

/** A patch group registration entry. */
export interface PatchGroupPatchBaselineMapping extends JsonObject {
  PatchGroup?: string;
  BaselineIdentity?: PatchBaselineIdentity;
}

/** A patch property entry returned by DescribePatchProperties. */
export interface PatchPropertyEntry extends JsonObject {
  Name?: string;
  Value?: string;
}

/** An inventory deletion status record. */
export interface InventoryDeletionStatusItem extends JsonObject {
  DeletionId?: string;
  TypeName?: string;
  DeletionStartTime?: number;
  LastStatus?: string;
  LastStatusMessage?: string;
  DeletionSummary?: JsonObject;
  LastStatusUpdateTime?: number;
}

/** A command invocation plugin result. */
export interface CommandPlugin extends JsonObject {
  Name?: string;
  Status?: string;
  StatusDetails?: string;
  Output?: string;
  StandardOutputUrl?: string;
  StandardErrorUrl?: string;
  OutputS3Region?: string;
  OutputS3BucketName?: string;
  OutputS3KeyPrefix?: string;
  ResponseCode?: number;
  ResponseStartDateTime?: number;
  ResponseFinishDateTime?: number;
}

/** A command invocation summary. */
export interface CommandInvocation extends JsonObject {
  CommandId?: string;
  InstanceId?: string;
  InstanceName?: string;
  Comment?: string;
  DocumentName?: string;
  DocumentVersion?: string;
  RequestedDateTime?: number;
  Status?: string;
  StatusDetails?: string;
  TraceOutput?: string;
  StandardOutputUrl?: string;
  StandardErrorUrl?: string;
  CommandPlugins?: CommandPlugin[];
  ServiceRole?: string;
  NotificationConfig?: JsonObject;
  CloudWatchOutputConfig?: JsonObject;
}

/** A command summary. */
export interface Command extends JsonObject {
  CommandId?: string;
  DocumentName?: string;
  DocumentVersion?: string;
  Comment?: string;
  ExpiresAfter?: number;
  Parameters?: JsonObject;
  InstanceIds?: string[];
  Targets?: JsonObject[];
  RequestedDateTime?: number;
  Status?: string;
  StatusDetails?: string;
  OutputS3Region?: string;
  OutputS3BucketName?: string;
  OutputS3KeyPrefix?: string;
  MaxConcurrency?: string;
  MaxErrors?: string;
  TargetCount?: number;
  CompletedCount?: number;
  ErrorCount?: number;
  DeliveryTimedOutCount?: number;
  ServiceRole?: string;
  NotificationConfig?: JsonObject;
  CloudWatchOutputConfig?: JsonObject;
  TimeoutSeconds?: number;
  AlarmConfiguration?: JsonObject;
  TriggeredAlarms?: JsonObject[];
}

/** A document description returned by the document operations. */
export interface DocumentDescription extends JsonObject {
  Sha1?: string;
  Hash?: string;
  HashType?: string;
  Name?: string;
  DisplayName?: string;
  VersionName?: string;
  Owner?: string;
  CreatedDate?: number;
  ModifiedDate?: number;
  Status?: string;
  StatusInformation?: string;
  DocumentVersion?: string;
  Description?: string;
  Parameters?: JsonObject[];
  PlatformTypes?: string[];
  DocumentType?: string;
  SchemaVersion?: string;
  LatestVersion?: string;
  DefaultVersion?: string;
  DocumentFormat?: string;
  TargetType?: string;
  Tags?: Tag[];
  AttachmentsInformation?: JsonObject[];
  Requires?: JsonObject[];
  Author?: string;
  ReviewInformation?: JsonObject[];
  ApprovedVersion?: string;
  PendingReviewVersion?: string;
  ReviewStatus?: string;
  Category?: string[];
  CategoryEnum?: string[];
}

/** A document metadata history entry. */
export interface DocumentMetadataResponseInfo extends JsonObject {
  ReviewerResponse?: JsonObject[];
}

/** A document version identifier. */
export interface DocumentVersionInfo extends JsonObject {
  Name?: string;
  DocumentVersion?: string;
  VersionName?: string;
  CreatedDate?: number;
  IsDefaultVersion?: boolean;
  DocumentFormat?: string;
  Status?: string;
  StatusInformation?: string;
}

/** An association summary returned by ListAssociations. */
export interface Association extends JsonObject {
  Name?: string;
  InstanceId?: string;
  AssociationId?: string;
  AssociationVersion?: string;
  DocumentVersion?: string;
  Targets?: JsonObject[];
  LastExecutionDate?: number;
  Overview?: JsonObject;
  ScheduleExpression?: string;
  AssociationName?: string;
  ScheduleOffset?: number;
  TargetMaps?: StringMap[];
}

/** An association version description. */
export interface AssociationVersionInfo extends JsonObject {
  AssociationId?: string;
  AssociationVersion?: string;
  CreatedDate?: number;
  Name?: string;
  DocumentVersion?: string;
  Parameters?: JsonObject;
  Targets?: JsonObject[];
  ScheduleExpression?: string;
  OutputLocation?: JsonObject;
  AssociationName?: string;
  MaxErrors?: string;
  MaxConcurrency?: string;
  ComplianceSeverity?: string;
  SyncCompliance?: string;
  ApplyOnlyAtCronInterval?: boolean;
  CalendarNames?: string[];
  TargetLocations?: JsonObject[];
  ScheduleOffset?: number;
  TargetMaps?: StringMap[];
}

/** An association description returned by the association operations. */
export interface AssociationDescription extends JsonObject {
  Name?: string;
  InstanceId?: string;
  AssociationVersion?: string;
  Date?: number;
  LastUpdateAssociationDate?: number;
  Status?: JsonObject;
  Overview?: JsonObject;
  DocumentVersion?: string;
  AutomationTargetParameterName?: string;
  Parameters?: JsonObject;
  AssociationId?: string;
  Targets?: JsonObject[];
  ScheduleExpression?: string;
  OutputLocation?: JsonObject;
  LastExecutionDate?: number;
  LastSuccessfulExecutionDate?: number;
  AssociationName?: string;
  MaxErrors?: string;
  MaxConcurrency?: string;
  ComplianceSeverity?: string;
  SyncCompliance?: string;
  ApplyOnlyAtCronInterval?: boolean;
  CalendarNames?: string[];
  TargetLocations?: JsonObject[];
  ScheduleOffset?: number;
  TargetMaps?: StringMap[];
  AlarmConfiguration?: JsonObject;
  TriggeredAlarms?: JsonObject[];
}

/** An association execution summary. */
export interface AssociationExecution extends JsonObject {
  AssociationId?: string;
  AssociationVersion?: string;
  ExecutionId?: string;
  Status?: string;
  DetailedStatus?: string;
  CreatedTime?: number;
  LastExecutionDate?: number;
  ResourceCountByStatus?: string;
  AlarmConfiguration?: JsonObject;
  TriggeredAlarms?: JsonObject[];
}

/** An association execution target summary. */
export interface AssociationExecutionTarget extends JsonObject {
  AssociationId?: string;
  AssociationVersion?: string;
  ExecutionId?: string;
  ResourceId?: string;
  ResourceType?: string;
  Status?: string;
  DetailedStatus?: string;
  LastExecutionDate?: number;
  OutputSource?: JsonObject;
}

/** An instance association entry. */
export interface InstanceAssociation extends JsonObject {
  AssociationId?: string;
  InstanceId?: string;
  Content?: string;
  AssociationVersion?: string;
}

/** An instance association status record. */
export interface InstanceAssociationStatusInfo extends JsonObject {
  AssociationId?: string;
  Name?: string;
  DocumentVersion?: string;
  AssociationVersion?: string;
  InstanceId?: string;
  ExecutionId?: string;
  Status?: string;
  DetailedStatus?: string;
  ExecutionDate?: number;
  OutputUrl?: JsonObject;
  ErrorCode?: string;
  Output?: string;
  AssociationName?: string;
}

/** A managed node information entry. */
export interface InstanceInformation extends JsonObject {
  InstanceId?: string;
  PingStatus?: string;
  LastPingDateTime?: number;
  AgentVersion?: string;
  IsLatestVersion?: boolean;
  PlatformType?: string;
  PlatformName?: string;
  PlatformVersion?: string;
  ActivationId?: string;
  IamRole?: string;
  RegistrationDate?: number;
  ResourceType?: string;
  Name?: string;
  IPAddress?: string;
  ComputerName?: string;
  AssociationStatus?: string;
  LastAssociationExecutionDate?: number;
  LastSuccessfulAssociationExecutionDate?: number;
  AssociationOverview?: JsonObject;
  SourceId?: string;
  SourceType?: string;
}

/** A managed node filter used by the legacy DescribeInstanceInformation field. */
export interface InstanceInformationFilter extends JsonObject {
  key: string;
  valueSet: string[];
}

/** A generic key/value/type filter used by many SSM list operations. */
export interface InstanceInformationStringFilter extends JsonObject {
  Key: string;
  Values: string[];
}

/** A compliance item summary. */
export interface ComplianceItemEntry extends JsonObject {
  Severity?: string;
  Status?: string;
  Title?: string;
  Details?: Record<string, string>;
  Id?: string;
  Type?: string;
  ExecutionSummary?: JsonObject;
}

/** A compliance item entry returned by ListComplianceItems. */
export interface ComplianceItem extends JsonObject {
  ComplianceType?: string;
  ResourceType?: string;
  ResourceId?: string;
  Id?: string;
  Title?: string;
  Status?: string;
  Severity?: string;
  ExecutionSummary?: JsonObject;
  Details?: Record<string, string>;
}

/** A compliance summary item. */
export interface ComplianceSummaryItem extends JsonObject {
  ComplianceType?: string;
  CompliantSummary?: JsonObject;
  NonCompliantSummary?: JsonObject;
}

/** A resource compliance summary item. */
export interface ResourceComplianceSummaryItem extends JsonObject {
  ComplianceType?: string;
  ResourceType?: string;
  ResourceId?: string;
  Status?: string;
  OverallSeverity?: string;
  ExecutionSummary?: JsonObject;
  CompliantSummary?: JsonObject;
  NonCompliantSummary?: JsonObject;
}

/** A compliance summary count. */
export interface ComplianceSummary extends JsonObject {
  CompliantSummary?: JsonObject;
  NonCompliantSummary?: JsonObject;
}

/** A parameter history entry. */
export interface ParameterHistory extends JsonObject {
  Name?: string;
  Type?: string;
  KeyId?: string;
  LastModifiedDate?: number;
  LastModifiedUser?: string;
  Description?: string;
  Value?: string;
  Version?: number;
  Labels?: string[];
  Tier?: string;
  Policies?: JsonObject[];
  DataType?: string;
  AllowedPattern?: string;
}

/** A parameter metadata entry. */
export interface ParameterMetadata extends JsonObject {
  Name?: string;
  Type?: string;
  KeyId?: string;
  LastModifiedDate?: number;
  LastModifiedUser?: string;
  Description?: string;
  AllowedPattern?: string;
  Version?: number;
  Tier?: string;
  Policies?: JsonObject[];
  DataType?: string;
}

/** A parameter value. */
export interface Parameter extends JsonObject {
  Type?: string;
  Value?: string;
  Version?: number;
  Selector?: string;
  SourceResult?: string;
  LastModifiedDate?: number;
  ARN?: string;
  DataType?: string;
}

/** A parameter inline policy. */
export interface ParameterInlinePolicy extends JsonObject {
  PolicyText?: string;
  PolicyType?: string;
  PolicyStatus?: string;
}

/** A document permission share entry. */
export interface AccountSharingInfo extends JsonObject {
  AccountId?: string;
  SharedDocumentVersion?: string;
}

/** A document review comment entry. */
export interface ReviewInformation extends JsonObject {
  ReviewedTime?: number;
  Status?: string;
  Reviewer?: string;
}

/** An OpsItem summary returned by DescribeOpsItems. */
export interface OpsItemSummary extends JsonObject {
  CreatedBy?: JsonObject;
  CreatedTime?: number;
  LastModifiedBy?: JsonObject;
  LastModifiedTime?: number;
  Priority?: number;
  Source?: string;
  Status?: string;
  Title?: string;
  OperationalData?: Record<string, JsonObject>;
  Category?: string;
  Severity?: string;
  OpsItemType?: string;
  ActualStartTime?: number;
  ActualEndTime?: number;
  PlannedStartTime?: number;
  PlannedEndTime?: number;
}

/** A full OpsItem returned by GetOpsItem and the OpsItem mutation operations. */
export interface OpsItem extends JsonObject {
  CreatedBy?: string;
  OpsItemType?: string;
  CreatedTime?: number;
  Description?: string;
  LastModifiedBy?: string;
  LastModifiedTime?: number;
  Notifications?: OpsItemNotification[];
  Priority?: number;
  RelatedOpsItems?: RelatedOpsItem[];
  Status?: string;
  OpsItemId?: string;
  Title?: string;
  Source?: string;
  OperationalData?: Record<string, JsonObject>;
  Category?: string;
  Severity?: string;
  ActualStartTime?: number;
  ActualEndTime?: number;
  PlannedStartTime?: number;
  PlannedEndTime?: number;
  OpsItemArn?: string;
}

/** An OpsData summary entry. */
export interface OpsEntityItem extends JsonObject {
  CaptureTime?: string;
  Content?: JsonObject[];
}

/** An OpsData summary group. */
export interface OpsEntity extends JsonObject {
  Id?: string;
  Data?: Record<string, OpsEntityItem>;
}

/** A resource data sync item. */
export interface ResourceDataSyncItem extends JsonObject {
  SyncName?: string;
  SyncType?: string;
  SyncSource?: JsonObject;
  S3Destination?: JsonObject;
  LastSyncTime?: number;
  LastSuccessfulSyncTime?: number;
  SyncLastModifiedTime?: number;
  LastStatus?: string;
  SyncCreatedTime?: number;
  LastSyncStatusMessage?: string;
}

/** A resource data sync source with its state. */
export interface ResourceDataSyncSourceWithState extends JsonObject {
  SourceType?: string;
  AwsOrganizationsSource?: JsonObject;
  SourceRegions?: string[];
  IncludeFutureRegions?: boolean;
  State?: string;
  EnableAllOpsDataSources?: boolean;
}

/** A resource data sync destination data shaping entry. */
export interface ResourceDataSyncDestinationDataShaping extends JsonObject {
  OutputSchemaVersion?: string;
  DestinationDataType?: string;
}

/** A resource data sync organizational source. */
export interface ResourceDataSyncAwsOrganizationsSource extends JsonObject {
  OrganizationSourceType: string;
  OrganizationalUnits?: JsonObject[];
}

/** A resource data sync S3 destination. */
export interface ResourceDataSyncS3Destination extends JsonObject {
  BucketName: string;
  Prefix?: string;
  SyncFormat: string;
  Region: string;
  AWSKMSKeyARN?: string;
  DestinationDataSharing?: ResourceDataSyncDestinationDataShaping;
}

/** A resource data sync source. */
export interface ResourceDataSyncSource extends JsonObject {
  SourceType: string;
  AwsOrganizationsSource?: ResourceDataSyncAwsOrganizationsSource;
  SourceRegions: string[];
  IncludeFutureRegions?: boolean;
  EnableAllOpsDataSources?: boolean;
}

/** A resource data sync organizational unit. */
export interface ResourceDataSyncOrganizationalUnit extends JsonObject {
  OrganizationalUnitId?: string;
}

/** An activation record returned by DescribeActivations. */
export interface Activation extends JsonObject {
  ActivationId?: string;
  Description?: string;
  DefaultInstanceName?: string;
  IamRole?: string;
  RegistrationLimit?: number;
  RegistrationsCount?: number;
  ExpirationDate?: number;
  Expired?: boolean;
  CreatedDate?: number;
  Tags?: Tag[];
}

/** A document filter used by ListDocuments. */
export interface DocumentFilter extends JsonObject {
  key: string;
  value: string;
}

/** A document key/value filter. */
export interface DocumentKeyValuesFilter extends JsonObject {
  Key?: string;
  Values?: string[];
}

/** A document requirement entry. */
export interface DocumentRequires extends JsonObject {
  Name: string;
  Version?: string;
  RequireType?: string;
  VersionName?: string;
}

/** A document attachment source. */
export interface AttachmentsSource extends JsonObject {
  Key?: string;
  Values?: string[];
  Name?: string;
}

/** A review acknowledgement returned by UpdateDocumentMetadata. */
export interface DocumentReviewerResponseSource extends JsonObject {
  CreateTime?: number;
  UpdatedTime?: number;
  ReviewStatus?: string;
  Comment?: JsonObject[];
  Reviewer?: string;
}

/** A document review comment. */
export interface DocumentReviews extends JsonObject {
  Action: string;
  Comment?: JsonObject[];
}

/** A document review action payload. */
export interface DocumentReviewCommentSource extends JsonObject {
  Type?: string;
  Content?: string;
}

/** A cloud connector target mapping entry. */
export type TargetMap = Record<string, string[]>;

/** A maintenance window filter. */
export interface MaintenanceWindowFilter extends JsonObject {
  Key?: string;
  Values?: string[];
}

/** A maintenance window task invocation identity. */
export interface MaintenanceWindowExecutionTaskInvocationIdentity extends JsonObject {
  WindowExecutionId?: string;
  TaskExecutionId?: string;
  InvocationId?: string;
  ExecutionId?: string;
  TaskType?: string;
  Parameters?: string;
  Status?: string;
  StatusDetails?: string;
  StartTime?: number;
  EndTime?: number;
  OwnerInformation?: string;
  WindowId?: string;
}

/** A maintenance window execution task identity. */
export interface MaintenanceWindowExecutionTaskIdentityAlt extends JsonObject {
  WindowExecutionId?: string;
  TaskExecutionId?: string;
  Status?: string;
  StartTime?: number;
  EndTime?: number;
  TaskArn?: string;
  TaskType?: string;
  WindowId?: string;
  AlarmConfiguration?: JsonObject;
  TriggeredAlarms?: JsonObject[];
}

/** A maintenance window schedule entry. */
export interface ScheduledWindowExecution extends JsonObject {
  WindowId?: string;
  Name?: string;
  ExecutionTime?: string;
}

/** An OpsMetadata filter. */
export interface OpsMetadataFilter extends JsonObject {
  Key: string;
  Values: string[];
}

/** An inventory type attribute definition. */
export interface InventoryItemAttribute extends JsonObject {
  Name: string;
  DataType: string;
}

/** An inventory type schema entry. */
export interface InventoryItemSchema extends JsonObject {
  TypeName: string;
  Version?: string;
  Attributes: InventoryItemAttribute[];
  DisplayName?: string;
}

/** A command filter. */
export interface CommandFilter extends JsonObject {
  key: string;
  value: string;
}

/** A generic filter with a key, values and optional type. */
export interface ComplianceStringFilter extends JsonObject {
  Key?: string;
  Values?: string[];
  Type?: string;
}

/** A patch filter entry. */
export interface PatchFilter extends JsonObject {
  Key: string;
  Values: string[];
}

/** A patch filter group. */
export interface PatchFilterGroup extends JsonObject {
  PatchFilters: PatchFilter[];
}

/** A patch rule entry. */
export interface PatchRule extends JsonObject {
  PatchFilterGroup: PatchFilterGroup;
  ComplianceLevel?: string;
  ApproveAfterDays?: number;
  ApproveUntilDate?: string;
  EnableNonSecurity?: boolean;
}

/** A patch rule group. */
export interface PatchRuleGroup extends JsonObject {
  PatchRules: PatchRule[];
}

/** A patch source entry. */
export interface PatchSource extends JsonObject {
  Name: string;
  Products: string[];
  Configuration: string;
}

/** A rejected-patch action map keyed by product. */
export type PatchIdList = string[];

/** A patch orchestrator filter. */
export interface PatchOrchestratorFilter extends JsonObject {
  Key?: string;
  Values?: string[];
}

/** An effective patch entry. */
export interface EffectivePatch extends JsonObject {
  Patch?: Patch;
  PatchStatus?: JsonObject;
}

/** A patch compliance datum. */
export interface PatchComplianceData extends JsonObject {
  Title: string;
  KBId: string;
  Classification: string;
  Severity: string;
  State: string;
  InstalledTime: number;
  CVEIds?: string;
}

/** A per-node patch state entry. */
export interface InstancePatchState extends JsonObject {
  InstanceId?: string;
  PatchGroup?: string;
  BaselineId?: string;
  SnapshotId?: string;
  InstallOverrideList?: string;
  OwnerInformation?: string;
  InstalledCount?: number;
  InstalledOtherCount?: number;
  InstalledPendingRebootCount?: number;
  InstalledRejectedCount?: number;
  MissingCount?: number;
  FailedCount?: number;
  UnreportedNotApplicableCount?: number;
  NotApplicableCount?: number;
  OperationStartTime?: number;
  OperationEndTime?: number;
  Operation?: string;
  LastNoRebootInstallOperationTime?: number;
  RebootOption?: string;
  CriticalNonCompliantCount?: number;
  SecurityNonCompliantCount?: number;
  OtherNonCompliantCount?: number;
}

/** A per-node patch state filter. */
export interface InstancePatchStateFilter extends JsonObject {
  Key: string;
  Values: string[];
  Type: string;
}

/** An association filter used by ListAssociations. */
export interface AssociationFilter extends JsonObject {
  key: string;
  value: string;
}

/** A step execution filter. */
export interface StepExecutionFilter extends JsonObject {
  Key: string;
  Values: string[];
}

/** An association execution filter. */
export interface AssociationExecutionFilter extends JsonObject {
  Key: string;
  Value: string;
  Type: string;
}

/** An association execution targets filter. */
export interface AssociationExecutionTargetsFilter extends JsonObject {
  Key: string;
  Value: string;
}

/** A compliance item filter. */
export interface ComplianceExecutionFilter extends JsonObject {
  Key?: string;
  Value?: string;
  Type?: string;
}

/** A session filter. */
export interface SessionFilter extends JsonObject {
  key: string;
  value: string;
}

/** An automation execution filter. */
export interface AutomationExecutionFilter extends JsonObject {
  Key: string;
  Values: string[];
}

/** An activation filter. */
export interface DescribeActivationsFilter extends JsonObject {
  FilterKey?: string;
  FilterValues?: string[];
}

/** A document parameter definition. */
export interface DocumentParameter extends JsonObject {
  Name?: string;
  Type?: string;
  Description?: string;
  DefaultValue?: string;
}

/** A command output S3 location. */
export interface InstanceAssociationOutputLocation extends JsonObject {
  S3Location?: JsonObject;
}

/** A parameter value map for association runtime configuration. */
export type Parameters = Record<string, string[]>;

/** A target definition for association and maintenance window operations. */
export interface Target extends JsonObject {
  Key?: string;
  Values?: string[];
}

/** An alarm state configuration. */
export interface AlarmConfiguration extends JsonObject {
  IgnorePollAlarmFailure?: boolean;
  Alarms: JsonObject[];
}

/** A patch property filter map. */
export type PatchOrchestratorFilterList = PatchOrchestratorFilter[];

/** A notification configuration for SendCommand. */
export interface NotificationConfig extends JsonObject {
  NotificationArn?: string;
  NotificationEvents?: string[];
  NotificationType?: string;
}

/** A CloudWatch output configuration for SendCommand. */
export interface CloudWatchOutputConfig extends JsonObject {
  CloudWatchLogGroupName?: string;
  CloudWatchOutputEnabled?: boolean;
}

/** A severity/status summary used by compliance responses. */
export interface SeveritySummary extends JsonObject {
  CriticalCount?: number;
  HighCount?: number;
  MediumCount?: number;
  LowCount?: number;
  InformationalCount?: number;
  UnspecifiedCount?: number;
}

/** A compliant summary block. */
export interface CompliantSummary extends JsonObject {
  CompliantCount?: number;
  SeveritySummary?: SeveritySummary;
}

/** A non-compliant summary block. */
export interface NonCompliantSummary extends JsonObject {
  NonCompliantCount?: number;
  SeveritySummary?: SeveritySummary;
}

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "AddTagsToResource",
  "AssociateOpsItemRelatedItem",
  "CancelCommand",
  "CancelMaintenanceWindowExecution",
  "CreateActivation",
  "CreateAssociation",
  "CreateAssociationBatch",
  "CreateDocument",
  "CreateMaintenanceWindow",
  "CreateOpsItem",
  "CreateOpsMetadata",
  "CreatePatchBaseline",
  "CreateResourceDataSync",
  "DeleteActivation",
  "DeleteAssociation",
  "DeleteDocument",
  "DeleteInventory",
  "DeleteMaintenanceWindow",
  "DeleteOpsMetadata",
  "DeleteParameter",
  "DeleteParameters",
  "DeletePatchBaseline",
  "DeleteResourceDataSync",
  "DeleteResourcePolicy",
  "DeregisterManagedInstance",
  "DeregisterPatchBaselineForPatchGroup",
  "DeregisterTargetFromMaintenanceWindow",
  "DeregisterTaskFromMaintenanceWindow",
  "DescribeActivations",
  "DescribeAssociation",
  "DescribeAssociationExecutionTargets",
  "DescribeAssociationExecutions",
  "DescribeAutomationExecutions",
  "DescribeAutomationStepExecutions",
  "DescribeAvailablePatches",
  "DescribeDocument",
  "DescribeDocumentPermission",
  "DescribeEffectiveInstanceAssociations",
  "DescribeEffectivePatchesForPatchBaseline",
  "DescribeInstanceAssociationsStatus",
  "DescribeInstanceInformation",
  "DescribeInstancePatchStates",
  "DescribeInstancePatchStatesForPatchGroup",
  "DescribeInstancePatches",
  "DescribeInventoryDeletions",
  "DescribeMaintenanceWindowExecutionTaskInvocations",
  "DescribeMaintenanceWindowExecutionTasks",
  "DescribeMaintenanceWindowExecutions",
  "DescribeMaintenanceWindowSchedule",
  "DescribeMaintenanceWindowTargets",
  "DescribeMaintenanceWindowTasks",
  "DescribeMaintenanceWindows",
  "DescribeMaintenanceWindowsForTarget",
  "DescribeOpsItems",
  "DescribeParameters",
  "DescribePatchBaselines",
  "DescribePatchGroupState",
  "DescribePatchGroups",
  "DescribePatchProperties",
  "DescribeSessions",
  "DisassociateOpsItemRelatedItem",
  "GetAutomationExecution",
  "GetCalendarState",
  "GetCommandInvocation",
  "GetConnectionStatus",
  "GetDefaultPatchBaseline",
  "GetDeployablePatchSnapshotForInstance",
  "GetDocument",
  "GetInventory",
  "GetInventorySchema",
  "GetMaintenanceWindow",
  "GetMaintenanceWindowExecution",
  "GetMaintenanceWindowExecutionTask",
  "GetMaintenanceWindowExecutionTaskInvocation",
  "GetMaintenanceWindowTask",
  "GetOpsItem",
  "GetOpsMetadata",
  "GetOpsSummary",
  "GetParameter",
  "GetParameterHistory",
  "GetParameters",
  "GetParametersByPath",
  "GetPatchBaseline",
  "GetPatchBaselineForPatchGroup",
  "GetResourcePolicies",
  "GetServiceSetting",
  "LabelParameterVersion",
  "ListAssociationVersions",
  "ListAssociations",
  "ListCommandInvocations",
  "ListCommands",
  "ListComplianceItems",
  "ListComplianceSummaries",
  "ListDocumentMetadataHistory",
  "ListDocumentVersions",
  "ListDocuments",
  "ListInventoryEntries",
  "ListOpsItemEvents",
  "ListOpsItemRelatedItems",
  "ListOpsMetadata",
  "ListResourceComplianceSummaries",
  "ListResourceDataSync",
  "ListTagsForResource",
  "ModifyDocumentPermission",
  "PutComplianceItems",
  "PutInventory",
  "PutParameter",
  "PutResourcePolicy",
  "RegisterDefaultPatchBaseline",
  "RegisterPatchBaselineForPatchGroup",
  "RegisterTargetWithMaintenanceWindow",
  "RegisterTaskWithMaintenanceWindow",
  "RemoveTagsFromResource",
  "ResetServiceSetting",
  "ResumeSession",
  "SendAutomationSignal",
  "SendCommand",
  "StartAssociationsOnce",
  "StartAutomationExecution",
  "StartChangeRequestExecution",
  "StartSession",
  "StopAutomationExecution",
  "TerminateSession",
  "UnlabelParameterVersion",
  "UpdateAssociation",
  "UpdateAssociationStatus",
  "UpdateDocument",
  "UpdateDocumentDefaultVersion",
  "UpdateDocumentMetadata",
  "UpdateMaintenanceWindow",
  "UpdateMaintenanceWindowTarget",
  "UpdateMaintenanceWindowTask",
  "UpdateManagedInstanceRole",
  "UpdateOpsItem",
  "UpdateOpsMetadata",
  "UpdatePatchBaseline",
  "UpdateResourceDataSync",
  "UpdateServiceSetting",
] as const;

/** An operation id supported by this SDK. */
export type SsmOperation = (typeof OPERATION_IDS)[number];

/** Returns the OpenAPI path for an operation id. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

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
 * Client for the Amazon Simple Systems Manager API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SsmClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SsmClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionEndpoint(region)).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Invokes any SSM operation by id with an already-shaped JSON body.
   *
   * This is the single transport entry point; the per-operation methods below
   * are thin typed wrappers around it.
   */
  async invoke<T = JsonObject>(
    operationId: SsmOperation,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(targetPath(operationId));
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
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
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
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SsmApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof SsmApiError) {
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

  /** Adds or overwrites one or more tags for the specified resource. */
  addTagsToResource(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("AddTagsToResource", input, options);
  }

  /** Associates a related item with a Systems Manager OpsCenter OpsItem. */
  associateOpsItemRelatedItem(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("AssociateOpsItemRelatedItem", input, options);
  }

  /** Attempts to cancel the command specified by the command ID. */
  cancelCommand(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CancelCommand", input, options);
  }

  /** Stops a maintenance window execution that is already in progress. */
  cancelMaintenanceWindowExecution(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("CancelMaintenanceWindowExecution", input, options);
  }

  /** Generates an activation code and ID for registering on-premises nodes. */
  createActivation(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateActivation", input, options);
  }

  /** Creates a State Manager association for a document and target set. */
  createAssociation(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateAssociation", input, options);
  }

  /** Associates a document with several targets in one request. */
  createAssociationBatch(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateAssociationBatch", input, options);
  }

  /** Creates a Systems Manager document. */
  createDocument(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateDocument", input, options);
  }

  /** Creates a maintenance window. */
  createMaintenanceWindow(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateMaintenanceWindow", input, options);
  }

  /** Creates an OpsItem in OpsCenter. */
  createOpsItem(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateOpsItem", input, options);
  }

  /** Creates an OpsMetadata object for an Application Manager application. */
  createOpsMetadata(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateOpsMetadata", input, options);
  }

  /** Creates a patch baseline. */
  createPatchBaseline(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreatePatchBaseline", input, options);
  }

  /** Creates a resource data sync configuration. */
  createResourceDataSync(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateResourceDataSync", input, options);
  }

  /** Deletes an activation so it can no longer register managed nodes. */
  deleteActivation(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteActivation", input, options);
  }

  /** Disassociates a document from a managed node or deletes an association. */
  deleteAssociation(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteAssociation", input, options);
  }

  /** Deletes an SSM document and all managed node associations to it. */
  deleteDocument(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteDocument", input, options);
  }

  /** Deletes a custom inventory type or its collected data. */
  deleteInventory(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteInventory", input, options);
  }

  /** Deletes a maintenance window. */
  deleteMaintenanceWindow(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteMaintenanceWindow", input, options);
  }

  /** Deletes OpsMetadata for an application. */
  deleteOpsMetadata(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteOpsMetadata", input, options);
  }

  /** Deletes a parameter from Parameter Store. */
  deleteParameter(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteParameter", input, options);
  }

  /** Deletes a list of parameters from Parameter Store. */
  deleteParameters(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteParameters", input, options);
  }

  /** Deletes a patch baseline. */
  deletePatchBaseline(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeletePatchBaseline", input, options);
  }

  /** Deletes a resource data sync configuration. */
  deleteResourceDataSync(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteResourceDataSync", input, options);
  }

  /** Deletes a Systems Manager resource policy. */
  deleteResourcePolicy(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteResourcePolicy", input, options);
  }

  /** Removes a server or virtual machine from the registered node list. */
  deregisterManagedInstance(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeregisterManagedInstance", input, options);
  }

  /** Removes a patch group from a patch baseline. */
  deregisterPatchBaselineForPatchGroup(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DeregisterPatchBaselineForPatchGroup", input, options);
  }

  /** Removes a target from a maintenance window. */
  deregisterTargetFromMaintenanceWindow(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DeregisterTargetFromMaintenanceWindow", input, options);
  }

  /** Removes a task from a maintenance window. */
  deregisterTaskFromMaintenanceWindow(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DeregisterTaskFromMaintenanceWindow", input, options);
  }

  /** Describes details about an activation. */
  describeActivations(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeActivations", input, options);
  }

  /** Describes an association for a target or managed node. */
  describeAssociation(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeAssociation", input, options);
  }

  /** Views information about a specific execution of a specific association. */
  describeAssociationExecutionTargets(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeAssociationExecutionTargets", input, options);
  }

  /** Views all executions for a specific association ID. */
  describeAssociationExecutions(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeAssociationExecutions", input, options);
  }

  /** Provides details about all active and terminated Automation executions. */
  describeAutomationExecutions(
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeAutomationExecutions", input, options);
  }

  /** Describes all active and terminated step executions in an Automation workflow. */
  describeAutomationStepExecutions(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeAutomationStepExecutions", input, options);
  }

  /** Lists all patches eligible to be included in a patch baseline. */
  describeAvailablePatches(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeAvailablePatches", input, options);
  }

  /** Describes the specified SSM document. */
  describeDocument(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeDocument", input, options);
  }

  /** Describes the permissions for an SSM document. */
  describeDocumentPermission(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeDocumentPermission", input, options);
  }

  /** Returns all associations for the managed node or nodes. */
  describeEffectiveInstanceAssociations(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeEffectiveInstanceAssociations", input, options);
  }

  /** Retrieves the effective patches for the specified patch baseline. */
  describeEffectivePatchesForPatchBaseline(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeEffectivePatchesForPatchBaseline", input, options);
  }

  /** Returns the association status of the managed node or nodes. */
  describeInstanceAssociationsStatus(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeInstanceAssociationsStatus", input, options);
  }

  /** Provides information about one or more managed nodes. */
  describeInstanceInformation(
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeInstanceInformation", input, options);
  }

  /** Retrieves the high-level patch state of one or more managed nodes. */
  describeInstancePatchStates(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeInstancePatchStates", input, options);
  }

  /** Retrieves the high-level patch state for a patch group's managed nodes. */
  describeInstancePatchStatesForPatchGroup(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeInstancePatchStatesForPatchGroup", input, options);
  }

  /** Retrieves information about the patches on a managed node. */
  describeInstancePatches(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeInstancePatches", input, options);
  }

  /** Describes a specific delete inventory operation. */
  describeInventoryDeletions(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeInventoryDeletions", input, options);
  }

  /** Retrieves one task invocation per target for a maintenance window task. */
  describeMaintenanceWindowExecutionTaskInvocations(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeMaintenanceWindowExecutionTaskInvocations", input, options);
  }

  /** Lists the tasks that were run for a maintenance window execution. */
  describeMaintenanceWindowExecutionTasks(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeMaintenanceWindowExecutionTasks", input, options);
  }

  /** Lists the executions of a maintenance window. */
  describeMaintenanceWindowExecutions(
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeMaintenanceWindowExecutions", input, options);
  }

  /** Retrieves information about upcoming maintenance window executions. */
  describeMaintenanceWindowSchedule(
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeMaintenanceWindowSchedule", input, options);
  }

  /** Lists the targets registered with a maintenance window. */
  describeMaintenanceWindowTargets(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeMaintenanceWindowTargets", input, options);
  }

  /** Lists the tasks in a maintenance window. */
  describeMaintenanceWindowTasks(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeMaintenanceWindowTasks", input, options);
  }

  /** Retrieves the maintenance windows in an account. */
  describeMaintenanceWindows(
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeMaintenanceWindows", input, options);
  }

  /** Retrieves maintenance window targets or tasks for a managed node. */
  describeMaintenanceWindowsForTarget(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeMaintenanceWindowsForTarget", input, options);
  }

  /** Queries a set of OpsItems. */
  describeOpsItems(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeOpsItems", input, options);
  }

  /** Gets information about parameters in Parameter Store. */
  describeParameters(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeParameters", input, options);
  }

  /** Lists the patch baselines in an account. */
  describePatchBaselines(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribePatchBaselines", input, options);
  }

  /** Returns aggregated patch compliance state for a patch group. */
  describePatchGroupState(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribePatchGroupState", input, options);
  }

  /** Lists all patch groups registered with patch baselines. */
  describePatchGroups(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribePatchGroups", input, options);
  }

  /** Lists properties of available patches by operating system. */
  describePatchProperties(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribePatchProperties", input, options);
  }

  /** Retrieves a list of active, disconnected or terminated sessions. */
  describeSessions(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeSessions", input, options);
  }

  /** Deletes the association between an OpsItem and a related item. */
  disassociateOpsItemRelatedItem(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DisassociateOpsItemRelatedItem", input, options);
  }

  /** Gets detailed information about an Automation execution. */
  getAutomationExecution(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetAutomationExecution", input, options);
  }

  /** Gets the state of a change calendar at the current or a specified time. */
  getCalendarState(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetCalendarState", input, options);
  }

  /** Returns detailed information about a command invocation or plugin. */
  getCommandInvocation(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetCommandInvocation", input, options);
  }

  /** Retrieves the Session Manager connection status for a managed node. */
  getConnectionStatus(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetConnectionStatus", input, options);
  }

  /** Retrieves the default patch baseline for an operating system. */
  getDefaultPatchBaseline(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetDefaultPatchBaseline", input, options);
  }

  /** Retrieves the current patch baseline snapshot for a managed node. */
  getDeployablePatchSnapshotForInstance(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetDeployablePatchSnapshotForInstance", input, options);
  }

  /** Gets the contents of the specified SSM document. */
  getDocument(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetDocument", input, options);
  }

  /** Queries inventory information. */
  getInventory(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetInventory", input, options);
  }

  /** Lists inventory type names or the attributes of one inventory type. */
  getInventorySchema(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetInventorySchema", input, options);
  }

  /** Retrieves a maintenance window. */
  getMaintenanceWindow(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetMaintenanceWindow", input, options);
  }

  /** Retrieves details about a maintenance window execution. */
  getMaintenanceWindowExecution(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetMaintenanceWindowExecution", input, options);
  }

  /** Retrieves details about a task run in a maintenance window execution. */
  getMaintenanceWindowExecutionTask(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetMaintenanceWindowExecutionTask", input, options);
  }

  /** Retrieves information about a task running on a specific target. */
  getMaintenanceWindowExecutionTaskInvocation(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetMaintenanceWindowExecutionTaskInvocation", input, options);
  }

  /** Retrieves the details of a maintenance window task. */
  getMaintenanceWindowTask(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetMaintenanceWindowTask", input, options);
  }

  /** Gets an OpsItem by ID. */
  getOpsItem(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetOpsItem", input, options);
  }

  /** Views operational metadata for an application in Application Manager. */
  getOpsMetadata(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetOpsMetadata", input, options);
  }

  /** Views a summary of operations metadata filtered and aggregated by request. */
  getOpsSummary(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetOpsSummary", input, options);
  }

  /** Gets information about a single parameter. */
  getParameter(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetParameter", input, options);
  }

  /** Retrieves the history of changes to a parameter. */
  getParameterHistory(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetParameterHistory", input, options);
  }

  /** Gets information about one or more parameters. */
  getParameters(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetParameters", input, options);
  }

  /** Retrieves the parameters in a specific hierarchy. */
  getParametersByPath(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetParametersByPath", input, options);
  }

  /** Retrieves information about a patch baseline. */
  getPatchBaseline(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetPatchBaseline", input, options);
  }

  /** Retrieves the patch baseline for a patch group. */
  getPatchBaselineForPatchGroup(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetPatchBaselineForPatchGroup", input, options);
  }

  /** Returns an array of resource policy objects. */
  getResourcePolicies(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetResourcePolicies", input, options);
  }

  /** Queries the current service setting for the account. */
  getServiceSetting(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("GetServiceSetting", input, options);
  }

  /** Attaches a label to a specific parameter version. */
  labelParameterVersion(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("LabelParameterVersion", input, options);
  }

  /** Retrieves all versions of an association. */
  listAssociationVersions(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListAssociationVersions", input, options);
  }

  /** Returns all State Manager associations in the account and Region. */
  listAssociations(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListAssociations", input, options);
  }

  /** Lists command invocations and their execution status. */
  listCommandInvocations(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListCommandInvocations", input, options);
  }

  /** Lists the commands requested by users of the account. */
  listCommands(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListCommands", input, options);
  }

  /** Lists compliance statuses for a resource. */
  listComplianceItems(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListComplianceItems", input, options);
  }

  /** Returns a summary count of compliant and non-compliant resources. */
  listComplianceSummaries(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListComplianceSummaries", input, options);
  }

  /** Returns approval review metadata for a document version. */
  listDocumentMetadataHistory(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListDocumentMetadataHistory", input, options);
  }

  /** Lists all versions of a document. */
  listDocumentVersions(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListDocumentVersions", input, options);
  }

  /** Returns all SSM documents in the account and Region. */
  listDocuments(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListDocuments", input, options);
  }

  /** Lists inventory entries of a type for a managed node. */
  listInventoryEntries(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListInventoryEntries", input, options);
  }

  /** Lists OpsItem events in the account and Region. */
  listOpsItemEvents(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListOpsItemEvents", input, options);
  }

  /** Lists related-item resources associated with an OpsItem. */
  listOpsItemRelatedItems(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListOpsItemRelatedItems", input, options);
  }

  /** Lists OpsMetadata objects or blobs. */
  listOpsMetadata(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListOpsMetadata", input, options);
  }

  /** Returns a resource-level summary count of compliance. */
  listResourceComplianceSummaries(
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListResourceComplianceSummaries", input, options);
  }

  /** Lists resource data sync configurations. */
  listResourceDataSync(input: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListResourceDataSync", input, options);
  }

  /** Returns the tags assigned to a resource. */
  listTagsForResource(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListTagsForResource", input, options);
  }

  /** Shares an SSM document publicly or privately. */
  modifyDocumentPermission(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ModifyDocumentPermission", input, options);
  }

  /** Registers compliance details on a designated resource. */
  putComplianceItems(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("PutComplianceItems", input, options);
  }

  /** Bulk updates custom inventory items on managed nodes. */
  putInventory(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("PutInventory", input, options);
  }

  /** Adds a parameter to Parameter Store. */
  putParameter(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("PutParameter", input, options);
  }

  /** Creates or updates a Systems Manager resource policy. */
  putResourcePolicy(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("PutResourcePolicy", input, options);
  }

  /** Defines the default patch baseline for an operating system. */
  registerDefaultPatchBaseline(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("RegisterDefaultPatchBaseline", input, options);
  }

  /** Registers a patch baseline for a patch group. */
  registerPatchBaselineForPatchGroup(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("RegisterPatchBaselineForPatchGroup", input, options);
  }

  /** Registers a target with a maintenance window. */
  registerTargetWithMaintenanceWindow(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("RegisterTargetWithMaintenanceWindow", input, options);
  }

  /** Adds a new task to a maintenance window. */
  registerTaskWithMaintenanceWindow(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("RegisterTaskWithMaintenanceWindow", input, options);
  }

  /** Removes tag keys from a resource. */
  removeTagsFromResource(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("RemoveTagsFromResource", input, options);
  }

  /** Resets a service setting to its default value. */
  resetServiceSetting(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ResetServiceSetting", input, options);
  }

  /** Reconnects a disconnected session to a managed node. */
  resumeSession(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ResumeSession", input, options);
  }

  /** Sends a signal to an Automation execution. */
  sendAutomationSignal(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("SendAutomationSignal", input, options);
  }

  /** Runs commands on one or more managed nodes. */
  sendCommand(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("SendCommand", input, options);
  }

  /** Runs an association immediately and only once. */
  startAssociationsOnce(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("StartAssociationsOnce", input, options);
  }

  /** Initiates execution of an Automation runbook. */
  startAutomationExecution(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("StartAutomationExecution", input, options);
  }

  /** Creates a change request for Change Manager. */
  startChangeRequestExecution(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("StartChangeRequestExecution", input, options);
  }

  /** Initiates a Session Manager session to a target. */
  startSession(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("StartSession", input, options);
  }

  /** Stops a running Automation execution. */
  stopAutomationExecution(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("StopAutomationExecution", input, options);
  }

  /** Permanently ends a session. */
  terminateSession(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("TerminateSession", input, options);
  }

  /** Removes one or more labels from a parameter. */
  unlabelParameterVersion(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UnlabelParameterVersion", input, options);
  }

  /** Updates an association. */
  updateAssociation(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateAssociation", input, options);
  }

  /** Updates the status of a document associated with a managed node. */
  updateAssociationStatus(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateAssociationStatus", input, options);
  }

  /** Updates one or more values for an SSM document. */
  updateDocument(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateDocument", input, options);
  }

  /** Sets the default version of a document. */
  updateDocumentDefaultVersion(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateDocumentDefaultVersion", input, options);
  }

  /** Updates approval review metadata for a document version. */
  updateDocumentMetadata(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateDocumentMetadata", input, options);
  }

  /** Updates an existing maintenance window. */
  updateMaintenanceWindow(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateMaintenanceWindow", input, options);
  }

  /** Modifies a maintenance window target. */
  updateMaintenanceWindowTarget(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateMaintenanceWindowTarget", input, options);
  }

  /** Modifies a maintenance window task. */
  updateMaintenanceWindowTask(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateMaintenanceWindowTask", input, options);
  }

  /** Changes the IAM role assigned to a hybrid managed node. */
  updateManagedInstanceRole(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateManagedInstanceRole", input, options);
  }

  /** Edits or changes an OpsItem. */
  updateOpsItem(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateOpsItem", input, options);
  }

  /** Edits OpsMetadata in Application Manager. */
  updateOpsMetadata(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateOpsMetadata", input, options);
  }

  /** Modifies an existing patch baseline. */
  updatePatchBaseline(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdatePatchBaseline", input, options);
  }

  /** Updates a resource data sync configuration. */
  updateResourceDataSync(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateResourceDataSync", input, options);
  }

  /** Updates a service setting for the account. */
  updateServiceSetting(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateServiceSetting", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SsmClientConfig = {}): SsmClient {
  return new SsmClient(config);
}
