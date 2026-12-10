/**
 * Semantic MCP server for Amazon Simple Systems Manager (SSM), 2014-11-06.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { OPERATION_IDS, SsmClient, targetPath, type JsonObject, type SsmOperation } from "./client";

const NON_EMPTY = z.string().min(1).max(1024);
const NAME = NON_EMPTY.describe("Name of the SSM resource, for example a document or parameter name.");
const ID = NON_EMPTY.describe("Identifier of the SSM resource.");
const LIMIT = z.number().int().positive().optional().describe("Maximum number of items to return.");
const TOKEN = z.string().optional().describe("Pagination token from a previous truncated response.");
const TAG = z.object({ Key: z.string().min(1).max(128), Value: z.string().max(256).optional() }).describe("A tag key/value pair.");
const TAGS = z.array(TAG).max(50).describe("One or more tags.");
const FILTERS = z.array(z.object({ Key: z.string().min(1).optional(), Values: z.array(z.string()).optional() }).strict()).optional().describe("Filters limiting the returned items.");
const TARGETS = z.array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() })).optional().describe("Targets for the operation.");
const KV_FILTERS = z.array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() })).optional().describe("Filters scoping the results.");
const PARAMS = z.record(z.array(z.string())).optional().describe("Runtime configuration parameters.");
const PAGED: z.ZodRawShape = { MaxResults: LIMIT, NextToken: TOKEN };
const FREE = z.object({}).passthrough();

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SsmClient) => Promise<unknown>;
}

interface ToolMeta {
  readonly summary: string;
  readonly shape: z.ZodRawShape;
}

const OPERATION_META: Record<SsmOperation, ToolMeta> = {
  AddTagsToResource: { summary: "Adds or overwrites one or more tags for an SSM resource.", shape: { ResourceType: NON_EMPTY, ResourceId: NON_EMPTY, Tags: TAGS } },
  AssociateOpsItemRelatedItem: { summary: "Associates a related item with an OpsCenter OpsItem.", shape: { OpsItemId: ID, AssociationType: NON_EMPTY, ResourceType: NON_EMPTY, ResourceUri: NON_EMPTY } },
  CancelCommand: { summary: "Attempts to cancel a command by ID.", shape: { CommandId: ID, InstanceIds: z.array(z.string().min(1)).optional() } },
  CancelMaintenanceWindowExecution: { summary: "Stops a maintenance window execution already in progress.", shape: { WindowExecutionId: ID } },
  CreateActivation: { summary: "Generates an activation code and ID for hybrid node registration.", shape: { Description: z.string().optional(), DefaultInstanceName: z.string().optional(), IamRole: NON_EMPTY, RegistrationLimit: z.number().int().min(1).optional(), ExpirationDate: z.string().optional(), Tags: TAGS.optional(), RegistrationMetadata: z.array(z.object({ Key: z.string(), Value: z.string() })).optional() } },
  CreateAssociation: { summary: "Creates a State Manager association for a document.", shape: { Name: NAME, DocumentVersion: z.string().optional(), InstanceId: z.string().optional(), Parameters: PARAMS, Targets: TARGETS, ScheduleExpression: z.string().optional(), AssociationName: z.string().optional(), MaxErrors: z.string().optional(), MaxConcurrency: z.string().optional(), ComplianceSeverity: z.string().optional(), ApplyOnlyAtCronInterval: z.boolean().optional(), Tags: TAGS.optional() } },
  CreateAssociationBatch: { summary: "Associates a document with several targets in one request.", shape: { Entries: z.array(z.object({ Name: NAME }).passthrough()).min(1) } },
  CreateDocument: { summary: "Creates a Systems Manager document.", shape: { Content: z.string().min(1), Name: NAME, DisplayName: z.string().optional(), VersionName: z.string().optional(), DocumentType: z.string().optional(), DocumentFormat: z.string().optional(), TargetType: z.string().optional(), Requires: z.array(z.object({ Name: z.string(), Version: z.string().optional() })).optional(), Attachments: z.array(z.object({ Key: z.string().optional() })).optional(), Tags: TAGS.optional() } },
  CreateMaintenanceWindow: { summary: "Creates a maintenance window.", shape: { Name: NAME, Description: z.string().optional(), StartDate: z.string().optional(), EndDate: z.string().optional(), Schedule: z.string().min(1), ScheduleTimezone: z.string().optional(), ScheduleOffset: z.number().int().optional(), Duration: z.number().int().min(1), Cutoff: z.number().int().min(0), AllowUnassociatedTargets: z.boolean(), ClientToken: z.string().optional(), Tags: TAGS.optional() } },
  CreateOpsItem: { summary: "Creates an OpsItem in OpsCenter.", shape: { Description: z.string().min(1), OpsItemType: z.string().optional(), OperationalData: z.record(z.object({ Value: z.string(), Type: z.string().optional() })).optional(), Notifications: z.array(z.object({ Arn: z.string().optional() })).optional(), Priority: z.number().int().optional(), RelatedOpsItems: z.array(z.object({ OpsItemId: z.string().min(1) })).optional(), Source: z.string().min(1), Title: z.string().min(1), Tags: TAGS.optional(), Category: z.string().optional(), Severity: z.string().optional(), ActualStartTime: z.number().optional(), ActualEndTime: z.number().optional(), PlannedStartTime: z.number().optional(), PlannedEndTime: z.number().optional(), AccountId: z.string().optional() } },
  CreateOpsMetadata: { summary: "Creates an OpsMetadata object for an application.", shape: { ResourceId: ID, Metadata: z.record(z.object({ Value: z.string().optional() })).optional(), Tags: TAGS.optional() } },
  CreatePatchBaseline: { summary: "Creates a patch baseline.", shape: { OperatingSystem: z.string().optional(), Name: NAME, GlobalFilters: FREE.optional(), ApprovalRules: FREE.optional(), ApprovedPatches: z.array(z.string()).optional(), ApprovedPatchesComplianceLevel: z.string().optional(), ApprovedPatchesEnableNonSecurity: z.boolean().optional(), RejectedPatches: z.array(z.string()).optional(), RejectedPatchesAction: z.string().optional(), Description: z.string().optional(), Sources: z.array(z.object({ Name: z.string(), Products: z.array(z.string()), Configuration: z.string() })).optional(), ClientToken: z.string().optional(), Tags: TAGS.optional() } },
  CreateResourceDataSync: { summary: "Creates a resource data sync configuration.", shape: { SyncName: NAME, S3Destination: FREE.optional(), SyncType: z.string().optional(), SyncSource: FREE.optional() } },
  DeleteActivation: { summary: "Deletes an activation by ID.", shape: { ActivationId: ID } },
  DeleteAssociation: { summary: "Disassociates a document from a managed node.", shape: { Name: NAME.optional(), InstanceId: z.string().optional(), AssociationId: ID.optional() } },
  DeleteDocument: { summary: "Deletes an SSM document and its associations.", shape: { Name: NAME, DocumentVersion: z.string().optional(), VersionName: z.string().optional(), Force: z.boolean().optional() } },
  DeleteInventory: { summary: "Deletes a custom inventory type or its data.", shape: { TypeName: z.string().min(1), SchemaDeleteOption: z.string().optional(), DryRun: z.boolean().optional(), ClientToken: z.string().optional() } },
  DeleteMaintenanceWindow: { summary: "Deletes a maintenance window.", shape: { WindowId: ID } },
  DeleteOpsMetadata: { summary: "Deletes OpsMetadata for an application.", shape: { OpsMetadataArn: NON_EMPTY } },
  DeleteParameter: { summary: "Deletes a parameter from Parameter Store.", shape: { Name: NAME } },
  DeleteParameters: { summary: "Deletes a list of parameters.", shape: { Names: z.array(z.string().min(1)).min(1) } },
  DeletePatchBaseline: { summary: "Deletes a patch baseline.", shape: { BaselineId: ID } },
  DeleteResourceDataSync: { summary: "Deletes a resource data sync configuration.", shape: { SyncName: NAME, SyncType: z.string().optional() } },
  DeleteResourcePolicy: { summary: "Deletes a Systems Manager resource policy.", shape: { ResourceArn: NON_EMPTY, PolicyId: NON_EMPTY, PolicyHash: NON_EMPTY } },
  DeregisterManagedInstance: { summary: "Removes a server or VM from the registered node list.", shape: { InstanceId: ID } },
  DeregisterPatchBaselineForPatchGroup: { summary: "Removes a patch group from a patch baseline.", shape: { BaselineId: ID, PatchGroup: NAME } },
  DeregisterTargetFromMaintenanceWindow: { summary: "Removes a target from a maintenance window.", shape: { WindowId: ID, WindowTargetId: ID, Safe: z.boolean().optional() } },
  DeregisterTaskFromMaintenanceWindow: { summary: "Removes a task from a maintenance window.", shape: { WindowId: ID, WindowTaskId: ID } },
  DescribeActivations: { summary: "Describes activations in the account.", shape: { Filters: z.array(z.object({ FilterKey: z.string().optional(), FilterValues: z.array(z.string()).optional() })).optional(), ...PAGED } },
  DescribeAssociation: { summary: "Describes an association for a target or managed node.", shape: { Name: NAME.optional(), InstanceId: z.string().optional(), AssociationId: ID.optional(), AssociationVersion: z.string().optional() } },
  DescribeAssociationExecutionTargets: { summary: "Views information about an association execution.", shape: { AssociationId: ID, ExecutionId: ID, Filters: FILTERS, ...PAGED } },
  DescribeAssociationExecutions: { summary: "Views all executions for an association ID.", shape: { AssociationId: ID, Filters: FILTERS, ...PAGED } },
  DescribeAutomationExecutions: { summary: "Lists active and terminated Automation executions.", shape: { Filters: z.array(z.object({ Key: z.string().min(1), Values: z.array(z.string()) })).optional(), ...PAGED } },
  DescribeAutomationStepExecutions: { summary: "Describes step executions in an Automation workflow.", shape: { AutomationExecutionId: ID, Filters: FILTERS, NextToken: TOKEN, MaxResults: LIMIT, ReverseOrder: z.boolean().optional() } },
  DescribeAvailablePatches: { summary: "Lists patches eligible for a patch baseline.", shape: { Filters: FILTERS, MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeDocument: { summary: "Describes an SSM document.", shape: { Name: NAME, DocumentVersion: z.string().optional(), VersionName: z.string().optional() } },
  DescribeDocumentPermission: { summary: "Describes the sharing permissions of an SSM document.", shape: { Name: NAME, PermissionType: z.string().min(1), MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeEffectiveInstanceAssociations: { summary: "Lists associations for a managed node.", shape: { InstanceId: ID, MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeEffectivePatchesForPatchBaseline: { summary: "Retrieves effective patches for a patch baseline.", shape: { BaselineId: ID, MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeInstanceAssociationsStatus: { summary: "Returns association status for a managed node.", shape: { InstanceId: ID, MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeInstanceInformation: { summary: "Describes one or more managed nodes.", shape: { InstanceInformationFilterList: z.array(z.object({ key: z.string(), valueSet: z.array(z.string()) })).optional(), Filters: z.array(z.object({ Key: z.string(), Values: z.array(z.string()) })).optional(), MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeInstancePatchStates: { summary: "Retrieves high-level patch state for managed nodes.", shape: { InstanceIds: z.array(z.string().min(1)).min(1), NextToken: TOKEN, MaxResults: LIMIT } },
  DescribeInstancePatchStatesForPatchGroup: { summary: "Retrieves high-level patch state for a patch group.", shape: { PatchGroup: NAME, Filters: z.array(z.object({ Key: z.string(), Values: z.array(z.string()), Type: z.string() })).optional(), NextToken: TOKEN, MaxResults: LIMIT } },
  DescribeInstancePatches: { summary: "Retrieves patch details for a managed node.", shape: { InstanceId: ID, Filters: FILTERS, NextToken: TOKEN, MaxResults: LIMIT } },
  DescribeInventoryDeletions: { summary: "Describes a delete inventory operation.", shape: { DeletionId: ID.optional(), NextToken: TOKEN, MaxResults: LIMIT } },
  DescribeMaintenanceWindowExecutionTaskInvocations: { summary: "Retrieves task invocations for a maintenance window task.", shape: { WindowExecutionId: ID, TaskId: ID, Filters: KV_FILTERS, MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeMaintenanceWindowExecutionTasks: { summary: "Lists tasks run for a maintenance window execution.", shape: { WindowExecutionId: ID, Filters: KV_FILTERS, MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeMaintenanceWindowExecutions: { summary: "Lists executions of a maintenance window.", shape: { WindowId: ID.optional(), Filters: FILTERS, ...PAGED } },
  DescribeMaintenanceWindowSchedule: { summary: "Retrieves upcoming maintenance window executions.", shape: { WindowId: ID.optional(), Targets: TARGETS, ResourceType: z.string().optional(), ...PAGED } },
  DescribeMaintenanceWindowTargets: { summary: "Lists targets registered with a maintenance window.", shape: { WindowId: ID, Filters: KV_FILTERS, MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeMaintenanceWindowTasks: { summary: "Lists tasks in a maintenance window.", shape: { WindowId: ID, Filters: KV_FILTERS, MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeMaintenanceWindows: { summary: "Retrieves the maintenance windows in an account.", shape: { Filters: FILTERS, ...PAGED } },
  DescribeMaintenanceWindowsForTarget: { summary: "Retrieves maintenance windows associated with a target.", shape: { Targets: z.array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() })).min(1), ResourceType: z.string().min(1), ...PAGED } },
  DescribeOpsItems: { summary: "Queries a set of OpsItems.", shape: { OpsItemFilters: z.array(z.object({ Key: z.string().min(1), Values: z.array(z.string()), Operator: z.string().optional() })).optional(), MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeParameters: { summary: "Gets information about parameters.", shape: { Filters: FILTERS, ParameterFilters: z.array(z.object({ Key: z.string().min(1) }).passthrough()).optional(), ...PAGED } },
  DescribePatchBaselines: { summary: "Lists the patch baselines in an account.", shape: { Filters: FILTERS, MaxResults: LIMIT, NextToken: TOKEN } },
  DescribePatchGroupState: { summary: "Returns aggregated patch compliance for a patch group.", shape: { PatchGroup: NAME } },
  DescribePatchGroups: { summary: "Lists patch groups registered with patch baselines.", shape: { Filters: FILTERS, ...PAGED } },
  DescribePatchProperties: { summary: "Lists properties of available patches for an operating system.", shape: { OperatingSystem: z.string().min(1), Property: z.string().min(1), PatchSet: z.string().optional(), MaxResults: LIMIT, NextToken: TOKEN } },
  DescribeSessions: { summary: "Retrieves a list of Session Manager sessions.", shape: { State: z.string().min(1), MaxResults: LIMIT, NextToken: TOKEN, Filters: z.array(z.object({ key: z.string(), value: z.string() })).optional() } },
  DisassociateOpsItemRelatedItem: { summary: "Deletes the association between an OpsItem and a related item.", shape: { OpsItemId: ID, AssociationId: ID } },
  GetAutomationExecution: { summary: "Gets detailed information about an Automation execution.", shape: { AutomationExecutionId: ID } },
  GetCalendarState: { summary: "Gets the state of a change calendar.", shape: { CalendarNames: z.array(z.string().min(1)).min(1), AtTime: z.string().optional() } },
  GetCommandInvocation: { summary: "Returns detailed information about a command invocation.", shape: { CommandId: ID, InstanceId: ID, PluginName: z.string().optional() } },
  GetConnectionStatus: { summary: "Retrieves the Session Manager connection status of a node.", shape: { Target: ID } },
  GetDefaultPatchBaseline: { summary: "Retrieves the default patch baseline for an operating system.", shape: { OperatingSystem: z.string().optional() } },
  GetDeployablePatchSnapshotForInstance: { summary: "Retrieves the current patch baseline snapshot for a node.", shape: { InstanceId: ID, SnapshotId: ID, BaselineOverride: FREE.optional() } },
  GetDocument: { summary: "Gets the contents of an SSM document.", shape: { Name: NAME, VersionName: z.string().optional(), DocumentVersion: z.string().optional() } },
  GetInventory: { summary: "Queries inventory information.", shape: { Filters: z.array(z.object({ Key: z.string().min(1), Values: z.array(z.string()), Type: z.string().optional() })).optional(), Aggregators: z.array(FREE).optional(), ResultAttributes: z.array(z.object({ TypeName: z.string() })).optional(), ...PAGED } },
  GetInventorySchema: { summary: "Lists inventory type names or attributes.", shape: { TypeName: z.string().optional(), Aggregator: z.boolean().optional(), SubType: z.boolean().optional(), ...PAGED } },
  GetMaintenanceWindow: { summary: "Retrieves a maintenance window.", shape: { WindowId: ID } },
  GetMaintenanceWindowExecution: { summary: "Retrieves details about a maintenance window execution.", shape: { WindowExecutionId: ID } },
  GetMaintenanceWindowExecutionTask: { summary: "Retrieves details about a maintenance window execution task.", shape: { WindowExecutionId: ID, TaskId: ID } },
  GetMaintenanceWindowExecutionTaskInvocation: { summary: "Retrieves a task invocation on a specific target.", shape: { WindowExecutionId: ID, TaskId: ID, InvocationId: ID } },
  GetMaintenanceWindowTask: { summary: "Retrieves the details of a maintenance window task.", shape: { WindowId: ID, WindowTaskId: ID } },
  GetOpsItem: { summary: "Gets an OpsItem by ID.", shape: { OpsItemId: ID, OpsItemArn: z.string().optional() } },
  GetOpsMetadata: { summary: "Views operational metadata for an application.", shape: { OpsMetadataArn: NON_EMPTY, MaxResults: LIMIT, NextToken: TOKEN } },
  GetOpsSummary: { summary: "Views a summary of operations metadata.", shape: { SyncName: NAME.optional(), Filters: FILTERS, Aggregators: z.array(FREE).optional(), ResultAttributes: z.array(z.object({ TypeName: z.string() })).optional(), ...PAGED } },
  GetParameter: { summary: "Gets information about a single parameter.", shape: { Name: NAME, WithDecryption: z.boolean().optional() } },
  GetParameterHistory: { summary: "Retrieves the history of changes to a parameter.", shape: { Name: NAME, WithDecryption: z.boolean().optional(), ...PAGED } },
  GetParameters: { summary: "Gets information about one or more parameters.", shape: { Names: z.array(z.string().min(1)).min(1), WithDecryption: z.boolean().optional() } },
  GetParametersByPath: { summary: "Retrieves parameters in a specific hierarchy.", shape: { Path: z.string().min(1), Recursive: z.boolean().optional(), ParameterFilters: z.array(z.object({ Key: z.string().min(1) }).passthrough()).optional(), WithDecryption: z.boolean().optional(), ...PAGED } },
  GetPatchBaseline: { summary: "Retrieves information about a patch baseline.", shape: { BaselineId: ID } },
  GetPatchBaselineForPatchGroup: { summary: "Retrieves the patch baseline for a patch group.", shape: { PatchGroup: NAME } },
  GetResourcePolicies: { summary: "Returns an array of resource policy objects.", shape: { ResourceArn: NON_EMPTY, MaxResults: LIMIT, NextToken: TOKEN } },
  GetServiceSetting: { summary: "Queries a service setting for the account.", shape: { SettingId: NON_EMPTY } },
  LabelParameterVersion: { summary: "Attaches a label to a parameter version.", shape: { Name: NAME, ParameterVersion: z.number().int().optional(), Labels: z.array(z.string().min(1)).min(1) } },
  ListAssociationVersions: { summary: "Retrieves all versions of an association.", shape: { AssociationId: ID, ...PAGED } },
  ListAssociations: { summary: "Returns all State Manager associations.", shape: { AssociationFilterList: z.array(z.object({ key: z.string(), value: z.string() })).optional(), ...PAGED } },
  ListCommandInvocations: { summary: "Lists command invocations and their status.", shape: { CommandId: ID.optional(), InstanceId: z.string().optional(), Details: z.boolean().optional(), Filters: z.array(z.object({ key: z.string(), value: z.string() })).optional(), ...PAGED } },
  ListCommands: { summary: "Lists the commands requested in the account.", shape: { CommandId: ID.optional(), InstanceId: z.string().optional(), Filters: z.array(z.object({ key: z.string(), value: z.string() })).optional(), ...PAGED } },
  ListComplianceItems: { summary: "Lists compliance statuses for a resource.", shape: { Filters: FILTERS, ResourceIds: z.array(z.string()).optional(), ResourceTypes: z.array(z.string()).optional(), ...PAGED } },
  ListComplianceSummaries: { summary: "Summarizes compliant and non-compliant resources.", shape: { Filters: FILTERS, ...PAGED } },
  ListDocumentMetadataHistory: { summary: "Returns approval review metadata for a document version.", shape: { Name: NAME, DocumentVersion: z.string().optional(), Metadata: z.string().min(1), MaxResults: LIMIT, NextToken: TOKEN } },
  ListDocumentVersions: { summary: "Lists all versions of a document.", shape: { Name: NAME, ...PAGED } },
  ListDocuments: { summary: "Returns all SSM documents in the account and Region.", shape: { Filters: z.array(z.object({ key: z.string(), value: z.string() })).optional(), DocumentFilterList: z.array(z.object({ key: z.string(), value: z.string() })).optional(), ...PAGED } },
  ListInventoryEntries: { summary: "Lists inventory entries of a type for a managed node.", shape: { InstanceId: ID, TypeName: z.string().min(1), Filters: FILTERS, MaxResults: LIMIT, NextToken: TOKEN } },
  ListOpsItemEvents: { summary: "Lists OpsItem events in the account and Region.", shape: { Filters: FILTERS, ...PAGED } },
  ListOpsItemRelatedItems: { summary: "Lists related-item resources for an OpsItem.", shape: { OpsItemId: ID.optional(), Filters: FILTERS, ...PAGED } },
  ListOpsMetadata: { summary: "Lists OpsMetadata objects or blobs.", shape: { Filters: z.array(z.object({ Key: z.string(), Values: z.array(z.string()) })).optional(), ...PAGED } },
  ListResourceComplianceSummaries: { summary: "Returns a resource-level compliance summary count.", shape: { Filters: FILTERS, ...PAGED } },
  ListResourceDataSync: { summary: "Lists resource data sync configurations.", shape: { SyncType: z.string().optional(), ...PAGED } },
  ListTagsForResource: { summary: "Returns the tags assigned to a resource.", shape: { ResourceType: z.string().min(1), ResourceId: z.string().min(1) } },
  ModifyDocumentPermission: { summary: "Shares an SSM document publicly or privately.", shape: { Name: NAME, PermissionType: z.string().min(1), AccountIdsToAdd: z.array(z.string()).optional(), AccountIdsToRemove: z.array(z.string()).optional(), SharedDocumentVersion: z.string().optional() } },
  PutComplianceItems: { summary: "Registers compliance details on a resource.", shape: { ResourceId: z.string().min(1), ResourceType: z.string().min(1), ComplianceType: z.string().min(1), ExecutionSummary: FREE, Items: z.array(FREE).min(1), ItemContentHash: z.string().optional(), UploadType: z.string().optional() } },
  PutInventory: { summary: "Bulk updates custom inventory items on managed nodes.", shape: { InstanceId: ID, Items: z.array(FREE).min(1) } },
  PutParameter: { summary: "Adds a parameter to Parameter Store.", shape: { Name: NAME, Description: z.string().optional(), Value: z.string(), Type: z.string().optional(), KeyId: z.string().optional(), Overwrite: z.boolean().optional(), AllowedPattern: z.string().optional(), Tags: TAGS.optional(), Tier: z.string().optional(), Policies: z.string().optional(), DataType: z.string().optional() } },
  PutResourcePolicy: { summary: "Creates or updates a resource policy.", shape: { ResourceArn: NON_EMPTY, Policy: z.string().min(1), PolicyId: z.string().optional(), PolicyHash: z.string().optional() } },
  RegisterDefaultPatchBaseline: { summary: "Defines the default patch baseline.", shape: { BaselineId: ID } },
  RegisterPatchBaselineForPatchGroup: { summary: "Registers a patch baseline for a patch group.", shape: { BaselineId: ID, PatchGroup: NAME } },
  RegisterTargetWithMaintenanceWindow: { summary: "Registers a target with a maintenance window.", shape: { WindowId: ID, ResourceType: z.string().min(1), Targets: z.array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() })).min(1), OwnerInformation: z.string().optional(), Name: z.string().optional(), Description: z.string().optional(), ClientToken: z.string().optional() } },
  RegisterTaskWithMaintenanceWindow: { summary: "Adds a new task to a maintenance window.", shape: { WindowId: ID, Targets: TARGETS, TaskArn: z.string().min(1), ServiceRoleArn: z.string().optional(), TaskType: z.string().min(1), TaskInvocationParameters: FREE.optional(), Priority: z.number().int().optional(), MaxConcurrency: z.string().optional(), MaxErrors: z.string().optional(), LoggingInfo: FREE.optional(), Name: z.string().optional(), Description: z.string().optional(), ClientToken: z.string().optional(), CutoffBehavior: z.string().optional(), AlarmConfiguration: FREE.optional() } },
  RemoveTagsFromResource: { summary: "Removes tag keys from a resource.", shape: { ResourceType: z.string().min(1), ResourceId: z.string().min(1), TagKeys: z.array(z.string().min(1)).min(1) } },
  ResetServiceSetting: { summary: "Resets a service setting to its default value.", shape: { SettingId: NON_EMPTY } },
  ResumeSession: { summary: "Reconnects a disconnected session to a managed node.", shape: { SessionId: ID } },
  SendAutomationSignal: { summary: "Sends a signal to an Automation execution.", shape: { AutomationExecutionId: ID, SignalType: z.string().min(1), Payload: z.record(z.array(z.string())).optional() } },
  SendCommand: { summary: "Runs commands on one or more managed nodes.", shape: { DocumentName: NAME, InstanceIds: z.array(z.string().min(1)).optional(), Targets: TARGETS, DocumentVersion: z.string().optional(), Parameters: PARAMS, TimeoutSeconds: z.number().int().optional(), Comment: z.string().optional(), OutputS3BucketName: z.string().optional(), OutputS3KeyPrefix: z.string().optional(), OutputS3Region: z.string().optional(), MaxConcurrency: z.string().optional(), MaxErrors: z.string().optional(), ServiceRoleArn: z.string().optional(), NotificationConfig: FREE.optional(), CloudWatchOutputConfig: FREE.optional(), AlarmConfiguration: FREE.optional() } },
  StartAssociationsOnce: { summary: "Runs associations immediately and only once.", shape: { AssociationIds: z.array(z.string().min(1)).min(1) } },
  StartAutomationExecution: { summary: "Initiates execution of an Automation runbook.", shape: { DocumentName: NAME, DocumentVersion: z.string().optional(), Parameters: PARAMS, ClientToken: z.string().optional(), Mode: z.string().optional(), TargetParameterName: z.string().optional(), Targets: TARGETS, TargetMaps: z.array(z.record(z.array(z.string()))).optional(), MaxConcurrency: z.string().optional(), MaxErrors: z.string().optional(), TargetLocations: z.array(FREE).optional(), Tags: TAGS.optional() } },
  StartChangeRequestExecution: { summary: "Creates a change request for Change Manager.", shape: { ScheduledTime: z.number().optional(), DocumentName: NAME, DocumentVersion: z.string().optional(), Parameters: PARAMS, ChangeRequestName: z.string().optional(), ClientToken: z.string().optional(), Runbooks: z.array(z.object({ DocumentName: z.string(), DocumentVersion: z.string().optional() })).min(1), Tags: TAGS.optional(), ScheduledEndTime: z.number().optional(), ChangeDetails: z.string().optional(), AutoApprove: z.boolean().optional() } },
  StartSession: { summary: "Initiates a Session Manager session to a target.", shape: { Target: ID, DocumentName: z.string().optional(), Reason: z.string().optional(), Parameters: PARAMS } },
  StopAutomationExecution: { summary: "Stops a running Automation execution.", shape: { AutomationExecutionId: ID, Type: z.string().optional() } },
  TerminateSession: { summary: "Permanently ends a session.", shape: { SessionId: ID } },
  UnlabelParameterVersion: { summary: "Removes labels from a parameter version.", shape: { Name: NAME, ParameterVersion: z.number().int(), Labels: z.array(z.string().min(1)).min(1) } },
  UpdateAssociation: { summary: "Updates an association.", shape: { AssociationId: ID, Parameters: PARAMS, DocumentVersion: z.string().optional(), ScheduleExpression: z.string().optional(), OutputLocation: FREE.optional(), Name: z.string().optional(), Targets: TARGETS, AssociationName: z.string().optional(), MaxErrors: z.string().optional(), MaxConcurrency: z.string().optional(), ComplianceSeverity: z.string().optional(), ApplyOnlyAtCronInterval: z.boolean().optional() } },
  UpdateAssociationStatus: { summary: "Updates the status of a document association.", shape: { Name: NAME, InstanceId: ID, AssociationStatus: FREE } },
  UpdateDocument: { summary: "Updates one or more values for an SSM document.", shape: { Content: z.string().min(1), Name: NAME, DisplayName: z.string().optional(), VersionName: z.string().optional(), DocumentVersion: z.string().optional(), DocumentFormat: z.string().optional(), TargetType: z.string().optional() } },
  UpdateDocumentDefaultVersion: { summary: "Sets the default version of a document.", shape: { Name: NAME, DocumentVersion: z.string().min(1) } },
  UpdateDocumentMetadata: { summary: "Updates approval review metadata for a document version.", shape: { Name: NAME, DocumentVersion: z.string().optional(), DocumentReviews: FREE } },
  UpdateMaintenanceWindow: { summary: "Updates an existing maintenance window.", shape: { WindowId: ID, Name: z.string().optional(), Description: z.string().optional(), StartDate: z.string().optional(), EndDate: z.string().optional(), Schedule: z.string().optional(), ScheduleTimezone: z.string().optional(), ScheduleOffset: z.number().int().optional(), Duration: z.number().int().min(1).optional(), Cutoff: z.number().int().min(0).optional(), AllowUnassociatedTargets: z.boolean().optional(), Enabled: z.boolean().optional(), Replace: z.boolean().optional() } },
  UpdateMaintenanceWindowTarget: { summary: "Modifies a maintenance window target.", shape: { WindowId: ID, WindowTargetId: ID, Targets: TARGETS, OwnerInformation: z.string().optional(), Name: z.string().optional(), Description: z.string().optional(), Replace: z.boolean().optional() } },
  UpdateMaintenanceWindowTask: { summary: "Modifies a maintenance window task.", shape: { WindowId: ID, WindowTaskId: ID, Targets: TARGETS, TaskArn: z.string().optional(), ServiceRoleArn: z.string().optional(), TaskInvocationParameters: FREE.optional(), Priority: z.number().int().optional(), MaxConcurrency: z.string().optional(), MaxErrors: z.string().optional(), LoggingInfo: FREE.optional(), Name: z.string().optional(), Description: z.string().optional(), Replace: z.boolean().optional(), CutoffBehavior: z.string().optional(), AlarmConfiguration: FREE.optional() } },
  UpdateManagedInstanceRole: { summary: "Changes the IAM role assigned to a hybrid managed node.", shape: { InstanceId: ID, IamRole: z.string().min(1) } },
  UpdateOpsItem: { summary: "Edits or changes an OpsItem.", shape: { Description: z.string().optional(), OperationalData: z.record(z.object({ Value: z.string(), Type: z.string().optional() })).optional(), OperationalDataToDelete: z.array(z.string()).optional(), Notifications: z.array(z.object({ Arn: z.string().optional() })).optional(), Priority: z.number().int().optional(), RelatedOpsItems: z.array(z.object({ OpsItemId: z.string().min(1) })).optional(), Status: z.string().optional(), OpsItemId: ID, Title: z.string().optional(), Category: z.string().optional(), Severity: z.string().optional(), ActualStartTime: z.number().optional(), ActualEndTime: z.number().optional(), PlannedStartTime: z.number().optional(), PlannedEndTime: z.number().optional(), OpsItemArn: z.string().optional() } },
  UpdateOpsMetadata: { summary: "Edits OpsMetadata in Application Manager.", shape: { OpsMetadataArn: NON_EMPTY, MetadataToUpdate: z.record(z.object({ Value: z.string().optional() })).optional(), MetadataToDelete: z.array(z.string()).optional() } },
  UpdatePatchBaseline: { summary: "Modifies an existing patch baseline.", shape: { BaselineId: ID, Name: z.string().optional(), GlobalFilters: FREE.optional(), ApprovalRules: FREE.optional(), ApprovedPatches: z.array(z.string()).optional(), ApprovedPatchesComplianceLevel: z.string().optional(), ApprovedPatchesEnableNonSecurity: z.boolean().optional(), RejectedPatches: z.array(z.string()).optional(), RejectedPatchesAction: z.string().optional(), Description: z.string().optional(), Sources: z.array(z.object({ Name: z.string(), Products: z.array(z.string()), Configuration: z.string() })).optional(), Replace: z.boolean().optional() } },
  UpdateResourceDataSync: { summary: "Updates a resource data sync configuration.", shape: { SyncName: NAME, SyncType: z.string().min(1), SyncSource: FREE } },
  UpdateServiceSetting: { summary: "Updates a service setting for the account.", shape: { SettingId: NON_EMPTY, SettingValue: z.string() } },
};

/** Converts a tool name into the SSM operation id it maps to. */
export function operationForToolName(name: string): SsmOperation | undefined {
  return OPERATION_IDS.find((op) => op === name);
}

let sharedClient: SsmClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SsmClient {
  if (sharedClient === null) {
    sharedClient = new SsmClient();
  }
  return sharedClient;
}

function buildTool(operationId: SsmOperation): McpTool {
  const meta = OPERATION_META[operationId];
  const schema = z.object(meta.shape).strict();
  return {
    name: operationId,
    description: `${meta.summary} Calls POST ${targetPath(operationId)}.`,
    method: "POST",
    path: targetPath(operationId),
    inputSchema: schema,
    handler: (input: unknown, client?: SsmClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.invoke(operationId, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = OPERATION_IDS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(name: string, input: JsonObject, client?: SsmClient): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
