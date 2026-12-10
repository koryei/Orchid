import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SearchResponse,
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

/** Semantic MCP server exposing every operation of the Entity Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-entitysearch-1.0-swagger";
const SERVER_VERSION = "1.0";

const entitiesSearchSchema = z
  .object({
    query: z.string().min(1).describe("The user's search term, for example 'tom cruise'"),
    countryCode: z.string().min(1).optional().describe("2-character country code; only 'us' is supported"),
    market: z.string().min(1).optional().describe("Market for the results, for example 'en-us'"),
    responseFilter: z
      .array(z.enum(["Entities", "Places"]))
      .min(1)
      .optional()
      .describe("Answer categories to include in the response"),
    responseFormat: z
      .array(z.enum(["Json", "JsonLd"]))
      .min(1)
      .optional()
      .describe("Response media type; JsonLd returns JSON-LD objects"),
    safeSearch: z
      .enum(["Off", "Moderate", "Strict"])
      .optional()
      .describe("Adult content filter applied to the results"),
    setLang: z.string().min(1).optional().describe("UI language as an ISO 639-1 2-letter code, for example 'en'"),
    bingApisSdk: z.string().min(1).optional().describe("Value of the required X-BingApis-SDK header (default 'true')"),
    acceptLanguage: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-delimited UI language list sent as Accept-Language"),
    pragma: z.string().min(1).optional().describe("Pragma header value, for example 'no-cache'"),
    userAgent: z.string().min(1).optional().describe("User-Agent header value"),
    clientId: z.string().min(1).optional().describe("X-MSEdge-ClientID header value"),
    clientIp: z.string().min(1).optional().describe("X-MSEdge-ClientIP header value"),
    location: z
      .string()
      .min(1)
      .optional()
      .describe("X-Search-Location header value, for example 'lat:47.6;long:-122.3;re:22'"),
    accept: z
      .enum(["application/json", "application/ld+json"])
      .optional()
      .describe("Accept header override"),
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
      name: "entities_search",
      description:
        "Send a search query to Bing and get back entities and places (restaurants, hotels, local businesses, people, attractions) from GET /entities.",
      method: "GET",
      path: "/entities",
      operationId: "Entities_Search",
      inputSchema: entitiesSearchSchema,
      handler: (input) =>
        run(entitiesSearchSchema, input, async (parsed): Promise<SearchResponse> =>
          client.searchEntities({
            query: parsed.query,
            countryCode: parsed.countryCode,
            market: parsed.market,
            responseFilter: parsed.responseFilter,
            responseFormat: parsed.responseFormat,
            safeSearch: parsed.safeSearch,
            setLang: parsed.setLang,
            bingApisSdk: parsed.bingApisSdk,
            acceptLanguage: parsed.acceptLanguage,
            pragma: parsed.pragma,
            userAgent: parsed.userAgent,
            clientId: parsed.clientId,
            clientIp: parsed.clientIp,
            location: parsed.location,
            accept: parsed.accept,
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
