import { z } from "zod";
import {
  ApiError,
  CloudTasksClient,
  type CommonParams,
  type Empty,
  type ListLocationsResponse,
  type ListQueuesResponse,
  type ListTasksResponse,
  type Policy,
  type Queue,
  type Task,
  type TestIamPermissionsResponse,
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

/** Semantic MCP server exposing every operation of the Cloud Tasks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudtasks-v2-openapi";
const SERVER_VERSION = "2.0.0";

const jsonObject = z.record(z.string(), z.unknown());
const responseViewSchema = z
  .enum(["VIEW_UNSPECIFIED", "BASIC", "FULL"])
  .optional()
  .describe("Subset of the Task to return; defaults to BASIC");

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent the response"),
  quotaUser: z.string().max(40).optional().describe("Quota identity for the end user"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)"),
};

const nameSchema = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/P/locations/L/queues/Q/tasks/T");

const deleteTaskInput = z.object({ name: nameSchema, ...commonShape }).strict();

const getTaskInput = z.object({ name: nameSchema, responseView: responseViewSchema, ...commonShape }).strict();

const updateQueueInput = z
  .object({
    name: nameSchema,
    updateMask: z.string().min(1).optional().describe("Fields of the queue to update"),
    body: jsonObject.optional().describe("Queue resource to apply"),
    ...commonShape,
  })
  .strict();

const listLocationsInput = z
  .object({
    name: nameSchema.describe("Resource that owns the locations collection"),
    filter: z.string().min(1).optional().describe("Filter expression, e.g. displayName=tokyo"),
    pageSize: z.number().int().min(1).optional().describe("Maximum number of results"),
    pageToken: z.string().min(1).optional().describe("Token of the page to fetch"),
    ...commonShape,
  })
  .strict();

const pauseQueueInput = z
  .object({ name: nameSchema, body: jsonObject.optional().describe("PauseQueueRequest body"), ...commonShape })
  .strict();

const purgeQueueInput = z
  .object({ name: nameSchema, body: jsonObject.optional().describe("PurgeQueueRequest body"), ...commonShape })
  .strict();

const resumeQueueInput = z
  .object({ name: nameSchema, body: jsonObject.optional().describe("ResumeQueueRequest body"), ...commonShape })
  .strict();

const runTaskInput = z
  .object({ name: nameSchema, body: jsonObject.optional().describe("RunTaskRequest body"), ...commonShape })
  .strict();

const listQueuesInput = z
  .object({
    parent: nameSchema.describe("Location name, e.g. projects/P/locations/L"),
    filter: z.string().min(1).optional().describe("Subset filter over Queue fields"),
    pageSize: z.number().int().min(1).max(9800).optional().describe("Requested page size"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous response"),
    ...commonShape,
  })
  .strict();

const createQueueInput = z
  .object({
    parent: nameSchema.describe("Location where the queue is created"),
    body: jsonObject.optional().describe("Queue resource to create"),
    ...commonShape,
  })
  .strict();

const listTasksInput = z
  .object({
    parent: nameSchema.describe("Queue name, e.g. projects/P/locations/L/queues/Q"),
    pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum page size"),
    pageToken: z.string().min(1).optional().describe("Page token from a previous response"),
    responseView: responseViewSchema,
    ...commonShape,
  })
  .strict();

const createTaskInput = z
  .object({
    parent: nameSchema.describe("Queue that receives the task"),
    body: jsonObject.optional().describe("CreateTaskRequest body"),
    ...commonShape,
  })
  .strict();

const bufferTaskInput = z
  .object({
    queue: nameSchema.describe("Parent queue name"),
    taskId: z.string().min(1).describe("Task id (server-generated when empty)"),
    body: jsonObject.optional().describe("BufferTaskRequest body"),
    ...commonShape,
  })
  .strict();

const resourceInput = (bodyDescription: string): z.ZodTypeAny =>
  z.object({ resource: nameSchema, body: jsonObject.optional().describe(bodyDescription), ...commonShape }).strict();

const getIamPolicyInput = resourceInput("GetIamPolicyRequest body");
const setIamPolicyInput = resourceInput("SetIamPolicyRequest body");
const testIamPermissionsInput = resourceInput("TestIamPermissionsRequest body");

/** The shared query parameters carried by every tool input. */
interface CommonInput {
  readonly xgafv?: string;
  readonly accessToken?: string;
  readonly alt?: string;
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function common(parsed: CommonInput): CommonParams {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudTasksClient): readonly McpTool[] {
  return [
    {
      name: "cloudtasks_tasks_delete",
      description: "Delete a task from a queue that is scheduled or dispatched (DELETE /v2/{name}).",
      method: "DELETE",
      path: "/v2/{name}",
      operationId: "cloudtasks.projects.locations.queues.tasks.delete",
      inputSchema: deleteTaskInput,
      handler: (input) =>
        run(deleteTaskInput, input, async (parsed): Promise<Empty> => client.deleteTask(parsed.name, common(parsed))),
    },
    {
      name: "cloudtasks_tasks_get",
      description: "Get a task by its fully qualified resource name (GET /v2/{name}).",
      method: "GET",
      path: "/v2/{name}",
      operationId: "cloudtasks.projects.locations.queues.tasks.get",
      inputSchema: getTaskInput,
      handler: (input) =>
        run(getTaskInput, input, async (parsed): Promise<Task> =>
          client.getTask(parsed.name, { ...common(parsed), responseView: parsed.responseView })
        ),
    },
    {
      name: "cloudtasks_queues_patch",
      description: "Create the queue if absent or update it when present (PATCH /v2/{name}).",
      method: "PATCH",
      path: "/v2/{name}",
      operationId: "cloudtasks.projects.locations.queues.patch",
      inputSchema: updateQueueInput,
      handler: (input) =>
        run(updateQueueInput, input, async (parsed): Promise<Queue> =>
          client.updateQueue(parsed.name, parsed.body, { ...common(parsed), updateMask: parsed.updateMask })
        ),
    },
    {
      name: "cloudtasks_locations_list",
      description: "List the locations supported by the service (GET /v2/{name}/locations).",
      method: "GET",
      path: "/v2/{name}/locations",
      operationId: "cloudtasks.projects.locations.list",
      inputSchema: listLocationsInput,
      handler: (input) =>
        run(listLocationsInput, input, async (parsed): Promise<ListLocationsResponse> =>
          client.listLocations(parsed.name, {
            ...common(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "cloudtasks_queues_pause",
      description: "Pause a queue so it stops dispatching tasks (POST /v2/{name}:pause).",
      method: "POST",
      path: "/v2/{name}:pause",
      operationId: "cloudtasks.projects.locations.queues.pause",
      inputSchema: pauseQueueInput,
      handler: (input) =>
        run(pauseQueueInput, input, async (parsed): Promise<Queue> =>
          client.pauseQueue(parsed.name, parsed.body, common(parsed))
        ),
    },
    {
      name: "cloudtasks_queues_purge",
      description: "Irreversibly delete every task of a queue (POST /v2/{name}:purge).",
      method: "POST",
      path: "/v2/{name}:purge",
      operationId: "cloudtasks.projects.locations.queues.purge",
      inputSchema: purgeQueueInput,
      handler: (input) =>
        run(purgeQueueInput, input, async (parsed): Promise<Queue> =>
          client.purgeQueue(parsed.name, parsed.body, common(parsed))
        ),
    },
    {
      name: "cloudtasks_queues_resume",
      description: "Resume a paused or disabled queue (POST /v2/{name}:resume).",
      method: "POST",
      path: "/v2/{name}:resume",
      operationId: "cloudtasks.projects.locations.queues.resume",
      inputSchema: resumeQueueInput,
      handler: (input) =>
        run(resumeQueueInput, input, async (parsed): Promise<Queue> =>
          client.resumeQueue(parsed.name, parsed.body, common(parsed))
        ),
    },
    {
      name: "cloudtasks_tasks_run",
      description: "Force a task to run immediately for debugging (POST /v2/{name}:run).",
      method: "POST",
      path: "/v2/{name}:run",
      operationId: "cloudtasks.projects.locations.queues.tasks.run",
      inputSchema: runTaskInput,
      handler: (input) =>
        run(runTaskInput, input, async (parsed): Promise<Task> =>
          client.runTask(parsed.name, parsed.body, common(parsed))
        ),
    },
    {
      name: "cloudtasks_queues_list",
      description: "List queues of a location in lexicographical order (GET /v2/{parent}/queues).",
      method: "GET",
      path: "/v2/{parent}/queues",
      operationId: "cloudtasks.projects.locations.queues.list",
      inputSchema: listQueuesInput,
      handler: (input) =>
        run(listQueuesInput, input, async (parsed): Promise<ListQueuesResponse> =>
          client.listQueues(parsed.parent, {
            ...common(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "cloudtasks_queues_create",
      description: "Create a queue in a location (POST /v2/{parent}/queues).",
      method: "POST",
      path: "/v2/{parent}/queues",
      operationId: "cloudtasks.projects.locations.queues.create",
      inputSchema: createQueueInput,
      handler: (input) =>
        run(createQueueInput, input, async (parsed): Promise<Queue> =>
          client.createQueue(parsed.parent, parsed.body, common(parsed))
        ),
    },
    {
      name: "cloudtasks_tasks_list",
      description: "List the tasks of a queue, optionally choosing a response view (GET /v2/{parent}/tasks).",
      method: "GET",
      path: "/v2/{parent}/tasks",
      operationId: "cloudtasks.projects.locations.queues.tasks.list",
      inputSchema: listTasksInput,
      handler: (input) =>
        run(listTasksInput, input, async (parsed): Promise<ListTasksResponse> =>
          client.listTasks(parsed.parent, {
            ...common(parsed),
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            responseView: parsed.responseView,
          })
        ),
    },
    {
      name: "cloudtasks_tasks_create",
      description: "Create a task and add it to a queue (POST /v2/{parent}/tasks).",
      method: "POST",
      path: "/v2/{parent}/tasks",
      operationId: "cloudtasks.projects.locations.queues.tasks.create",
      inputSchema: createTaskInput,
      handler: (input) =>
        run(createTaskInput, input, async (parsed): Promise<Task> =>
          client.createTask(parsed.parent, parsed.body, common(parsed))
        ),
    },
    {
      name: "cloudtasks_tasks_buffer",
      description: "Buffer a task without an explicit Task message (POST /v2/{queue}/tasks/{taskId}:buffer).",
      method: "POST",
      path: "/v2/{queue}/tasks/{taskId}:buffer",
      operationId: "cloudtasks.projects.locations.queues.tasks.buffer",
      inputSchema: bufferTaskInput,
      handler: (input) =>
        run(bufferTaskInput, input, async (parsed): Promise<Record<string, unknown>> =>
          client.bufferTask(parsed.queue, parsed.taskId, parsed.body, common(parsed))
        ),
    },
    {
      name: "cloudtasks_queues_get_iam_policy",
      description: "Get the IAM access control policy of a queue (POST /v2/{resource}:getIamPolicy).",
      method: "POST",
      path: "/v2/{resource}:getIamPolicy",
      operationId: "cloudtasks.projects.locations.queues.getIamPolicy",
      inputSchema: getIamPolicyInput,
      handler: (input) =>
        run(getIamPolicyInput, input, async (parsed): Promise<Policy> =>
          client.getIamPolicy(parsed.resource, parsed.body, common(parsed))
        ),
    },
    {
      name: "cloudtasks_queues_set_iam_policy",
      description: "Replace the IAM access control policy of a queue (POST /v2/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v2/{resource}:setIamPolicy",
      operationId: "cloudtasks.projects.locations.queues.setIamPolicy",
      inputSchema: setIamPolicyInput,
      handler: (input) =>
        run(setIamPolicyInput, input, async (parsed): Promise<Policy> =>
          client.setIamPolicy(parsed.resource, parsed.body, common(parsed))
        ),
    },
    {
      name: "cloudtasks_queues_test_iam_permissions",
      description: "Return the permissions the caller holds on a queue (POST /v2/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v2/{resource}:testIamPermissions",
      operationId: "cloudtasks.projects.locations.queues.testIamPermissions",
      inputSchema: testIamPermissionsInput,
      handler: (input) =>
        run(testIamPermissionsInput, input, async (parsed): Promise<TestIamPermissionsResponse> =>
          client.testIamPermissions(parsed.resource, parsed.body, common(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudTasksClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudTasksClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudTasksClient());
