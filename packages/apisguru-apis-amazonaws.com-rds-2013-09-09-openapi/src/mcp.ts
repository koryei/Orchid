/**
 * Semantic MCP server for Amazon RDS (2013-09-09).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client (`src/client.ts`).
 */
import { z } from "zod";
import {
  RdsClient,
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
  readonly handler: (input: unknown, client?: RdsClient) => Promise<unknown>;
}

/** Wire shape of one AWS Query parameter. */
type ParamKind =
  | "string"
  | "integer"
  | "boolean"
  | "dateTime"
  | "tags"
  | "filters"
  | "parameters"
  | "stringList"
  | "optionConfigList";

/** `[name, kind, required]` tuple describing one operation parameter. */
type ParamSpec = readonly [name: string, kind: ParamKind, required?: boolean];

const s = (name: string): ParamSpec => [name, "string", true];
const o = (name: string): ParamSpec => [name, "string", false];
const i = (name: string, required = false): ParamSpec => [name, "integer", required];
const b = (name: string): ParamSpec => [name, "boolean", false];
const dt = (name: string): ParamSpec => [name, "dateTime", false];
const tags: ParamSpec = ["Tags", "tags", false];
const filters: ParamSpec = ["Filters", "filters", false];
const maxRecords: ParamSpec = ["MaxRecords", "integer", false];
const marker: ParamSpec = ["Marker", "string", false];

/** Query parameters of every operation, exactly as declared in the spec. */
const PARAMS: Record<OperationName, readonly ParamSpec[]> = {
  AddSourceIdentifierToSubscription: [s("SubscriptionName"), s("SourceIdentifier")],
  AddTagsToResource: [s("ResourceName"), ["Tags", "tags", true]],
  AuthorizeDBSecurityGroupIngress: [
    s("DBSecurityGroupName"),
    o("CIDRIP"),
    o("EC2SecurityGroupName"),
    o("EC2SecurityGroupId"),
    o("EC2SecurityGroupOwnerId"),
  ],
  CopyDBSnapshot: [
    s("SourceDBSnapshotIdentifier"),
    s("TargetDBSnapshotIdentifier"),
    tags,
  ],
  CreateDBInstance: [
    o("DBName"),
    s("DBInstanceIdentifier"),
    i("AllocatedStorage", true),
    s("DBInstanceClass"),
    s("Engine"),
    s("MasterUsername"),
    s("MasterUserPassword"),
    ["DBSecurityGroups", "stringList", false],
    ["VpcSecurityGroupIds", "stringList", false],
    o("AvailabilityZone"),
    o("DBSubnetGroupName"),
    o("PreferredMaintenanceWindow"),
    o("DBParameterGroupName"),
    i("BackupRetentionPeriod"),
    o("PreferredBackupWindow"),
    i("Port"),
    b("MultiAZ"),
    o("EngineVersion"),
    b("AutoMinorVersionUpgrade"),
    o("LicenseModel"),
    i("Iops"),
    o("OptionGroupName"),
    o("CharacterSetName"),
    b("PubliclyAccessible"),
    tags,
  ],
  CreateDBInstanceReadReplica: [
    s("DBInstanceIdentifier"),
    s("SourceDBInstanceIdentifier"),
    o("DBInstanceClass"),
    o("AvailabilityZone"),
    i("Port"),
    b("AutoMinorVersionUpgrade"),
    i("Iops"),
    o("OptionGroupName"),
    b("PubliclyAccessible"),
    tags,
    o("DBSubnetGroupName"),
  ],
  CreateDBParameterGroup: [
    s("DBParameterGroupName"),
    s("DBParameterGroupFamily"),
    s("Description"),
    tags,
  ],
  CreateDBSecurityGroup: [
    s("DBSecurityGroupName"),
    s("DBSecurityGroupDescription"),
    tags,
  ],
  CreateDBSnapshot: [s("DBSnapshotIdentifier"), s("DBInstanceIdentifier"), tags],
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
  CreateOptionGroup: [
    s("OptionGroupName"),
    s("EngineName"),
    s("MajorEngineVersion"),
    s("OptionGroupDescription"),
    tags,
  ],
  DeleteDBInstance: [
    s("DBInstanceIdentifier"),
    b("SkipFinalSnapshot"),
    o("FinalDBSnapshotIdentifier"),
  ],
  DeleteDBParameterGroup: [s("DBParameterGroupName")],
  DeleteDBSecurityGroup: [s("DBSecurityGroupName")],
  DeleteDBSnapshot: [s("DBSnapshotIdentifier")],
  DeleteDBSubnetGroup: [s("DBSubnetGroupName")],
  DeleteEventSubscription: [s("SubscriptionName")],
  DeleteOptionGroup: [s("OptionGroupName")],
  DescribeDBEngineVersions: [
    o("Engine"),
    o("EngineVersion"),
    o("DBParameterGroupFamily"),
    filters,
    maxRecords,
    marker,
    b("DefaultOnly"),
    b("ListSupportedCharacterSets"),
  ],
  DescribeDBInstances: [o("DBInstanceIdentifier"), filters, maxRecords, marker],
  DescribeDBLogFiles: [
    s("DBInstanceIdentifier"),
    o("FilenameContains"),
    i("FileLastWritten"),
    i("FileSize"),
    filters,
    maxRecords,
    marker,
  ],
  DescribeDBParameterGroups: [o("DBParameterGroupName"), filters, maxRecords, marker],
  DescribeDBParameters: [s("DBParameterGroupName"), o("Source"), filters, maxRecords, marker],
  DescribeDBSecurityGroups: [o("DBSecurityGroupName"), filters, maxRecords, marker],
  DescribeDBSnapshots: [
    o("DBInstanceIdentifier"),
    o("DBSnapshotIdentifier"),
    o("SnapshotType"),
    filters,
    maxRecords,
    marker,
  ],
  DescribeDBSubnetGroups: [o("DBSubnetGroupName"), filters, maxRecords, marker],
  DescribeEngineDefaultParameters: [s("DBParameterGroupFamily"), filters, maxRecords, marker],
  DescribeEventCategories: [o("SourceType"), filters],
  DescribeEventSubscriptions: [o("SubscriptionName"), filters, maxRecords, marker],
  DescribeEvents: [
    o("SourceIdentifier"),
    o("SourceType"),
    dt("StartTime"),
    dt("EndTime"),
    i("Duration"),
    ["EventCategories", "stringList", false],
    filters,
    maxRecords,
    marker,
  ],
  DescribeOptionGroupOptions: [s("EngineName"), o("MajorEngineVersion"), filters, maxRecords, marker],
  DescribeOptionGroups: [
    o("OptionGroupName"),
    filters,
    marker,
    maxRecords,
    o("EngineName"),
    o("MajorEngineVersion"),
  ],
  DescribeOrderableDBInstanceOptions: [
    s("Engine"),
    o("EngineVersion"),
    o("DBInstanceClass"),
    o("LicenseModel"),
    b("Vpc"),
    filters,
    maxRecords,
    marker,
  ],
  DescribeReservedDBInstances: [
    o("ReservedDBInstanceId"),
    o("ReservedDBInstancesOfferingId"),
    o("DBInstanceClass"),
    o("Duration"),
    o("ProductDescription"),
    o("OfferingType"),
    b("MultiAZ"),
    filters,
    maxRecords,
    marker,
  ],
  DescribeReservedDBInstancesOfferings: [
    o("ReservedDBInstancesOfferingId"),
    o("DBInstanceClass"),
    o("Duration"),
    o("ProductDescription"),
    o("OfferingType"),
    b("MultiAZ"),
    filters,
    maxRecords,
    marker,
  ],
  DownloadDBLogFilePortion: [
    s("DBInstanceIdentifier"),
    s("LogFileName"),
    marker,
    i("NumberOfLines"),
  ],
  ListTagsForResource: [s("ResourceName"), filters],
  ModifyDBInstance: [
    s("DBInstanceIdentifier"),
    i("AllocatedStorage"),
    o("DBInstanceClass"),
    ["DBSecurityGroups", "stringList", false],
    ["VpcSecurityGroupIds", "stringList", false],
    b("ApplyImmediately"),
    o("MasterUserPassword"),
    o("DBParameterGroupName"),
    i("BackupRetentionPeriod"),
    o("PreferredBackupWindow"),
    o("PreferredMaintenanceWindow"),
    b("MultiAZ"),
    o("EngineVersion"),
    b("AllowMajorVersionUpgrade"),
    b("AutoMinorVersionUpgrade"),
    i("Iops"),
    o("OptionGroupName"),
    o("NewDBInstanceIdentifier"),
  ],
  ModifyDBParameterGroup: [s("DBParameterGroupName"), ["Parameters", "parameters", true]],
  ModifyDBSubnetGroup: [s("DBSubnetGroupName"), o("DBSubnetGroupDescription"), ["SubnetIds", "stringList", true]],
  ModifyEventSubscription: [
    s("SubscriptionName"),
    o("SnsTopicArn"),
    o("SourceType"),
    ["EventCategories", "stringList", false],
    b("Enabled"),
  ],
  ModifyOptionGroup: [
    s("OptionGroupName"),
    ["OptionsToInclude", "optionConfigList", false],
    ["OptionsToRemove", "stringList", false],
    b("ApplyImmediately"),
  ],
  PromoteReadReplica: [
    s("DBInstanceIdentifier"),
    i("BackupRetentionPeriod"),
    o("PreferredBackupWindow"),
  ],
  PurchaseReservedDBInstancesOffering: [
    s("ReservedDBInstancesOfferingId"),
    o("ReservedDBInstanceId"),
    i("DBInstanceCount"),
    tags,
  ],
  RebootDBInstance: [s("DBInstanceIdentifier"), b("ForceFailover")],
  RemoveSourceIdentifierFromSubscription: [s("SubscriptionName"), s("SourceIdentifier")],
  RemoveTagsFromResource: [s("ResourceName"), ["TagKeys", "stringList", true]],
  ResetDBParameterGroup: [
    s("DBParameterGroupName"),
    b("ResetAllParameters"),
    ["Parameters", "parameters", false],
  ],
  RestoreDBInstanceFromDBSnapshot: [
    s("DBInstanceIdentifier"),
    s("DBSnapshotIdentifier"),
    o("DBInstanceClass"),
    i("Port"),
    o("AvailabilityZone"),
    o("DBSubnetGroupName"),
    b("MultiAZ"),
    b("PubliclyAccessible"),
    b("AutoMinorVersionUpgrade"),
    o("LicenseModel"),
    o("DBName"),
    o("Engine"),
    i("Iops"),
    o("OptionGroupName"),
    tags,
  ],
  RestoreDBInstanceToPointInTime: [
    s("SourceDBInstanceIdentifier"),
    s("TargetDBInstanceIdentifier"),
    dt("RestoreTime"),
    b("UseLatestRestorableTime"),
    o("DBInstanceClass"),
    i("Port"),
    o("AvailabilityZone"),
    o("DBSubnetGroupName"),
    b("MultiAZ"),
    b("PubliclyAccessible"),
    b("AutoMinorVersionUpgrade"),
    o("LicenseModel"),
    o("DBName"),
    o("Engine"),
    i("Iops"),
    o("OptionGroupName"),
    tags,
  ],
  RevokeDBSecurityGroupIngress: [
    s("DBSecurityGroupName"),
    o("CIDRIP"),
    o("EC2SecurityGroupName"),
    o("EC2SecurityGroupId"),
    o("EC2SecurityGroupOwnerId"),
  ],
};

/** Short semantic description of every operation. */
const SUMMARY: Record<OperationName, string> = {
  AddSourceIdentifierToSubscription: "adds a source identifier to an event notification subscription",
  AddTagsToResource: "adds metadata tags to an RDS resource",
  AuthorizeDBSecurityGroupIngress: "enables ingress to a DB security group",
  CopyDBSnapshot: "copies a DB snapshot",
  CreateDBInstance: "creates a DB instance",
  CreateDBInstanceReadReplica: "creates a read replica of a DB instance",
  CreateDBParameterGroup: "creates a DB parameter group",
  CreateDBSecurityGroup: "creates a DB security group",
  CreateDBSnapshot: "creates a DB snapshot",
  CreateDBSubnetGroup: "creates a DB subnet group",
  CreateEventSubscription: "creates an event notification subscription",
  CreateOptionGroup: "creates an option group",
  DeleteDBInstance: "deletes a DB instance",
  DeleteDBParameterGroup: "deletes a DB parameter group",
  DeleteDBSecurityGroup: "deletes a DB security group",
  DeleteDBSnapshot: "deletes a DB snapshot",
  DeleteDBSubnetGroup: "deletes a DB subnet group",
  DeleteEventSubscription: "deletes an event notification subscription",
  DeleteOptionGroup: "deletes an option group",
  DescribeDBEngineVersions: "lists available DB engines and versions",
  DescribeDBInstances: "returns information about provisioned DB instances",
  DescribeDBLogFiles: "lists log files for a DB instance",
  DescribeDBParameterGroups: "lists DB parameter group descriptions",
  DescribeDBParameters: "returns detailed parameters of a DB parameter group",
  DescribeDBSecurityGroups: "returns DB security group descriptions",
  DescribeDBSnapshots: "returns information about DB snapshots",
  DescribeDBSubnetGroups: "returns DB subnet group descriptions",
  DescribeEngineDefaultParameters: "returns default engine parameters for a family",
  DescribeEventCategories: "lists event categories per source type",
  DescribeEventSubscriptions: "lists event notification subscriptions",
  DescribeEvents: "returns events from the past 14 days",
  DescribeOptionGroupOptions: "lists options available for an engine",
  DescribeOptionGroups: "lists option groups",
  DescribeOrderableDBInstanceOptions: "lists orderable DB instance options for an engine",
  DescribeReservedDBInstances: "lists purchased reserved DB instances",
  DescribeReservedDBInstancesOfferings: "lists reserved DB instance offerings",
  DownloadDBLogFilePortion: "downloads a portion of a log file",
  ListTagsForResource: "lists all tags on a resource",
  ModifyDBInstance: "modifies configuration of a DB instance",
  ModifyDBParameterGroup: "modifies parameters of a DB parameter group",
  ModifyDBSubnetGroup: "modifies an existing DB subnet group",
  ModifyEventSubscription: "modifies an event notification subscription",
  ModifyOptionGroup: "modifies an existing option group",
  PromoteReadReplica: "promotes a read replica to a standalone DB instance",
  PurchaseReservedDBInstancesOffering: "purchases a reserved DB instance offering",
  RebootDBInstance: "reboots a DB instance",
  RemoveSourceIdentifierFromSubscription: "removes a source identifier from a subscription",
  RemoveTagsFromResource: "removes metadata tags from a resource",
  ResetDBParameterGroup: "resets DB parameter group parameters to defaults",
  RestoreDBInstanceFromDBSnapshot: "creates a DB instance from a snapshot",
  RestoreDBInstanceToPointInTime: "restores a DB instance to a point in time",
  RevokeDBSecurityGroupIngress: "revokes ingress from a DB security group",
};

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

const optionConfigurationSchema = z
  .object({
    OptionName: z.string().min(1).describe("Name of the option to include."),
    Port: z.number().int().optional().describe("Port for the option, when required."),
    DBSecurityGroupMemberships: z.array(z.string()).optional().describe("DB security group names."),
    VpcSecurityGroupMemberships: z.array(z.string()).optional().describe("VPC security group ids."),
    OptionSettings: z
      .array(
        z
          .object({
            Name: z.string().min(1).describe("Setting name."),
            Value: z.string().describe("Setting value."),
          })
          .strict()
      )
      .optional()
      .describe("Option settings to apply."),
  })
  .strict();

const resourceNameSchema = z
  .string()
  .min(1)
  .describe("ARN or identifier of the resource, such as arn:aws:rds:us-east-1:123456789012:db:mydb.");

function shapeFor(kind: ParamKind): z.ZodTypeAny {
  switch (kind) {
    case "integer":
      return z.number().int();
    case "boolean":
      return z.boolean();
    case "dateTime":
      return z.string().min(1).describe("ISO 8601 date-time, for example 2013-09-09T00:00:00Z.");
    case "tags":
      return z.array(tagSchema);
    case "filters":
      return z.array(filterSchema);
    case "parameters":
      return z.array(parameterSchema);
    case "optionConfigList":
      return z.array(optionConfigurationSchema);
    case "stringList":
      return z.array(z.string());
    default:
      return z.string();
  }
}

function schemaFor(name: string, kind: ParamKind): z.ZodTypeAny {
  if (name === "ResourceName") {
    return resourceNameSchema;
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

let sharedClient: RdsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RdsClient {
  if (sharedClient === null) {
    sharedClient = new RdsClient();
  }
  return sharedClient;
}

function defineTool(operation: OperationName, method: "GET" | "POST"): McpTool {
  const path = `/#Action=${operation}`;
  return {
    name: `${method}_${operation}`,
    description: `${operation} ${method === "GET" ? "reads" : "writes"} via ${method} /#Action=${operation}: ${SUMMARY[operation]}.`,
    method,
    path,
    inputSchema: buildInputSchema(operation),
    handler: (input: unknown, client?: RdsClient): Promise<unknown> => {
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
  client?: RdsClient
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
