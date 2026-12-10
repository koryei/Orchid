/**
 * Semantic MCP server for Amazon MemoryDB (API version 2021-01-01).
 *
 * Every operation of the OpenAPI document is exposed as exactly one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import { MemoryDbClient, TARGET_PATH, type JsonObject } from "./client";

const nameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Resource name: 1-255 characters, alphanumeric plus hyphen.");

const arnSchema = z.string().min(1).describe("Amazon Resource Name (ARN) of the resource.");

const nextTokenSchema = z.string().describe("Pagination token from a previous response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .describe("Maximum number of records to include in the response.")
  .optional();

const tagSchema = z
  .object({
    Key: z.string().min(1).describe("Tag key."),
    Value: z.string().describe("Tag value, which may be empty.").optional(),
  })
  .describe("A key-value pair attached to a MemoryDB resource.");

const tagListSchema = z
  .array(tagSchema)
  .max(200)
  .describe("Up to 200 tags to attach to the resource.")
  .optional();

const subnetIdentifierListSchema = z
  .array(z.string().min(1))
  .describe("VPC subnet identifiers.");

const securityGroupIdsSchema = z
  .array(z.string().min(1))
  .describe("Security group identifiers to associate with the resource.");

const userNameListSchema = z.array(nameSchema).describe("Names of MemoryDB users.");

const authenticationModeSchema = z
  .object({
    Type: z
      .enum(["password", "iam"])
      .describe("Whether the user authenticates with a password or IAM."),
    Passwords: z
      .array(z.string().min(1))
      .min(1)
      .max(2)
      .describe("The password(s) used for authentication.")
      .optional(),
  })
  .describe("Authentication properties of a user.");

const serviceUpdateStatusListSchema = z
  .array(z.enum(["available", "in-progress", "complete", "scheduled"]))
  .max(4)
  .describe("Service update statuses to filter on.")
  .optional();

const resetParameterNameListSchema = z
  .array(z.string().min(1))
  .describe("Parameter names to reset to their default values.");

const parameterNameValueListSchema = z
  .array(
    z.object({
      ParameterName: z.string().min(1).describe("The name of the parameter."),
      ParameterValue: z.string().describe("The value of the parameter."),
    })
  )
  .min(1)
  .describe("Parameter names and values to apply, up to 20 entries.");

const filterListSchema = z
  .array(
    z.object({
      Name: z.string().min(1).describe("The property being filtered, for example UserName."),
      Values: z.array(z.string().min(1)).min(1).describe("The property values to filter on."),
    })
  )
  .describe("Filters that determine which users are returned.")
  .optional();

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MemoryDbClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MemoryDbClient) => Promise<unknown>;
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

let sharedClient: MemoryDbClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MemoryDbClient {
  if (sharedClient === null) {
    sharedClient = new MemoryDbClient();
  }
  return sharedClient;
}

function defineTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: `${TARGET_PATH}${spec.name}`,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: MemoryDbClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.call(spec.name, parsed);
    },
  };
}

const emptyInputSchema = z.object({}).describe("This operation takes no parameters.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchUpdateCluster",
    description: "Apply a service update to a list of clusters.",
    inputSchema: z.object({
      ClusterNames: z.array(nameSchema).describe("The cluster names to apply the updates."),
      ServiceUpdate: z
        .object({
          ServiceUpdateNameToApply: z
            .string()
            .describe("The unique ID of the service update.")
            .optional(),
        })
        .describe("The service update to apply.")
        .optional(),
    }),
  }),
  defineTool({
    name: "CopySnapshot",
    description: "Make a copy of an existing snapshot.",
    inputSchema: z.object({
      SourceSnapshotName: z.string().min(1).describe("Existing snapshot to copy from."),
      TargetSnapshotName: z.string().min(1).describe("Unique name for the snapshot copy."),
      TargetBucket: z
        .string()
        .max(255)
        .describe("The Amazon S3 bucket to which the snapshot is exported.")
        .optional(),
      KmsKeyId: z.string().max(2048).describe("KMS key used to encrypt the copy.").optional(),
      Tags: tagListSchema,
    }),
  }),
  defineTool({
    name: "CreateACL",
    description: "Create an Access Control List.",
    inputSchema: z.object({
      ACLName: nameSchema.describe("The name of the Access Control List."),
      UserNames: userNameListSchema.optional(),
      Tags: tagListSchema,
    }),
  }),
  defineTool({
    name: "CreateCluster",
    description: "Create a cluster whose nodes run the same protocol-compliant engine.",
    inputSchema: z.object({
      ClusterName: nameSchema.describe("Unique name and identifier of the cluster."),
      NodeType: z.string().min(1).describe("Compute and memory capacity of the nodes."),
      ACLName: nameSchema.describe("The Access Control List to associate with the cluster."),
      ParameterGroupName: z.string().describe("Parameter group for the cluster.").optional(),
      Description: z.string().describe("Optional description of the cluster.").optional(),
      NumShards: z.number().int().min(1).describe("Number of shards, default 1.").optional(),
      NumReplicasPerShard: z
        .number()
        .int()
        .min(0)
        .max(5)
        .describe("Replicas per shard, default 1, maximum 5.")
        .optional(),
      SubnetGroupName: z.string().describe("Subnet group for the cluster.").optional(),
      SecurityGroupIds: securityGroupIdsSchema.optional(),
      MaintenanceWindow: z
        .string()
        .describe("Weekly maintenance window in ddd:hh24:mi-ddd:hh24:mi form.")
        .optional(),
      Port: z.number().int().min(1).max(65535).describe("Port nodes accept connections.").optional(),
      SnsTopicArn: z.string().describe("SNS topic for notifications.").optional(),
      TLSEnabled: z.boolean().describe("Enable in-transit encryption.").optional(),
      KmsKeyId: z.string().describe("KMS key used to encrypt the cluster.").optional(),
      SnapshotArns: z
        .array(z.string().min(1))
        .describe("ARNs of RDB snapshot files stored in Amazon S3.")
        .optional(),
      SnapshotName: z.string().describe("Snapshot to restore data from.").optional(),
      SnapshotRetentionLimit: z
        .number()
        .int()
        .min(0)
        .describe("Days automatic snapshots are retained.")
        .optional(),
      Tags: tagListSchema,
      SnapshotWindow: z.string().describe("Daily snapshot window in UTC.").optional(),
      EngineVersion: z.string().describe("Redis engine version for the cluster.").optional(),
      AutoMinorVersionUpgrade: z
        .boolean()
        .describe("Automatically receive minor engine upgrades.")
        .optional(),
      DataTiering: z.boolean().describe("Enable data tiering (r6gd nodes only).").optional(),
    }),
  }),
  defineTool({
    name: "CreateParameterGroup",
    description: "Create a parameter group applied to all nodes of a cluster.",
    inputSchema: z.object({
      ParameterGroupName: nameSchema.describe("The name of the parameter group."),
      Family: z.string().min(1).describe("The parameter group family the group supports."),
      Description: z.string().describe("Optional description of the parameter group.").optional(),
      Tags: tagListSchema,
    }),
  }),
  defineTool({
    name: "CreateSnapshot",
    description: "Create a copy of an entire cluster at a specific moment in time.",
    inputSchema: z.object({
      ClusterName: nameSchema.describe("The cluster the snapshot is created from."),
      SnapshotName: nameSchema.describe("A name for the snapshot being created."),
      KmsKeyId: z.string().describe("KMS key used to encrypt the snapshot.").optional(),
      Tags: tagListSchema,
    }),
  }),
  defineTool({
    name: "CreateSubnetGroup",
    description: "Create a subnet group for clusters running in a VPC.",
    inputSchema: z.object({
      SubnetGroupName: nameSchema.describe("The name of the subnet group."),
      SubnetIds: subnetIdentifierListSchema,
      Description: z.string().describe("A description for the subnet group.").optional(),
      Tags: tagListSchema,
    }),
  }),
  defineTool({
    name: "CreateUser",
    description: "Create a MemoryDB user with an access string.",
    inputSchema: z.object({
      UserName: nameSchema.describe("Unique name and identifier of the user."),
      AuthenticationMode: authenticationModeSchema,
      AccessString: z.string().min(1).describe("Access permissions string for this user."),
      Tags: tagListSchema,
    }),
  }),
  defineTool({
    name: "DeleteACL",
    description: "Delete an Access Control List that is not associated with a cluster.",
    inputSchema: z.object({
      ACLName: nameSchema.describe("The name of the Access Control List to delete."),
    }),
  }),
  defineTool({
    name: "DeleteCluster",
    description: "Delete a cluster together with its nodes and node endpoints.",
    inputSchema: z.object({
      ClusterName: nameSchema.describe("The name of the cluster to be deleted."),
      FinalSnapshotName: z
        .string()
        .describe("User-supplied name of a final cluster snapshot.")
        .optional(),
    }),
  }),
  defineTool({
    name: "DeleteParameterGroup",
    description: "Delete a parameter group that is not associated with any cluster.",
    inputSchema: z.object({
      ParameterGroupName: nameSchema.describe("The name of the parameter group to delete."),
    }),
  }),
  defineTool({
    name: "DeleteSnapshot",
    description: "Delete an existing snapshot.",
    inputSchema: z.object({
      SnapshotName: nameSchema.describe("The name of the snapshot to delete."),
    }),
  }),
  defineTool({
    name: "DeleteSubnetGroup",
    description: "Delete a subnet group that is not associated with any cluster.",
    inputSchema: z.object({
      SubnetGroupName: nameSchema.describe("The name of the subnet group to delete."),
    }),
  }),
  defineTool({
    name: "DeleteUser",
    description: "Delete a user, removing it from all ACLs and clusters.",
    inputSchema: z.object({
      UserName: nameSchema.describe("The name of the user to delete."),
    }),
  }),
  defineTool({
    name: "DescribeACLs",
    description: "Return a list of ACLs, optionally filtered by name.",
    inputSchema: z.object({
      ACLName: z.string().describe("Only describe the ACL with this name.").optional(),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeClusters",
    description: "Return information about all provisioned clusters or one named cluster.",
    inputSchema: z.object({
      ClusterName: z.string().describe("Only describe the cluster with this name.").optional(),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
      ShowShardDetails: z
        .boolean()
        .describe("Include details about the individual shards.")
        .optional(),
    }),
  }),
  defineTool({
    name: "DescribeEngineVersions",
    description: "Return a list of the available Redis engine versions.",
    inputSchema: z.object({
      EngineVersion: z.string().describe("Only describe this Redis engine version.").optional(),
      ParameterGroupFamily: z
        .string()
        .describe("Only describe versions of this parameter group family.")
        .optional(),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
      DefaultOnly: z
        .boolean()
        .describe("Only return the default version of the engine.")
        .optional(),
    }),
  }),
  defineTool({
    name: "DescribeEvents",
    description: "Return events related to clusters, security groups and parameter groups.",
    inputSchema: z.object({
      SourceName: z.string().describe("Only return events for this source.").optional(),
      SourceType: z
        .enum(["node", "parameter-group", "subnet-group", "cluster", "user", "acl"])
        .describe("Only return events for this source type.")
        .optional(),
      StartTime: z
        .string()
        .describe("Beginning of the time interval, in ISO 8601 format.")
        .optional(),
      EndTime: z.string().describe("End of the time interval, in ISO 8601 format.").optional(),
      Duration: z.number().int().min(1).describe("Minutes worth of events to retrieve.").optional(),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeParameterGroups",
    description: "Return a list of parameter group descriptions.",
    inputSchema: z.object({
      ParameterGroupName: z
        .string()
        .describe("Only describe the parameter group with this name.")
        .optional(),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeParameters",
    description: "Return the detailed parameter list for a particular parameter group.",
    inputSchema: z.object({
      ParameterGroupName: nameSchema.describe("The parameter group to describe."),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeReservedNodes",
    description: "Return information about reserved nodes for this account.",
    inputSchema: z.object({
      ReservationId: z.string().describe("Only show the reservation with this ID.").optional(),
      ReservedNodesOfferingId: z
        .string()
        .describe("Only show reservations matching this offering ID.")
        .optional(),
      NodeType: z.string().describe("Only show reservations of this node type.").optional(),
      Duration: z.string().describe("Only show reservations of this duration.").optional(),
      OfferingType: z.string().describe("Only show reservations of this offering type.").optional(),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeReservedNodesOfferings",
    description: "List available reserved node offerings.",
    inputSchema: z.object({
      ReservedNodesOfferingId: z
        .string()
        .describe("Only show the offering with this identifier.")
        .optional(),
      NodeType: z.string().describe("Only show offerings of this node type.").optional(),
      Duration: z.string().describe("Only show offerings of this duration.").optional(),
      OfferingType: z.string().describe("Only show offerings of this offering type.").optional(),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeServiceUpdates",
    description: "Return details of the service updates.",
    inputSchema: z.object({
      ServiceUpdateName: z.string().describe("The unique ID of the service update.").optional(),
      ClusterNames: z.array(nameSchema).max(20).describe("Cluster names to filter on.").optional(),
      Status: serviceUpdateStatusListSchema,
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeSnapshots",
    description: "Return information about cluster snapshots.",
    inputSchema: z.object({
      ClusterName: z.string().describe("Only describe snapshots of this cluster.").optional(),
      SnapshotName: z.string().describe("Only describe the snapshot with this name.").optional(),
      Source: z
        .string()
        .describe("Filter automated (system) or manual (user) snapshots.")
        .optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema,
      ShowDetail: z
        .boolean()
        .describe("Include the shard configuration in each snapshot description.")
        .optional(),
    }),
  }),
  defineTool({
    name: "DescribeSubnetGroups",
    description: "Return a list of subnet group descriptions.",
    inputSchema: z.object({
      SubnetGroupName: z
        .string()
        .describe("Only describe the subnet group with this name.")
        .optional(),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeUsers",
    description: "Return a list of users, optionally filtered.",
    inputSchema: z.object({
      UserName: z.string().describe("Only describe the user with this name.").optional(),
      Filters: filterListSchema,
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "FailoverShard",
    description: "Fail over a shard; intended for testing application behaviour.",
    inputSchema: z.object({
      ClusterName: nameSchema.describe("The cluster being failed over."),
      ShardName: z.string().min(1).describe("The name of the shard to fail over."),
    }),
  }),
  defineTool({
    name: "ListAllowedNodeTypeUpdates",
    description: "List the node types you can scale to from the cluster's current node type.",
    inputSchema: z.object({
      ClusterName: nameSchema.describe("The cluster whose scale options are listed."),
    }),
  }),
  defineTool({
    name: "ListTags",
    description: "List all tags currently on a named resource.",
    inputSchema: z.object({
      ResourceArn: arnSchema.describe("The resource whose tags are listed."),
    }),
  }),
  defineTool({
    name: "PurchaseReservedNodesOffering",
    description: "Purchase a reserved node offering; reservations are non-refundable.",
    inputSchema: z.object({
      ReservedNodesOfferingId: z
        .string()
        .min(1)
        .describe("The ID of the reserved node offering to purchase."),
      ReservationId: z
        .string()
        .describe("Customer-specified identifier to track this reservation.")
        .optional(),
      NodeCount: z.number().int().min(1).describe("Number of node instances to reserve.").optional(),
      Tags: tagListSchema,
    }),
  }),
  defineTool({
    name: "ResetParameterGroup",
    description: "Reset parameter group parameters to the engine or system default values.",
    inputSchema: z.object({
      ParameterGroupName: nameSchema.describe("The parameter group to reset."),
      AllParameters: z
        .boolean()
        .describe("Reset every parameter instead of only ParameterNames.")
        .optional(),
      ParameterNames: resetParameterNameListSchema.optional(),
    }),
  }),
  defineTool({
    name: "TagResource",
    description: "Add tags to a MemoryDB resource.",
    inputSchema: z.object({
      ResourceArn: arnSchema.describe("The resource to tag."),
      Tags: z.array(tagSchema).max(200).describe("The tags to add to the resource."),
    }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Remove tags from a MemoryDB resource.",
    inputSchema: z.object({
      ResourceArn: arnSchema.describe("The resource to untag."),
      TagKeys: z.array(z.string().min(1)).min(1).describe("The tag keys to remove."),
    }),
  }),
  defineTool({
    name: "UpdateACL",
    description: "Change the list of users that belong to an Access Control List.",
    inputSchema: z.object({
      ACLName: nameSchema.describe("The name of the Access Control List."),
      UserNamesToAdd: userNameListSchema.optional(),
      UserNamesToRemove: userNameListSchema.optional(),
    }),
  }),
  defineTool({
    name: "UpdateCluster",
    description: "Modify the settings for a cluster.",
    inputSchema: z.object({
      ClusterName: nameSchema.describe("The cluster to update."),
      Description: z.string().describe("New description of the cluster.").optional(),
      SecurityGroupIds: securityGroupIdsSchema.optional(),
      MaintenanceWindow: z
        .string()
        .describe("Weekly maintenance window in ddd:hh24:mi-ddd:hh24:mi form.")
        .optional(),
      SnsTopicArn: z.string().describe("The SNS topic ARN to update.").optional(),
      SnsTopicStatus: z
        .string()
        .describe("Status of the SNS notification topic.")
        .optional(),
      ParameterGroupName: z.string().describe("The parameter group to update.").optional(),
      SnapshotWindow: z.string().describe("Daily snapshot window in UTC.").optional(),
      SnapshotRetentionLimit: z
        .number()
        .int()
        .min(0)
        .describe("Days automatic snapshots are retained.")
        .optional(),
      NodeType: z.string().describe("Node type to scale to.").optional(),
      EngineVersion: z.string().describe("Engine version to upgrade to.").optional(),
      ReplicaConfiguration: z
        .object({
          ReplicaCount: z.number().int().min(0).describe("Replicas per shard to scale to."),
        })
        .describe("Replica count configuration.")
        .optional(),
      ShardConfiguration: z
        .object({
          ShardCount: z.number().int().min(1).describe("Number of shards in the cluster."),
        })
        .describe("Shard count configuration.")
        .optional(),
      ACLName: nameSchema.describe("The Access Control List to associate.").optional(),
    }),
  }),
  defineTool({
    name: "UpdateParameterGroup",
    description: "Update the parameters of a parameter group.",
    inputSchema: z.object({
      ParameterGroupName: nameSchema.describe("The parameter group to update."),
      ParameterNameValues: parameterNameValueListSchema,
    }),
  }),
  defineTool({
    name: "UpdateSubnetGroup",
    description: "Update a subnet group.",
    inputSchema: z.object({
      SubnetGroupName: nameSchema.describe("The name of the subnet group."),
      Description: z.string().describe("A description of the subnet group.").optional(),
      SubnetIds: subnetIdentifierListSchema.optional(),
    }),
  }),
  defineTool({
    name: "UpdateUser",
    description: "Change user passwords and/or the access string.",
    inputSchema: z.object({
      UserName: nameSchema.describe("The name of the user."),
      AuthenticationMode: authenticationModeSchema.optional(),
      AccessString: z.string().min(1).describe("Access permissions string for this user.").optional(),
    }),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: MemoryDbClient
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

/** The empty input schema, exported for callers that forward no parameters. */
export { emptyInputSchema };
