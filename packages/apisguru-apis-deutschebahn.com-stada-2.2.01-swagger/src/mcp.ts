import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SZentraleQuery,
  type StationQuery,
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

/** Semantic MCP server exposing every operation of the StaDa API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-deutschebahn.com-stada-2.2.01-swagger";
const SERVER_VERSION = "2.2.01";

const stationIdSchema = z
  .object({
    id: z
      .number()
      .int()
      .nonnegative()
      .describe("Station ID (Bahnhofsnummer), an integer identifier of the railway station"),
  })
  .strict();

const szentraleIdSchema = z
  .object({
    id: z.number().int().nonnegative().describe("Unique integer identifier of the 3-S-Zentrale"),
  })
  .strict();

const stationsQuerySchema = z
  .object({
    offset: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Offset of the first hit in the QueryResult, defaults to 0"),
    limit: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Maximum number of hits returned, capped at 10000 by the API"),
    searchstring: z
      .string()
      .min(1)
      .optional()
      .describe("Station name search pattern, supports * and ? wildcards and comma separated lists"),
    category: z
      .string()
      .min(1)
      .optional()
      .describe("Station category filter, supports ranges and lists such as 2-4 or 1,3-5 (values 1..7)"),
    federalstate: z
      .string()
      .min(1)
      .optional()
      .describe("German federal state filter, comma separated lists allowed, no wildcards"),
    eva: z.number().int().optional().describe("EVA number filter, no wildcards"),
    ril: z.string().min(1).optional().describe("Ril100 identifier filter, no wildcards"),
    logicaloperator: z
      .enum(["and", "or"])
      .optional()
      .describe("Logical operator combining the filter parameters, defaults to and"),
  })
  .strict();

const szentralenQuerySchema = z
  .object({
    offset: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Offset of the first hit in the QueryResult, defaults to 0"),
    limit: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Maximum number of hits returned, capped at 100 by the API"),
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
      name: "list_stations",
      description:
        "Query master data of German railway stations with optional filters (name pattern, category, federal state, EVA number, Ril100) from GET /stations.",
      method: "GET",
      path: "/stations",
      operationId: "getStations",
      inputSchema: stationsQuerySchema,
      handler: (input) =>
        run(
          stationsQuerySchema,
          input,
          async (parsed): Promise<StationQuery> =>
            client.listStations({
              offset: parsed.offset,
              limit: parsed.limit,
              searchstring: parsed.searchstring,
              category: parsed.category,
              federalstate: parsed.federalstate,
              eva: parsed.eva,
              ril: parsed.ril,
              logicaloperator: parsed.logicaloperator,
            })
        ),
    },
    {
      name: "get_station",
      description:
        "Fetch the master data of a single German railway station selected by its station id from GET /stations/{id}.",
      method: "GET",
      path: "/stations/{id}",
      operationId: "getStationById",
      inputSchema: stationIdSchema,
      handler: (input) =>
        run(stationIdSchema, input, async (parsed): Promise<StationQuery> => client.getStation(parsed.id)),
    },
    {
      name: "list_szentralen",
      description:
        "Query master data of the 3-S-Zentralen (24/7 operating centers for railway stations) from GET /szentralen.",
      method: "GET",
      path: "/szentralen",
      operationId: "getSZentralen",
      inputSchema: szentralenQuerySchema,
      handler: (input) =>
        run(
          szentralenQuerySchema,
          input,
          async (parsed): Promise<SZentraleQuery> =>
            client.listSZentralen({ offset: parsed.offset, limit: parsed.limit })
        ),
    },
    {
      name: "get_szentrale",
      description: "Fetch the master data of a single 3-S-Zentrale by its id from GET /szentralen/{id}.",
      method: "GET",
      path: "/szentralen/{id}",
      operationId: "getSZentraleById",
      inputSchema: szentraleIdSchema,
      handler: (input) =>
        run(szentraleIdSchema, input, async (parsed): Promise<SZentraleQuery> =>
          client.getSZentrale(parsed.id)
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
