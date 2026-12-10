import { z } from "zod";
import {
  ApiError,
  KnowledgeGraphClient,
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

/** Semantic MCP server exposing every operation of the Knowledge Graph Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-kgsearch-v1-openapi";
const SERVER_VERSION = "v1";

const languageCode = z
  .string()
  .min(2)
  .max(35)
  .regex(/^[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})*$/, "language must be an ISO 693 code such as en")
  .describe("ISO 693 language code used to run the query, e.g. 'en'.");

const entityType = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z][A-Za-z0-9._:-]*$/, "type must be a schema.org type such as Person")
  .describe("schema.org type used to restrict results, e.g. 'Person'.");

const entityId = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, "id must be a Knowledge Graph entity id")
  .describe("Knowledge Graph entity id (MID), e.g. '/m/0dl567'.");

/** Strict Zod schema for `GET /v1/entities:search`. */
export const searchEntitiesSchema = z
  .object({
    ids: z.array(entityId).max(50).optional().describe("Entity ids to search for instead of a query string."),
    indent: z.boolean().optional().describe("Enables indenting of JSON results."),
    languages: z.array(languageCode).max(20).optional().describe("Language codes to run the query with."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(500)
      .optional()
      .describe("Limits the number of entities to be returned."),
    prefix: z.boolean().optional().describe("Enables prefix match against names and aliases."),
    query: z
      .string()
      .min(1)
      .max(512)
      .optional()
      .describe("The literal query string for search, e.g. 'Taylor Swift'."),
    types: z.array(entityType).max(20).optional().describe("schema.org types restricting the results."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
    callback: z.string().min(1).max(128).optional().describe("JSONP callback name."),
    fields: z.string().min(1).max(1024).optional().describe("Selector for a partial response."),
    prettyPrint: z.boolean().optional().describe("Returns the response with indentation."),
    quotaUser: z
      .string()
      .min(1)
      .max(40)
      .optional()
      .describe("Arbitrary quota identifier, at most 40 characters."),
    uploadProtocol: z.string().min(1).max(32).optional().describe("Legacy upload protocol."),
    uploadType: z.string().min(1).max(32).optional().describe("Legacy upload type."),
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format selector."),
    accessToken: z.string().min(1).max(4096).optional().describe("OAuth access token."),
    oauthToken: z.string().min(1).max(4096).optional().describe("OAuth 2.0 token for the current user."),
    apiKey: z.string().min(1).max(256).optional().describe("API key identifying the project."),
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
export function createMcpTools(client: KnowledgeGraphClient): readonly McpTool[] {
  return [
    {
      name: "search_entities",
      description:
        "Search the Google Knowledge Graph for entities matching a literal query, entity ids, schema.org types and language filters; returns the scored JSON-LD item list from GET /v1/entities:search.",
      method: "GET",
      path: "/v1/entities:search",
      operationId: "kgsearch.entities.search",
      inputSchema: searchEntitiesSchema,
      handler: (input) =>
        run(searchEntitiesSchema, input, async (parsed): Promise<SearchResponse> =>
          client.searchEntities(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KnowledgeGraphClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KnowledgeGraphClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KnowledgeGraphClient());

export type { ClientOptions };
