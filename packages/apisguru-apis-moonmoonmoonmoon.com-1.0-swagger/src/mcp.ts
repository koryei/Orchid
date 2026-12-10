import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Hashtag, type Mark } from "./client";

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

/** Semantic MCP server exposing every operation of the Moon marks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-moonmoonmoonmoon.com-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const hashtagsSchema = z
  .object({
    tag: z
      .string()
      .min(1)
      .optional()
      .describe("Hashtag to search for (no pound sign necessary); omit for the 50 most popular tags"),
  })
  .strict();

const marksSchema = z
  .object({
    before: z.string().min(1).optional().describe("Before ID, for pagination in descending chronological order"),
    popular: z.boolean().optional().describe("Return popular marks"),
    lastPopularId: z.string().min(1).optional().describe("Last popular ID, for pagination of popular marks"),
    featured: z.boolean().optional().describe("Return featured marks"),
    x: z.number().int().optional().describe("X coordinate of the mark to retrieve"),
    y: z.number().int().optional().describe("Y coordinate of the mark to retrieve"),
    user: z.string().min(1).optional().describe("Return marks created by this user ID"),
    collection: z.string().min(1).optional().describe("Return marks collected by this collection ID"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_hashtags",
      description:
        "Fetch the 50 most popular hashtags, or the marks tagged with a given hashtag, from GET /api/hashtags.",
      method: "GET",
      path: "/api/hashtags",
      operationId: "Marks#hashtags",
      inputSchema: hashtagsSchema,
      handler: (input) =>
        run(hashtagsSchema, input, async (parsed): Promise<Hashtag[]> => client.getHashtags({ tag: parsed.tag })),
    },
    {
      name: "get_marks",
      description:
        "Query the marks database: all marks (paginate with before), popular marks, featured marks, a mark at coordinates x & y, marks by user, or marks by collection.",
      method: "GET",
      path: "/api/marks",
      operationId: "Marks#index",
      inputSchema: marksSchema,
      handler: (input) =>
        run(marksSchema, input, async (parsed): Promise<Mark[]> =>
          client.getMarks({
            before: parsed.before,
            popular: parsed.popular,
            lastPopularId: parsed.lastPopularId,
            featured: parsed.featured,
            x: parsed.x,
            y: parsed.y,
            user: parsed.user,
            collection: parsed.collection,
          })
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
