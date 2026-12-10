import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AddCommentRequest,
  type Assignee,
  type EditTaskRequest,
  type Follower,
  type JsonObject,
  type NewNoteRequest,
  type NewTaskRequest,
  type Target,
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

/** Semantic MCP server exposing every operation of the VTEX Do API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-vtex-do-api-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const reasonSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "PII-compliant accounts only: reason for requesting unmasked data; otherwise masked PII is returned"
  );

const noteIdSchema = z.string().min(1).describe("Note ID, e.g. 654321cba");
const taskIdSchema = z.string().min(1).describe("Task ID, e.g. 123456abc");

const targetSchema = z
  .object({
    id: z.string().describe("Target ID, e.g. an order ID"),
    type: z.string().describe("Target type, e.g. order"),
    url: z.string().optional().describe("Target URL in the VTEX admin"),
  })
  .strict();

const assigneeSchema = z
  .object({
    email: z.string().describe("E-mail of the assignee"),
    id: z.string().nullable().optional().describe("User ID"),
    name: z.string().nullable().optional().describe("User name"),
  })
  .strict();

const followerSchema = z
  .object({
    email: z.string().describe("E-mail of the follower"),
    id: z.string().nullable().optional().describe("User ID"),
    name: z.string().nullable().optional().describe("User name"),
  })
  .strict();

const getNotesInputSchema = z
  .object({
    targetId: z.string().min(1).describe("ID of the order"),
    perPage: z.number().int().min(1).max(30).optional().describe("Number of notes per page (max 30)"),
    page: z.number().int().min(1).optional().describe("Page number to retrieve"),
    reason: reasonSchema,
  })
  .strict();

const newNoteInputSchema = z
  .object({
    target: targetSchema,
    domain: z.string().min(1).describe("Note domain, e.g. oms"),
    description: z
      .string()
      .min(1)
      .max(2000)
      .describe("Note description (max 2000 characters)"),
  })
  .strict();

const getNoteInputSchema = z
  .object({
    noteId: noteIdSchema,
    reason: reasonSchema,
  })
  .strict();

const listTasksInputSchema = z
  .object({
    assigneeEmail: z.string().optional().describe("Filter by assignee e-mail"),
    targetId: z.string().optional().describe("Filter by target ID"),
    context: z.string().optional().describe("Filter by context"),
    page: z.string().optional().describe("Page number"),
    perPage: z.string().optional().describe("Items per page"),
    status: z.string().optional().describe("Filter by status, e.g. open or -Closed"),
  })
  .strict();

const newTaskInputSchema = z
  .object({
    target: z.array(targetSchema).min(1).describe("Targets of the task"),
    domain: z.string().min(1).describe("Task domain, e.g. oms"),
    context: z.string().min(1).describe("Task context, e.g. Marketplace"),
    name: z.string().min(1).describe("Task name"),
    priority: z.string().min(1).describe("Task priority, e.g. Critical"),
    surrogateKey: z.string().min(1).describe("Surrogate key, e.g. 505224-0"),
    description: z.string().min(1).describe("Task description"),
    dueDate: z.string().min(1).describe("Due date, e.g. 2016-03-01"),
    assignee: assigneeSchema,
    followers: z.array(followerSchema).describe("Followers of the task"),
    parentTaskId: z.string().nullable().optional().describe("Parent task ID"),
  })
  .strict();

const getTaskInputSchema = z.object({ taskId: taskIdSchema }).strict();

const editTaskInputSchema = z
  .object({
    taskId: taskIdSchema,
    status: z.string().min(1).describe("New task status, e.g. InProgress or Closed"),
  })
  .strict();

const addCommentInputSchema = z
  .object({
    taskId: taskIdSchema,
    text: z.string().min(1).describe("Comment text"),
  })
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

function toNoteRequest(parsed: z.infer<typeof newNoteInputSchema>): NewNoteRequest {
  return { target: parsed.target, domain: parsed.domain, description: parsed.description };
}

function toTaskRequest(parsed: z.infer<typeof newTaskInputSchema>): NewTaskRequest {
  const assignee: Assignee = parsed.assignee;
  const followers: Follower[] = parsed.followers;
  const target: Target[] = parsed.target;
  return {
    target,
    domain: parsed.domain,
    context: parsed.context,
    name: parsed.name,
    priority: parsed.priority,
    surrogateKey: parsed.surrogateKey,
    description: parsed.description,
    dueDate: parsed.dueDate,
    assignee,
    followers,
    parentTaskId: parsed.parentTaskId,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_notes_by_order_id",
      description:
        "Retrieve the notes attached to a specific order ID, with optional paging (GET /notes).",
      method: "GET",
      path: "/notes",
      operationId: "GetNotesbyorderId",
      inputSchema: getNotesInputSchema,
      handler: (input) =>
        run(getNotesInputSchema, input, async (parsed): Promise<JsonObject> =>
          client.getNotes({
            targetId: parsed.targetId,
            perPage: parsed.perPage,
            page: parsed.page,
            reason: parsed.reason,
          })
        ),
    },
    {
      name: "create_note",
      description:
        "Create a new note for an order. Max 30 notes per order and 2000 characters per description (POST /notes).",
      method: "POST",
      path: "/notes",
      operationId: "NewNote",
      inputSchema: newNoteInputSchema,
      handler: (input) =>
        run(newNoteInputSchema, input, async (parsed): Promise<JsonObject> =>
          client.createNote(toNoteRequest(parsed))
        ),
    },
    {
      name: "get_note",
      description: "Retrieve a single note by its note ID (GET /notes/{noteId}).",
      method: "GET",
      path: "/notes/{noteId}",
      operationId: "GetNote",
      inputSchema: getNoteInputSchema,
      handler: (input) =>
        run(getNoteInputSchema, input, async (parsed): Promise<JsonObject> =>
          client.getNote(parsed.noteId, parsed.reason)
        ),
    },
    {
      name: "list_tasks",
      description:
        "List tasks filtered by assignee, target, context, status or page (GET /tasks).",
      method: "GET",
      path: "/tasks",
      operationId: "Listtasksbyassignee",
      inputSchema: listTasksInputSchema,
      handler: (input) =>
        run(listTasksInputSchema, input, async (parsed): Promise<JsonObject> =>
          client.listTasks({
            assigneeEmail: parsed.assigneeEmail,
            targetId: parsed.targetId,
            context: parsed.context,
            page: parsed.page,
            perPage: parsed.perPage,
            status: parsed.status,
          })
        ),
    },
    {
      name: "create_task",
      description: "Create a new task in VTEX Do (POST /tasks).",
      method: "POST",
      path: "/tasks",
      operationId: "NewTask",
      inputSchema: newTaskInputSchema,
      handler: (input) =>
        run(newTaskInputSchema, input, async (parsed): Promise<JsonObject> =>
          client.createTask(toTaskRequest(parsed))
        ),
    },
    {
      name: "get_task",
      description: "Retrieve a single task by its task ID (GET /tasks/{taskId}).",
      method: "GET",
      path: "/tasks/{taskId}",
      operationId: "GetTask",
      inputSchema: getTaskInputSchema,
      handler: (input) =>
        run(getTaskInputSchema, input, async (parsed): Promise<JsonObject> =>
          client.getTask(parsed.taskId)
        ),
    },
    {
      name: "edit_task",
      description: "Update the status of a task (PUT /tasks/{taskId}).",
      method: "PUT",
      path: "/tasks/{taskId}",
      operationId: "EditTask",
      inputSchema: editTaskInputSchema,
      handler: (input) =>
        run(editTaskInputSchema, input, async (parsed): Promise<JsonObject> => {
          const body: EditTaskRequest = { status: parsed.status };
          return client.editTask(parsed.taskId, body);
        }),
    },
    {
      name: "add_comment",
      description: "Add a comment to a task (POST /tasks/{taskId}/comments).",
      method: "POST",
      path: "/tasks/{taskId}/comments",
      operationId: "AddComment",
      inputSchema: addCommentInputSchema,
      handler: (input) =>
        run(addCommentInputSchema, input, async (parsed): Promise<JsonObject> => {
          const body: AddCommentRequest = { text: parsed.text };
          return client.addComment(parsed.taskId, body);
        }),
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

export type { Assignee, Follower, JsonObject, Target };
