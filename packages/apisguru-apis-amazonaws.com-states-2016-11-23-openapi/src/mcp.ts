/**
 * Semantic MCP server for the AWS Step Functions API (2016-11-23).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  StepFunctionsClient,
  targetPath,
  type CreateActivityInput,
  type CreateStateMachineAliasInput,
  type CreateStateMachineInput,
  type DeleteActivityInput,
  type DeleteStateMachineAliasInput,
  type DeleteStateMachineInput,
  type DeleteStateMachineVersionInput,
  type DescribeActivityInput,
  type DescribeExecutionInput,
  type DescribeMapRunInput,
  type DescribeStateMachineAliasInput,
  type DescribeStateMachineForExecutionInput,
  type DescribeStateMachineInput,
  type GetActivityTaskInput,
  type GetExecutionHistoryInput,
  type JsonObject,
  type ListExecutionsInput,
  type ListMapRunsInput,
  type ListStateMachineAliasesInput,
  type ListStateMachineVersionsInput,
  type ListTagsForResourceInput,
  type OperationId,
  type PageInput,
  type PublishStateMachineVersionInput,
  type SendTaskFailureInput,
  type SendTaskHeartbeatInput,
  type SendTaskSuccessInput,
  type StartExecutionInput,
  type StartSyncExecutionInput,
  type StopExecutionInput,
  type TagResourceInput,
  type UntagResourceInput,
  type UpdateMapRunInput,
  type UpdateStateMachineAliasInput,
  type UpdateStateMachineInput,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Amazon Resource Name identifying the Step Functions resource.");

const longArnSchema = z
  .string()
  .min(1)
  .max(2000)
  .describe("Amazon Resource Name identifying a Map Run or state machine version.");

const taskTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Opaque task token issued when a task is assigned to a worker.");

const nameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("Friendly resource or execution name.");

const definitionSchema = z
  .string()
  .min(1)
  .max(1048576)
  .describe("Amazon States Language definition serialized as JSON text.");

const stateMachineTypeSchema = z
  .enum(["STANDARD", "EXPRESS"])
  .describe("Workflow type: STANDARD for durable executions, EXPRESS for high volume.");

const executionStatusSchema = z
  .enum(["RUNNING", "SUCCEEDED", "FAILED", "TIMED_OUT", "ABORTED"])
  .describe("Execution status used as a list filter.");

const loggingConfigurationSchema = z
  .object({
    level: z.enum(["ALL", "ERROR", "FATAL", "OFF"]).optional().describe("Category of history events to log."),
    includeExecutionData: z.boolean().optional().describe("Whether payload data is included in logs."),
    destinations: z
      .array(
        z.object({
          cloudWatchLogsLogGroup: z
            .object({ logGroupArn: z.string().min(1).describe("CloudWatch log group ARN ending with :*.") })
            .optional(),
        })
      )
      .max(1)
      .optional()
      .describe("Where execution history events are logged, limited to one destination."),
  })
  .describe("CloudWatch Logs options for a state machine.");

const tracingConfigurationSchema = z
  .object({ enabled: z.boolean().optional().describe("Whether X-Ray tracing is enabled.") })
  .describe("X-Ray tracing settings for a state machine.");

const tagSchema = z
  .object({
    key: z.string().min(1).max(128).optional().describe("Tag key."),
    value: z.string().max(256).optional().describe("Tag value, may be empty."),
  })
  .describe("A key/value tag.");

const tagsSchema = z.array(tagSchema).max(200).describe("Tags to attach to the resource.");

const routingConfigurationSchema = z
  .array(
    z.object({
      stateMachineVersionArn: arnSchema,
      weight: z.number().int().min(0).max(100).describe("Percentage of traffic routed to this version."),
    })
  )
  .min(1)
  .max(2)
  .describe("Up to two state machine versions with the traffic percentage each receives.");

const pageFields = {
  maxResults: z
    .number()
    .int()
    .min(0)
    .max(1000)
    .optional()
    .describe("Maximum number of results per call, 0 uses the service default."),
  nextToken: z
    .string()
    .min(1)
    .max(1024)
    .optional()
    .describe("Opaque pagination token from a previous truncated response."),
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown, client?: StepFunctionsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodType<unknown>> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: StepFunctionsClient) => Promise<unknown>;
}

let sharedClient: StepFunctionsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): StepFunctionsClient {
  if (sharedClient === null) {
    sharedClient = new StepFunctionsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodType<unknown>>(operationId: OperationId, spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: targetPath(operationId),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: StepFunctionsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input);
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool("CreateActivity", {
    name: "CreateActivity",
    description: "Creates an activity that workers poll with GetActivityTask to process tasks.",
    inputSchema: z.object({ name: nameSchema, tags: tagsSchema.optional() }),
    handler: (input, client) => client.createActivity(input as CreateActivityInput),
  }),
  defineTool("CreateStateMachine", {
    name: "CreateStateMachine",
    description: "Creates a state machine from an Amazon States Language definition and IAM role.",
    inputSchema: z.object({
      name: nameSchema,
      definition: definitionSchema,
      roleArn: arnSchema.describe("IAM role ARN that the state machine assumes."),
      type: stateMachineTypeSchema.optional(),
      loggingConfiguration: loggingConfigurationSchema.optional(),
      tags: tagsSchema.optional(),
      tracingConfiguration: tracingConfigurationSchema.optional(),
      publish: z.boolean().optional().describe("Publish version 1 during creation."),
      versionDescription: z.string().max(256).optional().describe("Description of the published version."),
    }),
    handler: (input, client) => client.createStateMachine(input as CreateStateMachineInput),
  }),
  defineTool("CreateStateMachineAlias", {
    name: "CreateStateMachineAlias",
    description: "Creates an alias that routes execution traffic to one or two state machine versions.",
    inputSchema: z.object({
      name: z
        .string()
        .min(1)
        .max(80)
        .describe("Alias name; avoid integers to prevent conflicts with version ARNs."),
      routingConfiguration: routingConfigurationSchema,
      description: z.string().max(256).optional().describe("Human readable alias description."),
    }),
    handler: (input, client) =>
      client.createStateMachineAlias(input as CreateStateMachineAliasInput),
  }),
  defineTool("DeleteActivity", {
    name: "DeleteActivity",
    description: "Deletes an activity so no further tasks can be scheduled for it.",
    inputSchema: z.object({ activityArn: arnSchema }),
    handler: (input, client) => client.deleteActivity(input as DeleteActivityInput),
  }),
  defineTool("DeleteStateMachine", {
    name: "DeleteStateMachine",
    description: "Deletes a state machine together with all of its versions and aliases.",
    inputSchema: z.object({ stateMachineArn: arnSchema }),
    handler: (input, client) => client.deleteStateMachine(input as DeleteStateMachineInput),
  }),
  defineTool("DeleteStateMachineAlias", {
    name: "DeleteStateMachineAlias",
    description: "Deletes a state machine alias; the versions it referenced are kept.",
    inputSchema: z.object({ stateMachineAliasArn: arnSchema }),
    handler: (input, client) =>
      client.deleteStateMachineAlias(input as DeleteStateMachineAliasInput),
  }),
  defineTool("DeleteStateMachineVersion", {
    name: "DeleteStateMachineVersion",
    description: "Deletes a state machine version that is not referenced by any alias.",
    inputSchema: z.object({ stateMachineVersionArn: longArnSchema }),
    handler: (input, client) =>
      client.deleteStateMachineVersion(input as DeleteStateMachineVersionInput),
  }),
  defineTool("DescribeActivity", {
    name: "DescribeActivity",
    description: "Returns the name, ARN and creation date of an activity.",
    inputSchema: z.object({ activityArn: arnSchema }),
    handler: (input, client) => client.describeActivity(input as DescribeActivityInput),
  }),
  defineTool("DescribeExecution", {
    name: "DescribeExecution",
    description: "Returns status, input, output and metadata for an execution.",
    inputSchema: z.object({ executionArn: arnSchema }),
    handler: (input, client) => client.describeExecution(input as DescribeExecutionInput),
  }),
  defineTool("DescribeMapRun", {
    name: "DescribeMapRun",
    description: "Returns configuration, progress and result counts of a Map Run.",
    inputSchema: z.object({ mapRunArn: longArnSchema }),
    handler: (input, client) => client.describeMapRun(input as DescribeMapRunInput),
  }),
  defineTool("DescribeStateMachine", {
    name: "DescribeStateMachine",
    description: "Returns the definition, role, type and configuration of a state machine or version.",
    inputSchema: z.object({ stateMachineArn: arnSchema }),
    handler: (input, client) => client.describeStateMachine(input as DescribeStateMachineInput),
  }),
  defineTool("DescribeStateMachineAlias", {
    name: "DescribeStateMachineAlias",
    description: "Returns the routing configuration and metadata of a state machine alias.",
    inputSchema: z.object({ stateMachineAliasArn: arnSchema }),
    handler: (input, client) =>
      client.describeStateMachineAlias(input as DescribeStateMachineAliasInput),
  }),
  defineTool("DescribeStateMachineForExecution", {
    name: "DescribeStateMachineForExecution",
    description: "Returns the state machine definition and role used by an execution.",
    inputSchema: z.object({ executionArn: arnSchema }),
    handler: (input, client) =>
      client.describeStateMachineForExecution(input as DescribeStateMachineForExecutionInput),
  }),
  defineTool("GetActivityTask", {
    name: "GetActivityTask",
    description: "Long polls for a task scheduled for an activity and returns its task token.",
    inputSchema: z.object({
      activityArn: arnSchema,
      workerName: z.string().min(1).max(80).optional().describe("Identifier of the polling worker."),
    }),
    handler: (input, client) => client.getActivityTask(input as GetActivityTaskInput),
  }),
  defineTool("GetExecutionHistory", {
    name: "GetExecutionHistory",
    description: "Returns the event history of an execution, optionally newest first.",
    inputSchema: z.object({
      executionArn: arnSchema,
      maxResults: pageFields.maxResults,
      reverseOrder: z.boolean().optional().describe("List events in descending timestamp order."),
      nextToken: pageFields.nextToken,
      includeExecutionData: z
        .boolean()
        .optional()
        .describe("Whether event input and output payloads are returned."),
    }),
    handler: (input, client) => client.getExecutionHistory(input as GetExecutionHistoryInput),
  }),
  defineTool("ListActivities", {
    name: "ListActivities",
    description: "Lists the activities registered in the account and region.",
    inputSchema: z.object(pageFields),
    handler: (input, client) => client.listActivities(input as PageInput),
  }),
  defineTool("ListExecutions", {
    name: "ListExecutions",
    description: "Lists executions of a state machine, alias, version or Map Run, newest first.",
    inputSchema: z.object({
      stateMachineArn: arnSchema.optional(),
      statusFilter: executionStatusSchema.optional(),
      mapRunArn: longArnSchema.optional(),
      ...pageFields,
    }),
    handler: (input, client) => client.listExecutions(input as ListExecutionsInput),
  }),
  defineTool("ListMapRuns", {
    name: "ListMapRuns",
    description: "Lists the Map Runs started by a given state machine execution.",
    inputSchema: z.object({ executionArn: arnSchema, ...pageFields }),
    handler: (input, client) => client.listMapRuns(input as ListMapRunsInput),
  }),
  defineTool("ListStateMachineAliases", {
    name: "ListStateMachineAliases",
    description: "Lists aliases of a state machine or version, most recently created first.",
    inputSchema: z.object({ stateMachineArn: arnSchema, ...pageFields }),
    handler: (input, client) =>
      client.listStateMachineAliases(input as ListStateMachineAliasesInput),
  }),
  defineTool("ListStateMachineVersions", {
    name: "ListStateMachineVersions",
    description: "Lists versions of a state machine in descending creation order.",
    inputSchema: z.object({ stateMachineArn: arnSchema, ...pageFields }),
    handler: (input, client) =>
      client.listStateMachineVersions(input as ListStateMachineVersionsInput),
  }),
  defineTool("ListStateMachines", {
    name: "ListStateMachines",
    description: "Lists the state machines registered in the account and region.",
    inputSchema: z.object(pageFields),
    handler: (input, client) => client.listStateMachines(input as PageInput),
  }),
  defineTool("ListTagsForResource", {
    name: "ListTagsForResource",
    description: "Lists the tags attached to a state machine or activity.",
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceInput),
  }),
  defineTool("PublishStateMachineVersion", {
    name: "PublishStateMachineVersion",
    description: "Publishes an immutable version from the current revision of a state machine.",
    inputSchema: z.object({
      stateMachineArn: arnSchema,
      revisionId: z
        .string()
        .optional()
        .describe("Only publish when the current revision matches this ID, or INITIAL."),
      description: z.string().max(256).optional().describe("Description of the published version."),
    }),
    handler: (input, client) =>
      client.publishStateMachineVersion(input as PublishStateMachineVersionInput),
  }),
  defineTool("SendTaskFailure", {
    name: "SendTaskFailure",
    description: "Reports that the task identified by the task token failed.",
    inputSchema: z.object({
      taskToken: taskTokenSchema,
      error: z.string().max(256).optional().describe("Error code of the failure."),
      cause: z.string().max(32768).optional().describe("Detailed explanation of the failure."),
    }),
    handler: (input, client) => client.sendTaskFailure(input as SendTaskFailureInput),
  }),
  defineTool("SendTaskHeartbeat", {
    name: "SendTaskHeartbeat",
    description: "Reports that the task identified by the task token is still making progress.",
    inputSchema: z.object({ taskToken: taskTokenSchema }),
    handler: (input, client) => client.sendTaskHeartbeat(input as SendTaskHeartbeatInput),
  }),
  defineTool("SendTaskSuccess", {
    name: "SendTaskSuccess",
    description: "Reports that the task identified by the task token completed successfully.",
    inputSchema: z.object({
      taskToken: taskTokenSchema,
      output: z.string().max(262144).describe("JSON output of the task."),
    }),
    handler: (input, client) => client.sendTaskSuccess(input as SendTaskSuccessInput),
  }),
  defineTool("StartExecution", {
    name: "StartExecution",
    description: "Starts an asynchronous state machine execution.",
    inputSchema: z.object({
      stateMachineArn: arnSchema,
      name: nameSchema.optional(),
      input: z.string().max(262144).optional().describe("JSON input passed to the execution."),
      traceHeader: z.string().max(256).optional().describe("X-Ray trace header for the execution."),
    }),
    handler: (input, client) => client.startExecution(input as StartExecutionInput),
  }),
  defineTool("StartSyncExecution", {
    name: "StartSyncExecution",
    description: "Starts a synchronous Express workflow execution and waits for its result.",
    inputSchema: z.object({
      stateMachineArn: arnSchema,
      name: nameSchema.optional(),
      input: z.string().max(262144).optional().describe("JSON input passed to the execution."),
      traceHeader: z.string().max(256).optional().describe("X-Ray trace header for the execution."),
    }),
    handler: (input, client) => client.startSyncExecution(input as StartSyncExecutionInput),
  }),
  defineTool("StopExecution", {
    name: "StopExecution",
    description: "Stops a running execution, optionally recording an error and cause.",
    inputSchema: z.object({
      executionArn: arnSchema,
      error: z.string().max(256).optional().describe("Error code recorded on the execution."),
      cause: z.string().max(32768).optional().describe("Explanation recorded on the execution."),
    }),
    handler: (input, client) => client.stopExecution(input as StopExecutionInput),
  }),
  defineTool("TagResource", {
    name: "TagResource",
    description: "Adds tags to a Step Functions state machine or activity.",
    inputSchema: z.object({ resourceArn: arnSchema, tags: tagsSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceInput),
  }),
  defineTool("UntagResource", {
    name: "UntagResource",
    description: "Removes tags with the given keys from a Step Functions resource.",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).min(1).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceInput),
  }),
  defineTool("UpdateMapRun", {
    name: "UpdateMapRun",
    description: "Updates concurrency and failure tolerance of an in-progress Map Run.",
    inputSchema: z.object({
      mapRunArn: longArnSchema,
      maxConcurrency: z.number().int().min(0).optional().describe("Maximum parallel child executions."),
      toleratedFailurePercentage: z
        .number()
        .min(0)
        .max(100)
        .optional()
        .describe("Percentage of failed items tolerated before the Map Run fails."),
      toleratedFailureCount: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Number of failed items tolerated before the Map Run fails."),
    }),
    handler: (input, client) => client.updateMapRun(input as UpdateMapRunInput),
  }),
  defineTool("UpdateStateMachine", {
    name: "UpdateStateMachine",
    description: "Updates the definition, role, logging or tracing of a state machine.",
    inputSchema: z.object({
      stateMachineArn: arnSchema,
      definition: definitionSchema.optional(),
      roleArn: arnSchema.optional(),
      loggingConfiguration: loggingConfigurationSchema.optional(),
      tracingConfiguration: tracingConfigurationSchema.optional(),
      publish: z.boolean().optional().describe("Publish a new version after updating."),
      versionDescription: z.string().max(256).optional().describe("Description of the published version."),
    }),
    handler: (input, client) => client.updateStateMachine(input as UpdateStateMachineInput),
  }),
  defineTool("UpdateStateMachineAlias", {
    name: "UpdateStateMachineAlias",
    description: "Updates the description or routing configuration of a state machine alias.",
    inputSchema: z.object({
      stateMachineAliasArn: arnSchema,
      description: z.string().max(256).optional().describe("New alias description."),
      routingConfiguration: routingConfigurationSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateStateMachineAlias(input as UpdateStateMachineAliasInput),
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
  client?: StepFunctionsClient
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
