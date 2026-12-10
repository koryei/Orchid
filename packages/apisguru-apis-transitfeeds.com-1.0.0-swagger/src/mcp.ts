import { z } from "zod";
import { ApiError, OrchidClient } from "./client";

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

/** Semantic MCP server exposing every operation of the TransitFeeds API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-transitfeeds.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

function str(p: Record<string, unknown>, keyName: string): string {
  const value = p[keyName];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required string parameter: ${keyName}`);
  }
  return value;
}

function optStr(p: Record<string, unknown>, keyName: string): string | undefined {
  const value = p[keyName];
  return typeof value === "string" ? value : undefined;
}

function optNum(p: Record<string, unknown>, keyName: string): number | undefined {
  const value = p[keyName];
  return typeof value === "number" ? value : undefined;
}

function optFlag(p: Record<string, unknown>, keyName: string): 0 | 1 | undefined {
  const value = p[keyName];
  return value === 0 || value === 1 ? value : undefined;
}

function optType(p: Record<string, unknown>): "gtfs" | "gtfsrealtime" | undefined {
  const value = p["type"];
  return value === "gtfs" || value === "gtfsrealtime" ? value : undefined;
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
    for (const [entryKey, value] of Object.entries(parsed.data as object)) {
      flat[entryKey] = value;
    }
    return textResult(await execute(flat));
  } catch (error) {
    return errorResult(error);
  }
}

const key = z
  .string()
  .min(1)
  .optional()
  .describe("Personal TransitFeeds API key, overriding the server-side default");
const feedId = z.string().min(1).describe("Feed ID, as returned by the get_feeds tool");
const page = z.number().int().min(1).optional().describe("Page number of results (default 1)");
const limit = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of results per page (default 10)");
const flag = z
  .union([z.literal(0), z.literal(1)])
  .optional()
  .describe("Binary flag: 1 enables, 0 disables");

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
    name: "get_feed_versions",
    description:
      "Retrieve every feed version (import history) known to TransitFeeds, optionally filtered to a single feed.",
    method: "GET",
    path: "/getFeedVersions",
    operationId: "getFeedVersions",
    schema: z
      .object({
        key,
        feed: feedId.optional(),
        page,
        limit,
        err: flag.describe("1 to include import errors (default 1)"),
        warn: flag.describe("1 to include import warnings (default 1)"),
      })
      .strict(),
    exec: (c, p) =>
      c.getFeedVersions({
        key: optStr(p, "key"),
        feed: optStr(p, "feed"),
        page: optNum(p, "page"),
        limit: optNum(p, "limit"),
        err: optFlag(p, "err"),
        warn: optFlag(p, "warn"),
      }),
  },
  {
    name: "get_feeds",
    description:
      "Retrieve a list of transit feeds, filterable by location, descendant locations and feed type.",
    method: "GET",
    path: "/getFeeds",
    operationId: "getFeeds",
    schema: z
      .object({
        key,
        location: z
          .number()
          .int()
          .optional()
          .describe("Location ID to restrict feeds to (see get_locations)"),
        descendants: flag.describe("1 to include sub-locations, 0 for direct matches (default 1)"),
        page,
        limit,
        type: z.enum(["gtfs", "gtfsrealtime"]).optional().describe("Only return feeds of this type"),
      })
      .strict(),
    exec: (c, p) =>
      c.getFeeds({
        key: optStr(p, "key"),
        location: optNum(p, "location"),
        descendants: optFlag(p, "descendants"),
        page: optNum(p, "page"),
        limit: optNum(p, "limit"),
        type: optType(p),
      }),
  },
  {
    name: "get_latest_feed_version",
    description:
      "Retrieve the download URL for the latest version of a feed; the API answers with a 302 redirect to the file.",
    method: "GET",
    path: "/getLatestFeedVersion",
    operationId: "getLatestFeedVersion",
    schema: z.object({ key, feed: feedId }).strict(),
    exec: (c, p) => c.getLatestFeedVersion({ key: optStr(p, "key"), feed: str(p, "feed") }),
  },
  {
    name: "get_locations",
    description:
      "Retrieve the location tree (countries, states, cities) used to filter feeds and feed versions.",
    method: "GET",
    path: "/getLocations",
    operationId: "getLocations",
    schema: z.object({ key }).strict(),
    exec: (c, p) => c.getLocations({ key: optStr(p, "key") }),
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
