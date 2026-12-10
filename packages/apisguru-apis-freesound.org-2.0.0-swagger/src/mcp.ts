import { z } from "zod";
import { ApiError, OrchidClient, type SearchSort } from "./client";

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

/** Semantic MCP server exposing every operation of the Freesound API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-freesound.org-2.0.0-swagger";
const SERVER_VERSION = "2.0.0";

function optStr(p: Record<string, unknown>, key: string): string | undefined {
  const value = p[key];
  return typeof value === "string" ? value : undefined;
}

function optNum(p: Record<string, unknown>, key: string): number | undefined {
  const value = p[key];
  return typeof value === "number" ? value : undefined;
}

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    const flat: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(parsed.data as object)) {
      flat[key] = value;
    }
    return textResult(await execute(flat));
  } catch (error) {
    return errorResult(error);
  }
}

const SORT_VALUES = [
  "score",
  "duration_desc",
  "duration_asc",
  "created_desc",
  "created_asc",
  "downloads_desc",
  "downloads_asc",
  "rating_desc",
  "rating_asc",
] as const;

const query = z
  .string()
  .optional()
  .describe(
    "Search terms separated by spaces or quoted phrases; '+' marks mandatory and '-' prohibited terms. Empty returns every sound."
  );
const filter = z
  .string()
  .optional()
  .describe("Filter expression such as duration:[0 TO 10] or tag:piano");
const sort = z
  .enum(SORT_VALUES)
  .optional()
  .describe("Result ordering, defaults to score (relevance)");
const groupByPack = z
  .number()
  .int()
  .min(0)
  .max(1)
  .optional()
  .describe("Collapse results belonging to the same pack into single entries when 1");
const page = z.number().int().min(1).optional().describe("Page number of the results, defaults to 1");
const pageSize = z
  .number()
  .int()
  .min(0)
  .max(150)
  .optional()
  .describe("Number of sounds per page, defaults to 15 and is capped at 150");
const soundId = z.number().int().describe("Identifier of the sound that needs to be fetched");

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly exec: (client: OrchidClient, p: Record<string, unknown>) => Promise<unknown>;
}

const DEFS: readonly ToolDef[] = [
  {
    name: "search_text",
    description:
      "Search Freesound sounds by matching their tags and other metadata, with filtering, sorting and pagination.",
    method: "GET",
    path: "/search/text",
    operationId: "searchText",
    schema: z.object({ query, filter, sort, groupByPack, page, pageSize }).strict(),
    exec: (c, p) =>
      c.searchText({
        query: optStr(p, "query"),
        filter: optStr(p, "filter"),
        sort: optStr(p, "sort") as SearchSort | undefined,
        groupByPack: optNum(p, "groupByPack") === 1 ? 1 : undefined,
        page: optNum(p, "page"),
        pageSize: optNum(p, "pageSize"),
      }),
  },
  {
    name: "get_sound_by_id",
    description: "Retrieve detailed information about a single sound by its identifier.",
    method: "GET",
    path: "/sounds/{soundId}",
    operationId: "getSoundById",
    schema: z.object({ soundId }).strict(),
    exec: (c, p) => c.getSoundById({ soundId: Number(p.soundId) }),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) => run(def.schema, input, (p) => def.exec(client, p)),
  }));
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
