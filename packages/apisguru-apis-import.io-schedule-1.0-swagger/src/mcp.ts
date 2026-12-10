import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Schedule } from "./client";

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

/** Semantic MCP server exposing every operation of the import.io Schedule API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-import.io-schedule-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const listSchema = z.object({}).strict();

const createSchema = z
  .object({
    extractorId: z.string().min(1).describe("Identifier of the extractor to schedule"),
    interval: z.string().min(1).describe("Cron expression, e.g. 15 * * * *"),
    startTimestamp: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Epoch milliseconds for the first run"),
  })
  .strict();

const extractorIdSchema = z
  .object({
    extractorId: z.string().min(1).describe("Identifier of the extractor whose schedule is addressed"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_schedules",
      description:
        "Get the list of schedules for all your extractors from GET /extractor on schedule.import.io.",
      method: "GET",
      path: "/extractor",
      operationId: "get_extractor",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, async (): Promise<Schedule[]> => client.listSchedules()),
    },
    {
      name: "create_schedule",
      description:
        "Schedule an extractor to run at a specific time from POST /extractor. The interval is a cron string.",
      method: "POST",
      path: "/extractor",
      operationId: "post_extractor",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Schedule> =>
          client.createSchedule({
            extractorId: parsed.extractorId,
            interval: parsed.interval,
            startTimestamp: parsed.startTimestamp,
          })
        ),
    },
    {
      name: "get_extractor_schedule",
      description: "Get the schedule of a particular extractor from GET /extractor/{extractorId}/.",
      method: "GET",
      path: "/extractor/{extractorId}/",
      operationId: "get_extractor_extractorId_",
      inputSchema: extractorIdSchema,
      handler: (input) =>
        run(extractorIdSchema, input, async (parsed): Promise<Schedule> =>
          client.getSchedule(parsed.extractorId)
        ),
    },
    {
      name: "delete_extractor_schedule",
      description: "Delete an existing schedule from DELETE /extractor/{extractorId}/.",
      method: "DELETE",
      path: "/extractor/{extractorId}/",
      operationId: "delete_extractor_extractorId_",
      inputSchema: extractorIdSchema,
      handler: (input) =>
        run(extractorIdSchema, input, async (parsed): Promise<unknown> =>
          client.deleteSchedule(parsed.extractorId)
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
