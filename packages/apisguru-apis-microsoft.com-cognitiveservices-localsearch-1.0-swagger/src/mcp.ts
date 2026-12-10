import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type SearchResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the Local Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-localsearch-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const localSearchSchema = z
  .object({
    q: z.string().min(1).describe("The user's search term, e.g. 'restaurants in seattle'"),
    xBingApisSdk: z.literal("true").optional().describe("Activate swagger compliance header"),
    acceptLanguage: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-delimited languages for user interface strings (requires cc)"),
    pragma: z.string().min(1).optional().describe("Set to no-cache to bypass cached content"),
    userAgent: z.string().min(1).optional().describe("The user agent originating the request"),
    clientId: z.string().min(1).optional().describe("Bing client id persisted per user and device"),
    clientIp: z.string().min(1).optional().describe("IPv4 or IPv6 address of the client device"),
    location: z
      .string()
      .min(1)
      .optional()
      .describe("Semicolon-delimited key:value pairs, e.g. lat:47.6;long:-122.3;re:22"),
    accept: z.string().min(1).optional().describe("Media type for the response body header"),
    cc: z.string().min(1).optional().describe("2-character country code; only 'us' is supported"),
    mkt: z.string().min(1).optional().describe("Market where the results come from, e.g. en-us"),
    localcategories: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-delimited business categories, e.g. EatDrink"),
    localcircularview: z
      .string()
      .min(1)
      .optional()
      .describe("Latitude, longitude and radius in meters, e.g. 47.61503,-122.1719,5000"),
    localmapview: z
      .string()
      .min(1)
      .optional()
      .describe("Bounding box NW_latitude,NW_longitude,SE_latitude,SE_longitude"),
    count: z.string().min(1).optional().describe("Preferred number of results to return"),
    first: z.string().min(1).optional().describe("First result to return; zero-based"),
    responseFormat: z
      .enum(["Json", "JsonLd"])
      .optional()
      .describe("Response media type, defaults to Json"),
    safeSearch: z
      .enum(["Off", "Moderate", "Strict"])
      .optional()
      .describe("Adult content filter, defaults to Moderate"),
    setLang: z.string().min(1).optional().describe("ISO 639-1 two letter language code"),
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
      name: "local_search",
      description:
        "Send a search query to Bing Local Search and get back local businesses such as restaurants, hotels or retail stores from GET /v7.0/localbusinesses/search.",
      method: "GET",
      path: "/v7.0/localbusinesses/search",
      operationId: "Local_Search",
      inputSchema: localSearchSchema,
      handler: (input) =>
        run(localSearchSchema, input, async (parsed): Promise<SearchResponse> =>
          client.localSearch(parsed)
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
