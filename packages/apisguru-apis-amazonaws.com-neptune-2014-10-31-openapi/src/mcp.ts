/**
 * Semantic MCP server for the Amazon Neptune API (2014-10-31).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client (`src/client.ts`).
 */
import { z } from "zod";
import {
  NeptuneClient,
  OPERATIONS,
  type OperationName,
  type QueryParams,
} from "./client";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown, client?: NeptuneClient) => Promise<unknown>;
}

/** Wire shape of one AWS Query parameter. */
type ParamKind =
  | "string"
  | "integer"
  | "boolean"
  | "tags"
  | "filters"
  | "parameters"
  | "logs"
  | "scaling"
  | "stringList";

/** `[name, kind, required]` tuple describing one operation parameter. */
type ParamSpec = readonly [name: string, kind: ParamKind, required?: boolean];

const s = (name: string): ParamSpec => [name, "string", true];
const o = (name: string): ParamSpec => [name, "string", false];
const i = (name: string, required = false): ParamSpec => [name, "integer", required];
const b = (name: string): ParamSpec => [name, "boolean", false];
const ints = (name: string): ParamSpec => [name, "integer", false];
const tags: ParamSpec = ["Tags", "tags", false];
const filters: ParamSpec = ["Filters", "filters", false];

/** Query parameters of every operation, exactly as declared in the spec. */
const PARAMS: Record<OperationName, readonly ParamSpec[]> = {
  AddRoleToDBCluster: [s("DBClusterIdentifier"), s("RoleArn"), o("FeatureName")],
  AddSourceIdentifierToSubscription: [s("SubscriptionName"), s("SourceIdentifier")],
  AddTagsToResource: [s("ResourceName"), ["Tags", "tags", true]],
  ApplyPendingMaintenanceAction: [s("ResourceIdentifier"), s("ApplyAction"), s("OptInType")],
  CopyDBClusterParameterGroup: [
    s("SourceDBClusterParameterGroupIdentifier"),
    s("TargetDBClusterParameterGroupIdentifier"),
    s("TargetDBClusterParameterGroupDescription"),
    tags,
  ],
  CopyDBClusterSnapshot: [
    s("SourceDBClusterSnapshotIdentifier"),
    s("TargetDBClusterSnapshotIdentifier"),
    o("KmsKeyId"),
    o("PreSignedUrl"),
    b("CopyTags"),
    tags,
  ],
  CopyDBParameterGroup: [
    s("SourceDBParameterGroupIdentifier"),
    s("TargetDBParameterGroupIdentifier"),
    s("TargetDBParameterGroupDescription"),
    tags,
  ],
  CreateDBCluster: [
    ["AvailabilityZones", "stringList", false],
    i("BackupRetentionPeriod"),
    o("CharacterSetName"),
    b("CopyTagsToSnapshot"),
    o("DatabaseName"),
    s("DBClusterIdentifier"),
    o("DBClusterParameterGroupName"),
    ["VpcSecurityGroupIds", "stringList", false],
    o("DBSubnetGroupName"),
    s("Engine"),
    o("EngineVersion"),
    i("Port"),
    o("MasterUsername"),
    o("MasterUserPassword"),
    o("OptionGroupName"),
    o("PreferredBackupWindow"),
    o("PreferredMaintenanceWindow"),
    o("ReplicationSourceIdentifier"),
    tags,
    b("StorageEncrypted"),
    o("KmsKeyId"),
    o("PreSignedUrl"),
    b("EnableIAMDatabaseAuthentication"),
    ["EnableCloudwatchLogsExports", "stringList", false],
    b("DeletionProtection"),
    ["ServerlessV2ScalingConfiguration", "scaling", false],
    o("GlobalClusterIdentifier"),
  ],
  CreateDBClusterEndpoint: [
    s("DBClusterIdentifier"),
    s("DBClusterEndpointIdentifier"),
    s("EndpointType"),
    ["StaticMembers", "stringList", false],
    ["ExcludedMembers", "stringList", false],
    tags,
  ],
  CreateDBClusterParameterGroup: [
    s("DBClusterParameterGroupName"),
    s("DBParameterGroupFamily"),
    s("Description"),
    tags,
  ],
  CreateDBClusterSnapshot: [
    s("DBClusterSnapshotIdentifier"),
    s("DBClusterIdentifier"),
    tags,
  ],
  CreateDBInstance: [
    o("DBName"),
    s("DBInstanceIdentifier"),
    ints("AllocatedStorage"),
    s("DBInstanceClass"),
    s("Engine"),
    o("MasterUsername"),
    o("MasterUserPassword"),
    ["DBSecurityGroups", "stringList", false],
    ["VpcSecurityGroupIds", "stringList", false],
    o("AvailabilityZone"),
    o("DBSubnetGroupName"),
    o("PreferredMaintenanceWindow"),
    o("DBParameterGroupName"),
    ints("BackupRetentionPeriod"),
    o("PreferredBackupWindow"),
    i("Port"),
    b("MultiAZ"),
    o("EngineVersion"),
    b("AutoMinorVersionUpgrade"),
    o("LicenseModel"),
    ints("Iops"),
    o("OptionGroupName"),
    o("CharacterSetName"),
    b("PubliclyAccessible"),
    tags,
    s("DBClusterIdentifier"),
    o("StorageType"),
    o("TdeCredentialArn"),
    o("TdeCredentialPassword"),
    b("StorageEncrypted"),
    o("KmsKeyId"),
    o("Domain"),
    b("CopyTagsToSnapshot"),
    ints("MonitoringInterval"),
    o("MonitoringRoleArn"),
    o("DomainIAMRoleName"),
    ints("PromotionTier"),
    o("Timezone"),
    b("EnableIAMDatabaseAuthentication"),
    b("EnablePerformanceInsights"),
    o("PerformanceInsightsKMSKeyId"),
    ["EnableCloudwatchLogsExports", "stringList", false],
    b("DeletionProtection"),
  ],
  CreateDBParameterGroup: [
    s("DBParameterGroupName"),
    s("DBParameterGroupFamily"),
    s("Description"),
    tags,
  ],
  CreateDBSubnetGroup: [
    s("DBSubnetGroupName"),
    s("DBSubnetGroupDescription"),
    ["SubnetIds", "stringList", true],
    tags,
  ],
  CreateEventSubscription: [
    s("SubscriptionName"),
    s("SnsTopicArn"),
    o("SourceType"),
    ["EventCategories", "stringList", false],
    ["SourceIds", "stringList", false],
    b("Enabled"),
    tags,
  ],
  CreateGlobalCluster: [
    s("GlobalClusterIdentifier"),
    o("SourceDBClusterIdentifier"),
    o("Engine"),
    o("EngineVersion"),
    b("DeletionProtection"),
    b("StorageEncrypted"),
  ],
  DeleteDBCluster: [
    s("DBClusterIdentifier"),
    b("SkipFinalSnapshot"),
    o("FinalDBSnapshotIdentifier"),
  ],
  DeleteDBClusterEndpoint: [s("DBClusterEndpointIdentifier")],
  DeleteDBClusterParameterGroup: [s("DBClusterParameterGroupName")],
  DeleteDBClusterSnapshot: [s("DBClusterSnapshotIdentifier")],
  DeleteDBInstance: [
    s("DBInstanceIdentifier"),
    b("SkipFinalSnapshot"),
    o("FinalDBSnapshotIdentifier"),
  ],
  DeleteDBParameterGroup: [s("DBParameterGroupName")],
  DeleteDBSubnetGroup: [s("DBSubnetGroupName")],
  DeleteEventSubscription: [s("SubscriptionName")],
  DeleteGlobalCluster: [s("GlobalClusterIdentifier")],
  DescribeDBClusterEndpoints: [
    o("DBClusterIdentifier"),
    o("DBClusterEndpointIdentifier"),
    filters,
    ints("MaxRecords"),
    o("Marker"),
  ],
  DescribeDBClusterParameterGroups: [
    o("DBClusterParameterGroupName"),
    filters,
    ints("MaxRecords"),
    o("Marker"),
  ],
  DescribeDBClusterParameters: [
    s("DBClusterParameterGroupName"),
    o("Source"),
    filters,
    ints("MaxRecords"),
    o("Marker"),
  ],
  DescribeDBClusterSnapshotAttributes: [s("DBClusterSnapshotIdentifier")],
  DescribeDBClusterSnapshots: [
    o("DBClusterIdentifier"),
    o("DBClusterSnapshotIdentifier"),
    o("SnapshotType"),
    filters,
    ints("MaxRecords"),
    o("Marker"),
    b("IncludeShared"),
    b("IncludePublic"),
  ],
  DescribeDBClusters: [o("DBClusterIdentifier"), filters, ints("MaxRecords"), o("Marker")],
  DescribeDBEngineVersions: [
    o("Engine"),
    o("EngineVersion"),
    o("DBParameterGroupFamily"),
    filters,
    ints("MaxRecords"),
    o("Marker"),
    b("DefaultOnly"),
    b("ListSupportedCharacterSets"),
    b("ListSupportedTimezones"),
  ],
  DescribeDBInstances: [o("DBInstanceIdentifier"), filters, ints("MaxRecords"), o("Marker")],
  DescribeDBParameterGroups: [o("DBParameterGroupName"), filters, ints("MaxRecords"), o("Marker")],
  DescribeDBParameters: [
    s("DBParameterGroupName"),
    o("Source"),
    filters,
    ints("MaxRecords"),
    o("Marker"),
  ],
  DescribeDBSubnetGroups: [o("DBSubnetGroupName"), filters, ints("MaxRecords"), o("Marker")],
  DescribeEngineDefaultClusterParameters: [
    s("DBParameterGroupFamily"),
    filters,
    ints("MaxRecords"),
    o("Marker"),
  ],
  DescribeEngineDefaultParameters: [
    s("DBParameterGroupFamily"),
    filters,
    ints("MaxRecords"),
    o("Marker"),
  ],
  DescribeEventCategories: [o("SourceType"), filters],
  DescribeEventSubscriptions: [o("SubscriptionName"), filters, ints("MaxRecords"), o("Marker")],
  DescribeEvents: [
    o("SourceIdentifier"),
    o("SourceType"),
    o("StartTime"),
    o("EndTime"),
    ints("Duration"),
    ["EventCategories", "stringList", false],
    filters,
    ints("MaxRecords"),
    o("Marker"),
  ],
  DescribeGlobalClusters: [o("GlobalClusterIdentifier"), ints("MaxRecords"), o("Marker")],
  DescribeOrderableDBInstanceOptions: [
    s("Engine"),
    o("EngineVersion"),
    o("DBInstanceClass"),
    o("LicenseModel"),
    b("Vpc"),
    filters,
    ints("MaxRecords"),
    o("Marker"),
  ],
  DescribePendingMaintenanceActions: [
    o("ResourceIdentifier"),
    filters,
    o("Marker"),
    ints("MaxRecords"),
  ],
  DescribeValidDBInstanceModifications: [s("DBInstanceIdentifier")],
  FailoverDBCluster: [o("DBClusterIdentifier"), o("TargetDBInstanceIdentifier")],
  FailoverGlobalCluster: [s("GlobalClusterIdentifier"), s("TargetDbClusterIdentifier")],
  ListTagsForResource: [s("ResourceName"), filters],
  ModifyDBCluster: [
    s("DBClusterIdentifier"),
    o("NewDBClusterIdentifier"),
    b("ApplyImmediately"),
    ints("BackupRetentionPeriod"),
    o("DBClusterParameterGroupName"),
    ["VpcSecurityGroupIds", "stringList", false],
    i("Port"),
    o("MasterUserPassword"),
    o("OptionGroupName"),
    o("PreferredBackupWindow"),
    o("PreferredMaintenanceWindow"),
    b("EnableIAMDatabaseAuthentication"),
    ["CloudwatchLogsExportConfiguration", "logs", false],
    o("EngineVersion"),
    b("AllowMajorVersionUpgrade"),
    o("DBInstanceParameterGroupName"),
    b("DeletionProtection"),
    b("CopyTagsToSnapshot"),
    ["ServerlessV2ScalingConfiguration", "scaling", false],
  ],
  ModifyDBClusterEndpoint: [
    s("DBClusterEndpointIdentifier"),
    o("EndpointType"),
    ["StaticMembers", "stringList", false],
    ["ExcludedMembers", "stringList", false],
  ],
  ModifyDBClusterParameterGroup: [
    s("DBClusterParameterGroupName"),
    ["Parameters", "parameters", true],
  ],
  ModifyDBClusterSnapshotAttribute: [
    s("DBClusterSnapshotIdentifier"),
    s("AttributeName"),
    ["ValuesToAdd", "stringList", false],
    ["ValuesToRemove", "stringList", false],
  ],
  ModifyDBInstance: [
    s("DBInstanceIdentifier"),
    ints("AllocatedStorage"),
    o("DBInstanceClass"),
    o("DBSubnetGroupName"),
    ["DBSecurityGroups", "stringList", false],
    ["VpcSecurityGroupIds", "stringList", false],
    b("ApplyImmediately"),
    o("MasterUserPassword"),
    o("DBParameterGroupName"),
    ints("BackupRetentionPeriod"),
    o("PreferredBackupWindow"),
    o("PreferredMaintenanceWindow"),
    b("MultiAZ"),
    o("EngineVersion"),
    b("AllowMajorVersionUpgrade"),
    b("AutoMinorVersionUpgrade"),
    o("LicenseModel"),
    ints("Iops"),
    o("OptionGroupName"),
    o("NewDBInstanceIdentifier"),
    o("StorageType"),
    o("TdeCredentialArn"),
    o("TdeCredentialPassword"),
    o("CACertificateIdentifier"),
    o("Domain"),
    b("CopyTagsToSnapshot"),
    ints("MonitoringInterval"),
    ints("DBPortNumber"),
    b("PubliclyAccessible"),
    o("MonitoringRoleArn"),
    o("DomainIAMRoleName"),
    ints("PromotionTier"),
    b("EnableIAMDatabaseAuthentication"),
    b("EnablePerformanceInsights"),
    o("PerformanceInsightsKMSKeyId"),
    ["CloudwatchLogsExportConfiguration", "logs", false],
    b("DeletionProtection"),
  ],
  ModifyDBParameterGroup: [s("DBParameterGroupName"), ["Parameters", "parameters", true]],
  ModifyDBSubnetGroup: [
    s("DBSubnetGroupName"),
    o("DBSubnetGroupDescription"),
    ["SubnetIds", "stringList", true],
  ],
  ModifyEventSubscription: [
    s("SubscriptionName"),
    o("SnsTopicArn"),
    o("SourceType"),
    ["EventCategories", "stringList", false],
    b("Enabled"),
  ],
  ModifyGlobalCluster: [
    s("GlobalClusterIdentifier"),
    o("NewGlobalClusterIdentifier"),
    b("DeletionProtection"),
    o("EngineVersion"),
    b("AllowMajorVersionUpgrade"),
  ],
  PromoteReadReplicaDBCluster: [s("DBClusterIdentifier")],
  RebootDBInstance: [s("DBInstanceIdentifier"), b("ForceFailover")],
  RemoveFromGlobalCluster: [s("GlobalClusterIdentifier"), s("DbClusterIdentifier")],
  RemoveRoleFromDBCluster: [s("DBClusterIdentifier"), s("RoleArn"), o("FeatureName")],
  RemoveSourceIdentifierFromSubscription: [s("SubscriptionName"), s("SourceIdentifier")],
  RemoveTagsFromResource: [s("ResourceName"), ["TagKeys", "stringList", true]],
  ResetDBClusterParameterGroup: [
    s("DBClusterParameterGroupName"),
    b("ResetAllParameters"),
    ["Parameters", "parameters", false],
  ],
  ResetDBParameterGroup: [
    s("DBParameterGroupName"),
    b("ResetAllParameters"),
    ["Parameters", "parameters", false],
  ],
  RestoreDBClusterFromSnapshot: [
    ["AvailabilityZones", "stringList", false],
    s("DBClusterIdentifier"),
    s("SnapshotIdentifier"),
    s("Engine"),
    o("EngineVersion"),
    i("Port"),
    o("DBSubnetGroupName"),
    o("DatabaseName"),
    o("OptionGroupName"),
    ["VpcSecurityGroupIds", "stringList", false],
    tags,
    o("KmsKeyId"),
    b("EnableIAMDatabaseAuthentication"),
    ["EnableCloudwatchLogsExports", "stringList", false],
    o("DBClusterParameterGroupName"),
    b("DeletionProtection"),
    b("CopyTagsToSnapshot"),
    ["ServerlessV2ScalingConfiguration", "scaling", false],
  ],
  RestoreDBClusterToPointInTime: [
    s("DBClusterIdentifier"),
    o("RestoreType"),
    s("SourceDBClusterIdentifier"),
    o("RestoreToTime"),
    b("UseLatestRestorableTime"),
    i("Port"),
    o("DBSubnetGroupName"),
    o("OptionGroupName"),
    ["VpcSecurityGroupIds", "stringList", false],
    tags,
    o("KmsKeyId"),
    b("EnableIAMDatabaseAuthentication"),
    ["EnableCloudwatchLogsExports", "stringList", false],
    o("DBClusterParameterGroupName"),
    b("DeletionProtection"),
    ["ServerlessV2ScalingConfiguration", "scaling", false],
  ],
  StartDBCluster: [s("DBClusterIdentifier")],
  StopDBCluster: [s("DBClusterIdentifier")],
};

/** Short semantic description of every operation. */
const SUMMARY: Record<OperationName, string> = {
  AddRoleToDBCluster: "associates an IAM role with a Neptune DB cluster",
  AddSourceIdentifierToSubscription:
    "adds a source identifier to an event notification subscription",
  AddTagsToResource: "adds metadata tags to a Neptune resource",
  ApplyPendingMaintenanceAction: "applies a pending maintenance action to a resource",
  CopyDBClusterParameterGroup: "copies an existing cluster parameter group",
  CopyDBClusterSnapshot: "copies a manual cluster snapshot",
  CopyDBParameterGroup: "copies an existing DB parameter group",
  CreateDBCluster: "creates a new Neptune DB cluster",
  CreateDBClusterEndpoint: "creates a custom endpoint for a cluster",
  CreateDBClusterParameterGroup: "creates a cluster parameter group",
  CreateDBClusterSnapshot: "creates a snapshot of a cluster",
  CreateDBInstance: "creates a new cluster instance",
  CreateDBParameterGroup: "creates a DB parameter group",
  CreateDBSubnetGroup: "creates a subnet group spanning availability zones",
  CreateEventSubscription: "creates an event notification subscription",
  CreateGlobalCluster: "creates a global database across regions",
  DeleteDBCluster: "deletes a previously provisioned cluster",
  DeleteDBClusterEndpoint: "deletes a custom cluster endpoint",
  DeleteDBClusterParameterGroup: "deletes an unused cluster parameter group",
  DeleteDBClusterSnapshot: "deletes a cluster snapshot",
  DeleteDBInstance: "deletes a previously provisioned instance",
  DeleteDBParameterGroup: "deletes an unused DB parameter group",
  DeleteDBSubnetGroup: "deletes an unused subnet group",
  DeleteEventSubscription: "deletes an event notification subscription",
  DeleteGlobalCluster: "deletes an empty global database",
  DescribeDBClusterEndpoints: "lists endpoints of a cluster",
  DescribeDBClusterParameterGroups: "lists cluster parameter group descriptions",
  DescribeDBClusterParameters: "returns detailed parameters of a cluster parameter group",
  DescribeDBClusterSnapshotAttributes: "returns attributes of a manual cluster snapshot",
  DescribeDBClusterSnapshots: "returns information about cluster snapshots",
  DescribeDBClusters: "returns information about provisioned clusters",
  DescribeDBEngineVersions: "returns the available engines",
  DescribeDBInstances: "returns information about provisioned instances",
  DescribeDBParameterGroups: "returns DB parameter group descriptions",
  DescribeDBParameters: "returns detailed parameters of a DB parameter group",
  DescribeDBSubnetGroups: "returns subnet group descriptions",
  DescribeEngineDefaultClusterParameters: "returns default engine parameters for a family",
  DescribeEngineDefaultParameters: "returns default engine parameters for an engine",
  DescribeEventCategories: "lists event categories per source type",
  DescribeEventSubscriptions: "lists event notification subscriptions",
  DescribeEvents: "returns events from the past 14 days",
  DescribeGlobalClusters: "returns information about global database clusters",
  DescribeOrderableDBInstanceOptions: "lists orderable instance options for an engine",
  DescribePendingMaintenanceActions: "lists resources with pending maintenance",
  DescribeValidDBInstanceModifications: "lists modifications valid for an instance",
  FailoverDBCluster: "forces a failover to a cluster replica",
  FailoverGlobalCluster: "promotes a secondary cluster of a global database",
  ListTagsForResource: "lists all tags on a resource",
  ModifyDBCluster: "modifies configuration of a cluster",
  ModifyDBClusterEndpoint: "modifies a custom cluster endpoint",
  ModifyDBClusterParameterGroup: "modifies parameters of a cluster parameter group",
  ModifyDBClusterSnapshotAttribute: "adds or removes a manual snapshot attribute",
  ModifyDBInstance: "modifies configuration of an instance",
  ModifyDBParameterGroup: "modifies parameters of a DB parameter group",
  ModifyDBSubnetGroup: "modifies an existing subnet group",
  ModifyEventSubscription: "modifies an event notification subscription",
  ModifyGlobalCluster: "modifies a global database setting",
  PromoteReadReplicaDBCluster: "promotes a read replica cluster to primary",
  RebootDBInstance: "reboots an instance",
  RemoveFromGlobalCluster: "detaches a secondary cluster from a global database",
  RemoveRoleFromDBCluster: "disassociates an IAM role from a cluster",
  RemoveSourceIdentifierFromSubscription: "removes a source identifier from a subscription",
  RemoveTagsFromResource: "removes metadata tags from a resource",
  ResetDBClusterParameterGroup: "resets cluster parameter group parameters to defaults",
  ResetDBParameterGroup: "resets DB parameter group parameters to defaults",
  RestoreDBClusterFromSnapshot: "creates a cluster from a snapshot",
  RestoreDBClusterToPointInTime: "restores a cluster to a point in time",
  StartDBCluster: "starts a stopped cluster",
  StopDBCluster: "stops a running cluster",
};

const globalClusterIdSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z][0-9A-Za-z-:._]*$/)
  .describe("Global cluster identifier; starts with a letter, max 255 characters.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag name; cannot be prefixed with aws:."),
    Value: z.string().max(256).optional().describe("Optional tag value."),
  })
  .strict();

const filterSchema = z
  .object({
    Name: z.string().min(1).describe("Case-sensitive filter name."),
    Values: z.array(z.string()).min(1).describe("One or more case-sensitive filter values."),
  })
  .strict();

const parameterSchema = z
  .object({
    ParameterName: z.string().min(1).describe("Name of the parameter."),
    ParameterValue: z.string().optional().describe("Value to assign to the parameter."),
    ApplyMethod: z
      .enum(["immediate", "pending-reboot"])
      .optional()
      .describe("When the change is applied."),
  })
  .strict();

const logConfigSchema = z
  .object({
    EnableLogTypes: z.array(z.string()).optional().describe("Log types to enable."),
    DisableLogTypes: z.array(z.string()).optional().describe("Log types to disable."),
  })
  .strict();

const scalingConfigSchema = z
  .object({
    MinCapacity: z.number().describe("Minimum Neptune capacity units (NCUs)."),
    MaxCapacity: z.number().describe("Maximum Neptune capacity units (NCUs)."),
  })
  .strict();

function shapeFor(kind: ParamKind): z.ZodTypeAny {
  switch (kind) {
    case "integer":
      return z.number().int();
    case "boolean":
      return z.boolean();
    case "tags":
      return z.array(tagSchema);
    case "filters":
      return z.array(filterSchema);
    case "parameters":
      return z.array(parameterSchema);
    case "logs":
      return logConfigSchema;
    case "scaling":
      return scalingConfigSchema;
    case "stringList":
      return z.array(z.string());
    default:
      return z.string();
  }
}

function schemaFor(name: string, kind: ParamKind): z.ZodTypeAny {
  if (/GlobalClusterIdentifier$/.test(name)) {
    return globalClusterIdSchema;
  }
  // Pagination limits are declared as integer on GET and string on POST.
  if (name === "MaxRecords") {
    return z.union([z.number().int(), z.string()]);
  }
  return shapeFor(kind);
}

/** Builds the strict Zod object schema for one operation's query parameters. */
function buildInputSchema(operation: OperationName): z.ZodType<unknown> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [name, kind, required] of PARAMS[operation]) {
    const field = schemaFor(name, kind);
    shape[name] = required === true ? field : field.optional();
  }
  return z.object(shape).strict();
}

const SCHEMAS: Record<OperationName, z.ZodType<unknown>> = Object.fromEntries(
  OPERATIONS.map((operation) => [operation, buildInputSchema(operation)])
) as Record<OperationName, z.ZodType<unknown>>;

let sharedClient: NeptuneClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): NeptuneClient {
  if (sharedClient === null) {
    sharedClient = new NeptuneClient();
  }
  return sharedClient;
}

function defineTool(operation: OperationName, method: "GET" | "POST"): McpTool {
  const path = `/#Action=${operation}`;
  const inputSchema = SCHEMAS[operation];
  return {
    name: `${method}_${operation}`,
    description: `${operation} ${method === "GET" ? "reads" : "writes"} via ${method} ${path}: ${SUMMARY[operation]}.`,
    method,
    path,
    inputSchema,
    handler: (input: unknown, client?: NeptuneClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as QueryParams;
      return (client ?? getSharedClient()).call(operation, parsed, { method });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.flatMap((operation) => [
  defineTool(operation, "GET"),
  defineTool(operation, "POST"),
]);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: NeptuneClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodType<unknown>;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
