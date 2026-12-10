import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MarketstatEntry,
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

/** Semantic MCP server exposing every operation of the EVEMarketer Marketstat API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-evemarketer.com-1.0.1-swagger";
const SERVER_VERSION = "1.0.1";

const typeidList = z
  .array(z.number().int().positive())
  .min(1)
  .max(200)
  .describe("TypeIDs to query, up to 200 per request");

const marketstatSchema = z
  .object({
    typeid: typeidList,
    regionlimit: z.number().int().positive().optional().describe("Limit statistics to one region ID"),
    usesystem: z.number().int().positive().optional().describe("Limit statistics to one solar system ID"),
  })
  .strict();

const marketstatFilterSchema = z
  .object({
    typeid: z.array(z.number().int().positive()).max(200).optional().describe("Optional TypeID filter"),
    regionlimit: z.number().int().positive().optional().describe("Limit statistics to one region ID"),
    usesystem: z.number().int().positive().optional().describe("Limit statistics to one solar system ID"),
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
      name: "get_marketstat_xml",
      description:
        "Fetch the XML marketstat document for one or more TypeIDs from GET /marketstat.",
      method: "GET",
      path: "/marketstat",
      operationId: "get_marketstat",
      inputSchema: marketstatSchema,
      handler: (input) =>
        run(marketstatSchema, input, async (parsed): Promise<string> =>
          client.getMarketstat(parsed)
        ),
    },
    {
      name: "post_marketstat_xml",
      description:
        "Fetch the XML marketstat document by POSTing multipart form data to /marketstat.",
      method: "POST",
      path: "/marketstat",
      operationId: "post_marketstat",
      inputSchema: marketstatSchema,
      handler: (input) =>
        run(marketstatSchema, input, async (parsed): Promise<string> =>
          client.postMarketstat(parsed)
        ),
    },
    {
      name: "get_marketstat_json",
      description:
        "Fetch the JSON marketstat array for one or more TypeIDs from GET /marketstat/json.",
      method: "GET",
      path: "/marketstat/json",
      operationId: "get_marketstat_json",
      inputSchema: marketstatFilterSchema,
      handler: (input) =>
        run(marketstatFilterSchema, input, async (parsed): Promise<MarketstatEntry[]> =>
          client.getMarketstatJson(parsed)
        ),
    },
    {
      name: "post_marketstat_json",
      description:
        "Fetch the JSON marketstat array by POSTing TypeIDs as query parameters to /marketstat/json.",
      method: "POST",
      path: "/marketstat/json",
      operationId: "post_marketstat_json",
      inputSchema: marketstatSchema,
      handler: (input) =>
        run(marketstatSchema, input, async (parsed): Promise<MarketstatEntry[]> =>
          client.postMarketstatJson(parsed)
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
