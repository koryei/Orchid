/**
 * Semantic MCP server for the Amazon DocumentDB API (2014-10-31).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client (`src/client.ts`).
 */
import { z } from "zod";
import {
  DocdbClient,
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
  readonly handler: (input: unknown, client?: DocdbClient) => Promise<unknown>;
}

/** Wire shape of one AWS Query parameter. */
type ParamKind = "string" | "integer" | "boolean" | "tags" | "filters" | "parameters" | "stringList";

/** `[name, kind, required]` tuple describing one operation parameter. */
type ParamSpec = readonly [name: string, kind: ParamKind, required?: boolean];

const s = (name: string): ParamSpec => [name, "string", true];
const o = (name: string): ParamSpec => [name, "string", false];
const i = (name: string, required = false): ParamSpec => [name, "integer", required];
const b = (name: string): ParamSpec => [name, "boolean", false];
const tags: ParamSpec = ["Tags", "tags", false];
const filters: ParamSpec = ["Filters", "filters", false];
const parameters: ParamSpec = ["Parameters", "parameters", true];

/** Query parameters of every operation, exactly as declared in the spec. */
const PARAMS: Record<OperationName, readonly ParamSpec[]> = {
  AddSourceIdentifierToSubscription: [s("SubscriptionName"), s("SourceIdentifier")],
  AddTagsToResource: [s("ResourceName"), ["Tags", "tags", true]],
  ApplyPendingMaintenanceAction: [
    s("ResourceIdentifier"),
    s("ApplyAction"),
    s("OptInType"),
  ],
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
  CreateDBCluster: [
    ["AvailabilityZones", "stringList", false],
    i("BackupRetentionPeriod"),
    s("DBClusterIdentifier"),
    o("DBClusterParameterGroupName"),
    ["VpcSecurityGroupIds", "stringList", false],
    o("DBSubnetGroupName"),
    s("Engine"),
    o("EngineVersion"),
    i("Port"),
    o("MasterUsername"),
    o("MasterUserPassword"),
    o("PreferredBackupWindow"),
    o("PreferredMaintenanceWindow"),
    tags,
    b("StorageEncrypted"),
    o("KmsKeyId"),
    o("PreSignedUrl"),
    ["EnableCloudwatchLogsExports", "stringList", false],
    b("DeletionProtection"),
    o("GlobalClusterIdentifier"),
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
    s("DBInstanceIdentifier"),
    s("DBInstanceClass"),
    s("Engine"),
    o("AvailabilityZone"),
    o("PreferredMaintenanceWindow"),
    b("AutoMinorVersionUpgrade"),
    tags,
    s("DBClusterIdentifier"),
    b("CopyTagsToSnapshot"),
    i("PromotionTier"),
    b("EnablePerformanceInsights"),
    o("PerformanceInsightsKMSKeyId"),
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
    o("DatabaseName"),
    b("StorageEncrypted"),
  ],
  DeleteDBCluster: [
    s("DBClusterIdentifier"),
    b("SkipFinalSnapshot"),
    o("FinalDBSnapshotIdentifier"),
  ],
  DeleteDBClusterParameterGroup: [s("DBClusterParameterGroupName")],
  DeleteDBClusterSnapshot: [s("DBClusterSnapshotIdentifier")],
  DeleteDBInstance: [s("DBInstanceIdentifier")],
  DeleteDBSubnetGroup: [s("DBSubnetGroupName")],
  DeleteEventSubscription: [s("SubscriptionName")],
  DeleteGlobalCluster: [s("GlobalClusterIdentifier")],
  DescribeCertificates: [o("CertificateIdentifier"), filters, i("MaxRecords"), o("Marker")],
  DescribeDBClusterParameterGroups: [
    o("DBClusterParameterGroupName"),
    filters,
    i("MaxRecords"),
    o("Marker"),
  ],
  DescribeDBClusterParameters: [
    s("DBClusterParameterGroupName"),
    o("Source"),
    filters,
    i("MaxRecords"),
    o("Marker"),
  ],
  DescribeDBClusterSnapshotAttributes: [s("DBClusterSnapshotIdentifier")],
  DescribeDBClusterSnapshots: [
    o("DBClusterIdentifier"),
    o("DBClusterSnapshotIdentifier"),
    o("SnapshotType"),
    filters,
    i("MaxRecords"),
    o("Marker"),
    b("IncludeShared"),
    b("IncludePublic"),
  ],
  DescribeDBClusters: [o("DBClusterIdentifier"), filters, i("MaxRecords"), o("Marker")],
  DescribeDBEngineVersions: [
    o("Engine"),
    o("EngineVersion"),
    o("DBParameterGroupFamily"),
    filters,
    i("MaxRecords"),
    o("Marker"),
    b("DefaultOnly"),
    b("ListSupportedCharacterSets"),
    b("ListSupportedTimezones"),
  ],
  DescribeDBInstances: [o("DBInstanceIdentifier"), filters, i("MaxRecords"), o("Marker")],
  DescribeDBSubnetGroups: [o("DBSubnetGroupName"), filters, i("MaxRecords"), o("Marker")],
  DescribeEngineDefaultClusterParameters: [
    s("DBParameterGroupFamily"),
    filters,
    i("MaxRecords"),
    o("Marker"),
  ],
  DescribeEventCategories: [o("SourceType"), filters],
  DescribeEventSubscriptions: [o("SubscriptionName"), filters, i("MaxRecords"), o("Marker")],
  DescribeEvents: [
    o("SourceIdentifier"),
    o("SourceType"),
    o("StartTime"),
    o("EndTime"),
    i("Duration"),
    ["EventCategories", "stringList", false],
    filters,
    i("MaxRecords"),
    o("Marker"),
  ],
  DescribeGlobalClusters: [
    o("GlobalClusterIdentifier"),
    filters,
    i("MaxRecords"),
    o("Marker"),
  ],
  DescribeOrderableDBInstanceOptions: [
    s("Engine"),
    o("EngineVersion"),
    o("DBInstanceClass"),
    o("LicenseModel"),
    b("Vpc"),
    filters,
    i("MaxRecords"),
    o("Marker"),
  ],
  DescribePendingMaintenanceActions: [o("ResourceIdentifier"), filters, o("Marker"), i("MaxRecords")],
  FailoverDBCluster: [o("DBClusterIdentifier"), o("TargetDBInstanceIdentifier")],
  ListTagsForResource: [s("ResourceName"), filters],
  ModifyDBCluster: [
    s("DBClusterIdentifier"),
    o("NewDBClusterIdentifier"),
    b("ApplyImmediately"),
    i("BackupRetentionPeriod"),
    o("DBClusterParameterGroupName"),
    ["VpcSecurityGroupIds", "stringList", false],
    i("Port"),
    o("MasterUserPassword"),
    o("PreferredBackupWindow"),
    o("PreferredMaintenanceWindow"),
    ["CloudwatchLogsExportConfiguration", "parameters", false],
    o("EngineVersion"),
    b("AllowMajorVersionUpgrade"),
    b("DeletionProtection"),
  ],
  ModifyDBClusterParameterGroup: [s("DBClusterParameterGroupName"), parameters],
  ModifyDBClusterSnapshotAttribute: [
    s("DBClusterSnapshotIdentifier"),
    s("AttributeName"),
    ["ValuesToAdd", "stringList", false],
    ["ValuesToRemove", "stringList", false],
  ],
  ModifyDBInstance: [
    s("DBInstanceIdentifier"),
    o("DBInstanceClass"),
    b("ApplyImmediately"),
    o("PreferredMaintenanceWindow"),
    b("AutoMinorVersionUpgrade"),
    o("NewDBInstanceIdentifier"),
    o("CACertificateIdentifier"),
    b("CopyTagsToSnapshot"),
    i("PromotionTier"),
    b("EnablePerformanceInsights"),
    o("PerformanceInsightsKMSKeyId"),
  ],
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
  ],
  RebootDBInstance: [s("DBInstanceIdentifier"), b("ForceFailover")],
  RemoveFromGlobalCluster: [s("GlobalClusterIdentifier"), s("DbClusterIdentifier")],
  RemoveSourceIdentifierFromSubscription: [s("SubscriptionName"), s("SourceIdentifier")],
  RemoveTagsFromResource: [s("ResourceName"), ["TagKeys", "stringList", true]],
  ResetDBClusterParameterGroup: [
    s("DBClusterParameterGroupName"),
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
    ["VpcSecurityGroupIds", "stringList", false],
    tags,
    o("KmsKeyId"),
    ["EnableCloudwatchLogsExports", "stringList", false],
    b("DeletionProtection"),
    o("DBClusterParameterGroupName"),
  ],
  RestoreDBClusterToPointInTime: [
    s("DBClusterIdentifier"),
    o("RestoreType"),
    s("SourceDBClusterIdentifier"),
    o("RestoreToTime"),
    b("UseLatestRestorableTime"),
    i("Port"),
    o("DBSubnetGroupName"),
    ["VpcSecurityGroupIds", "stringList", false],
    tags,
    o("KmsKeyId"),
    ["EnableCloudwatchLogsExports", "stringList", false],
    b("DeletionProtection"),
  ],
  StartDBCluster: [s("DBClusterIdentifier")],
  StopDBCluster: [s("DBClusterIdentifier")],
};

/** Short semantic description of every operation. */
const SUMMARY: Record<OperationName, string> = {
  AddSourceIdentifierToSubscription: "adds a source identifier to an event notification subscription",
  AddTagsToResource: "adds metadata tags to a DocumentDB resource",
  ApplyPendingMaintenanceAction: "applies a pending maintenance action to a resource",
  CopyDBClusterParameterGroup: "copies an existing cluster parameter group",
  CopyDBClusterSnapshot: "copies a manual cluster snapshot",
  CreateDBCluster: "creates a new DocumentDB cluster",
  CreateDBClusterParameterGroup: "creates a cluster parameter group",
  CreateDBClusterSnapshot: "creates a snapshot of a cluster",
  CreateDBInstance: "creates a new cluster instance",
  CreateDBSubnetGroup: "creates a subnet group spanning availability zones",
  CreateEventSubscription: "creates an event notification subscription",
  CreateGlobalCluster: "creates a global cluster across regions",
  DeleteDBCluster: "deletes a previously provisioned cluster",
  DeleteDBClusterParameterGroup: "deletes an unused cluster parameter group",
  DeleteDBClusterSnapshot: "deletes a cluster snapshot",
  DeleteDBInstance: "deletes a previously provisioned instance",
  DeleteDBSubnetGroup: "deletes an unused subnet group",
  DeleteEventSubscription: "deletes an event notification subscription",
  DeleteGlobalCluster: "deletes an empty global cluster",
  DescribeCertificates: "lists certificate authority certificates",
  DescribeDBClusterParameterGroups: "lists cluster parameter group descriptions",
  DescribeDBClusterParameters: "returns detailed parameters of a cluster parameter group",
  DescribeDBClusterSnapshotAttributes: "returns attributes of a manual cluster snapshot",
  DescribeDBClusterSnapshots: "returns information about cluster snapshots",
  DescribeDBClusters: "returns information about provisioned clusters",
  DescribeDBEngineVersions: "returns the available engines",
  DescribeDBInstances: "returns information about provisioned instances",
  DescribeDBSubnetGroups: "returns subnet group descriptions",
  DescribeEngineDefaultClusterParameters: "returns default engine parameters for a family",
  DescribeEventCategories: "lists event categories per source type",
  DescribeEventSubscriptions: "lists event notification subscriptions",
  DescribeEvents: "returns events from the past 14 days",
  DescribeGlobalClusters: "returns information about global clusters",
  DescribeOrderableDBInstanceOptions: "lists orderable instance options for an engine",
  DescribePendingMaintenanceActions: "lists resources with pending maintenance",
  FailoverDBCluster: "forces a failover to a cluster replica",
  ListTagsForResource: "lists all tags on a resource",
  ModifyDBCluster: "modifies configuration of a cluster",
  ModifyDBClusterParameterGroup: "modifies parameters of a cluster parameter group",
  ModifyDBClusterSnapshotAttribute: "adds or removes a manual snapshot attribute",
  ModifyDBInstance: "modifies configuration of an instance",
  ModifyDBSubnetGroup: "modifies an existing subnet group",
  ModifyEventSubscription: "modifies an event notification subscription",
  ModifyGlobalCluster: "modifies a global cluster setting",
  RebootDBInstance: "reboots an instance",
  RemoveFromGlobalCluster: "detaches a secondary cluster from a global cluster",
  RemoveSourceIdentifierFromSubscription: "removes a source identifier from a subscription",
  RemoveTagsFromResource: "removes metadata tags from a resource",
  ResetDBClusterParameterGroup: "resets cluster parameter group parameters to defaults",
  RestoreDBClusterFromSnapshot: "creates a cluster from a snapshot",
  RestoreDBClusterToPointInTime: "restores a cluster to a point in time",
  StartDBCluster: "restarts a stopped cluster",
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
    Key: z.string().min(1).max(128).describe("Tag name; cannot be prefixed with aws: or rds:."),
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
    case "stringList":
      return z.array(z.string());
    default:
      return z.string();
  }
}

function schemaFor(name: string, kind: ParamKind): z.ZodTypeAny {
  if (name === "CloudwatchLogsExportConfiguration") {
    return logConfigSchema;
  }
  if (/GlobalClusterIdentifier$/.test(name)) {
    return globalClusterIdSchema;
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

let sharedClient: DocdbClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DocdbClient {
  if (sharedClient === null) {
    sharedClient = new DocdbClient();
  }
  return sharedClient;
}

function defineTool(operation: OperationName, method: "GET" | "POST"): McpTool {
  const path = `/#Action=${operation}`;
  return {
    name: `${method}_${operation}`,
    description: `${operation} ${method === "GET" ? "reads" : "writes"} via GET/POST /#Action=${operation}: ${SUMMARY[operation]}.`,
    method,
    path,
    inputSchema: buildInputSchema(operation),
    handler: (input: unknown, client?: DocdbClient): Promise<unknown> => {
      const parsed = buildInputSchema(operation).parse(input) as QueryParams;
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
  client?: DocdbClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodType<unknown> }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
