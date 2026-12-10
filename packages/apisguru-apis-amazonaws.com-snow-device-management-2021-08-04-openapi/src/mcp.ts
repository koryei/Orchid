/**
 * Semantic MCP server for AWS Snow Device Management (2021-08-04).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SnowDeviceManagementClient,
  type CreateTaskInput,
  type DescribeDeviceEc2Input,
  type ExecutionState,
  type JsonObject,
  type TagMap,
  type TaskState,
} from "./client";

const taskIdSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The ID of the task. You can retrieve a task ID by using ListTasks.");

const managedDeviceIdSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The ID of the managed device.");

const resourceArnSchema = z
  .string()
  .min(1)
  .describe("The Amazon Resource Name (ARN) of the device or task.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[a-zA-Z0-9+/=]*$/)
  .describe("A pagination token to continue to the next page of results.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("The maximum number of entries to return per page.");

const tagsSchema = z
  .record(z.string())
  .describe("Metadata assigned to a resource as key/value pairs.");

const executionStateSchema = z
  .enum(["QUEUED", "IN_PROGRESS", "CANCELED", "FAILED", "SUCCEEDED", "REJECTED", "TIMED_OUT"])
  .describe("A structure used to filter executions by their current state.");

const taskStateSchema = z
  .enum(["IN_PROGRESS", "CANCELED", "COMPLETED"])
  .describe("A structure used to filter tasks by their current state.");

const commandSchema = z
  .object({
    reboot: z.object({}).describe("Reboots the device.").optional(),
    unlock: z.object({}).describe("Unlocks the device.").optional(),
  })
  .describe("The command given to the device to execute.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SnowDeviceManagementClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SnowDeviceManagementClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: SnowDeviceManagementClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: SnowDeviceManagementClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SnowDeviceManagementClient {
  if (sharedClient === null) {
    sharedClient = new SnowDeviceManagementClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SnowDeviceManagementClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelTask",
    description: "Sends a cancel request for a specified task that is still queued.",
    method: "POST",
    path: "/task/{taskId}/cancel",
    inputSchema: z.object({ taskId: taskIdSchema }),
    handler: (input, client) => client.cancelTask(input.taskId),
  }),
  defineTool({
    name: "CreateTask",
    description: "Instructs one or more devices to start a task, such as unlocking or rebooting.",
    method: "POST",
    path: "/task",
    inputSchema: z.object({
      clientToken: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[!-~]+$/)
        .describe("A token ensuring that the action is called only once.")
        .optional(),
      command: commandSchema,
      description: z
        .string()
        .min(1)
        .max(128)
        .regex(/^[A-Za-z0-9 _.,!#]*$/)
        .describe("A description of the task and its targets.")
        .optional(),
      tags: tagsSchema.optional(),
      targets: z
        .array(z.string())
        .min(1)
        .max(10)
        .describe("A list of managed device IDs that the task targets."),
    }),
    handler: (input, client) => client.createTask(input as CreateTaskInput),
  }),
  defineTool({
    name: "DescribeDevice",
    description:
      "Checks device-specific information such as device type, software version, IP addresses and lock status.",
    method: "POST",
    path: "/managed-device/{managedDeviceId}/describe",
    inputSchema: z.object({ managedDeviceId: managedDeviceIdSchema }),
    handler: (input, client) => client.describeDevice(input.managedDeviceId),
  }),
  defineTool({
    name: "DescribeDeviceEc2Instances",
    description: "Checks the current state of the Amazon EC2 instances on a managed device.",
    method: "POST",
    path: "/managed-device/{managedDeviceId}/resources/ec2/describe",
    inputSchema: z.object({
      managedDeviceId: managedDeviceIdSchema,
      instanceIds: z
        .array(z.string())
        .describe("A list of instance IDs associated with the managed device."),
    }),
    handler: (input, client) =>
      client.describeDeviceEc2Instances(input.managedDeviceId, {
        instanceIds: input.instanceIds,
      } as DescribeDeviceEc2Input),
  }),
  defineTool({
    name: "DescribeExecution",
    description: "Checks the status of a remote task running on one or more target devices.",
    method: "POST",
    path: "/task/{taskId}/execution/{managedDeviceId}",
    inputSchema: z.object({
      taskId: taskIdSchema,
      managedDeviceId: managedDeviceIdSchema,
    }),
    handler: (input, client) => client.describeExecution(input.taskId, input.managedDeviceId),
  }),
  defineTool({
    name: "DescribeTask",
    description: "Checks the metadata for a given task on a device.",
    method: "POST",
    path: "/task/{taskId}",
    inputSchema: z.object({ taskId: taskIdSchema }),
    handler: (input, client) => client.describeTask(input.taskId),
  }),
  defineTool({
    name: "ListDeviceResources",
    description:
      "Returns a list of the AWS resources available for a device, such as Amazon EC2 instances.",
    method: "GET",
    path: "/managed-device/{managedDeviceId}/resources",
    inputSchema: z.object({
      managedDeviceId: managedDeviceIdSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      type: z
        .string()
        .min(1)
        .max(50)
        .describe("A structure used to filter the results by type of resource.")
        .optional(),
    }),
    handler: (input, client) =>
      client.listDeviceResources(input.managedDeviceId, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        type: input.type,
      }),
  }),
  defineTool({
    name: "ListDevices",
    description:
      "Returns a list of all devices on your AWS account that have Snow Device Management enabled.",
    method: "GET",
    path: "/managed-devices",
    inputSchema: z.object({
      jobId: z
        .string()
        .min(1)
        .max(64)
        .describe("The ID of the job used to order the device.")
        .optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listDevices({
        jobId: input.jobId,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
  }),
  defineTool({
    name: "ListExecutions",
    description: "Returns the status of tasks for one or more target devices.",
    method: "GET",
    path: "/executions#taskId",
    inputSchema: z.object({
      taskId: taskIdSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      state: executionStateSchema.optional(),
    }),
    handler: (input, client) =>
      client.listExecutions({
        taskId: input.taskId,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        state: input.state as ExecutionState | undefined,
      }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns a list of tags for a managed device or task.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds or replaces tags on a device or task.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tags: tagsSchema,
    }),
    handler: (input, client) => client.tagResource(input.resourceArn, { tags: input.tags as TagMap }),
  }),
  defineTool({
    name: "ListTasks",
    description: "Returns a list of tasks that can be filtered by state.",
    method: "GET",
    path: "/tasks",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      state: taskStateSchema.optional(),
    }),
    handler: (input, client) =>
      client.listTasks({
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        state: input.state as TaskState | undefined,
      }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes a tag from a device or task.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z.array(z.string()).describe("The tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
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
  client?: SnowDeviceManagementClient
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
