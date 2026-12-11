/**
 * Semantic MCP server for Amazon EMR (2009-03-31).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  EmrClient,
  QUERY_PARAMS,
  operationPath,
  type JsonObject,
  type OperationId,
} from "./client";

const idSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Identifier of a cluster, step, Studio, security configuration or notebook execution.");

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name, e.g. arn:aws:iam::123456789012:role/EMR_DefaultRole.");

const identityTypeSchema = z
  .enum(["USER", "GROUP"])
  .describe("Specifies whether the identity is a user or a group.");

const identityFields = {
  IdentityId: idSchema.optional().describe("Globally unique identifier (GUID) of the user or group."),
  IdentityName: idSchema.optional().describe("Name of the user or group."),
};

const jsonObjectSchema = z
  .record(z.string(), z.unknown())
  .describe("Structured JSON object passed through to the API unchanged.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().max(256).optional().describe("Tag value."),
  })
  .describe("A user-defined key-value pair.");

const tagListSchema = z.array(tagSchema).min(1).max(50).describe("One or more tags.");

const stringListSchema = z.array(z.string()).min(1).describe("Non-empty list of strings.");

const clusterIdSchema = idSchema.describe("The unique identifier of the cluster.");

const markerSchema = z
  .string()
  .min(1)
  .describe("Pagination token returned by a previous call.");

const studioIdSchema = idSchema.describe("The ID of the Amazon EMR Studio.");

const releaseLabelSchema = z
  .string()
  .min(1)
  .describe("Amazon EMR release label such as emr-6.10.0.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: EmrClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EmrClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: EmrClient) => Promise<unknown>;
}

let sharedClient: EmrClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EmrClient {
  if (sharedClient === null) {
    sharedClient = new EmrClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: operationPath(spec.name),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: EmrClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const emptyInputSchema = z.object({}).describe("This operation takes no required parameters.");

/**
 * Narrows a payload already validated by a tool's Zod schema to the typed
 * request interface expected by the matching SDK method.
 */
function bodyOf<T extends JsonObject>(input: JsonObject): T {
  return input as T;
}

function queryOf(name: OperationId, input: JsonObject): Record<string, string | number | undefined> {
  const keys = QUERY_PARAMS[name] ?? [];
  const out: Record<string, string | number | undefined> = {};
  for (const key of keys) {
    const value = input[key];
    if (typeof value === "string" || typeof value === "number") {
      out[key] = value;
    }
  }
  return out;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddInstanceFleet",
    description: "Adds an instance fleet to a running Amazon EMR cluster.",
    inputSchema: z.object({ ClusterId: clusterIdSchema, InstanceFleet: jsonObjectSchema }),
    handler: (input, client) => client.addInstanceFleet(bodyOf(input)),
  }),
  defineTool({
    name: "AddInstanceGroups",
    description: "Adds one or more instance groups to a running cluster.",
    inputSchema: z.object({
      InstanceGroups: z.array(jsonObjectSchema).min(1),
      JobFlowId: idSchema.describe("Job flow in which to add the instance groups."),
    }),
    handler: (input, client) => client.addInstanceGroups(bodyOf(input)),
  }),
  defineTool({
    name: "AddJobFlowSteps",
    description: "Adds new steps (up to 256) to a running cluster.",
    inputSchema: z.object({
      JobFlowId: idSchema.describe("A string that uniquely identifies the job flow."),
      Steps: z.array(jsonObjectSchema).min(1).describe("Steps to execute."),
      ExecutionRoleArn: arnSchema.optional(),
    }),
    handler: (input, client) => client.addJobFlowSteps(bodyOf(input)),
  }),
  defineTool({
    name: "AddTags",
    description: "Adds tags to an Amazon EMR resource such as a cluster or Studio.",
    inputSchema: z.object({
      ResourceId: idSchema.describe("The Amazon EMR resource identifier."),
      Tags: tagListSchema,
    }),
    handler: (input, client) => client.addTags(bodyOf(input)),
  }),
  defineTool({
    name: "CancelSteps",
    description: "Cancels a pending or running step in a cluster (idempotent, asynchronous).",
    inputSchema: z.object({
      ClusterId: clusterIdSchema,
      StepIds: stringListSchema.describe("The StepIDs to cancel."),
      StepCancellationOption: z.enum(["SEND_INTERRUPT", "TERMINATE_PROCESS"]).optional(),
    }),
    handler: (input, client) => client.cancelSteps(bodyOf(input)),
  }),
  defineTool({
    name: "CreateSecurityConfiguration",
    description: "Creates a security configuration that can be attached to clusters.",
    inputSchema: z.object({
      Name: z.string().min(1).describe("Name of the security configuration."),
      SecurityConfiguration: z
        .string()
        .min(1)
        .describe("Security configuration details in JSON format."),
    }),
    handler: (input, client) => client.createSecurityConfiguration(bodyOf(input)),
  }),
  defineTool({
    name: "CreateStudio",
    description: "Creates a new Amazon EMR Studio.",
    inputSchema: z.object({
      Name: idSchema.describe("A descriptive name for the Studio."),
      AuthMode: z.enum(["SSO", "IAM"]).describe("Authentication mode of the Studio."),
      VpcId: idSchema.describe("The VPC to associate with the Studio."),
      SubnetIds: z.array(z.string()).min(1).max(5).describe("Subnet IDs of the Studio."),
      ServiceRole: z.string().min(1).describe("IAM role assumed by the Studio."),
      WorkspaceSecurityGroupId: idSchema,
      EngineSecurityGroupId: idSchema,
      DefaultS3Location: z.string().min(1).describe("S3 location for Studio backups."),
      Description: idSchema.optional(),
      UserRole: z.string().min(1).optional(),
      IdpAuthUrl: z.string().min(1).optional(),
      IdpRelayStateParameterName: idSchema.optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createStudio(bodyOf(input)),
  }),
  defineTool({
    name: "CreateStudioSessionMapping",
    description: "Maps a user or group to a Studio and applies a session policy.",
    inputSchema: z.object({
      StudioId: studioIdSchema,
      IdentityType: identityTypeSchema,
      SessionPolicyArn: arnSchema,
      ...identityFields,
    }),
    handler: (input, client) => client.createStudioSessionMapping(bodyOf(input)),
  }),
  defineTool({
    name: "DeleteSecurityConfiguration",
    description: "Deletes a security configuration.",
    inputSchema: z.object({ Name: z.string().min(1).describe("Name of the security configuration.") }),
    handler: (input, client) => client.deleteSecurityConfiguration(bodyOf(input)),
  }),
  defineTool({
    name: "DeleteStudio",
    description: "Removes an Amazon EMR Studio from the Studio metadata store.",
    inputSchema: z.object({ StudioId: studioIdSchema }),
    handler: (input, client) => client.deleteStudio(bodyOf(input)),
  }),
  defineTool({
    name: "DeleteStudioSessionMapping",
    description: "Removes a user or group from an Amazon EMR Studio.",
    inputSchema: z.object({
      StudioId: studioIdSchema,
      IdentityType: identityTypeSchema,
      ...identityFields,
    }),
    handler: (input, client) => client.deleteStudioSessionMapping(bodyOf(input)),
  }),
  defineTool({
    name: "DescribeCluster",
    description: "Provides cluster-level details including status, hardware and software configuration.",
    inputSchema: z.object({ ClusterId: clusterIdSchema }),
    handler: (input, client) => client.describeCluster(bodyOf(input)),
  }),
  defineTool({
    name: "DescribeJobFlows",
    description: "Returns a list of job flows matching the supplied parameters (deprecated API).",
    inputSchema: z.object({
      CreatedAfter: z.string().optional().describe("Return only job flows created after this time."),
      CreatedBefore: z.string().optional().describe("Return only job flows created before this time."),
      JobFlowIds: z.array(z.string()).optional(),
      JobFlowStates: z.array(z.string()).optional(),
    }),
    handler: (input, client) => client.describeJobFlows(bodyOf(input)),
  }),
  defineTool({
    name: "DescribeNotebookExecution",
    description: "Provides details of a notebook execution.",
    inputSchema: z.object({ NotebookExecutionId: idSchema }),
    handler: (input, client) => client.describeNotebookExecution(bodyOf(input)),
  }),
  defineTool({
    name: "DescribeReleaseLabel",
    description: "Provides Amazon EMR release label details and available applications.",
    inputSchema: z.object({
      ReleaseLabel: releaseLabelSchema.optional(),
      NextToken: markerSchema.optional(),
      MaxResults: z.number().int().min(1).max(100).optional(),
    }),
    handler: (input, client) => client.describeReleaseLabel(bodyOf(input)),
  }),
  defineTool({
    name: "DescribeSecurityConfiguration",
    description: "Returns the configuration JSON of a security configuration.",
    inputSchema: z.object({ Name: z.string().min(1).describe("Name of the security configuration.") }),
    handler: (input, client) => client.describeSecurityConfiguration(bodyOf(input)),
  }),
  defineTool({
    name: "DescribeStep",
    description: "Provides more detail about a cluster step.",
    inputSchema: z.object({ ClusterId: clusterIdSchema, StepId: idSchema.describe("The step to describe.") }),
    handler: (input, client) => client.describeStep(bodyOf(input)),
  }),
  defineTool({
    name: "DescribeStudio",
    description: "Returns details for the specified Amazon EMR Studio.",
    inputSchema: z.object({ StudioId: studioIdSchema }),
    handler: (input, client) => client.describeStudio(bodyOf(input)),
  }),
  defineTool({
    name: "GetAutoTerminationPolicy",
    description: "Returns the auto-termination policy for an Amazon EMR cluster.",
    inputSchema: z.object({ ClusterId: clusterIdSchema }),
    handler: (input, client) => client.getAutoTerminationPolicy(bodyOf(input)),
  }),
  defineTool({
    name: "GetBlockPublicAccessConfiguration",
    description: "Returns the account-wide block public access configuration.",
    inputSchema: emptyInputSchema,
    handler: (input, client) => client.getBlockPublicAccessConfiguration(bodyOf(input)),
  }),
  defineTool({
    name: "GetClusterSessionCredentials",
    description: "Provides temporary HTTP basic credentials for cluster endpoints.",
    inputSchema: z.object({ ClusterId: clusterIdSchema, ExecutionRoleArn: arnSchema }),
    handler: (input, client) => client.getClusterSessionCredentials(bodyOf(input)),
  }),
  defineTool({
    name: "GetManagedScalingPolicy",
    description: "Fetches the managed scaling policy attached to a cluster.",
    inputSchema: z.object({ ClusterId: clusterIdSchema }),
    handler: (input, client) => client.getManagedScalingPolicy(bodyOf(input)),
  }),
  defineTool({
    name: "GetStudioSessionMapping",
    description: "Fetches mapping details for a Studio and identity.",
    inputSchema: z.object({
      StudioId: studioIdSchema,
      IdentityType: identityTypeSchema,
      ...identityFields,
    }),
    handler: (input, client) => client.getStudioSessionMapping(bodyOf(input)),
  }),
  defineTool({
    name: "ListBootstrapActions",
    description: "Provides information about the bootstrap actions of a cluster.",
    inputSchema: z.object({ ClusterId: clusterIdSchema, Marker: markerSchema.optional() }),
    handler: (input, client) =>
      client.invoke("ListBootstrapActions", bodyOf(input), undefined, queryOf("ListBootstrapActions", input)),
  }),
  defineTool({
    name: "ListClusters",
    description: "Provides the status of all clusters visible to the account.",
    inputSchema: z.object({
      CreatedAfter: z.string().optional(),
      CreatedBefore: z.string().optional(),
      ClusterStates: z.array(z.string()).optional(),
      Marker: markerSchema.optional(),
    }),
    handler: (input, client) => client.listClusters(bodyOf(input)),
  }),
  defineTool({
    name: "ListInstanceFleets",
    description: "Lists all available details about the instance fleets in a cluster.",
    inputSchema: z.object({ ClusterId: clusterIdSchema, Marker: markerSchema.optional() }),
    handler: (input, client) => client.listInstanceFleets(bodyOf(input)),
  }),
  defineTool({
    name: "ListInstanceGroups",
    description: "Provides all available details about the instance groups in a cluster.",
    inputSchema: z.object({ ClusterId: clusterIdSchema, Marker: markerSchema.optional() }),
    handler: (input, client) => client.listInstanceGroups(bodyOf(input)),
  }),
  defineTool({
    name: "ListInstances",
    description: "Provides information about the running and recently terminated instances.",
    inputSchema: z.object({
      ClusterId: clusterIdSchema,
      InstanceGroupId: idSchema.optional(),
      InstanceGroupTypes: z.array(z.enum(["MASTER", "CORE", "TASK"])).optional(),
      InstanceFleetId: idSchema.optional(),
      InstanceFleetType: z.enum(["MASTER", "CORE", "TASK"]).optional(),
      InstanceStates: z.array(z.string()).optional(),
      Marker: markerSchema.optional(),
    }),
    handler: (input, client) => client.listInstances(bodyOf(input)),
  }),
  defineTool({
    name: "ListNotebookExecutions",
    description: "Provides summaries of all notebook executions, optionally filtered.",
    inputSchema: z.object({
      EditorId: idSchema.optional(),
      Status: z.string().optional(),
      From: z.string().optional(),
      To: z.string().optional(),
      Marker: markerSchema.optional(),
      ExecutionEngineId: idSchema.optional(),
    }),
    handler: (input, client) => client.listNotebookExecutions(bodyOf(input)),
  }),
  defineTool({
    name: "ListReleaseLabels",
    description: "Retrieves release labels of Amazon EMR services in the Region.",
    inputSchema: z.object({
      Filters: z
        .object({ Prefix: z.string().optional(), Application: z.string().optional() })
        .optional(),
      NextToken: markerSchema.optional(),
      MaxResults: z.number().int().min(1).max(100).optional(),
    }),
    handler: (input, client) => client.listReleaseLabels(bodyOf(input)),
  }),
  defineTool({
    name: "ListSecurityConfigurations",
    description: "Lists all security configurations visible to the account.",
    inputSchema: z.object({ Marker: markerSchema.optional() }),
    handler: (input, client) => client.listSecurityConfigurations(bodyOf(input)),
  }),
  defineTool({
    name: "ListSteps",
    description: "Provides a list of steps for the cluster in reverse order.",
    inputSchema: z.object({
      ClusterId: clusterIdSchema,
      StepStates: z.array(z.string()).optional(),
      StepIds: z.array(z.string()).max(10).optional(),
      Marker: markerSchema.optional(),
    }),
    handler: (input, client) => client.listSteps(bodyOf(input)),
  }),
  defineTool({
    name: "ListStudioSessionMappings",
    description: "Returns all user or group session mappings for a Studio.",
    inputSchema: z.object({
      StudioId: studioIdSchema.optional(),
      IdentityType: identityTypeSchema.optional(),
      Marker: markerSchema.optional(),
    }),
    handler: (input, client) => client.listStudioSessionMappings(bodyOf(input)),
  }),
  defineTool({
    name: "ListStudios",
    description: "Returns all Amazon EMR Studios associated with the account.",
    inputSchema: z.object({ Marker: markerSchema.optional() }),
    handler: (input, client) => client.listStudios(bodyOf(input)),
  }),
  defineTool({
    name: "ListSupportedInstanceTypes",
    description: "Lists the instance types that Amazon EMR supports for a release label.",
    inputSchema: z.object({ ReleaseLabel: releaseLabelSchema, Marker: markerSchema.optional() }),
    handler: (input, client) => client.listSupportedInstanceTypes(bodyOf(input)),
  }),
  defineTool({
    name: "ModifyCluster",
    description: "Modifies the number of steps that can run concurrently on a cluster.",
    inputSchema: z.object({
      ClusterId: clusterIdSchema,
      StepConcurrencyLevel: z.number().int().min(1).max(256).optional(),
    }),
    handler: (input, client) => client.modifyCluster(bodyOf(input)),
  }),
  defineTool({
    name: "ModifyInstanceFleet",
    description: "Modifies target On-Demand and Spot capacities of an instance fleet.",
    inputSchema: z.object({ ClusterId: clusterIdSchema, InstanceFleet: jsonObjectSchema }),
    handler: (input, client) => client.modifyInstanceFleet(bodyOf(input)),
  }),
  defineTool({
    name: "ModifyInstanceGroups",
    description: "Modifies node counts and configuration settings of instance groups.",
    inputSchema: z.object({
      ClusterId: clusterIdSchema.optional(),
      InstanceGroups: z.array(jsonObjectSchema).min(1).optional(),
    }),
    handler: (input, client) => client.modifyInstanceGroups(bodyOf(input)),
  }),
  defineTool({
    name: "PutAutoScalingPolicy",
    description: "Creates or updates an automatic scaling policy for an instance group.",
    inputSchema: z.object({
      ClusterId: clusterIdSchema,
      InstanceGroupId: idSchema,
      AutoScalingPolicy: jsonObjectSchema,
    }),
    handler: (input, client) => client.putAutoScalingPolicy(bodyOf(input)),
  }),
  defineTool({
    name: "PutAutoTerminationPolicy",
    description: "Creates or updates an auto-termination policy for a cluster.",
    inputSchema: z.object({
      ClusterId: clusterIdSchema,
      AutoTerminationPolicy: jsonObjectSchema.optional(),
    }),
    handler: (input, client) => client.putAutoTerminationPolicy(bodyOf(input)),
  }),
  defineTool({
    name: "PutBlockPublicAccessConfiguration",
    description: "Creates or updates the account-wide block public access configuration.",
    inputSchema: z.object({ BlockPublicAccessConfiguration: jsonObjectSchema }),
    handler: (input, client) => client.putBlockPublicAccessConfiguration(bodyOf(input)),
  }),
  defineTool({
    name: "PutManagedScalingPolicy",
    description: "Creates or updates a managed scaling policy for a cluster.",
    inputSchema: z.object({ ClusterId: clusterIdSchema, ManagedScalingPolicy: jsonObjectSchema }),
    handler: (input, client) => client.putManagedScalingPolicy(bodyOf(input)),
  }),
  defineTool({
    name: "RemoveAutoScalingPolicy",
    description: "Removes an automatic scaling policy from an instance group.",
    inputSchema: z.object({ ClusterId: clusterIdSchema, InstanceGroupId: idSchema }),
    handler: (input, client) => client.removeAutoScalingPolicy(bodyOf(input)),
  }),
  defineTool({
    name: "RemoveAutoTerminationPolicy",
    description: "Removes an auto-termination policy from a cluster.",
    inputSchema: z.object({ ClusterId: clusterIdSchema }),
    handler: (input, client) => client.removeAutoTerminationPolicy(bodyOf(input)),
  }),
  defineTool({
    name: "RemoveManagedScalingPolicy",
    description: "Removes a managed scaling policy from a cluster.",
    inputSchema: z.object({ ClusterId: clusterIdSchema }),
    handler: (input, client) => client.removeManagedScalingPolicy(bodyOf(input)),
  }),
  defineTool({
    name: "RemoveTags",
    description: "Removes tags from an Amazon EMR resource.",
    inputSchema: z.object({
      ResourceId: idSchema,
      TagKeys: stringListSchema.describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.removeTags(bodyOf(input)),
  }),
  defineTool({
    name: "RunJobFlow",
    description: "Creates and starts running a new cluster (job flow).",
    inputSchema: z.object({
      Name: idSchema.describe("The name of the job flow."),
      Instances: jsonObjectSchema.describe("Specification of the Amazon EC2 instances."),
      LogUri: z.string().optional(),
      ReleaseLabel: releaseLabelSchema.optional(),
      Steps: z.array(jsonObjectSchema).optional(),
      Applications: z.array(jsonObjectSchema).optional(),
      Tags: tagListSchema.optional(),
      ServiceRole: z.string().optional(),
      JobFlowRole: z.string().optional(),
      VisibleToAllUsers: z.boolean().optional(),
    }),
    handler: (input, client) => client.runJobFlow(bodyOf(input)),
  }),
  defineTool({
    name: "SetTerminationProtection",
    description: "Locks or unlocks a cluster so its instances cannot be terminated.",
    inputSchema: z.object({
      JobFlowIds: stringListSchema,
      TerminationProtected: z.boolean(),
    }),
    handler: (input, client) => client.setTerminationProtection(bodyOf(input)),
  }),
  defineTool({
    name: "SetVisibleToAllUsers",
    description: "Sets the VisibleToAllUsers value for an Amazon EMR cluster.",
    inputSchema: z.object({ JobFlowIds: stringListSchema, VisibleToAllUsers: z.boolean() }),
    handler: (input, client) => client.setVisibleToAllUsers(bodyOf(input)),
  }),
  defineTool({
    name: "StartNotebookExecution",
    description: "Starts a notebook execution.",
    inputSchema: z.object({
      ExecutionEngine: jsonObjectSchema,
      ServiceRole: z.string().min(1),
      EditorId: idSchema.optional(),
      RelativePath: z.string().optional(),
      NotebookExecutionName: idSchema.optional(),
      NotebookParams: z.string().optional(),
      NotebookInstanceSecurityGroupId: idSchema.optional(),
      Tags: tagListSchema.optional(),
      NotebookS3Location: jsonObjectSchema.optional(),
      OutputNotebookS3Location: jsonObjectSchema.optional(),
      OutputNotebookFormat: z.enum(["HTML"]).optional(),
      EnvironmentVariables: z.record(z.string(), z.string()).optional(),
    }),
    handler: (input, client) => client.startNotebookExecution(bodyOf(input)),
  }),
  defineTool({
    name: "StopNotebookExecution",
    description: "Stops a notebook execution.",
    inputSchema: z.object({ NotebookExecutionId: idSchema }),
    handler: (input, client) => client.stopNotebookExecution(bodyOf(input)),
  }),
  defineTool({
    name: "TerminateJobFlows",
    description: "Shuts down a list of clusters (job flows).",
    inputSchema: z.object({ JobFlowIds: stringListSchema.describe("Job flows to shut down.") }),
    handler: (input, client) => client.terminateJobFlows(bodyOf(input)),
  }),
  defineTool({
    name: "UpdateStudio",
    description: "Updates an Amazon EMR Studio configuration.",
    inputSchema: z.object({
      StudioId: studioIdSchema,
      Name: idSchema.optional(),
      Description: idSchema.optional(),
      SubnetIds: z.array(z.string()).max(5).optional(),
      DefaultS3Location: z.string().optional(),
    }),
    handler: (input, client) => client.updateStudio(bodyOf(input)),
  }),
  defineTool({
    name: "UpdateStudioSessionMapping",
    description: "Updates the session policy attached to a Studio identity.",
    inputSchema: z.object({
      StudioId: studioIdSchema,
      IdentityType: identityTypeSchema,
      SessionPolicyArn: arnSchema,
      ...identityFields,
    }),
    handler: (input, client) => client.updateStudioSessionMapping(bodyOf(input)),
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
  client?: EmrClient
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
