/**
 * Semantic MCP server for Amazon Simple Systems Manager (SSM), 2014-11-06.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { SsmClient, OPERATION_IDS, targetPath, type JsonObject, type SsmOperation } from "./client";

const NON_EMPTY = z.string().min(1).max(1024);
const NAME = NON_EMPTY.describe("Name of the SSM resource, for example a document or parameter name.");
const ID = NON_EMPTY.describe("Identifier of the SSM resource.");
const REGION = NON_EMPTY.describe("Amazon Web Services Region, for example us-east-1.");
const LIMIT = z.number().int().positive().optional().describe("Maximum number of items to return.");
const TOKEN = z
  .string()
  .optional()
  .describe("Pagination token from a previous truncated response.");
const TAG = z
  .object({ Key: z.string().min(1).max(128), Value: z.string().max(256).optional() })
  .describe("A tag key/value pair.");
const TAGS = z.array(TAG).max(50).describe("One or more tags.");
const FILTERS = z
  .array(z.object({ Key: z.string().min(1).optional(), Values: z.array(z.string()).optional() }).strict())
  .optional()
  .describe("Filters limiting the returned items.");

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

const PAGED: z.ZodRawShape = { MaxResults: LIMIT, NextToken: TOKEN };

const OPERATION_META: Record<SsmOperation, ToolMeta> = {
  AddTagsToResource: {
    summary: "Adds or overwrites one or more tags for an SSM resource.",
    shape: {
      ResourceType: z.string().min(1).describe("Type of the resource being tagged."),
      ResourceId: z.string().min(1).describe("ID of the resource to tag."),
      Tags: TAGS,
    },
  },
  AssociateOpsItemRelatedItem: {
    summary: "Associates a related item with an OpsCenter OpsItem.",
    shape: {
      OpsItemId: ID.describe("ID of the OpsItem."),
      AssociationType: z.string().min(1).describe("Association type, for example RelatesTo."),
      ResourceType: z.string().min(1).describe("Type of the related resource."),
      ResourceUri: z.string().min(1).describe("ARN of the related resource."),
    },
  },
  CancelCommand: {
    summary: "Attempts to cancel a command by ID.",
    shape: {
      CommandId: ID.describe("ID of the command to cancel."),
      InstanceIds: z.array(z.string().min(1)).optional().describe("Nodes on which to cancel."),
    },
  },
  CancelMaintenanceWindowExecution: {
    summary: "Stops a maintenance window execution already in progress.",
    shape: { WindowExecutionId: ID.describe("ID of the maintenance window execution.") },
  },
  CreateActivation: {
    summary: "Generates an activation code and ID for hybrid node registration.",
    shape: {
      Description: z.string().optional().describe("Description of the resource to register."),
      DefaultInstanceName: z.string().optional().describe("Name of the registered managed node."),
      IamRole: z.string().min(1).describe("IAM role assigned to the managed node."),
      RegistrationLimit: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Maximum number of managed nodes to register."),
      ExpirationDate: z
        .string()
        .optional()
        .describe("Timestamp by which the activation request expires."),
      Tags: TAGS.optional(),
      RegistrationMetadata: z
        .array(z.object({ Key: z.string(), Value: z.string() }))
        .optional()
        .describe("Reserved for internal use."),
    },
  },
  CreateAssociation: {
    summary: "Creates a State Manager association for a document.",
    shape: {
      Name: NAME.describe("Name of the SSM document or Automation runbook."),
      DocumentVersion: z.string().optional().describe("Version of the document."),
      InstanceId: z.string().optional().describe("Managed node ID (deprecated)."),
      Parameters: z
        .record(z.array(z.string()))
        .optional()
        .describe("Runtime configuration parameters."),
      Targets: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional()
        .describe("Targets for the association."),
      ScheduleExpression: z.string().optional().describe("Cron or rate expression."),
      AssociationName: z.string().optional().describe("Descriptive association name."),
      MaxErrors: z.string().optional().describe("Error threshold."),
      MaxConcurrency: z.string().optional().describe("Concurrency threshold."),
      ComplianceSeverity: z.string().optional().describe("Severity level for compliance."),
      ApplyOnlyAtCronInterval: z
        .boolean()
        .optional()
        .describe("Do not run immediately after creation."),
      Tags: TAGS.optional(),
    },
  },
  CreateAssociationBatch: {
    summary: "Associates a document with several targets in one request.",
    shape: {
      Entries: z
        .array(z.object({ Name: NAME }).passthrough())
        .min(1)
        .describe("One or more association entries."),
    },
  },
  CreateDocument: {
    summary: "Creates a Systems Manager document.",
    shape: {
      Content: z.string().min(1).describe("JSON or YAML document content."),
      Name: NAME.describe("Name for the SSM document."),
      DisplayName: z.string().optional().describe("Friendly name for the document."),
      VersionName: z.string().optional().describe("Version of the artifact."),
      DocumentType: z.string().optional().describe("Type of document to create."),
      DocumentFormat: z.string().optional().describe("JSON, YAML or TEXT."),
      TargetType: z.string().optional().describe("Target resource type."),
      Requires: z
        .array(z.object({ Name: z.string(), Version: z.string().optional() }))
        .optional()
        .describe("Documents required by this document."),
      Attachments: z
        .array(z.object({ Key: z.string().optional() }))
        .optional()
        .describe("Attachments to a document version."),
      Tags: TAGS.optional(),
    },
  },
  CreateMaintenanceWindow: {
    summary: "Creates a maintenance window.",
    shape: {
      Name: NAME.describe("Name of the maintenance window."),
      Description: z.string().optional().describe("Description of the maintenance window."),
      StartDate: z.string().optional().describe("ISO-8601 start date."),
      EndDate: z.string().optional().describe("ISO-8601 end date."),
      Schedule: z.string().min(1).describe("Cron or rate expression."),
      ScheduleTimezone: z.string().optional().describe("IANA time zone of the schedule."),
      ScheduleOffset: z.number().int().optional().describe("Days to wait after the schedule."),
      Duration: z.number().int().min(1).describe("Duration of the window in hours."),
      Cutoff: z.number().int().min(0).describe("Hours before the end to stop scheduling."),
      AllowUnassociatedTargets: z
        .boolean()
        .describe("Allow tasks on unregistered managed nodes."),
      ClientToken: z.string().optional().describe("Idempotency token."),
      Tags: TAGS.optional(),
    },
  },
  CreateOpsItem: {
    summary: "Creates an OpsItem in OpsCenter.",
    shape: {
      Description: z.string().min(1).describe("Information about the OpsItem."),
      OpsItemType: z.string().optional().describe("Type of the OpsItem."),
      OperationalData: z
        .record(z.object({ Value: z.string(), Type: z.string().optional() }))
        .optional()
        .describe("Custom operational data key-value pairs."),
      Notifications: z
        .array(z.object({ Arn: z.string().optional() }))
        .optional()
        .describe("SNS topic ARNs notified on changes."),
      Priority: z.number().int().optional().describe("Importance of the OpsItem."),
      RelatedOpsItems: z
        .array(z.object({ OpsItemId: z.string().min(1) }))
        .optional()
        .describe("Related OpsItems."),
      Source: z.string().min(1).describe("Origin of the OpsItem."),
      Title: z.string().min(1).describe("Short heading describing the OpsItem."),
      Tags: TAGS.optional(),
      Category: z.string().optional().describe("Category assigned to the OpsItem."),
      Severity: z.string().optional().describe("Severity assigned to the OpsItem."),
      ActualStartTime: z.number().optional().describe("Runbook workflow start time."),
      ActualEndTime: z.number().optional().describe("Runbook workflow end time."),
      PlannedStartTime: z.number().optional().describe("Planned workflow start time."),
      PlannedEndTime: z.number().optional().describe("Planned workflow end time."),
      AccountId: z.string().optional().describe("Target account for the OpsItem."),
    },
  },
  CreateOpsMetadata: {
    summary: "Creates an OpsMetadata object for an application.",
    shape: {
      ResourceId: ID.describe("Resource ID of the Application Manager application."),
      Metadata: z.record(z.object({ Value: z.string().optional() })).optional().describe("Metadata map."),
      Tags: TAGS.optional(),
    },
  },
  CreatePatchBaseline: {
    summary: "Creates a patch baseline.",
    shape: {
      OperatingSystem: z.string().optional().describe("Operating system of the baseline."),
      Name: NAME.describe("Name of the patch baseline."),
      GlobalFilters: z.object({}).passthrough().optional().describe("Global patch filters."),
      ApprovalRules: z.object({}).passthrough().optional().describe("Patch approval rules."),
      ApprovedPatches: z.array(z.string()).optional().describe("Explicitly approved patches."),
      ApprovedPatchesComplianceLevel: z
        .string()
        .optional()
        .describe("Compliance level for approved patches."),
      ApprovedPatchesEnableNonSecurity: z
        .boolean()
        .optional()
        .describe("Include non-security approved patches."),
      RejectedPatches: z.array(z.string()).optional().describe("Explicitly rejected patches."),
      RejectedPatchesAction: z.string().optional().describe("Action on rejected patches."),
      Description: z.string().optional().describe("Description of the baseline."),
      Sources: z
        .array(z.object({ Name: z.string(), Products: z.array(z.string()), Configuration: z.string() }))
        .optional()
        .describe("Patch sources for Linux nodes."),
      ClientToken: z.string().optional().describe("Idempotency token."),
      Tags: TAGS.optional(),
    },
  },
  CreateResourceDataSync: {
    summary: "Creates a resource data sync configuration.",
    shape: {
      SyncName: NAME.describe("Name for the configuration."),
      S3Destination: z.object({}).passthrough().optional().describe("S3 destination details."),
      SyncType: z.string().optional().describe("SyncToDestination or SyncFromSource."),
      SyncSource: z.object({}).passthrough().optional().describe("Data sources to synchronize."),
    },
  },
  DeleteActivation: {
    summary: "Deletes an activation by ID.",
    shape: { ActivationId: ID.describe("ID of the activation to delete.") },
  },
  DeleteAssociation: {
    summary: "Disassociates a document from a managed node.",
    shape: {
      Name: NAME.optional(),
      InstanceId: z.string().optional(),
      AssociationId: ID.optional(),
    },
  },
  DeleteDocument: {
    summary: "Deletes an SSM document and its associations.",
    shape: {
      Name: NAME,
      DocumentVersion: z.string().optional().describe("Version to delete."),
      VersionName: z.string().optional().describe("Version name to delete."),
      Force: z.boolean().optional().describe("Force deletion of protected document types."),
    },
  },
  DeleteInventory: {
    summary: "Deletes a custom inventory type or its data.",
    shape: {
      TypeName: z.string().min(1).describe("Custom inventory type name."),
      SchemaDeleteOption: z.string().optional().describe("DisableSchema or DeleteSchema."),
      DryRun: z.boolean().optional().describe("Preview what would be deleted."),
      ClientToken: z.string().optional().describe("Idempotency token."),
    },
  },
  DeleteMaintenanceWindow: {
    summary: "Deletes a maintenance window.",
    shape: { WindowId: ID.describe("ID of the maintenance window.") },
  },
  DeleteOpsMetadata: {
    summary: "Deletes OpsMetadata for an application.",
    shape: { OpsMetadataArn: NON_EMPTY.describe("ARN of the OpsMetadata object.") },
  },
  DeleteParameter: {
    summary: "Deletes a parameter from Parameter Store.",
    shape: { Name: NAME.describe("Name of the parameter.") },
  },
  DeleteParameters: {
    summary: "Deletes a list of parameters.",
    shape: { Names: z.array(z.string().min(1)).min(1).describe("Names of the parameters.") },
  },
  DeletePatchBaseline: {
    summary: "Deletes a patch baseline.",
    shape: { BaselineId: ID.describe("ID of the patch baseline.") },
  },
  DeleteResourceDataSync: {
    summary: "Deletes a resource data sync configuration.",
    shape: {
      SyncName: NAME.describe("Name of the configuration."),
      SyncType: z.string().optional().describe("Type of sync to delete."),
    },
  },
  DeleteResourcePolicy: {
    summary: "Deletes a Systems Manager resource policy.",
    shape: {
      ResourceArn: NON_EMPTY.describe("ARN of the resource."),
      PolicyId: NON_EMPTY.describe("Policy ID."),
      PolicyHash: NON_EMPTY.describe("Hash of the current policy version."),
    },
  },
  DeregisterManagedInstance: {
    summary: "Removes a server or VM from the registered node list.",
    shape: { InstanceId: ID.describe("ID of the managed node.") },
  },
  DeregisterPatchBaselineForPatchGroup: {
    summary: "Removes a patch group from a patch baseline.",
    shape: {
      BaselineId: ID.describe("ID of the patch baseline."),
      PatchGroup: NAME.describe("Name of the patch group."),
    },
  },
  DeregisterTargetFromMaintenanceWindow: {
    summary: "Removes a target from a maintenance window.",
    shape: {
      WindowId: ID.describe("ID of the maintenance window."),
      WindowTargetId: ID.describe("ID of the target definition."),
      Safe: z.boolean().optional().describe("Fail if a task references the target."),
    },
  },
  DeregisterTaskFromMaintenanceWindow: {
    summary: "Removes a task from a maintenance window.",
    shape: {
      WindowId: ID.describe("ID of the maintenance window."),
      WindowTaskId: ID.describe("ID of the task."),
    },
  },
  DescribeActivations: {
    summary: "Describes activations in the account.",
    shape: {
      Filters: z
        .array(z.object({ FilterKey: z.string().optional(), FilterValues: z.array(z.string()).optional() }))
        .optional()
        .describe("Filters for the activation list."),
      ...PAGED,
    },
  },
  DescribeAssociation: {
    summary: "Describes an association for a target or managed node.",
    shape: {
      Name: NAME.optional(),
      InstanceId: z.string().optional(),
      AssociationId: ID.optional(),
      AssociationVersion: z.string().optional(),
    },
  },
  DescribeAssociationExecutionTargets: {
    summary: "Views information about an association execution.",
    shape: {
      AssociationId: ID,
      ExecutionId: ID,
      Filters: FILTERS,
      ...PAGED,
    },
  },
  DescribeAssociationExecutions: {
    summary: "Views all executions for an association ID.",
    shape: {
      AssociationId: ID,
      Filters: FILTERS,
      ...PAGED,
    },
  },
  DescribeAutomationExecutions: {
    summary: "Lists active and terminated Automation executions.",
    shape: {
      Filters: z
        .array(z.object({ Key: z.string().min(1), Values: z.array(z.string()) }))
        .optional()
        .describe("Filters limiting the executions returned."),
      ...PAGED,
    },
  },
  DescribeAutomationStepExecutions: {
    summary: "Describes step executions in an Automation workflow.",
    shape: {
      AutomationExecutionId: ID,
      Filters: FILTERS,
      NextToken: TOKEN,
      MaxResults: LIMIT,
      ReverseOrder: z.boolean().optional().describe("List in reverse start-time order."),
    },
  },
  DescribeAvailablePatches: {
    summary: "Lists patches eligible for a patch baseline.",
    shape: {
      Filters: FILTERS,
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  DescribeDocument: {
    summary: "Describes an SSM document.",
    shape: {
      Name: NAME,
      DocumentVersion: z.string().optional(),
      VersionName: z.string().optional(),
    },
  },
  DescribeDocumentPermission: {
    summary: "Describes the sharing permissions of an SSM document.",
    shape: {
      Name: NAME,
      PermissionType: z.string().min(1).describe("Permission type, for example Share."),
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  DescribeEffectiveInstanceAssociations: {
    summary: "Lists associations for a managed node.",
    shape: { InstanceId: ID, MaxResults: LIMIT, NextToken: TOKEN },
  },
  DescribeEffectivePatchesForPatchBaseline: {
    summary: "Retrieves effective patches for a patch baseline.",
    shape: { BaselineId: ID, MaxResults: LIMIT, NextToken: TOKEN },
  },
  DescribeInstanceAssociationsStatus: {
    summary: "Returns association status for a managed node.",
    shape: { InstanceId: ID, MaxResults: LIMIT, NextToken: TOKEN },
  },
  DescribeInstanceInformation: {
    summary: "Describes one or more managed nodes.",
    shape: {
      InstanceInformationFilterList: z
        .array(z.object({ key: z.string(), valueSet: z.array(z.string()) }))
        .optional()
        .describe("Legacy filter list."),
      Filters: z
        .array(z.object({ Key: z.string(), Values: z.array(z.string()) }))
        .optional()
        .describe("Managed node filters."),
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  DescribeInstancePatchStates: {
    summary: "Retrieves high-level patch state for managed nodes.",
    shape: {
      InstanceIds: z.array(z.string().min(1)).min(1).describe("Managed node IDs."),
      NextToken: TOKEN,
      MaxResults: LIMIT,
    },
  },
  DescribeInstancePatchStatesForPatchGroup: {
    summary: "Retrieves high-level patch state for a patch group.",
    shape: {
      PatchGroup: NAME,
      Filters: z
        .array(z.object({ Key: z.string(), Values: z.array(z.string()), Type: z.string() }))
        .optional()
        .describe("Patch state filters."),
      NextToken: TOKEN,
      MaxResults: LIMIT,
    },
  },
  DescribeInstancePatches: {
    summary: "Retrieves patch details for a managed node.",
    shape: { InstanceId: ID, Filters: FILTERS, NextToken: TOKEN, MaxResults: LIMIT },
  },
  DescribeInventoryDeletions: {
    summary: "Describes a delete inventory operation.",
    shape: { DeletionId: ID.optional(), NextToken: TOKEN, MaxResults: LIMIT },
  },
  DescribeMaintenanceWindowExecutionTaskInvocations: {
    summary: "Retrieves task invocations for a maintenance window task.",
    shape: {
      WindowExecutionId: ID,
      TaskId: ID,
      Filters: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional()
        .describe("Filters scoping the invocations."),
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  DescribeMaintenanceWindowExecutionTasks: {
    summary: "Lists tasks run for a maintenance window execution.",
    shape: {
      WindowExecutionId: ID,
      Filters: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional()
        .describe("Filters scoping the tasks."),
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  DescribeMaintenanceWindowExecutions: {
    summary: "Lists executions of a maintenance window.",
    shape: { WindowId: ID.optional(), Filters: FILTERS, ...PAGED },
  },
  DescribeMaintenanceWindowSchedule: {
    summary: "Retrieves upcoming maintenance window executions.",
    shape: {
      WindowId: ID.optional(),
      Targets: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional()
        .describe("Targets to filter the schedule by."),
      ResourceType: z.string().optional().describe("Resource type of the target."),
      ...PAGED,
    },
  },
  DescribeMaintenanceWindowTargets: {
    summary: "Lists targets registered with a maintenance window.",
    shape: {
      WindowId: ID,
      Filters: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional()
        .describe("Filters scoping the targets."),
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  DescribeMaintenanceWindowTasks: {
    summary: "Lists tasks in a maintenance window.",
    shape: {
      WindowId: ID,
      Filters: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional()
        .describe("Filters scoping the tasks."),
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  DescribeMaintenanceWindows: {
    summary: "Retrieves the maintenance windows in an account.",
    shape: { Filters: FILTERS, ...PAGED },
  },
  DescribeMaintenanceWindowsForTarget: {
    summary: "Retrieves maintenance windows associated with a target.",
    shape: {
      Targets: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .min(1)
        .describe("Targets whose maintenance windows are retrieved."),
      ResourceType: z.string().min(1).describe("Resource type of the target."),
      ...PAGED,
    },
  },
  DescribeOpsItems: {
    summary: "Queries a set of OpsItems.",
    shape: {
      OpsItemFilters: z
        .array(z.object({ Key: z.string().min(1), Values: z.array(z.string()), Operator: z.string().optional() }))
        .optional()
        .describe("Filters for the OpsItem query."),
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  DescribeParameters: {
    summary: "Gets information about parameters.",
    shape: {
      Filters: FILTERS,
      ParameterFilters: z
        .array(z.object({ Key: z.string().min(1) }).passthrough())
        .optional()
        .describe("Filters for the parameter metadata."),
      ...PAGED,
    },
  },
  DescribePatchBaselines: {
    summary: "Lists the patch baselines in an account.",
    shape: {
      Filters: FILTERS,
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  DescribePatchGroupState: {
    summary: "Returns aggregated patch compliance for a patch group.",
    shape: { PatchGroup: NAME },
  },
  DescribePatchGroups: {
    summary: "Lists patch groups registered with patch baselines.",
    shape: { Filters: FILTERS, ...PAGED },
  },
  DescribePatchProperties: {
    summary: "Lists properties of available patches for an operating system.",
    shape: {
      OperatingSystem: z.string().min(1).describe("Operating system to query."),
      Property: z.string().min(1).describe("Property to query, for example PRODUCT."),
      PatchSet: z.string().optional().describe("Patch set, for example OS or APPLICATION."),
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  DescribeSessions: {
    summary: "Retrieves a list of Session Manager sessions.",
    shape: {
      State: z.string().min(1).describe("Session state, for example Active or History."),
      MaxResults: LIMIT,
      NextToken: TOKEN,
      Filters: z
        .array(z.object({ key: z.string(), value: z.string() }))
        .optional()
        .describe("Filters for the session list."),
    },
  },
  DisassociateOpsItemRelatedItem: {
    summary: "Deletes the association between an OpsItem and a related item.",
    shape: {
      OpsItemId: ID,
      AssociationId: ID.describe("ID of the association to delete."),
    },
  },
  GetAutomationExecution: {
    summary: "Gets detailed information about an Automation execution.",
    shape: { AutomationExecutionId: ID },
  },
  GetCalendarState: {
    summary: "Gets the state of a change calendar.",
    shape: {
      CalendarNames: z.array(z.string().min(1)).min(1).describe("Calendar names or ARNs."),
      AtTime: z.string().optional().describe("ISO-8601 time to evaluate the calendar at."),
    },
  },
  GetCommandInvocation: {
    summary: "Returns detailed information about a command invocation.",
    shape: {
      CommandId: ID,
      InstanceId: ID,
      PluginName: z.string().optional().describe("Name of the plugin to query."),
    },
  },
  GetConnectionStatus: {
    summary: "Retrieves the Session Manager connection status of a node.",
    shape: { Target: ID.describe("ID of the managed node.") },
  },
  GetDefaultPatchBaseline: {
    summary: "Retrieves the default patch baseline for an operating system.",
    shape: { OperatingSystem: z.string().optional().describe("Operating system to query.") },
  },
  GetDeployablePatchSnapshotForInstance: {
    summary: "Retrieves the current patch baseline snapshot for a node.",
    shape: {
      InstanceId: ID,
      SnapshotId: ID.describe("Snapshot ID from a previous call."),
      BaselineOverride: z.object({}).passthrough().optional().describe("Baseline override."),
    },
  },
  GetDocument: {
    summary: "Gets the contents of an SSM document.",
    shape: { Name: NAME, VersionName: z.string().optional(), DocumentVersion: z.string().optional() },
  },
  GetInventory: {
    summary: "Queries inventory information.",
    shape: {
      Filters: z
        .array(
          z.object({
            Key: z.string().min(1),
            Values: z.array(z.string()),
            Type: z.string().optional(),
          })
        )
        .optional()
        .describe("Filters for the inventory query."),
      Aggregators: z.array(z.object({}).passthrough()).optional().describe("Inventory aggregators."),
      ResultAttributes: z
        .array(z.object({ TypeName: z.string() }))
        .optional()
        .describe("Attributes to include in results."),
      ...PAGED,
    },
  },
  GetInventorySchema: {
    summary: "Lists inventory type names or attributes.",
    shape: {
      TypeName: z.string().optional().describe("Inventory type to describe."),
      Aggregator: z.boolean().optional().describe("Include aggregator types."),
      SubType: z.boolean().optional().describe("Include subtype attributes."),
      ...PAGED,
    },
  },
  GetMaintenanceWindow: {
    summary: "Retrieves a maintenance window.",
    shape: { WindowId: ID },
  },
  GetMaintenanceWindowExecution: {
    summary: "Retrieves details about a maintenance window execution.",
    shape: { WindowExecutionId: ID },
  },
  GetMaintenanceWindowExecutionTask: {
    summary: "Retrieves details about a maintenance window execution task.",
    shape: { WindowExecutionId: ID, TaskId: ID },
  },
  GetMaintenanceWindowExecutionTaskInvocation: {
    summary: "Retrieves a task invocation on a specific target.",
    shape: { WindowExecutionId: ID, TaskId: ID, InvocationId: ID },
  },
  GetMaintenanceWindowTask: {
    summary: "Retrieves the details of a maintenance window task.",
    shape: { WindowId: ID, WindowTaskId: ID },
  },
  GetOpsItem: {
    summary: "Gets an OpsItem by ID.",
    shape: { OpsItemId: ID, OpsItemArn: z.string().optional().describe("ARN of the OpsItem.") },
  },
  GetOpsMetadata: {
    summary: "Views operational metadata for an application.",
    shape: {
      OpsMetadataArn: NON_EMPTY,
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  GetOpsSummary: {
    summary: "Views a summary of operations metadata.",
    shape: {
      SyncName: NAME.optional(),
      Filters: FILTERS,
      Aggregators: z.array(z.object({}).passthrough()).optional().describe("OpsData aggregators."),
      ResultAttributes: z
        .array(z.object({ TypeName: z.string() }))
        .optional()
        .describe("Attributes to include in results."),
      ...PAGED,
    },
  },
  GetParameter: {
    summary: "Gets information about a single parameter.",
    shape: { Name: NAME, WithDecryption: z.boolean().optional().describe("Decrypt the value.") },
  },
  GetParameterHistory: {
    summary: "Retrieves the history of changes to a parameter.",
    shape: {
      Name: NAME,
      WithDecryption: z.boolean().optional().describe("Decrypt values."),
      ...PAGED,
    },
  },
  GetParameters: {
    summary: "Gets information about one or more parameters.",
    shape: {
      Names: z.array(z.string().min(1)).min(1).describe("Names of the parameters."),
      WithDecryption: z.boolean().optional().describe("Decrypt values."),
    },
  },
  GetParametersByPath: {
    summary: "Retrieves parameters in a specific hierarchy.",
    shape: {
      Path: z.string().min(1).describe("Hierarchy path, for example /app/prod."),
      Recursive: z.boolean().optional().describe("Include nested levels."),
      ParameterFilters: z
        .array(z.object({ Key: z.string().min(1) }).passthrough())
        .optional()
        .describe("Filters for the parameter metadata."),
      WithDecryption: z.boolean().optional().describe("Decrypt values."),
      ...PAGED,
    },
  },
  GetPatchBaseline: {
    summary: "Retrieves information about a patch baseline.",
    shape: { BaselineId: ID },
  },
  GetPatchBaselineForPatchGroup: {
    summary: "Retrieves the patch baseline for a patch group.",
    shape: { PatchGroup: NAME },
  },
  GetResourcePolicies: {
    summary: "Returns an array of resource policy objects.",
    shape: {
      ResourceArn: NON_EMPTY,
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  GetServiceSetting: {
    summary: "Queries a service setting for the account.",
    shape: { SettingId: NON_EMPTY.describe("ID of the service setting.") },
  },
  LabelParameterVersion: {
    summary: "Attaches a label to a parameter version.",
    shape: {
      Name: NAME,
      ParameterVersion: z.number().int().optional().describe("Version to label."),
      Labels: z.array(z.string().min(1)).min(1).describe("Labels to attach."),
    },
  },
  ListAssociationVersions: {
    summary: "Retrieves all versions of an association.",
    shape: { AssociationId: ID, ...PAGED },
  },
  ListAssociations: {
    summary: "Returns all State Manager associations.",
    shape: {
      AssociationFilterList: z
        .array(z.object({ key: z.string(), value: z.string() }))
        .optional()
        .describe("Association filters."),
      ...PAGED,
    },
  },
  ListCommandInvocations: {
    summary: "Lists command invocations and their status.",
    shape: {
      CommandId: ID.optional(),
      InstanceId: z.string().optional(),
      Details: z.boolean().optional().describe("Include command plugin details."),
      Filters: z
        .array(z.object({ key: z.string(), value: z.string() }))
        .optional()
        .describe("Filters for the invocation list."),
      ...PAGED,
    },
  },
  ListCommands: {
    summary: "Lists the commands requested in the account.",
    shape: {
      CommandId: ID.optional(),
      InstanceId: z.string().optional(),
      Filters: z
        .array(z.object({ key: z.string(), value: z.string() }))
        .optional()
        .describe("Filters for the command list."),
      ...PAGED,
    },
  },
  ListComplianceItems: {
    summary: "Lists compliance statuses for a resource.",
    shape: {
      Filters: FILTERS,
      ResourceIds: z.array(z.string()).optional().describe("Resource IDs to filter by."),
      ResourceTypes: z.array(z.string()).optional().describe("Resource types to filter by."),
      ...PAGED,
    },
  },
  ListComplianceSummaries: {
    summary: "Summarizes compliant and non-compliant resources.",
    shape: { Filters: FILTERS, ...PAGED },
  },
  ListDocumentMetadataHistory: {
    summary: "Returns approval review metadata for a document version.",
    shape: {
      Name: NAME,
      DocumentVersion: z.string().optional(),
      Metadata: z.string().min(1).describe("Metadata type, for example DocumentReviews."),
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  ListDocumentVersions: {
    summary: "Lists all versions of a document.",
    shape: { Name: NAME, ...PAGED },
  },
  ListDocuments: {
    summary: "Returns all SSM documents in the account and Region.",
    shape: {
      Filters: z
        .array(z.object({ key: z.string(), value: z.string() }))
        .optional()
        .describe("Document filters."),
      DocumentFilterList: z
        .array(z.object({ key: z.string(), value: z.string() }))
        .optional()
        .describe("Legacy document filters."),
      ...PAGED,
    },
  },
  ListInventoryEntries: {
    summary: "Lists inventory entries of a type for a managed node.",
    shape: {
      InstanceId: ID,
      TypeName: z.string().min(1).describe("Inventory type name."),
      Filters: FILTERS,
      MaxResults: LIMIT,
      NextToken: TOKEN,
    },
  },
  ListOpsItemEvents: {
    summary: "Lists OpsItem events in the account and Region.",
    shape: { Filters: FILTERS, ...PAGED },
  },
  ListOpsItemRelatedItems: {
    summary: "Lists related-item resources for an OpsItem.",
    shape: { OpsItemId: ID.optional(), Filters: FILTERS, ...PAGED },
  },
  ListOpsMetadata: {
    summary: "Lists OpsMetadata objects or blobs.",
    shape: {
      Filters: z
        .array(z.object({ Key: z.string(), Values: z.array(z.string()) }))
        .optional()
        .describe("OpsMetadata filters."),
      ...PAGED,
    },
  },
  ListResourceComplianceSummaries: {
    summary: "Returns a resource-level compliance summary count.",
    shape: { Filters: FILTERS, ...PAGED },
  },
  ListResourceDataSync: {
    summary: "Lists resource data sync configurations.",
    shape: {
      SyncType: z.string().optional().describe("Type of sync to list."),
      ...PAGED,
    },
  },
  ListTagsForResource: {
    summary: "Returns the tags assigned to a resource.",
    shape: {
      ResourceType: z.string().min(1).describe("Type of the resource."),
      ResourceId: z.string().min(1).describe("ID of the resource."),
    },
  },
  ModifyDocumentPermission: {
    summary: "Shares an SSM document publicly or privately.",
    shape: {
      Name: NAME,
      PermissionType: z.string().min(1).describe("Permission type, for example Share."),
      AccountIdsToAdd: z.array(z.string()).optional().describe("Accounts to share with."),
      AccountIdsToRemove: z.array(z.string()).optional().describe("Accounts to unshare from."),
      SharedDocumentVersion: z.string().optional().describe("Version shared with accounts."),
    },
  },
  PutComplianceItems: {
    summary: "Registers compliance details on a resource.",
    shape: {
      ResourceId: z.string().min(1).describe("ID of the resource."),
      ResourceType: z.string().min(1).describe("Type of the resource."),
      ComplianceType: z.string().min(1).describe("Compliance type."),
      ExecutionSummary: z.object({}).passthrough().describe("Summary of the execution."),
      Items: z.array(z.object({}).passthrough()).min(1).describe("Compliance items to register."),
      ItemContentHash: z.string().optional().describe("Hash of the compliance item content."),
      UploadType: z.string().optional().describe("Upload type of the items."),
    },
  },
  PutInventory: {
    summary: "Bulk updates custom inventory items on managed nodes.",
    shape: {
      InstanceId: ID,
      Items: z.array(z.object({}).passthrough()).min(1).describe("Inventory items to put."),
    },
  },
  PutParameter: {
    summary: "Adds a parameter to Parameter Store.",
    shape: {
      Name: NAME,
      Description: z.string().optional().describe("Description of the parameter."),
      Value: z.string().describe("Value of the parameter."),
      Type: z.string().optional().describe("String, StringList or SecureString."),
      KeyId: z.string().optional().describe("KMS key used to encrypt a SecureString."),
      Overwrite: z.boolean().optional().describe("Overwrite an existing parameter."),
      AllowedPattern: z.string().optional().describe("Regex the value must match."),
      Tags: TAGS.optional(),
      Tier: z.string().optional().describe("Parameter tier."),
      Policies: z.string().optional().describe("JSON policy attached to the parameter."),
      DataType: z.string().optional().describe("Data type, for example text or aws:ec2:image."),
    },
  },
  PutResourcePolicy: {
    summary: "Creates or updates a resource policy.",
    shape: {
      ResourceArn: NON_EMPTY,
      Policy: z.string().min(1).describe("Policy document in JSON format."),
      PolicyId: z.string().optional().describe("ID of an existing policy."),
      PolicyHash: z.string().optional().describe("Hash of the current policy version."),
    },
  },
  RegisterDefaultPatchBaseline: {
    summary: "Defines the default patch baseline.",
    shape: { BaselineId: ID },
  },
  RegisterPatchBaselineForPatchGroup: {
    summary: "Registers a patch baseline for a patch group.",
    shape: { BaselineId: ID, PatchGroup: NAME },
  },
  RegisterTargetWithMaintenanceWindow: {
    summary: "Registers a target with a maintenance window.",
    shape: {
      WindowId: ID,
      ResourceType: z.string().min(1).describe("Type of the target resource."),
      Targets: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .min(1)
        .describe("Targets to register."),
      OwnerInformation: z.string().optional().describe("Owner information."),
      Name: z.string().optional().describe("Name of the target."),
      Description: z.string().optional().describe("Description of the target."),
      ClientToken: z.string().optional().describe("Idempotency token."),
    },
  },
  RegisterTaskWithMaintenanceWindow: {
    summary: "Adds a new task to a maintenance window.",
    shape: {
      WindowId: ID,
      Targets: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional()
        .describe("Targets for the task."),
      TaskArn: z.string().min(1).describe("ARN of the task to run."),
      ServiceRoleArn: z.string().optional().describe("IAM service role for the task."),
      TaskType: z.string().min(1).describe("Type of task, for example RUN_COMMAND."),
      TaskInvocationParameters: z.object({}).passthrough().optional().describe("Task parameters."),
      Priority: z.number().int().optional().describe("Priority of the task."),
      MaxConcurrency: z.string().optional().describe("Maximum concurrent targets."),
      MaxErrors: z.string().optional().describe("Maximum errors allowed."),
      LoggingInfo: z.object({}).passthrough().optional().describe("S3 logging information."),
      Name: z.string().optional().describe("Name of the task."),
      Description: z.string().optional().describe("Description of the task."),
      ClientToken: z.string().optional().describe("Idempotency token."),
      CutoffBehavior: z.string().optional().describe("CONTINUE_TASK or CANCEL_TASK."),
      AlarmConfiguration: z.object({}).passthrough().optional().describe("Alarm configuration."),
    },
  },
  RemoveTagsFromResource: {
    summary: "Removes tag keys from a resource.",
    shape: {
      ResourceType: z.string().min(1).describe("Type of the resource."),
      ResourceId: z.string().min(1).describe("ID of the resource."),
      TagKeys: z.array(z.string().min(1)).min(1).describe("Tag keys to remove."),
    },
  },
  ResetServiceSetting: {
    summary: "Resets a service setting to its default value.",
    shape: { SettingId: NON_EMPTY },
  },
  ResumeSession: {
    summary: "Reconnects a disconnected session to a managed node.",
    shape: { SessionId: ID.describe("ID of the session to resume.") },
  },
  SendAutomationSignal: {
    summary: "Sends a signal to an Automation execution.",
    shape: {
      AutomationExecutionId: ID,
      SignalType: z.string().min(1).describe("Signal to send, for example Approve."),
      Payload: z.record(z.array(z.string())).optional().describe("Additional signal payload."),
    },
  },
  SendCommand: {
    summary: "Runs commands on one or more managed nodes.",
    shape: {
      DocumentName: NAME.describe("Name of the document to run."),
      InstanceIds: z.array(z.string().min(1)).optional().describe("Managed node IDs."),
      Targets: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional()
        .describe("Targets for the command."),
      DocumentVersion: z.string().optional().describe("Version of the document."),
      Parameters: z
        .record(z.array(z.string()))
        .optional()
        .describe("Parameters for the document."),
      TimeoutSeconds: z.number().int().optional().describe("Timeout in seconds."),
      Comment: z.string().optional().describe("Comment about the command."),
      OutputS3BucketName: z.string().optional().describe("S3 bucket for output."),
      OutputS3KeyPrefix: z.string().optional().describe("S3 key prefix for output."),
      OutputS3Region: z.string().optional().describe("S3 Region for output."),
      MaxConcurrency: z.string().optional().describe("Maximum concurrent nodes."),
      MaxErrors: z.string().optional().describe("Maximum errors allowed."),
      ServiceRoleArn: z.string().optional().describe("IAM service role for notifications."),
      NotificationConfig: z.object({}).passthrough().optional().describe("Notification config."),
      CloudWatchOutputConfig: z
        .object({})
        .passthrough()
        .optional()
        .describe("CloudWatch output config."),
      AlarmConfiguration: z.object({}).passthrough().optional().describe("Alarm configuration."),
    },
  },
  StartAssociationsOnce: {
    summary: "Runs associations immediately and only once.",
    shape: {
      AssociationIds: z.array(z.string().min(1)).min(1).describe("Association IDs to run."),
    },
  },
  StartAutomationExecution: {
    summary: "Initiates execution of an Automation runbook.",
    shape: {
      DocumentName: NAME.describe("Name of the Automation runbook."),
      DocumentVersion: z.string().optional().describe("Version of the runbook."),
      Parameters: z
        .record(z.array(z.string()))
        .optional()
        .describe("Parameters for the runbook."),
      ClientToken: z.string().optional().describe("Idempotency token."),
      Mode: z.string().optional().describe("Execution mode, for example Auto."),
      TargetParameterName: z.string().optional().describe("Parameter used to branch targets."),
      Targets: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional()
        .describe("Targets for the execution."),
      TargetMaps: z
        .array(z.record(z.array(z.string())))
        .optional()
        .describe("Parameter-to-target mappings."),
      MaxConcurrency: z.string().optional().describe("Maximum concurrent targets."),
      MaxErrors: z.string().optional().describe("Maximum errors allowed."),
      TargetLocations: z.array(z.object({}).passthrough()).optional().describe("Target locations."),
      Tags: TAGS.optional(),
    },
  },
  StartChangeRequestExecution: {
    summary: "Creates a change request for Change Manager.",
    shape: {
      ScheduledTime: z.number().optional().describe("Scheduled run time."),
      DocumentName: NAME.describe("Name of the Automation runbook."),
      DocumentVersion: z.string().optional().describe("Version of the runbook."),
      Parameters: z
        .record(z.array(z.string()))
        .optional()
        .describe("Parameters for the runbook."),
      ChangeRequestName: z.string().optional().describe("Name of the change request."),
      ClientToken: z.string().optional().describe("Idempotency token."),
      Runbooks: z
        .array(z.object({ DocumentName: z.string(), DocumentVersion: z.string().optional() }))
        .min(1)
        .describe("Runbooks to run after approval."),
      Tags: TAGS.optional(),
      ScheduledEndTime: z.number().optional().describe("Scheduled end time."),
      ChangeDetails: z.string().optional().describe("Change details."),
      AutoApprove: z.boolean().optional().describe("Automatically approve the change request."),
    },
  },
  StartSession: {
    summary: "Initiates a Session Manager session to a target.",
    shape: {
      Target: ID.describe("ID of the target managed node."),
      DocumentName: z.string().optional().describe("Document used to start the session."),
      Reason: z.string().optional().describe("Reason for starting the session."),
      Parameters: z
        .record(z.array(z.string()))
        .optional()
        .describe("Session parameters."),
    },
  },
  StopAutomationExecution: {
    summary: "Stops a running Automation execution.",
    shape: {
      AutomationExecutionId: ID,
      Type: z.string().optional().describe("Stop type, for example Complete or Cancel."),
    },
  },
  TerminateSession: {
    summary: "Permanently ends a session.",
    shape: { SessionId: ID.describe("ID of the session to terminate.") },
  },
  UnlabelParameterVersion: {
    summary: "Removes labels from a parameter version.",
    shape: {
      Name: NAME,
      ParameterVersion: z.number().int().describe("Version to unlabel."),
      Labels: z.array(z.string().min(1)).min(1).describe("Labels to remove."),
    },
  },
  UpdateAssociation: {
    summary: "Updates an association.",
    shape: {
      AssociationId: ID,
      Parameters: z
        .record(z.array(z.string()))
        .optional()
        .describe("Runtime configuration parameters."),
      DocumentVersion: z.string().optional().describe("Version of the document."),
      ScheduleExpression: z.string().optional().describe("Cron or rate expression."),
      OutputLocation: z.object({}).passthrough().optional().describe("S3 output location."),
      Name: z.string().optional().describe("Name of the document."),
      Targets: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional()
        .describe("Targets for the association."),
      AssociationName: z.string().optional().describe("Descriptive association name."),
      MaxErrors: z.string().optional().describe("Error threshold."),
      MaxConcurrency: z.string().optional().describe("Concurrency threshold."),
      ComplianceSeverity: z.string().optional().describe("Compliance severity."),
      ApplyOnlyAtCronInterval: z.boolean().optional().describe("Only run on the cron interval."),
    },
  },
  UpdateAssociationStatus: {
    summary: "Updates the status of a document association.",
    shape: {
      Name: NAME,
      InstanceId: ID,
      AssociationStatus: z.object({}).passthrough().describe("New association status."),
    },
  },
  UpdateDocument: {
    summary: "Updates one or more values for an SSM document.",
    shape: {
      Content: z.string().min(1).describe("New document content."),
      Name: NAME,
      DisplayName: z.string().optional().describe("Friendly name for the document."),
      VersionName: z.string().optional().describe("Version name of the artifact."),
      DocumentVersion: z.string().optional().describe("Version being updated."),
      DocumentFormat: z.string().optional().describe("JSON, YAML or TEXT."),
      TargetType: z.string().optional().describe("Target resource type."),
    },
  },
  UpdateDocumentDefaultVersion: {
    summary: "Sets the default version of a document.",
    shape: {
      Name: NAME,
      DocumentVersion: z.string().min(1).describe("Version to make the default."),
    },
  },
  UpdateDocumentMetadata: {
    summary: "Updates approval review metadata for a document version.",
    shape: {
      Name: NAME,
      DocumentVersion: z.string().optional(),
      DocumentReviews: z.object({}).passthrough().describe("Review action and comments."),
    },
  },
  UpdateMaintenanceWindow: {
    summary: "Updates an existing maintenance window.",
    shape: {
      WindowId: ID,
      Name: z.string().optional(),
      Description: z.string().optional(),
      StartDate: z.string().optional(),
      EndDate: z.string().optional(),
      Schedule: z.string().optional(),
      ScheduleTimezone: z.string().optional(),
      ScheduleOffset: z.number().int().optional(),
      Duration: z.number().int().min(1).optional(),
      Cutoff: z.number().int().min(0).optional(),
      AllowUnassociatedTargets: z.boolean().optional(),
      Enabled: z.boolean().optional(),
      Replace: z.boolean().optional().describe("Replace all fields rather than merging."),
    },
  },
  UpdateMaintenanceWindowTarget: {
    summary: "Modifies a maintenance window target.",
    shape: {
      WindowId: ID,
      WindowTargetId: ID,
      Targets: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional(),
      OwnerInformation: z.string().optional(),
      Name: z.string().optional(),
      Description: z.string().optional(),
      Replace: z.boolean().optional(),
    },
  },
  UpdateMaintenanceWindowTask: {
    summary: "Modifies a maintenance window task.",
    shape: {
      WindowId: ID,
      WindowTaskId: ID,
      Targets: z
        .array(z.object({ Key: z.string().optional(), Values: z.array(z.string()).optional() }))
        .optional(),
      TaskArn: z.string().optional(),
      ServiceRoleArn: z.string().optional(),
      TaskInvocationParameters: z.object({}).passthrough().optional(),
      Priority: z.number().int().optional(),
      MaxConcurrency: z.string().optional(),
      MaxErrors: z.string().optional(),
      LoggingInfo: z.object({}).passthrough().optional(),
      Name: z.string().optional(),
      Description: z.string().optional(),
      Replace: z.boolean().optional(),
      CutoffBehavior: z.string().optional(),
      AlarmConfiguration: z.object({}).passthrough().optional(),
    },
  },
  UpdateManagedInstanceRole: {
    summary: "Changes the IAM role assigned to a hybrid managed node.",
    shape: {
      InstanceId: ID,
      IamRole: z.string().min(1).describe("New IAM role for the managed node."),
    },
  },
  UpdateOpsItem: {
    summary: "Edits or changes an OpsItem.",
    shape: {
      Description: z.string().optional(),
      OperationalData: z
        .record(z.object({ Value: z.string(), Type: z.string().optional() }))
        .optional(),
      OperationalDataToDelete: z.array(z.string()).optional(),
      Notifications: z.array(z.object({ Arn: z.string().optional() })).optional(),
      Priority: z.number().int().optional(),
      RelatedOpsItems: z.array(z.object({ OpsItemId: z.string().min(1) })).optional(),
      Status: z.string().optional(),
      OpsItemId: ID,
      Title: z.string().optional(),
      Category: z.string().optional(),
      Severity: z.string().optional(),
      ActualStartTime: z.number().optional(),
      ActualEndTime: z.number().optional(),
      PlannedStartTime: z.number().optional(),
      PlannedEndTime: z.number().optional(),
      OpsItemArn: z.string().optional(),
    },
  },
  UpdateOpsMetadata: {
    summary: "Edits OpsMetadata in Application Manager.",
    shape: {
      OpsMetadataArn: NON_EMPTY,
      MetadataToUpdate: z
        .record(z.object({ Value: z.string().optional() }))
        .optional()
        .describe("Metadata keys to update."),
      MetadataToDelete: z.array(z.string()).optional().describe("Metadata keys to delete."),
    },
  },
  UpdatePatchBaseline: {
    summary: "Modifies an existing patch baseline.",
    shape: {
      BaselineId: ID,
      Name: z.string().optional(),
      GlobalFilters: z.object({}).passthrough().optional(),
      ApprovalRules: z.object({}).passthrough().optional(),
      ApprovedPatches: z.array(z.string()).optional(),
      ApprovedPatchesComplianceLevel: z.string().optional(),
      ApprovedPatchesEnableNonSecurity: z.boolean().optional(),
      RejectedPatches: z.array(z.string()).optional(),
      RejectedPatchesAction: z.string().optional(),
      Description: z.string().optional(),
      Sources: z
        .array(z.object({ Name: z.string(), Products: z.array(z.string()), Configuration: z.string() }))
        .optional(),
      Replace: z.boolean().optional(),
    },
  },
  UpdateResourceDataSync: {
    summary: "Updates a resource data sync configuration.",
    shape: {
      SyncName: NAME,
      SyncType: z.string().min(1).describe("Type of the sync."),
      SyncSource: z.object({}).passthrough().describe("New source configuration."),
    },
  },
  UpdateServiceSetting: {
    summary: "Updates a service setting for the account.",
    shape: {
      SettingId: NON_EMPTY,
      SettingValue: z.string().describe("New value of the setting."),
    },
  },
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
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SsmClient
): Promise<unknown> {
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
