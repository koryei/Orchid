import { z } from "zod";
import {
  ApiError,
  MostPopularClient,
  SECTIONS,
  SHARED_TYPES,
  type Article,
  type ArticleWithCountType,
  type ClientOptions,
  type MostPopularResponse,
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

/** Semantic MCP server exposing every operation of the NYT Most Popular API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nytimes.com-most_popular_api-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

/** Section path parameter, constrained to the enum published by the OpenAPI document. */
const sectionSchema = z.enum(SECTIONS).describe("Limits the results by one section, or all-sections.");

/** Time period path parameter: 1 day, 7 days or 30 days. */
const timePeriodSchema = z
  .enum(["1", "7", "30"])
  .describe("Number of days of content: 1 (day), 7 (week) or 30 (month).");

/** Positive offset query parameter, a multiple of 20. */
const offsetSchema = z
  .number()
  .int()
  .min(0)
  .max(2000)
  .multipleOf(20)
  .optional()
  .describe("Positive integer in a multiple of 20 used to page results.");

/** Share network filter, only honoured by the most-shared list. */
const sharedTypesSchema = z
  .enum(SHARED_TYPES)
  .optional()
  .describe("Limits most-shared results to a single share network.");

const sectionListSchema = z
  .object({ section: sectionSchema, timePeriod: timePeriodSchema, offset: offsetSchema })
  .strict();

const sharedListSchema = z
  .object({
    section: sectionSchema,
    timePeriod: timePeriodSchema,
    offset: offsetSchema,
    sharedTypes: sharedTypesSchema,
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
export function createMcpTools(client: MostPopularClient): readonly McpTool[] {
  return [
    {
      name: "most_emailed",
      description:
        "Get the most emailed NYT articles for a section and time period from GET /mostemailed/{section}/{time-period}.json.",
      method: "GET",
      path: "/mostemailed/{section}/{time-period}.json",
      operationId: "GET_mostemailed-section-time-period-json",
      inputSchema: sectionListSchema,
      handler: (input) =>
        run(
          sectionListSchema,
          input,
          async (parsed): Promise<MostPopularResponse<ArticleWithCountType>> =>
            client.getMostEmailed(parsed.section, parsed.timePeriod, { offset: parsed.offset })
        ),
    },
    {
      name: "most_shared",
      description:
        "Get the most shared NYT articles for a section and time period from GET /mostshared/{section}/{time-period}.json, optionally filtered by share network.",
      method: "GET",
      path: "/mostshared/{section}/{time-period}.json",
      operationId: "GET_mostshared-section-time-period-json",
      inputSchema: sharedListSchema,
      handler: (input) =>
        run(
          sharedListSchema,
          input,
          async (parsed): Promise<MostPopularResponse<Article>> =>
            client.getMostShared(parsed.section, parsed.timePeriod, {
              offset: parsed.offset,
              sharedTypes: parsed.sharedTypes,
            })
        ),
    },
    {
      name: "most_viewed",
      description:
        "Get the most viewed NYT articles for a section and time period from GET /mostviewed/{section}/{time-period}.json.",
      method: "GET",
      path: "/mostviewed/{section}/{time-period}.json",
      operationId: "GET_mostviewed-section-time-period-json",
      inputSchema: sectionListSchema,
      handler: (input) =>
        run(
          sectionListSchema,
          input,
          async (parsed): Promise<MostPopularResponse<Article>> =>
            client.getMostViewed(parsed.section, parsed.timePeriod, { offset: parsed.offset })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MostPopularClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MostPopularClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MostPopularClient());

export type { ClientOptions };
