import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the NFL v3 Projections API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nfl-v3-projections-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatField = z
  .enum(["XML", "JSON"])
  .default("JSON")
  .describe("Desired response format. Valid entries are XML or JSON.");
const seasonField = z
  .string()
  .min(1)
  .describe("Season with optional type, e.g. 2024REG, 2024PRE or 2024POST.");
const weekField = z
  .string()
  .min(1)
  .describe("Week of the season: preseason 0-4, regular season 1-17, postseason 1-4.");
const teamField = z.string().min(1).describe("Team abbreviation, e.g. WAS.");
const playerIdField = z.string().min(1).describe("FantasyData player ID, e.g. 14257.");
const slateIdField = z.string().min(1).describe("DFS slate ID.");
const dateField = z.string().min(1).describe("Slate date, e.g. 2017-SEP-25 or 2017-10-31.");

const formatOnlySchema = z.object({ format: formatField }).strict();
const seasonSchema = z.object({ format: formatField, season: seasonField }).strict();
const seasonWeekSchema = z
  .object({ format: formatField, season: seasonField, week: weekField })
  .strict();
const seasonWeekPlayerSchema = z
  .object({ format: formatField, season: seasonField, week: weekField, playerid: playerIdField })
  .strict();
const seasonWeekTeamSchema = z
  .object({ format: formatField, season: seasonField, week: weekField, team: teamField })
  .strict();
const seasonPlayerSchema = z
  .object({ format: formatField, season: seasonField, playerid: playerIdField })
  .strict();
const seasonTeamSchema = z
  .object({ format: formatField, season: seasonField, team: teamField })
  .strict();
const dateSchema = z.object({ format: formatField, date: dateField }).strict();
const slateSchema = z.object({ format: formatField, slateId: slateIdField }).strict();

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

interface ToolMeta<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
}

function defineTool<Schema extends z.ZodTypeAny>(
  meta: ToolMeta<Schema>,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    ...meta,
    handler: (input: unknown) => run(meta.inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "dfs_slate_ownership_projections_by_slate_id",
        description:
          "Slate ownership projections (GPP format) for a DFS slate. Returns an empty list when the slate is not yet projected.",
        method: "GET",
        path: "/{format}/DfsSlateOwnershipProjectionsBySlateID/{slateId}",
        operationId: "DfsSlateOwnershipProjectionsBySlateid",
        inputSchema: slateSchema,
      },
      (p) => client.dfsSlateOwnershipProjectionsBySlateid({ ...p })
    ),
    defineTool(
      {
        name: "dfs_slates_by_date",
        description: "DFS slates available for a given calendar date.",
        method: "GET",
        path: "/{format}/DfsSlatesByDate/{date}",
        operationId: "DfsSlatesByDate",
        inputSchema: dateSchema,
      },
      (p) => client.dfsSlatesByDate({ ...p })
    ),
    defineTool(
      {
        name: "dfs_slates_by_week",
        description: "DFS slates for a season and week.",
        method: "GET",
        path: "/{format}/DfsSlatesByWeek/{season}/{week}",
        operationId: "DfsSlatesByWeek",
        inputSchema: seasonWeekSchema,
      },
      (p) => client.dfsSlatesByWeek({ ...p })
    ),
    defineTool(
      {
        name: "projected_fantasy_defense_game_stats_with_dfs_salaries",
        description: "Projected fantasy defense game stats including DFS salaries.",
        method: "GET",
        path: "/{format}/FantasyDefenseProjectionsByGame/{season}/{week}",
        operationId: "ProjectedFantasyDefenseGameStatsWDfsSalaries",
        inputSchema: seasonWeekSchema,
      },
      (p) => client.projectedFantasyDefenseGameStatsWDfsSalaries({ ...p })
    ),
    defineTool(
      {
        name: "projected_fantasy_defense_season_stats_with_adp",
        description: "Projected fantasy defense season stats including average draft position.",
        method: "GET",
        path: "/{format}/FantasyDefenseProjectionsBySeason/{season}",
        operationId: "ProjectedFantasyDefenseSeasonStatsWAdp",
        inputSchema: seasonSchema,
      },
      (p) => client.projectedFantasyDefenseSeasonStatsWAdp({ ...p })
    ),
    defineTool(
      {
        name: "idp_projected_player_game_stats_by_player",
        description:
          "IDP projected player game stats for one player, with injuries, lineups and DFS salaries.",
        method: "GET",
        path: "/{format}/IdpPlayerGameProjectionStatsByPlayerID/{season}/{week}/{playerid}",
        operationId: "IdpProjectedPlayerGameStatsByPlayerWInjuriesLineupsDfsSalaries",
        inputSchema: seasonWeekPlayerSchema,
      },
      (p) => client.idpProjectedPlayerGameStatsByPlayerWInjuriesLineupsDfsSalaries({ ...p })
    ),
    defineTool(
      {
        name: "idp_projected_player_game_stats_by_team",
        description:
          "IDP projected player game stats for a team, with injuries, lineups and DFS salaries.",
        method: "GET",
        path: "/{format}/IdpPlayerGameProjectionStatsByTeam/{season}/{week}/{team}",
        operationId: "IdpProjectedPlayerGameStatsByTeamWInjuriesLineupsDfsSalaries",
        inputSchema: seasonWeekTeamSchema,
      },
      (p) => client.idpProjectedPlayerGameStatsByTeamWInjuriesLineupsDfsSalaries({ ...p })
    ),
    defineTool(
      {
        name: "idp_projected_player_game_stats_by_week",
        description:
          "IDP projected player game stats for a week, with injuries, lineups and DFS salaries.",
        method: "GET",
        path: "/{format}/IdpPlayerGameProjectionStatsByWeek/{season}/{week}",
        operationId: "IdpProjectedPlayerGameStatsByWeekWInjuriesLineupsDfsSalaries",
        inputSchema: seasonWeekSchema,
      },
      (p) => client.idpProjectedPlayerGameStatsByWeekWInjuriesLineupsDfsSalaries({ ...p })
    ),
    defineTool(
      {
        name: "injured_players",
        description: "All currently injured NFL players with injury details.",
        method: "GET",
        path: "/{format}/InjuredPlayers",
        operationId: "InjuredPlayers",
        inputSchema: formatOnlySchema,
      },
      (p) => client.injuredPlayers({ ...p })
    ),
    defineTool(
      {
        name: "projected_player_game_stats_by_player",
        description:
          "Projected player game stats for one player, with injuries, lineups and DFS salaries.",
        method: "GET",
        path: "/{format}/PlayerGameProjectionStatsByPlayerID/{season}/{week}/{playerid}",
        operationId: "ProjectedPlayerGameStatsByPlayerWInjuriesLineupsDfsSalaries",
        inputSchema: seasonWeekPlayerSchema,
      },
      (p) => client.projectedPlayerGameStatsByPlayerWInjuriesLineupsDfsSalaries({ ...p })
    ),
    defineTool(
      {
        name: "projected_player_game_stats_by_team",
        description:
          "Projected player game stats for a team, with injuries, lineups and DFS salaries.",
        method: "GET",
        path: "/{format}/PlayerGameProjectionStatsByTeam/{season}/{week}/{team}",
        operationId: "ProjectedPlayerGameStatsByTeamWInjuriesLineupsDfsSalaries",
        inputSchema: seasonWeekTeamSchema,
      },
      (p) => client.projectedPlayerGameStatsByTeamWInjuriesLineupsDfsSalaries({ ...p })
    ),
    defineTool(
      {
        name: "projected_player_game_stats_by_week",
        description: "Projected player game stats for a week, with injuries, lineups and DFS salaries.",
        method: "GET",
        path: "/{format}/PlayerGameProjectionStatsByWeek/{season}/{week}",
        operationId: "ProjectedPlayerGameStatsByWeekWInjuriesLineupsDfsSalaries",
        inputSchema: seasonWeekSchema,
      },
      (p) => client.projectedPlayerGameStatsByWeekWInjuriesLineupsDfsSalaries({ ...p })
    ),
    defineTool(
      {
        name: "projected_player_season_stats_with_adp",
        description: "Projected player season stats including average draft position.",
        method: "GET",
        path: "/{format}/PlayerSeasonProjectionStats/{season}",
        operationId: "ProjectedPlayerSeasonStatsWAdp",
        inputSchema: seasonSchema,
      },
      (p) => client.projectedPlayerSeasonStatsWAdp({ ...p })
    ),
    defineTool(
      {
        name: "projected_player_season_stats_by_player_with_adp",
        description: "Projected player season stats for one player, including average draft position.",
        method: "GET",
        path: "/{format}/PlayerSeasonProjectionStatsByPlayerID/{season}/{playerid}",
        operationId: "ProjectedPlayerSeasonStatsByPlayerWAdp",
        inputSchema: seasonPlayerSchema,
      },
      (p) => client.projectedPlayerSeasonStatsByPlayerWAdp({ ...p })
    ),
    defineTool(
      {
        name: "projected_player_season_stats_by_team_with_adp",
        description: "Projected player season stats for a team, including average draft position.",
        method: "GET",
        path: "/{format}/PlayerSeasonProjectionStatsByTeam/{season}/{team}",
        operationId: "ProjectedPlayerSeasonStatsByTeamWAdp",
        inputSchema: seasonTeamSchema,
      },
      (p) => client.projectedPlayerSeasonStatsByTeamWAdp({ ...p })
    ),
    defineTool(
      {
        name: "upcoming_dfs_slate_ownership_projections",
        description: "DFS slates that have not yet started and for which ownership projections exist.",
        method: "GET",
        path: "/{format}/UpcomingDfsSlateOwnershipProjections",
        operationId: "UpcomingDfsSlateOwnershipProjections",
        inputSchema: formatOnlySchema,
      },
      (p) => client.upcomingDfsSlateOwnershipProjections({ ...p })
    ),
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
