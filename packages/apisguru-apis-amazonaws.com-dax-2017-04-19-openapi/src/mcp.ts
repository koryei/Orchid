/**
 * Semantic MCP server for Amazon DynamoDB Accelerator (DAX), API version
 * 2017-04-19.
 *
 * Every operation of the OpenAPI document is exposed as exactly one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import { DaxClient, TARGET_PATH, type JsonObject } from "./client";

const clusterNameSchema = z
  .string()
  .min(1)
  .max(20)
  .describe("Cluster identifier, stored as a lowercase string, 1-20 characters.");

const nodeTypeSchema = z
  .string()
  .min(1)
  .describe("Compute and memory capacity of the nodes in the cluster.");

const replicationFactorSchema = z
  .number()
  .int()
  .min(1)
  .max(10)
  .describe("Number of nodes in the DAX cluster.");

const availabilityZoneListSchema = z
  .array(z.string().min(1))
  .describe("Availability Zones in which the cluster nodes reside.");

const securityGroupIdListSchema = z
  .array(z.string().min(1))
  .describe("Security group IDs assigned to each node in the cluster.");

const subnetIdListSchema = z
  .array(z.string().min(1))
  .describe("VPC subnet IDs for the subnet group.");

const parameterGroupNameSchema = z
  .string()
  .min(1)
  .describe("Name of the parameter group.");

const subnetGroupNameSchema = z.string().min(1).describe("Name of the subnet group.");

const arnSchema = z.string().min(1).describe("Amazon Resource Name (ARN) of the DAX resource.");

const nextTokenSchema = z
  .string()
  .describe("Pagination token returned by a previous request.");

const maxResultsSchema = z
  .number()
  .int()
  .min(20)
  .max(100)
  .describe("Maximum number of results to include in the response, 20-100.");

const tagListSchema = z
  .array(
    z.object({
      Key: z.string().min(1).describe("Tag key."),
      Value: z.string().describe("Tag value.").optional(),
    })
  )
  .describe("List of key/value tags.");

const sseSpecificationSchema = z
  .object({
    Enabled: z
      .boolean()
      .describe("Whether server-side encryption is enabled on the cluster."),
  })
  .describe("Settings used to enable server-side encryption.");

const clusterEndpointEncryptionTypeSchema = z
  .enum(["NONE", "TLS"])
  .describe("Encryption type the cluster's endpoint supports.");

const parameterNameValueListSchema = z
  .array(
    z.object({
      ParameterName: z.string().min(1).describe("Name of the parameter."),
      ParameterValue: z.string().describe("Value of the parameter.").optional(),
    })
  )
  .describe("Array of parameter name/value pairs.");

const sourceTypeSchema = z
  .enum(["CLUSTER", "PARAMETER_GROUP", "SUBNET_GROUP"])
  .describe("The event source to retrieve events for.");

const timestampSchema = z
  .string()
  .describe("Timestamp in ISO 8601 format, for example 2024-01-31T12:00:00Z.");

const emptyInputSchema = z.object({}).describe("This operation takes no parameters.");

const createClusterSchema = z
  .object({
    ClusterName: clusterNameSchema,
    NodeType: nodeTypeSchema,
    Description: z.string().describe("A description of the cluster.").optional(),
    ReplicationFactor: replicationFactorSchema,
    AvailabilityZones: availabilityZoneListSchema.optional(),
    SubnetGroupName: subnetGroupNameSchema
      .describe("Name of the subnet group used for the replication group.")
      .optional(),
    SecurityGroupIds: securityGroupIdListSchema.optional(),
    PreferredMaintenanceWindow: z
      .string()
      .describe("Weekly maintenance window in ddd:hh24:mi-ddd:hh24:mi format.")
      .optional(),
    NotificationTopicArn: z
      .string()
      .describe("ARN of the Amazon SNS topic that receives notifications.")
      .optional(),
    IamRoleArn: arnSchema.describe("IAM role that DAX assumes to access DynamoDB."),
    ParameterGroupName: parameterGroupNameSchema
      .describe("Parameter group associated with the cluster.")
      .optional(),
    Tags: tagListSchema.optional(),
    SSESpecification: sseSpecificationSchema.optional(),
    ClusterEndpointEncryptionType: clusterEndpointEncryptionTypeSchema.optional(),
  })
  .describe("Input for CreateCluster.");

const createParameterGroupSchema = z
  .object({
    ParameterGroupName: parameterGroupNameSchema,
    Description: z.string().describe("A description of the parameter group.").optional(),
  })
  .describe("Input for CreateParameterGroup.");

const createSubnetGroupSchema = z
  .object({
    SubnetGroupName: subnetGroupNameSchema,
    Description: z.string().describe("A description for the subnet group.").optional(),
    SubnetIds: subnetIdListSchema,
  })
  .describe("Input for CreateSubnetGroup.");

const decreaseReplicationFactorSchema = z
  .object({
    ClusterName: clusterNameSchema.describe("Cluster from which nodes are removed."),
    NewReplicationFactor: replicationFactorSchema.describe("New number of nodes."),
    AvailabilityZones: availabilityZoneListSchema
      .describe("Availability Zones from which to remove nodes.")
      .optional(),
    NodeIdsToRemove: z
      .array(z.string().min(1))
      .describe("Unique identifiers of the nodes to remove.")
      .optional(),
  })
  .describe("Input for DecreaseReplicationFactor.");

const deleteClusterSchema = z
  .object({ ClusterName: clusterNameSchema.describe("Name of the cluster to delete.") })
  .describe("Input for DeleteCluster.");

const deleteParameterGroupSchema = z
  .object({ ParameterGroupName: parameterGroupNameSchema.describe("Group to delete.") })
  .describe("Input for DeleteParameterGroup.");

const deleteSubnetGroupSchema = z
  .object({ SubnetGroupName: subnetGroupNameSchema.describe("Subnet group to delete.") })
  .describe("Input for DeleteSubnetGroup.");

const describeClustersSchema = z
  .object({
    ClusterNames: z
      .array(clusterNameSchema)
      .describe("Names of the DAX clusters being described.")
      .optional(),
    MaxResults: maxResultsSchema.optional(),
    NextToken: nextTokenSchema.optional(),
  })
  .describe("Input for DescribeClusters.");

const describeDefaultParametersSchema = z
  .object({ MaxResults: maxResultsSchema.optional(), NextToken: nextTokenSchema.optional() })
  .describe("Input for DescribeDefaultParameters.");

const describeEventsSchema = z
  .object({
    SourceName: z
      .string()
      .describe("Identifier of the event source; all sources when omitted.")
      .optional(),
    SourceType: sourceTypeSchema.optional(),
    StartTime: timestampSchema.describe("Beginning of the interval.").optional(),
    EndTime: timestampSchema.describe("End of the interval.").optional(),
    Duration: z
      .number()
      .int()
      .min(1)
      .describe("Number of minutes' worth of events to retrieve.")
      .optional(),
    MaxResults: maxResultsSchema.optional(),
    NextToken: nextTokenSchema.optional(),
  })
  .describe("Input for DescribeEvents.");

const describeParameterGroupsSchema = z
  .object({
    ParameterGroupNames: z
      .array(parameterGroupNameSchema)
      .describe("Names of the parameter groups.")
      .optional(),
    MaxResults: maxResultsSchema.optional(),
    NextToken: nextTokenSchema.optional(),
  })
  .describe("Input for DescribeParameterGroups.");

const describeParametersSchema = z
  .object({
    ParameterGroupName: parameterGroupNameSchema,
    Source: z.string().describe("How the parameter is defined, e.g. system.").optional(),
    MaxResults: maxResultsSchema.optional(),
    NextToken: nextTokenSchema.optional(),
  })
  .describe("Input for DescribeParameters.");

const describeSubnetGroupsSchema = z
  .object({
    SubnetGroupNames: z
      .array(subnetGroupNameSchema)
      .describe("Names of the subnet groups.")
      .optional(),
    MaxResults: maxResultsSchema.optional(),
    NextToken: nextTokenSchema.optional(),
  })
  .describe("Input for DescribeSubnetGroups.");

const increaseReplicationFactorSchema = z
  .object({
    ClusterName: clusterNameSchema.describe("Cluster that receives additional nodes."),
    NewReplicationFactor: replicationFactorSchema.describe("New number of nodes."),
    AvailabilityZones: availabilityZoneListSchema.optional(),
  })
  .describe("Input for IncreaseReplicationFactor.");

const listTagsSchema = z
  .object({
    ResourceName: arnSchema.describe("DAX resource whose tags are listed."),
    NextToken: nextTokenSchema.optional(),
  })
  .describe("Input for ListTags.");

const rebootNodeSchema = z
  .object({
    ClusterName: clusterNameSchema.describe("Cluster containing the node to reboot."),
    NodeId: z.string().min(1).describe("System-assigned ID of the node to reboot."),
  })
  .describe("Input for RebootNode.");

const tagResourceSchema = z
  .object({
    ResourceName: arnSchema.describe("DAX resource to tag."),
    Tags: tagListSchema,
  })
  .describe("Input for TagResource.");

const untagResourceSchema = z
  .object({
    ResourceName: arnSchema.describe("DAX resource from which tags are removed."),
    TagKeys: z.array(z.string().min(1)).min(1).describe("Tag keys to remove."),
  })
  .describe("Input for UntagResource.");

const updateClusterSchema = z
  .object({
    ClusterName: clusterNameSchema.describe("Name of the cluster to modify."),
    Description: z.string().describe("Description of the changes.").optional(),
    PreferredMaintenanceWindow: z
      .string()
      .describe("Maintenance window, for example sun:01:00-sun:09:00.")
      .optional(),
    NotificationTopicArn: z.string().describe("ARN that identifies the topic.").optional(),
    NotificationTopicStatus: z
      .string()
      .describe("Current state of the topic: active or inactive.")
      .optional(),
    ParameterGroupName: parameterGroupNameSchema
      .describe("Parameter group for this cluster.")
      .optional(),
    SecurityGroupIds: securityGroupIdListSchema.optional(),
  })
  .describe("Input for UpdateCluster.");

const updateParameterGroupSchema = z
  .object({
    ParameterGroupName: parameterGroupNameSchema,
    ParameterNameValues: parameterNameValueListSchema,
  })
  .describe("Input for UpdateParameterGroup.");

const updateSubnetGroupSchema = z
  .object({
    SubnetGroupName: subnetGroupNameSchema,
    Description: z.string().describe("A description of the subnet group.").optional(),
    SubnetIds: subnetIdListSchema.optional(),
  })
  .describe("Input for UpdateSubnetGroup.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DaxClient) => Promise<unknown>;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DaxClient;
}

let sharedClient: DaxClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DaxClient {
  if (sharedClient === null) {
    sharedClient = new DaxClient();
  }
  return sharedClient;
}

function defineTool(
  name: string,
  description: string,
  inputSchema: z.ZodTypeAny
): McpTool {
  return {
    name,
    description,
    method: "POST",
    path: `${TARGET_PATH}${name}`,
    inputSchema,
    handler: (input: unknown, client?: DaxClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.call(name, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool(
    "CreateCluster",
    "Creates a DAX cluster. All nodes in the cluster run the same DAX caching software.",
    createClusterSchema
  ),
  defineTool(
    "CreateParameterGroup",
    "Creates a parameter group applied to all nodes in a DAX cluster.",
    createParameterGroupSchema
  ),
  defineTool("CreateSubnetGroup", "Creates a new subnet group.", createSubnetGroupSchema),
  defineTool(
    "DecreaseReplicationFactor",
    "Removes one or more nodes from a DAX cluster.",
    decreaseReplicationFactorSchema
  ),
  defineTool(
    "DeleteCluster",
    "Deletes a DAX cluster together with all associated nodes and endpoints.",
    deleteClusterSchema
  ),
  defineTool(
    "DeleteParameterGroup",
    "Deletes the specified parameter group when it is not in use.",
    deleteParameterGroupSchema
  ),
  defineTool("DeleteSubnetGroup", "Deletes a subnet group when it is not in use.", deleteSubnetGroupSchema),
  defineTool(
    "DescribeClusters",
    "Returns information about all provisioned DAX clusters or one named cluster.",
    describeClustersSchema
  ),
  defineTool(
    "DescribeDefaultParameters",
    "Returns the default system parameter information for the DAX caching software.",
    describeDefaultParametersSchema
  ),
  defineTool(
    "DescribeEvents",
    "Returns events related to DAX clusters and parameter groups.",
    describeEventsSchema
  ),
  defineTool(
    "DescribeParameterGroups",
    "Returns a list of parameter group descriptions.",
    describeParameterGroupsSchema
  ),
  defineTool(
    "DescribeParameters",
    "Returns the detailed parameter list for a particular parameter group.",
    describeParametersSchema
  ),
  defineTool(
    "DescribeSubnetGroups",
    "Returns a list of subnet group descriptions.",
    describeSubnetGroupsSchema
  ),
  defineTool(
    "IncreaseReplicationFactor",
    "Adds one or more nodes to a DAX cluster.",
    increaseReplicationFactorSchema
  ),
  defineTool("ListTags", "Lists all of the tags for a DAX cluster.", listTagsSchema),
  defineTool("RebootNode", "Reboots a single node of a DAX cluster.", rebootNodeSchema),
  defineTool("TagResource", "Associates a set of tags with a DAX resource.", tagResourceSchema),
  defineTool(
    "UntagResource",
    "Removes the association of tags from a DAX resource.",
    untagResourceSchema
  ),
  defineTool("UpdateCluster", "Modifies the settings for a DAX cluster.", updateClusterSchema),
  defineTool(
    "UpdateParameterGroup",
    "Modifies the parameters of a parameter group.",
    updateParameterGroupSchema
  ),
  defineTool("UpdateSubnetGroup", "Modifies an existing subnet group.", updateSubnetGroupSchema),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DaxClient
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
