import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BufferTaskResponse,
  type ClientOptions,
  type Empty,
  type JsonRecord,
  type ListLocationsResponse,
  type ListQueuesResponse,
  type ListTasksResponse,
  type Policy,
  type Queue,
  type Task,
  type TaskView,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudtasks-v2beta3-openapi";
const SERVER_VERSION = "0.0.1";

const viewSchema = z.enum(["VIEW_UNSPECIFIED", "BASIC", "FULL"]);
const jsonRecordSchema: z.ZodType<JsonRecord> = z.record(z.string(), z.unknown());
const nameSchema = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/P/locations/L/queues/Q or projects/P/locations/L/queues/Q/tasks/T");
const resourceSchema = z
  .string()
  .min(1)
  .describe("Queue resource name, e.g. projects/P/locations/L/queues/Q");
const parentSchema = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. projects/P/locations/L for queues or .../queues/Q for tasks");

const deleteTaskSchema = z.object({ name: nameSchema }).strict();
const getTaskSchema = z.object({ name: nameSchema, responseView: viewSchema.optional() }).strict();
const patchQueueSchema = z
  .object({
    name: nameSchema,
    updateMask: z.string().optional().describe("Field mask of the queue fields being updated"),
    queue: jsonRecordSchema.describe("Queue resource to apply"),
  })
  .strict();
const listLocationsSchema = z
  .object({
    name: nameSchema,
    filter: z.string().optional(),
    pageSize: z.number().int().positive().optional(),
    pageToken: z.string().optional(),
  })
  .strict();
const queueActionSchema = z
  .object({ name: nameSchema, body: jsonRecordSchema.optional() })
  .strict();
const runTaskSchema = z.object({ name: nameSchema, responseView: viewSchema.optional() }).strict();
const listQueuesSchema = z
  .object({
    parent: parentSchema,
    filter: z.string().optional(),
    pageSize: z.number().int().positive().optional(),
    pageToken: z.string().optional(),
    readMask: z.string().optional(),
  })
  .strict();
const createQueueSchema = z.object({ parent: parentSchema, queue: jsonRecordSchema }).strict();
const listTasksSchema = z
  .object({
    parent: parentSchema,
    pageSize: z.number().int().positive().optional(),
    pageToken: z.string().optional(),
    responseView: viewSchema.optional(),
  })
  .strict();
const createTaskSchema = z
  .object({
    parent: parentSchema,
    task: jsonRecordSchema.optional(),
    responseView: viewSchema.optional(),
  })
  .strict();
const bufferTaskSchema = z
  .object({
    queue: resourceSchema,
    taskId: z.string().min(1).describe("Task ID to buffer, or empty for an auto-generated ID"),
    body: jsonRecordSchema.optional(),
  })
  .strict();
const getIamPolicySchema = z
  .object({
    resource: resourceSchema,
    requestedPolicyVersion: z.number().int().nonnegative().optional(),
  })
  .strict();
const setIamPolicySchema = z.object({ resource: resourceSchema, policy: jsonRecordSchema }).strict();
const testIamPermissionsSchema = z
  .object({ resource: resourceSchema, permissions: z.array(z.string().min(1)).min(1) })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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

function queuePayload(body: JsonRecord | undefined): Queue {
  return (body ?? {}) as Queue;
}

function view(value: TaskView | undefined): TaskView | undefined {
  return value;
}

/** Which task names may be addressed by the `{name}` operations. */
function assertTaskName(name: string): string {
  if (!name.includes("/tasks/")) {
    throw new Error("name must address a task: projects/P/locations/L/queues/Q/tasks/T");
  }
  return name;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_task",
      description: "Deletes a task that is scheduled or dispatched from DELETE /v2beta3/{name}.",
      method: "DELETE",
      path: "/v2beta3/{name}",
      operationId: "cloudtasks.projects.locations.queues.tasks.delete",
      inputSchema: deleteTaskSchema,
      handler: (input) =>
        run(deleteTaskSchema, input, async (parsed): Promise<Empty> =>
          client.deleteTask(assertTaskName(parsed.name))
        ),
    },
    {
      name: "get_task",
      description: "Gets a task, optionally choosing the response view, from GET /v2beta3/{name}.",
      method: "GET",
      path: "/v2beta3/{name}",
      operationId: "cloudtasks.projects.locations.queues.tasks.get",
      inputSchema: getTaskSchema,
      handler: (input) =>
        run(getTaskSchema, input, async (parsed): Promise<Task> =>
          client.getTask(assertTaskName(parsed.name), { responseView: view(parsed.responseView) })
        ),
    },
    {
      name: "patch_queue",
      description: "Creates or updates a queue from PATCH /v2beta3/{name}.",
      method: "PATCH",
      path: "/v2beta3/{name}",
      operationId: "cloudtasks.projects.locations.queues.patch",
      inputSchema: patchQueueSchema,
      handler: (input) =>
        run(patchQueueSchema, input, async (parsed): Promise<Queue> =>
          client.patchQueue(parsed.name, queuePayload(parsed.queue), { updateMask: parsed.updateMask })
        ),
    },
    {
      name: "list_locations",
      description: "Lists the supported locations of the service from GET /v2beta3/{name}/locations.",
      method: "GET",
      path: "/v2beta3/{name}/locations",
      operationId: "cloudtasks.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed): Promise<ListLocationsResponse> =>
          client.listLocations(parsed.name, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "pause_queue",
      description: "Pauses a queue so that no tasks are dispatched from POST /v2beta3/{name}:pause.",
      method: "POST",
      path: "/v2beta3/{name}:pause",
      operationId: "cloudtasks.projects.locations.queues.pause",
      inputSchema: queueActionSchema,
      handler: (input) =>
        run(queueActionSchema, input, async (parsed): Promise<Queue> =>
          client.pauseQueue(parsed.name, parsed.body)
        ),
    },
    {
      name: "purge_queue",
      description: "Permanently deletes every task of a queue via POST /v2beta3/{name}:purge.",
      method: "POST",
      path: "/v2beta3/{name}:purge",
      operationId: "cloudtasks.projects.locations.queues.purge",
      inputSchema: queueActionSchema,
      handler: (input) =>
        run(queueActionSchema, input, async (parsed): Promise<Queue> =>
          client.purgeQueue(parsed.name, parsed.body)
        ),
    },
    {
      name: "resume_queue",
      description: "Resumes a paused or disabled queue via POST /v2beta3/{name}:resume.",
      method: "POST",
      path: "/v2beta3/{name}:resume",
      operationId: "cloudtasks.projects.locations.queues.resume",
      inputSchema: queueActionSchema,
      handler: (input) =>
        run(queueActionSchema, input, async (parsed): Promise<Queue> =>
          client.resumeQueue(parsed.name, parsed.body)
        ),
    },
    {
      name: "run_task",
      description: "Forces a task to be dispatched immediately via POST /v2beta3/{name}:run.",
      method: "POST",
      path: "/v2beta3/{name}:run",
      operationId: "cloudtasks.projects.locations.queues.tasks.run",
      inputSchema: runTaskSchema,
      handler: (input) =>
        run(runTaskSchema, input, async (parsed): Promise<Task> =>
          client.runTask(assertTaskName(parsed.name), { responseView: view(parsed.responseView) })
        ),
    },
    {
      name: "list_queues",
      description: "Lists the queues of a location from GET /v2beta3/{parent}/queues.",
      method: "GET",
      path: "/v2beta3/{parent}/queues",
      operationId: "cloudtasks.projects.locations.queues.list",
      inputSchema: listQueuesSchema,
      handler: (input) =>
        run(listQueuesSchema, input, async (parsed): Promise<ListQueuesResponse> =>
          client.listQueues(parsed.parent, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            readMask: parsed.readMask,
          })
        ),
    },
    {
      name: "create_queue",
      description: "Creates a queue in a location via POST /v2beta3/{parent}/queues.",
      method: "POST",
      path: "/v2beta3/{parent}/queues",
      operationId: "cloudtasks.projects.locations.queues.create",
      inputSchema: createQueueSchema,
      handler: (input) =>
        run(createQueueSchema, input, async (parsed): Promise<Queue> =>
          client.createQueue(parsed.parent, queuePayload(parsed.queue))
        ),
    },
    {
      name: "list_tasks",
      description: "Lists the tasks of a queue from GET /v2beta3/{parent}/tasks.",
      method: "GET",
      path: "/v2beta3/{parent}/tasks",
      operationId: "cloudtasks.projects.locations.queues.tasks.list",
      inputSchema: listTasksSchema,
      handler: (input) =>
        run(listTasksSchema, input, async (parsed): Promise<ListTasksResponse> =>
          client.listTasks(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            responseView: view(parsed.responseView),
          })
        ),
    },
    {
      name: "create_task",
      description: "Creates a task in a queue via POST /v2beta3/{parent}/tasks.",
      method: "POST",
      path: "/v2beta3/{parent}/tasks",
      operationId: "cloudtasks.projects.locations.queues.tasks.create",
      inputSchema: createTaskSchema,
      handler: (input) =>
        run(createTaskSchema, input, async (parsed): Promise<Task> =>
          client.createTask(parsed.parent, {
            task: parsed.task as Task | undefined,
            responseView: view(parsed.responseView),
          })
        ),
    },
    {
      name: "buffer_task",
      description: "Creates and buffers a task without a Task message via POST /v2beta3/{queue}/tasks/{taskId}:buffer.",
      method: "POST",
      path: "/v2beta3/{queue}/tasks/{taskId}:buffer",
      operationId: "cloudtasks.projects.locations.queues.tasks.buffer",
      inputSchema: bufferTaskSchema,
      handler: (input) =>
        run(bufferTaskSchema, input, async (parsed): Promise<BufferTaskResponse> =>
          client.bufferTask(parsed.queue, parsed.taskId, parsed.body)
        ),
    },
    {
      name: "get_iam_policy",
      description: "Gets the IAM policy of a queue from POST /v2beta3/{resource}:getIamPolicy.",
      method: "POST",
      path: "/v2beta3/{resource}:getIamPolicy",
      operationId: "cloudtasks.projects.locations.queues.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.getIamPolicy(
            parsed.resource,
            parsed.requestedPolicyVersion === undefined
              ? {}
              : { options: { requestedPolicyVersion: parsed.requestedPolicyVersion } }
          )
        ),
    },
    {
      name: "set_iam_policy",
      description: "Replaces the IAM policy of a queue via POST /v2beta3/{resource}:setIamPolicy.",
      method: "POST",
      path: "/v2beta3/{resource}:setIamPolicy",
      operationId: "cloudtasks.projects.locations.queues.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.setIamPolicy(parsed.resource, { policy: parsed.policy as Policy })
        ),
    },
    {
      name: "test_iam_permissions",
      description: "Returns the subset of permissions held on a queue from POST /v2beta3/{resource}:testIamPermissions.",
      method: "POST",
      path: "/v2beta3/{resource}:testIamPermissions",
      operationId: "cloudtasks.projects.locations.queues.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<TestIamPermissionsResponse> =>
          client.testIamPermissions(parsed.resource, { permissions: parsed.permissions })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
