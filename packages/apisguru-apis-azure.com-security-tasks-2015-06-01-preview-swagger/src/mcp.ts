import { z } from "zod";
import {
  ApiError,
  SecurityTasksClient,
  type SecurityTask,
  type SecurityTaskList,
  type TaskUpdateActionType,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Security Center tasks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-tasks-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .regex(
    /^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/,
    "Azure subscription ID must be a GUID"
  )
  .describe("Azure subscription ID.");
const ascLocationSchema = z
  .string()
  .min(1)
  .describe("The location where ASC stores the data of the subscription, retrieved from Get locations.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Resource group name must match ^[-\\w\\._\\(\\)]+$")
  .describe("The name of the resource group within the user's subscription (case insensitive).");
const taskNameSchema = z.string().min(1).describe("Name of the task object, which is a GUID.");
const taskUpdateActionTypeSchema = z
  .enum(["Activate", "Dismiss", "Start", "Resolve", "Close"])
  .describe("Type of the action to do on the task.");
const filterSchema = z.string().optional().describe("OData filter. Optional.");

const listByHomeRegionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, ascLocation: ascLocationSchema, filter: filterSchema })
  .strict();

const subscriptionLevelTaskSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    ascLocation: ascLocationSchema,
    taskName: taskNameSchema,
  })
  .strict();

const subscriptionLevelTaskUpdateSchema = subscriptionLevelTaskSchema
  .extend({ taskUpdateActionType: taskUpdateActionTypeSchema })
  .strict();

const listTasksSchema = z.object({ subscriptionId: subscriptionIdSchema, filter: filterSchema }).strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    filter: filterSchema,
  })
  .strict();

const resourceGroupLevelTaskSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    taskName: taskNameSchema,
  })
  .strict();

const resourceGroupLevelTaskUpdateSchema = resourceGroupLevelTaskSchema
  .extend({ taskUpdateActionType: taskUpdateActionTypeSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SecurityTasksClient): readonly McpTool[] {
  return [
    {
      name: "tasks_list_by_home_region",
      description:
        "Recommended tasks that will help improve the security of the subscription proactively, filtered by the ASC home region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks",
      operationId: "Tasks_ListByHomeRegion",
      inputSchema: listByHomeRegionSchema,
      handler: (input) =>
        run(
          listByHomeRegionSchema,
          input,
          async (parsed): Promise<SecurityTaskList> =>
            client.listTasksByHomeRegion(parsed.subscriptionId, parsed.ascLocation, { filter: parsed.filter })
        ),
    },
    {
      name: "tasks_get_subscription_level_task",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}",
      operationId: "Tasks_GetSubscriptionLevelTask",
      inputSchema: subscriptionLevelTaskSchema,
      handler: (input) =>
        run(
          subscriptionLevelTaskSchema,
          input,
          async (parsed): Promise<SecurityTask> =>
            client.getSubscriptionLevelTask(parsed.subscriptionId, parsed.ascLocation, parsed.taskName)
        ),
    },
    {
      name: "tasks_update_subscription_level_task_state",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}",
      operationId: "Tasks_UpdateSubscriptionLevelTaskState",
      inputSchema: subscriptionLevelTaskUpdateSchema,
      handler: (input) =>
        run(subscriptionLevelTaskUpdateSchema, input, async (parsed): Promise<null> => {
          await client.updateSubscriptionLevelTaskState(
            parsed.subscriptionId,
            parsed.ascLocation,
            parsed.taskName,
            parsed.taskUpdateActionType as TaskUpdateActionType
          );
          return null;
        }),
    },
    {
      name: "tasks_list",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/tasks",
      operationId: "Tasks_List",
      inputSchema: listTasksSchema,
      handler: (input) =>
        run(
          listTasksSchema,
          input,
          async (parsed): Promise<SecurityTaskList> =>
            client.listTasks(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "tasks_list_by_resource_group",
      description:
        "Recommended tasks that will help improve the security of the subscription proactively, scoped to a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks",
      operationId: "Tasks_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<SecurityTaskList> =>
            client.listTasksByResourceGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "tasks_get_resource_group_level_task",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}",
      operationId: "Tasks_GetResourceGroupLevelTask",
      inputSchema: resourceGroupLevelTaskSchema,
      handler: (input) =>
        run(
          resourceGroupLevelTaskSchema,
          input,
          async (parsed): Promise<SecurityTask> =>
            client.getResourceGroupLevelTask(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.taskName
            )
        ),
    },
    {
      name: "tasks_update_resource_group_level_task_state",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}",
      operationId: "Tasks_UpdateResourceGroupLevelTaskState",
      inputSchema: resourceGroupLevelTaskUpdateSchema,
      handler: (input) =>
        run(resourceGroupLevelTaskUpdateSchema, input, async (parsed): Promise<null> => {
          await client.updateResourceGroupLevelTaskState(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ascLocation,
            parsed.taskName,
            parsed.taskUpdateActionType as TaskUpdateActionType
          );
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SecurityTasksClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SecurityTasksClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SecurityTasksClient());
