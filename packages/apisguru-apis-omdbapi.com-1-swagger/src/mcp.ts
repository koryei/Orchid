import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type CombinedResult } from "./client";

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

/** Semantic MCP server exposing every operation of the OMDb API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-omdbapi.com-1-swagger";
const SERVER_VERSION = "0.0.1";

const searchSchema = z
  .object({
    t: z.string().min(1).optional().describe("Movie title to search for. One of t, i or s is required."),
    i: z.string().min(1).optional().describe("A valid IMDb ID (e.g. tt1285016). One of t, i or s is required."),
    s: z.string().min(1).optional().describe("Free-text search term. One of t, i or s is required."),
    y: z.number().int().optional().describe("Year of release."),
    type: z.enum(["movie", "series", "episode"]).optional().describe("Type of result to return."),
    plot: z.enum(["short", "full"]).optional().describe("Return short or full plot (default short)."),
    tomatoes: z.boolean().optional().describe("Include Rotten Tomatoes ratings (default false)."),
    r: z.enum(["json", "xml"]).optional().describe("The data type to return (default json)."),
    v: z.number().int().optional().describe("API version, reserved for future use (default 1)."),
    page: z.number().int().min(1).optional().describe("Page number to return (default 1)."),
    callback: z.string().min(1).optional().describe("JSONP callback name."),
    apikey: z.string().min(1).optional().describe("Per-call API key overriding the client key."),
  })
  .strict();

/** Validated input of the `omdb_search` tool. */
export type SearchToolInput = z.infer<typeof searchSchema>;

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
      name: "omdb_search",
      description:
        "Find a movie, series or episode in the Open Movie Database by title (t), IMDb id (i) or free-text search (s), optionally filtered by year, type, plot length and Rotten Tomatoes ratings. Wraps GET /.",
      method: "GET",
      path: "/",
      operationId: "Get_OMDb Search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<CombinedResult> =>
          client.search({
            t: parsed.t,
            i: parsed.i,
            s: parsed.s,
            y: parsed.y,
            type: parsed.type,
            plot: parsed.plot,
            tomatoes: parsed.tomatoes,
            r: parsed.r,
            v: parsed.v,
            page: parsed.page,
            callback: parsed.callback,
            apikey: parsed.apikey,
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
