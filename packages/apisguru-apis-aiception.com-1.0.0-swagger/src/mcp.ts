import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Task } from "./client";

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

/** Semantic MCP server exposing every operation of the AIception Interactive API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-aiception.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const taskIdSchema = z
  .object({
    taskId: z.string().min(1).describe("An internal id for the task, as returned by the POST endpoint"),
  })
  .strict();

const imageTaskSchema = z
  .object({
    image_url: z.string().min(1).describe("Public url of the image that will be processed"),
    async: z.boolean().optional().describe("When true (default) the task is queued instead of awaited"),
  })
  .strict();

const artisticImageSchema = z
  .object({
    image_url: z.string().min(1).describe("Public url of the content image"),
    style_url: z.string().min(1).describe("Public url of the style image"),
    async: z.boolean().optional().describe("When true (default) the task is queued instead of awaited"),
  })
  .strict();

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

function imageTaskTool(
  client: OrchidClient,
  name: string,
  description: string,
  path: string,
  operationId: string,
  call: (client: OrchidClient, params: z.infer<typeof imageTaskSchema>) => Promise<Task>
): McpTool {
  return {
    name,
    description,
    method: "POST",
    path,
    operationId,
    inputSchema: imageTaskSchema,
    handler: (input) => run(imageTaskSchema, input, async (parsed) => call(client, parsed)),
  };
}

function taskLookupTool(
  client: OrchidClient,
  name: string,
  description: string,
  path: string,
  operationId: string,
  call: (client: OrchidClient, taskId: string) => Promise<Task>
): McpTool {
  return {
    name,
    description,
    method: "GET",
    path,
    operationId,
    inputSchema: taskIdSchema,
    handler: (input) => run(taskIdSchema, input, async (parsed) => call(client, parsed.taskId)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    imageTaskTool(
      client,
      "create_adult_content_task",
      "Create a task that detects nudity or sexually explicit content in an image from POST /adult_content.",
      "/adult_content",
      "post_adult_content",
      (c, p) => c.createAdultContentTask(p)
    ),
    taskLookupTool(
      client,
      "get_adult_content_task",
      "Fetch the result of an adult_content task by id from GET /adult_content/{taskId}.",
      "/adult_content/{taskId}",
      "get_adult_content",
      (c, id) => c.getAdultContentTask(id)
    ),
    {
      name: "create_artistic_image",
      description:
        "Stylize a content image using a style reference image from POST /artistic_image.",
      method: "POST",
      path: "/artistic_image",
      operationId: "post_artistic_image",
      inputSchema: artisticImageSchema,
      handler: (input) =>
        run(artisticImageSchema, input, async (parsed) => client.createArtisticImage(parsed)),
    },
    taskLookupTool(
      client,
      "get_artistic_image",
      "Fetch the stylized image urls of an artistic_image task by id from GET /artistic_image/{taskId}.",
      "/artistic_image/{taskId}",
      "get_artistic_image",
      (c, id) => c.getArtisticImage(id)
    ),
    imageTaskTool(
      client,
      "create_detect_object_task",
      "Create a task that recognizes the objects in an image from POST /detect_object.",
      "/detect_object",
      "post_detect_object",
      (c, p) => c.createDetectObjectTask(p)
    ),
    taskLookupTool(
      client,
      "get_detect_object_task",
      "Fetch the result of a detect_object task by id from GET /detect_object/{taskId}.",
      "/detect_object/{taskId}",
      "get_detect_object",
      (c, id) => c.getDetectObjectTask(id)
    ),
    imageTaskTool(
      client,
      "create_face_task",
      "Create a task that locates every face in an image from POST /face.",
      "/face",
      "post_face",
      (c, p) => c.createFaceTask(p)
    ),
    taskLookupTool(
      client,
      "get_face_task",
      "Fetch the face locations of a face task by id from GET /face/{taskId}.",
      "/face/{taskId}",
      "get_face",
      (c, id) => c.getFaceTask(id)
    ),
    imageTaskTool(
      client,
      "create_face_age_task",
      "Create a task that approximates the age of the person in an image from POST /face_age.",
      "/face_age",
      "post_face_age",
      (c, p) => c.createFaceAgeTask(p)
    ),
    taskLookupTool(
      client,
      "get_face_age_task",
      "Fetch the age estimate of a face_age task by id from GET /face_age/{taskId}.",
      "/face_age/{taskId}",
      "get_face_age",
      (c, id) => c.getFaceAgeTask(id)
    ),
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
