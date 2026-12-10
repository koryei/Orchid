import { z } from "zod";
import {
  ApiError,
  NhlProjectionsClient,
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

/** Semantic MCP server exposing every operation of the NHL v3 Projections API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nhl-v3-projections-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const formatField = z
  .enum(["JSON", "XML"])
  .optional()
  .describe("Desired response format. Valid entries are XML or JSON. Defaults to JSON.");

const dateField = z
  .string()
  .min(1)
  .describe("The date of the game(s), e.g. 2017-DEC-01 or 2018-FEB-15.");

const dfsSlatesByDateSchema = z
  .object({
    date: dateField,
    format: formatField,
  })
  .strict();

const injuredPlayersSchema = z
  .object({
    format: formatField,
  })
  .strict();

const projectionsByDateSchema = z
  .object({
    date: dateField,
    format: formatField,
  })
  .strict();

const projectionsByPlayerSchema = z
  .object({
    date: dateField,
    playerid: z
      .union([z.string().min(1), z.number().int().nonnegative()])
      .describe("Unique FantasyData Player ID, e.g. 30000378."),
    format: formatField,
  })
  .strict();

const goaltendersByDateSchema = z
  .object({
    date: dateField,
    format: formatField,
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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
export function createMcpTools(client: NhlProjectionsClient): readonly McpTool[] {
  return [
    {
      name: "dfs_slates_by_date",
      description:
        "Fetch DFS slates (games, players, salaries and roster slots) for a date from GET /{format}/DfsSlatesByDate/{date}.",
      method: "GET",
      path: "/{format}/DfsSlatesByDate/{date}",
      operationId: "DfsSlatesByDate",
      inputSchema: dfsSlatesByDateSchema,
      handler: (input) =>
        run(dfsSlatesByDateSchema, input, async (parsed) =>
          client.dfsSlatesByDate(parsed.date, { format: parsed.format ?? "JSON" })
        ),
    },
    {
      name: "injured_players",
      description:
        "List all currently injured NHL players with injury details from GET /{format}/InjuredPlayers.",
      method: "GET",
      path: "/{format}/InjuredPlayers",
      operationId: "InjuredPlayers",
      inputSchema: injuredPlayersSchema,
      handler: (input) =>
        run(injuredPlayersSchema, input, async (parsed) =>
          client.injuredPlayers({ format: parsed.format ?? "JSON" })
        ),
    },
    {
      name: "projected_player_game_stats_by_date",
      description:
        "Fetch projected player game stats for a date, including injuries and DFS salaries, from GET /{format}/PlayerGameProjectionStatsByDate/{date}.",
      method: "GET",
      path: "/{format}/PlayerGameProjectionStatsByDate/{date}",
      operationId: "ProjectedPlayerGameStatsByDateWInjuriesDfsSalaries",
      inputSchema: projectionsByDateSchema,
      handler: (input) =>
        run(projectionsByDateSchema, input, async (parsed) =>
          client.projectedPlayerGameStatsByDate(parsed.date, { format: parsed.format ?? "JSON" })
        ),
    },
    {
      name: "projected_player_game_stats_by_player",
      description:
        "Fetch one player's projected game stats for a date, including injuries and DFS salaries, from GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}.",
      method: "GET",
      path: "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
      operationId: "ProjectedPlayerGameStatsByPlayerWInjuriesDfsSalaries",
      inputSchema: projectionsByPlayerSchema,
      handler: (input) =>
        run(projectionsByPlayerSchema, input, async (parsed) =>
          client.projectedPlayerGameStatsByPlayer(parsed.date, parsed.playerid, {
            format: parsed.format ?? "JSON",
          })
        ),
    },
    {
      name: "starting_goaltenders_by_date",
      description:
        "Get the projected and confirmed starting goaltenders for NHL games on a date from GET /{format}/StartingGoaltendersByDate/{date}.",
      method: "GET",
      path: "/{format}/StartingGoaltendersByDate/{date}",
      operationId: "StartingGoaltendersByDate",
      inputSchema: goaltendersByDateSchema,
      handler: (input) =>
        run(goaltendersByDateSchema, input, async (parsed) =>
          client.startingGoaltendersByDate(parsed.date, { format: parsed.format ?? "JSON" })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NhlProjectionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NhlProjectionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NhlProjectionsClient());

export type { ClientOptions };
