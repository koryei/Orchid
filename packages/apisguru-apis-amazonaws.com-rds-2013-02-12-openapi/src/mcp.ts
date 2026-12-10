/**
 * Semantic MCP server for the Amazon Relational Database Service API
 * (2013-02-12).
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RDS_ACTIONS,
  RdsClient,
  SDK_ENDPOINTS,
  actionFromPath,
  type HttpMethod,
  type ParamList,
  type ParamValue,
  type RdsAction,
  type RdsParams,
} from "./client";

/** Human readable summary of every RDS action. */
const ACTION_DESCRIPTIONS: Record<RdsAction, string> = {
  AddSourceIdentifierToSubscription: "Adds a source identifier to an existing RDS event notification subscription.",
  AddTagsToResource: "Adds metadata tags to an RDS resource such as a DB instance or DB snapshot.",
  AuthorizeDBSecurityGroupIngress: "Enables ingress to a DB security group from an IP range or an EC2 security group.",
  CopyDBSnapshot: "Copies the specified DB snapshot into a new DB snapshot.",
  CreateDBInstance: "Creates a DB instance, the primary building block of an RDS deployment.",
  CreateDBInstanceReadReplica: "Creates a read replica of an existing DB instance.",
  CreateDBParameterGroup: "Creates a DB parameter group with the given family and description.",
  CreateDBSecurityGroup: "Creates a new DB security group for controlling network access.",
  CreateDBSnapshot: "Creates a manual DB snapshot of a DB instance.",
  CreateDBSubnetGroup: "Creates a DB subnet group describing the VPC subnets available to RDS.",
  CreateEventSubscription: "Creates an RDS event notification subscription backed by an SNS topic.",
  CreateOptionGroup: "Creates an option group for a given engine and major engine version.",
  DeleteDBInstance: "Deletes a DB instance, optionally taking a final snapshot first.",
  DeleteDBParameterGroup: "Deletes a DB parameter group.",
  DeleteDBSecurityGroup: "Deletes a DB security group.",
  DeleteDBSnapshot: "Deletes a DB snapshot.",
  DeleteDBSubnetGroup: "Deletes a DB subnet group.",
  DeleteEventSubscription: "Deletes an RDS event notification subscription.",
  DeleteOptionGroup: "Deletes an option group.",
  DescribeDBEngineVersions: "Returns the supported DB engines, their versions and character sets.",
  DescribeDBInstances: "Returns information about provisioned DB instances, filtered by identifier.",
  DescribeDBLogFiles: "Lists the log files available for a DB instance.",
  DescribeDBParameterGroups: "Returns information about DB parameter groups.",
  DescribeDBParameters: "Returns the parameters of a DB parameter group.",
  DescribeDBSecurityGroups: "Returns information about DB security groups.",
  DescribeDBSnapshots: "Returns information about DB snapshots.",
  DescribeDBSubnetGroups: "Returns information about DB subnet groups.",
  DescribeEngineDefaultParameters: "Returns the default parameters of an engine family.",
  DescribeEventCategories: "Lists the event categories available for RDS event notifications.",
  DescribeEventSubscriptions: "Lists the RDS event notification subscriptions.",
  DescribeEvents: "Returns past RDS events for instances, parameter groups, security groups and snapshots.",
  DescribeOptionGroupOptions: "Lists the options available for an engine and major engine version.",
  DescribeOptionGroups: "Returns information about option groups.",
  DescribeOrderableDBInstanceOptions: "Lists the DB instance classes orderable for an engine and engine version.",
  DescribeReservedDBInstances: "Lists purchased reserved DB instances.",
  DescribeReservedDBInstancesOfferings: "Lists the reserved DB instance offerings available for purchase.",
  DownloadDBLogFilePortion: "Downloads a portion of a DB instance log file.",
  ListTagsForResource: "Lists the tags attached to an RDS resource.",
  ModifyDBInstance: "Modifies the settings of a DB instance.",
  ModifyDBParameterGroup: "Updates the parameters of a DB parameter group.",
  ModifyDBSubnetGroup: "Updates the description and subnets of a DB subnet group.",
  ModifyEventSubscription: "Modifies an existing RDS event notification subscription.",
  ModifyOptionGroup: "Adds or removes options of an option group.",
  PromoteReadReplica: "Promotes a read replica into a standalone DB instance.",
  PurchaseReservedDBInstancesOffering: "Purchases a reserved DB instance offering.",
  RebootDBInstance: "Reboots a DB instance, optionally forcing a failover.",
  RemoveSourceIdentifierFromSubscription: "Removes a source identifier from an event notification subscription.",
  RemoveTagsFromResource: "Removes tags from an RDS resource.",
  ResetDBParameterGroup: "Resets the parameters of a DB parameter group to their defaults or supplied values.",
  RestoreDBInstanceFromDBSnapshot: "Creates a new DB instance restored from a DB snapshot.",
  RestoreDBInstanceToPointInTime: "Restores a DB instance to a specific point in time.",
  RevokeDBSecurityGroupIngress: "Revokes ingress from a DB security group.",
};

const SOURCE_TYPES = ["db-instance", "db-parameter-group", "db-security-group", "db-snapshot"] as const;

/** One Zod schema per AWS Query parameter kind. */
const PARAM_KINDS: Record<string, z.ZodTypeAny> = {
  s: z.string().min(1).max(4096),
  i: z.number().int().min(0),
  b: z.boolean(),
  a: z.array(z.string().min(1).max(4096)).max(200),
  t: z.string().datetime(),
  e: z.enum(SOURCE_TYPES),
};

/**
 * Parameter names and kinds of every action, as declared by the OpenAPI
 * document: `s` string, `i` integer, `b` boolean, `a` string list, `t` date
 * time, `e` source type enum. A trailing `!` marks a required parameter.
 */
const ACTION_PARAMS: Record<RdsAction, string> = {
  AddSourceIdentifierToSubscription: "SubscriptionName:s!,SourceIdentifier:s!",
  AddTagsToResource: "ResourceName:s!,Tags:a!",
  AuthorizeDBSecurityGroupIngress:
    "DBSecurityGroupName:s!,CIDRIP:s,EC2SecurityGroupName:s,EC2SecurityGroupId:s,EC2SecurityGroupOwnerId:s",
  CopyDBSnapshot: "SourceDBSnapshotIdentifier:s!,TargetDBSnapshotIdentifier:s!",
  CreateDBInstance:
    "DBName:s,DBInstanceIdentifier:s!,AllocatedStorage:i!,DBInstanceClass:s!,Engine:s!,MasterUsername:s!,MasterUserPassword:s!,DBSecurityGroups:a,VpcSecurityGroupIds:a,AvailabilityZone:s,DBSubnetGroupName:s,PreferredMaintenanceWindow:s,DBParameterGroupName:s,BackupRetentionPeriod:i,PreferredBackupWindow:s,Port:i,MultiAZ:b,EngineVersion:s,AutoMinorVersionUpgrade:b,LicenseModel:s,Iops:i,OptionGroupName:s,CharacterSetName:s,PubliclyAccessible:b",
  CreateDBInstanceReadReplica:
    "DBInstanceIdentifier:s!,SourceDBInstanceIdentifier:s!,DBInstanceClass:s,AvailabilityZone:s,Port:i,AutoMinorVersionUpgrade:b,Iops:i,OptionGroupName:s,PubliclyAccessible:b",
  CreateDBParameterGroup: "DBParameterGroupName:s!,DBParameterGroupFamily:s!,Description:s!",
  CreateDBSecurityGroup: "DBSecurityGroupName:s!,DBSecurityGroupDescription:s!",
  CreateDBSnapshot: "DBSnapshotIdentifier:s!,DBInstanceIdentifier:s!",
  CreateDBSubnetGroup: "DBSubnetGroupName:s!,DBSubnetGroupDescription:s!,SubnetIds:a!",
  CreateEventSubscription: "SubscriptionName:s!,SnsTopicArn:s!,SourceType:s,EventCategories:a,SourceIds:a,Enabled:b",
  CreateOptionGroup: "OptionGroupName:s!,EngineName:s!,MajorEngineVersion:s!,OptionGroupDescription:s!",
  DeleteDBInstance: "DBInstanceIdentifier:s!,SkipFinalSnapshot:b,FinalDBSnapshotIdentifier:s",
  DeleteDBParameterGroup: "DBParameterGroupName:s!",
  DeleteDBSecurityGroup: "DBSecurityGroupName:s!",
  DeleteDBSnapshot: "DBSnapshotIdentifier:s!",
  DeleteDBSubnetGroup: "DBSubnetGroupName:s!",
  DeleteEventSubscription: "SubscriptionName:s!",
  DeleteOptionGroup: "OptionGroupName:s!",
  DescribeDBEngineVersions:
    "Engine:s,EngineVersion:s,DBParameterGroupFamily:s,MaxRecords:i,Marker:s,DefaultOnly:b,ListSupportedCharacterSets:b",
  DescribeDBInstances: "DBInstanceIdentifier:s,MaxRecords:i,Marker:s",
  DescribeDBLogFiles: "DBInstanceIdentifier:s!,FilenameContains:s,FileLastWritten:i,FileSize:i,MaxRecords:i,Marker:s",
  DescribeDBParameterGroups: "DBParameterGroupName:s,MaxRecords:i,Marker:s",
  DescribeDBParameters: "DBParameterGroupName:s!,Source:s,MaxRecords:i,Marker:s",
  DescribeDBSecurityGroups: "DBSecurityGroupName:s,MaxRecords:i,Marker:s",
  DescribeDBSnapshots: "DBInstanceIdentifier:s,DBSnapshotIdentifier:s,SnapshotType:s,MaxRecords:i,Marker:s",
  DescribeDBSubnetGroups: "DBSubnetGroupName:s,MaxRecords:i,Marker:s",
  DescribeEngineDefaultParameters: "DBParameterGroupFamily:s!,MaxRecords:i,Marker:s",
  DescribeEventCategories: "SourceType:s",
  DescribeEventSubscriptions: "SubscriptionName:s,MaxRecords:i,Marker:s",
  DescribeEvents: "SourceIdentifier:s,SourceType:e,StartTime:t,EndTime:t,Duration:i,EventCategories:a,MaxRecords:i,Marker:s",
  DescribeOptionGroupOptions: "EngineName:s!,MajorEngineVersion:s,MaxRecords:i,Marker:s",
  DescribeOptionGroups: "OptionGroupName:s,Marker:s,MaxRecords:i,EngineName:s,MajorEngineVersion:s",
  DescribeOrderableDBInstanceOptions: "Engine:s!,EngineVersion:s,DBInstanceClass:s,LicenseModel:s,Vpc:b,MaxRecords:i,Marker:s",
  DescribeReservedDBInstances:
    "ReservedDBInstanceId:s,ReservedDBInstancesOfferingId:s,DBInstanceClass:s,Duration:s,ProductDescription:s,OfferingType:s,MultiAZ:b,MaxRecords:i,Marker:s",
  DescribeReservedDBInstancesOfferings:
    "ReservedDBInstancesOfferingId:s,DBInstanceClass:s,Duration:s,ProductDescription:s,OfferingType:s,MultiAZ:b,MaxRecords:i,Marker:s",
  DownloadDBLogFilePortion: "DBInstanceIdentifier:s!,LogFileName:s!,Marker:s,NumberOfLines:i",
  ListTagsForResource: "ResourceName:s!",
  ModifyDBInstance:
    "DBInstanceIdentifier:s!,AllocatedStorage:i,DBInstanceClass:s,DBSecurityGroups:a,VpcSecurityGroupIds:a,ApplyImmediately:b,MasterUserPassword:s,DBParameterGroupName:s,BackupRetentionPeriod:i,PreferredBackupWindow:s,PreferredMaintenanceWindow:s,MultiAZ:b,EngineVersion:s,AllowMajorVersionUpgrade:b,AutoMinorVersionUpgrade:b,Iops:i,OptionGroupName:s,NewDBInstanceIdentifier:s",
  ModifyDBParameterGroup: "DBParameterGroupName:s!,Parameters:a!",
  ModifyDBSubnetGroup: "DBSubnetGroupName:s!,DBSubnetGroupDescription:s,SubnetIds:a!",
  ModifyEventSubscription: "SubscriptionName:s!,SnsTopicArn:s,SourceType:s,EventCategories:a,Enabled:b",
  ModifyOptionGroup: "OptionGroupName:s!,OptionsToInclude:a,OptionsToRemove:a,ApplyImmediately:b",
  PromoteReadReplica: "DBInstanceIdentifier:s!,BackupRetentionPeriod:i,PreferredBackupWindow:s",
  PurchaseReservedDBInstancesOffering: "ReservedDBInstancesOfferingId:s!,ReservedDBInstanceId:s,DBInstanceCount:i",
  RebootDBInstance: "DBInstanceIdentifier:s!,ForceFailover:b",
  RemoveSourceIdentifierFromSubscription: "SubscriptionName:s!,SourceIdentifier:s!",
  RemoveTagsFromResource: "ResourceName:s!,TagKeys:a!",
  ResetDBParameterGroup: "DBParameterGroupName:s!,ResetAllParameters:b,Parameters:a",
  RestoreDBInstanceFromDBSnapshot:
    "DBInstanceIdentifier:s!,DBSnapshotIdentifier:s!,DBInstanceClass:s,Port:i,AvailabilityZone:s,DBSubnetGroupName:s,MultiAZ:b,PubliclyAccessible:b,AutoMinorVersionUpgrade:b,LicenseModel:s,DBName:s,Engine:s,Iops:i,OptionGroupName:s",
  RestoreDBInstanceToPointInTime:
    "SourceDBInstanceIdentifier:s!,TargetDBInstanceIdentifier:s!,RestoreTime:t,UseLatestRestorableTime:b,DBInstanceClass:s,Port:i,AvailabilityZone:s,DBSubnetGroupName:s,MultiAZ:b,PubliclyAccessible:b,AutoMinorVersionUpgrade:b,LicenseModel:s,DBName:s,Engine:s,Iops:i,OptionGroupName:s",
  RevokeDBSecurityGroupIngress:
    "DBSecurityGroupName:s!,CIDRIP:s,EC2SecurityGroupName:s,EC2SecurityGroupId:s,EC2SecurityGroupOwnerId:s",
};

/** One MCP tool, backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RdsClient) => Promise<unknown>;
}

/** Builds the strict Zod object schema of one action from {@link ACTION_PARAMS}. */
export function buildInputSchema(action: RdsAction): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {
    httpMethod: z
      .enum(["GET", "POST"])
      .optional()
      .describe("HTTP flavour to use; defaults to the method of this tool."),
  };
  for (const token of ACTION_PARAMS[action].split(",")) {
    if (token.length === 0) {
      continue;
    }
    const [name = "", kindToken = "s"] = token.split(":");
    const required = kindToken.endsWith("!");
    const kind = required ? kindToken.slice(0, -1) : kindToken;
    const base = PARAM_KINDS[kind];
    if (name.length === 0 || base === undefined) {
      throw new Error(`Invalid parameter descriptor "${token}" for ${action}`);
    }
    shape[name] = required
      ? base
      : base.optional().describe("Optional AWS Query parameter.");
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

/** Converts validated tool input into AWS Query parameters. */
export function toParams(entries: ReadonlyArray<readonly [string, unknown]>): RdsParams {
  const params: Record<string, ParamValue | ParamList> = {};
  for (const [key, value] of entries) {
    if (key === "httpMethod" || value === undefined) {
      continue;
    }
    if (Array.isArray(value)) {
      params[key] = value.filter(
        (item): item is ParamValue =>
          typeof item === "string" || typeof item === "number" || typeof item === "boolean"
      );
    } else if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      params[key] = value;
    }
  }
  return params;
}

/** Every MCP tool exposed by this server: one per (method, path) endpoint. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const action = actionFromPath(endpoint.path);
  const inputSchema = buildInputSchema(action);
  const method = endpoint.method;
  return {
    name: endpoint.operationId,
    description: `${ACTION_DESCRIPTIONS[action]} Uses ${method} /#Action=${action} with API version 2013-02-12.`,
    method,
    path: endpoint.path,
    inputSchema,
    handler: (input: unknown, client?: RdsClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return active.call(method, action, toParams(Object.entries(parsed)));
    },
  };
});

/** Declared action count, kept in sync with the SDK action table. */
export const MCP_ACTION_COUNT = RDS_ACTIONS.length;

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
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
