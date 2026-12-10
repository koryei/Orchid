import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Cursor,
  type Field,
  type Hit,
  type OrganicResult,
  type ScrapeResult,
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

/** Semantic MCP server exposing every operation of the Search Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-archive.org-search-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const callbackSchema = z
  .string()
  .min(1)
  .optional()
  .describe("JavaScript callback function name for a JSON-P response wrapper");

const fieldSchema = z
  .string()
  .min(1)
  .max(250)
  .optional()
  .describe("Metadata field to project, e.g. identifier or title");

const sizeSchema = z
  .number()
  .int()
  .min(10)
  .max(10_000)
  .optional()
  .describe("Number of query results to return (10-10000, default 1000)");

const querySchema = z.string().min(1).optional().describe("Lucene-type search query");

const fieldsInputSchema = z.object({ callback: callbackSchema }).strict();

const organicInputSchema = z
  .object({
    q: querySchema,
    field: fieldSchema,
    size: sizeSchema,
    totalOnly: z.boolean().optional().describe("Request total only; do not return hits"),
    callback: callbackSchema,
  })
  .strict();

const scrapeInputSchema = z
  .object({
    q: querySchema,
    field: fieldSchema,
    sort: z.string().min(5).max(250).optional().describe("Sort collation, e.g. publicdate desc"),
    size: sizeSchema,
    cursor: z.string().min(1).optional().describe("Scroll cursor returned by a previous scrape call"),
    totalOnly: z.boolean().optional().describe("Request total only; do not return hits"),
    callback: callbackSchema,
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
      name: "list_search_fields",
      description:
        "List every metadata field that can be requested from the Internet Archive search index (GET /search/v1/fields).",
      method: "GET",
      path: "/search/v1/fields",
      operationId: "listFields",
      inputSchema: fieldsInputSchema,
      handler: (input) =>
        run(fieldsInputSchema, input, async (parsed): Promise<Field[]> =>
          client.listFields({ callback: parsed.callback })
        ),
    },
    {
      name: "search_organic",
      description:
        "Return relevance-ranked search hits for a Lucene query, optionally projecting a single metadata field (GET /search/v1/organic).",
      method: "GET",
      path: "/search/v1/organic",
      operationId: "searchOrganic",
      inputSchema: organicInputSchema,
      handler: (input) =>
        run(organicInputSchema, input, async (parsed): Promise<OrganicResult> =>
          client.searchOrganic({
            q: parsed.q,
            field: parsed.field,
            size: parsed.size,
            totalOnly: parsed.totalOnly,
            callback: parsed.callback,
          })
        ),
    },
    {
      name: "scrape_search",
      description:
        "Scrape search results page by page using a scrolling cursor, with optional sort collation (GET /search/v1/scrape).",
      method: "GET",
      path: "/search/v1/scrape",
      operationId: "scrapeSearch",
      inputSchema: scrapeInputSchema,
      handler: (input) =>
        run(scrapeInputSchema, input, async (parsed): Promise<ScrapeResult> =>
          client.scrapeSearch({
            q: parsed.q,
            field: parsed.field,
            sort: parsed.sort,
            size: parsed.size,
            cursor: parsed.cursor,
            totalOnly: parsed.totalOnly,
            callback: parsed.callback,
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

export type { Cursor, Field, Hit };
