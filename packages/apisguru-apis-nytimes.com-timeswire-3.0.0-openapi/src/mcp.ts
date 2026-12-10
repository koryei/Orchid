import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ArticleListResponse,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Times Newswire API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nytimes.com-timeswire-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const sourceSchema = z
  .enum(["all", "nyt", "iht"])
  .describe("Originating source: all = NYT and IHT, nyt = New York Times only, iht = International New York Times only");

const sectionSchema = z
  .string()
  .min(1)
  .describe("One or more section names separated by semicolons, or all for every section");

const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(20)
  .optional()
  .describe("Maximum number of results, between 1 and 20 (default 20)");

const offsetSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Starting point of the result set (default 0)");

const apiKeySchema = z.string().min(1).optional().describe("Per-call API key overriding the client key");

const contentByUrlSchema = z
  .object({
    url: z.string().min(1).describe("Complete URL of a specific news item, URL-encoded or backslash-escaped"),
    apiKey: apiKeySchema,
  })
  .strict();

const contentLatestSchema = z
  .object({
    source: sourceSchema,
    section: sectionSchema,
    limit: limitSchema,
    offset: offsetSchema,
    apiKey: apiKeySchema,
  })
  .strict();

const contentByTimePeriodSchema = z
  .object({
    source: sourceSchema,
    section: sectionSchema,
    timePeriod: z.number().int().min(1).describe("Limits the set of items by time published, integer in number of hours"),
    limit: limitSchema,
    offset: offsetSchema,
    apiKey: apiKeySchema,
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
      name: "content_by_url",
      description: "Fetch a single Newswire news item by its complete URL from GET /content.json.",
      method: "GET",
      path: "/content.json",
      operationId: "content_by_url",
      inputSchema: contentByUrlSchema,
      handler: (input) =>
        run(contentByUrlSchema, input, async (parsed): Promise<ArticleListResponse> =>
          client.contentByUrl({ url: parsed.url, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "content_latest",
      description:
        "Stream the latest published items for a source and section from GET /content/{source}/{section}.json.",
      method: "GET",
      path: "/content/{source}/{section}.json",
      operationId: "content_latest",
      inputSchema: contentLatestSchema,
      handler: (input) =>
        run(contentLatestSchema, input, async (parsed): Promise<ArticleListResponse> =>
          client.contentLatest({
            source: parsed.source,
            section: parsed.section,
            limit: parsed.limit,
            offset: parsed.offset,
            apiKey: parsed.apiKey,
          })
        ),
    },
    {
      name: "content_by_time_period",
      description:
        "Fetch items published within the last N hours for a source and section from GET /content/{source}/{section}/{time-period}.json.",
      method: "GET",
      path: "/content/{source}/{section}/{time-period}.json",
      operationId: "content_by_time_period",
      inputSchema: contentByTimePeriodSchema,
      handler: (input) =>
        run(contentByTimePeriodSchema, input, async (parsed): Promise<ArticleListResponse> =>
          client.contentByTimePeriod({
            source: parsed.source,
            section: parsed.section,
            timePeriod: parsed.timePeriod,
            limit: parsed.limit,
            offset: parsed.offset,
            apiKey: parsed.apiKey,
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
