import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SEARCH_EXTENSIONS,
  type ClientOptions,
  type SearchPayload,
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

/** Semantic MCP server exposing every operation of the UK Parliament Search Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-parliament.uk-search-live-openapi";
const SERVER_VERSION = "0.0.1";

const descriptionSchema = z.object({}).strict();

const searchFields = {
  q: z.string().min(1).describe("Free-text search query, e.g. housing"),
  start: z.number().int().min(1).optional().describe("1-based index of the first result"),
  count: z.number().int().min(1).optional().describe("Number of results per page"),
  subdomains: z.string().min(1).optional().describe("Restrict results to these subdomains"),
  inUrlPrefixes: z.string().min(1).optional().describe("Restrict results to URLs with these prefixes"),
};

const searchSchema = z.object(searchFields).strict();

const searchWithExtensionSchema = z
  .object({
    extension: z.enum(SEARCH_EXTENSIONS).describe("Response representation"),
    ...searchFields,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function payloadResult(payload: SearchPayload): McpToolResult {
  const text = payload.json === undefined ? payload.text : JSON.stringify(payload.json);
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<McpToolResult>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return await execute(parsed);
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_description",
      description:
        "Fetch the OpenSearch description document for the UK Parliament search service from GET /description.",
      method: "GET",
      path: "/description",
      operationId: "getDescriptionDocument",
      inputSchema: descriptionSchema,
      handler: (input) =>
        run(descriptionSchema, input, async (): Promise<McpToolResult> =>
          textResult(await client.getDescription())
        ),
    },
    {
      name: "search",
      description:
        "Search parliament.uk and return results in the server-negotiated representation from GET /query.",
      method: "GET",
      path: "/query",
      operationId: "search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<McpToolResult> =>
          payloadResult(await client.search(parsed))
        ),
    },
    {
      name: "search_with_extension",
      description:
        "Search parliament.uk and return results as atom, rss, html or json from GET /query.{extension}.",
      method: "GET",
      path: "/query.{extension}",
      operationId: "searchWithExtension",
      inputSchema: searchWithExtensionSchema,
      handler: (input) =>
        run(searchWithExtensionSchema, input, async (parsed): Promise<McpToolResult> =>
          payloadResult(await client.searchWithExtension(parsed.extension, parsed))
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
