/**
 * Semantic MCP (Model Context Protocol) server surface for the CS:GO v3 Stats API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link CsgoStatsClient}.
 */
import { z } from "zod";
import { CsgoStatsClient } from "./client";

/** A single MCP tool exposing one stats operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: CsgoStatsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: CsgoStatsClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: CsgoStatsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const format = z
  .enum(["json", "xml"])
  .optional()
  .describe("Response serialization: json (default) or xml");

const teamId = z
  .union([z.string().min(1).max(64), z.number().int()])
  .describe("Unique FantasyData team id, e.g. 100000001");

const gameId = z
  .union([z.string().min(1).max(64), z.number().int()])
  .describe("Unique FantasyData game id, e.g. 100000091");

const playerId = z
  .union([z.string().min(1).max(64), z.number().int()])
  .describe("Unique FantasyData player id, e.g. 100000576");

const competitionId = z
  .union([z.string().min(1).max(64), z.number().int()])
  .describe("Unique CS:GO competition (league) id, e.g. 100000009");

const roundId = z
  .union([z.string().min(1).max(64), z.number().int()])
  .describe("Unique FantasyData round id, e.g. 100000138");

const seasonId = z
  .union([z.string().min(1).max(64), z.number().int()])
  .describe("Unique FantasyData season id, e.g. 100000023");

const date = z
  .string()
  .min(1)
  .max(64)
  .describe("Game date in ISO form, e.g. 2018-01-13");

const onlyFormat = z.object({ format }).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "memberships_active",
    description: "Lists the active player-team memberships.",
    method: "GET",
    path: "/{format}/ActiveMemberships",
    inputSchema: onlyFormat,
    handler: (input, client) => client.membershipsActive(input.format),
  }),
  defineTool({
    name: "areas_countries",
    description: "Lists the areas (countries) known to the CS:GO data feed.",
    method: "GET",
    path: "/{format}/Areas",
    inputSchema: onlyFormat,
    handler: (input, client) => client.areasCountries(input.format),
  }),
  defineTool({
    name: "box_score",
    description: "Returns the box score, including per-map leaderboards, of one game.",
    method: "GET",
    path: "/{format}/BoxScore/{gameid}",
    inputSchema: z.object({ format, gameid: gameId }).strict(),
    handler: (input, client) => client.boxScore(input.gameid, input.format),
  }),
  defineTool({
    name: "box_scores_by_date",
    description: "Returns the box scores of every game played on a date.",
    method: "GET",
    path: "/{format}/BoxScores/{date}",
    inputSchema: z.object({ format, date }).strict(),
    handler: (input, client) => client.boxScoresByDate(input.date, input.format),
  }),
  defineTool({
    name: "competition_fixtures_league_details",
    description: "Returns one competition with its current season, games, seasons and teams.",
    method: "GET",
    path: "/{format}/CompetitionDetails/{competitionid}",
    inputSchema: z.object({ format, competitionid: competitionId }).strict(),
    handler: (input, client) => client.competitionFixturesLeagueDetails(input.competitionid, input.format),
  }),
  defineTool({
    name: "competitions_leagues",
    description: "Lists the CS:GO competitions (leagues) with their seasons.",
    method: "GET",
    path: "/{format}/Competitions",
    inputSchema: onlyFormat,
    handler: (input, client) => client.competitionsLeagues(input.format),
  }),
  defineTool({
    name: "games_by_date",
    description: "Lists the games scheduled on a date.",
    method: "GET",
    path: "/{format}/GamesByDate/{date}",
    inputSchema: z.object({ format, date }).strict(),
    handler: (input, client) => client.gamesByDate(input.date, input.format),
  }),
  defineTool({
    name: "memberships_historical",
    description: "Lists every historical player-team membership.",
    method: "GET",
    path: "/{format}/HistoricalMemberships",
    inputSchema: onlyFormat,
    handler: (input, client) => client.membershipsHistorical(input.format),
  }),
  defineTool({
    name: "memberships_by_team_historical",
    description: "Lists the historical memberships of one team.",
    method: "GET",
    path: "/{format}/HistoricalMembershipsByTeam/{teamid}",
    inputSchema: z.object({ format, teamid: teamId }).strict(),
    handler: (input, client) => client.membershipsByTeamHistorical(input.teamid, input.format),
  }),
  defineTool({
    name: "memberships_by_team_active",
    description: "Lists the active memberships of one team.",
    method: "GET",
    path: "/{format}/MembershipsByTeam/{teamid}",
    inputSchema: z.object({ format, teamid: teamId }).strict(),
    handler: (input, client) => client.membershipsByTeamActive(input.teamid, input.format),
  }),
  defineTool({
    name: "player",
    description: "Returns a single player profile by id.",
    method: "GET",
    path: "/{format}/Player/{playerid}",
    inputSchema: z.object({ format, playerid: playerId }).strict(),
    handler: (input, client) => client.player(input.playerid, input.format),
  }),
  defineTool({
    name: "players",
    description: "Lists every CS:GO player known to the data feed.",
    method: "GET",
    path: "/{format}/Players",
    inputSchema: onlyFormat,
    handler: (input, client) => client.players(input.format),
  }),
  defineTool({
    name: "players_by_team",
    description: "Lists the players of one team.",
    method: "GET",
    path: "/{format}/PlayersByTeam/{teamid}",
    inputSchema: z.object({ format, teamid: teamId }).strict(),
    handler: (input, client) => client.playersByTeam(input.teamid, input.format),
  }),
  defineTool({
    name: "schedule",
    description: "Returns the schedule (games) of one round.",
    method: "GET",
    path: "/{format}/Schedule/{roundid}",
    inputSchema: z.object({ format, roundid: roundId }).strict(),
    handler: (input, client) => client.schedule(input.roundid, input.format),
  }),
  defineTool({
    name: "season_teams",
    description: "Lists the teams participating in one season.",
    method: "GET",
    path: "/{format}/SeasonTeams/{seasonid}",
    inputSchema: z.object({ format, seasonid: seasonId }).strict(),
    handler: (input, client) => client.seasonTeams(input.seasonid, input.format),
  }),
  defineTool({
    name: "standings",
    description: "Returns the standings table of one round.",
    method: "GET",
    path: "/{format}/Standings/{roundid}",
    inputSchema: z.object({ format, roundid: roundId }).strict(),
    handler: (input, client) => client.standings(input.roundid, input.format),
  }),
  defineTool({
    name: "teams",
    description: "Lists every CS:GO team with its branding and contact metadata.",
    method: "GET",
    path: "/{format}/Teams",
    inputSchema: onlyFormat,
    handler: (input, client) => client.teams(input.format),
  }),
  defineTool({
    name: "venues",
    description: "Lists the venues where CS:GO games are played.",
    method: "GET",
    path: "/{format}/Venues",
    inputSchema: onlyFormat,
    handler: (input, client) => client.venues(input.format),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: CsgoStatsClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
