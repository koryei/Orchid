import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the import.io Data API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-import.io-data-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const extractorSchema = z
  .object({
    extractorId: z
      .string()
      .min(1)
      .describe("The id of the extractor whose latest crawl run data is returned"),
    apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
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
      name: "get_latest_crawl_csv",
      description:
        "Get the latest crawl run results of an extractor as CSV from GET /extractor/{extractorId}/csv/latest.",
      method: "GET",
      path: "/extractor/{extractorId}/csv/latest",
      operationId: "getLatestCrawlCsv",
      inputSchema: extractorSchema,
      handler: (input) =>
        run(extractorSchema, input, async (parsed): Promise<string> =>
          client.getLatestCrawlCsv({ extractorId: parsed.extractorId, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "get_latest_crawl_json",
      description:
        "Get the latest crawl run results of an extractor as a JSON object map from GET /extractor/{extractorId}/json/latest.",
      method: "GET",
      path: "/extractor/{extractorId}/json/latest",
      operationId: "getLatestCrawlJson",
      inputSchema: extractorSchema,
      handler: (input) =>
        run(extractorSchema, input, async (parsed): Promise<Record<string, unknown>> =>
          client.getLatestCrawlJson({ extractorId: parsed.extractorId, apiKey: parsed.apiKey })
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
