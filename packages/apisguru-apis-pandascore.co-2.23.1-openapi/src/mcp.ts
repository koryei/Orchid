import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the PandaScore API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-pandascore.co-2.23.1-openapi";
const SERVER_VERSION = "0.0.1";

const idValue = z.union([z.string().min(1), z.number().int()]);
const deepValue = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number()])),
]);

const pageShape = {
  page: z.number().int().min(1).optional().describe("Page number, starting at 1"),
  per_page: z.number().int().min(1).max(100).optional().describe("Page size, up to 100"),
};

const listShape = {
  ...pageShape,
  sort: z.string().optional().describe("Comma separated sort fields, prefix with - for descending"),
  filter: z.record(deepValue).optional().describe("Exact-match filters, e.g. { serie_id: 1808 }"),
  range: z.record(deepValue).optional().describe("Inclusive range filters, e.g. { begin_at: [from, to] }"),
  search: z.record(deepValue).optional().describe("Substring search on string fields"),
};

const incidentsShape = {
  ...pageShape,
  type: z.string().optional().describe("Filter by result type(s)"),
  since: z.string().optional().describe("Filter out results modified before this ISO-8601 timestamp"),
  videogame: z.string().optional().describe("Filter by videogame slug"),
};

const listSchema = z.object(listShape).strict();
const pageSchema = z.object(pageShape).strict();
const incidentsSchema = z.object(incidentsShape).strict();

const leagueIdSchema = z.object({ league_id_or_slug: idValue }).strict();
const leagueListSchema = z.object({ league_id_or_slug: idValue, ...listShape }).strict();
const matchIdSchema = z.object({ match_id_or_slug: idValue }).strict();
const playerIdSchema = z.object({ player_id_or_slug: idValue }).strict();
const playerListSchema = z.object({ player_id_or_slug: idValue, ...listShape }).strict();
const serieIdSchema = z.object({ serie_id_or_slug: idValue }).strict();
const serieListSchema = z.object({ serie_id_or_slug: idValue, ...listShape }).strict();
const teamIdSchema = z.object({ team_id_or_slug: idValue }).strict();
const teamListSchema = z.object({ team_id_or_slug: idValue, ...listShape }).strict();
const tournamentIdSchema = z.object({ tournament_id_or_slug: idValue }).strict();
const tournamentListSchema = z.object({ tournament_id_or_slug: idValue, ...listShape }).strict();
const tournamentPageSchema = z.object({ tournament_id_or_slug: idValue, ...pageShape }).strict();
const videogameIdSchema = z.object({ videogame_id_or_slug: idValue }).strict();
const videogameListSchema = z.object({ videogame_id_or_slug: idValue, ...listShape }).strict();

function pathFor(operationId: string): string {
  const found = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found.path;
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

async function execute<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  run: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input (${detail})`));
  }
  try {
    return textResult(await run(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDef<Schema extends z.ZodTypeAny> {
  operationId: string;
  description: string;
  inputSchema: Schema;
  run: (input: z.infer<Schema>) => Promise<unknown>;
}

function tool<Schema extends z.ZodTypeAny>(def: ToolDef<Schema>): McpTool<Schema> {
  return {
    name: def.operationId,
    description: def.description,
    method: "GET",
    path: pathFor(def.operationId),
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input: unknown) => execute(def.inputSchema, input, def.run),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    // Incidents
    tool({ operationId: "get_additions", description: "Get the latest additions.", inputSchema: incidentsSchema, run: (p) => client.getAdditions(p) }),
    tool({ operationId: "get_changes", description: "Get the latest updates.", inputSchema: incidentsSchema, run: (p) => client.getChanges(p) }),
    tool({ operationId: "get_deletions", description: "Get the latest deleted documents.", inputSchema: incidentsSchema, run: (p) => client.getDeletions(p) }),
    tool({ operationId: "get_incidents", description: "Get the latest updates and additions.", inputSchema: incidentsSchema, run: (p) => client.getIncidents(p) }),

    // Leagues
    tool({ operationId: "get_leagues", description: "List leagues.", inputSchema: listSchema, run: (p) => client.getLeagues(p) }),
    tool({ operationId: "get_leagues_leagueIdOrSlug", description: "Get a single league by ID or slug.", inputSchema: leagueIdSchema, run: (p) => client.getLeague(p.league_id_or_slug) }),
    tool({ operationId: "get_leagues_leagueIdOrSlug_matches", description: "List matches of the given league.", inputSchema: leagueListSchema, run: (p) => client.getLeagueMatches(p.league_id_or_slug, p) }),
    tool({ operationId: "get_leagues_leagueIdOrSlug_matches_past", description: "List past matches of the given league.", inputSchema: leagueListSchema, run: (p) => client.getLeagueMatchesPast(p.league_id_or_slug, p) }),
    tool({ operationId: "get_leagues_leagueIdOrSlug_matches_running", description: "List running matches of the given league.", inputSchema: leagueListSchema, run: (p) => client.getLeagueMatchesRunning(p.league_id_or_slug, p) }),
    tool({ operationId: "get_leagues_leagueIdOrSlug_matches_upcoming", description: "List upcoming matches of the given league.", inputSchema: leagueListSchema, run: (p) => client.getLeagueMatchesUpcoming(p.league_id_or_slug, p) }),
    tool({ operationId: "get_leagues_leagueIdOrSlug_series", description: "List series of the given league.", inputSchema: leagueListSchema, run: (p) => client.getLeagueSeries(p.league_id_or_slug, p) }),
    tool({ operationId: "get_leagues_leagueIdOrSlug_tournaments", description: "List tournaments of the given league.", inputSchema: leagueListSchema, run: (p) => client.getLeagueTournaments(p.league_id_or_slug, p) }),

    // Lives
    tool({ operationId: "get_lives", description: "List currently running live matches.", inputSchema: pageSchema, run: (p) => client.getLives(p) }),

    // Matches
    tool({ operationId: "get_matches", description: "List matches.", inputSchema: listSchema, run: (p) => client.getMatches(p) }),
    tool({ operationId: "get_matches_past", description: "List past matches.", inputSchema: listSchema, run: (p) => client.getMatchesPast(p) }),
    tool({ operationId: "get_matches_running", description: "List currently running matches.", inputSchema: listSchema, run: (p) => client.getMatchesRunning(p) }),
    tool({ operationId: "get_matches_upcoming", description: "List upcoming matches.", inputSchema: listSchema, run: (p) => client.getMatchesUpcoming(p) }),
    tool({ operationId: "get_matches_matchIdOrSlug", description: "Get a single match by ID or slug.", inputSchema: matchIdSchema, run: (p) => client.getMatch(p.match_id_or_slug) }),
    tool({ operationId: "get_matches_matchIdOrSlug_opponents", description: "List opponents (players or teams) of the given match.", inputSchema: matchIdSchema, run: (p) => client.getMatchOpponents(p.match_id_or_slug) }),

    // Players
    tool({ operationId: "get_players", description: "List players.", inputSchema: listSchema, run: (p) => client.getPlayers(p) }),
    tool({ operationId: "get_players_playerIdOrSlug", description: "Get a single player by ID or slug.", inputSchema: playerIdSchema, run: (p) => client.getPlayer(p.player_id_or_slug) }),
    tool({ operationId: "get_players_playerIdOrSlug_matches", description: "List matches of the given player.", inputSchema: playerListSchema, run: (p) => client.getPlayerMatches(p.player_id_or_slug, p) }),

    // Series
    tool({ operationId: "get_series", description: "List series.", inputSchema: listSchema, run: (p) => client.getSeries(p) }),
    tool({ operationId: "get_series_past", description: "List past series.", inputSchema: listSchema, run: (p) => client.getSeriesPast(p) }),
    tool({ operationId: "get_series_running", description: "List currently running series.", inputSchema: listSchema, run: (p) => client.getSeriesRunning(p) }),
    tool({ operationId: "get_series_upcoming", description: "List upcoming series.", inputSchema: listSchema, run: (p) => client.getSeriesUpcoming(p) }),
    tool({ operationId: "get_series_serieIdOrSlug", description: "Get a single serie by ID or slug.", inputSchema: serieIdSchema, run: (p) => client.getSerie(p.serie_id_or_slug) }),
    tool({ operationId: "get_series_serieIdOrSlug_matches", description: "List matches of the given serie.", inputSchema: serieListSchema, run: (p) => client.getSerieMatches(p.serie_id_or_slug, p) }),
    tool({ operationId: "get_series_serieIdOrSlug_matches_past", description: "List past matches of the given serie.", inputSchema: serieListSchema, run: (p) => client.getSerieMatchesPast(p.serie_id_or_slug, p) }),
    tool({ operationId: "get_series_serieIdOrSlug_matches_running", description: "List running matches of the given serie.", inputSchema: serieListSchema, run: (p) => client.getSerieMatchesRunning(p.serie_id_or_slug, p) }),
    tool({ operationId: "get_series_serieIdOrSlug_matches_upcoming", description: "List upcoming matches of the given serie.", inputSchema: serieListSchema, run: (p) => client.getSerieMatchesUpcoming(p.serie_id_or_slug, p) }),
    tool({ operationId: "get_series_serieIdOrSlug_players", description: "List players of the given serie.", inputSchema: serieListSchema, run: (p) => client.getSeriePlayers(p.serie_id_or_slug, p) }),
    tool({ operationId: "get_series_serieIdOrSlug_tournaments", description: "List tournaments of the given serie.", inputSchema: serieListSchema, run: (p) => client.getSerieTournaments(p.serie_id_or_slug, p) }),

    // Teams
    tool({ operationId: "get_teams", description: "List teams.", inputSchema: listSchema, run: (p) => client.getTeams(p) }),
    tool({ operationId: "get_teams_teamIdOrSlug", description: "Get a single team by ID or slug.", inputSchema: teamIdSchema, run: (p) => client.getTeam(p.team_id_or_slug) }),
    tool({ operationId: "get_teams_teamIdOrSlug_leagues", description: "List leagues the given team was part of.", inputSchema: teamListSchema, run: (p) => client.getTeamLeagues(p.team_id_or_slug, p) }),
    tool({ operationId: "get_teams_teamIdOrSlug_matches", description: "List matches of the given team.", inputSchema: teamListSchema, run: (p) => client.getTeamMatches(p.team_id_or_slug, p) }),
    tool({ operationId: "get_teams_teamIdOrSlug_series", description: "List series the given team was part of.", inputSchema: teamListSchema, run: (p) => client.getTeamSeries(p.team_id_or_slug, p) }),
    tool({ operationId: "get_teams_teamIdOrSlug_tournaments", description: "List tournaments the given team was part of.", inputSchema: teamListSchema, run: (p) => client.getTeamTournaments(p.team_id_or_slug, p) }),

    // Tournaments
    tool({ operationId: "get_tournaments", description: "List tournaments.", inputSchema: listSchema, run: (p) => client.getTournaments(p) }),
    tool({ operationId: "get_tournaments_past", description: "List past tournaments.", inputSchema: listSchema, run: (p) => client.getTournamentsPast(p) }),
    tool({ operationId: "get_tournaments_running", description: "List currently running tournaments.", inputSchema: listSchema, run: (p) => client.getTournamentsRunning(p) }),
    tool({ operationId: "get_tournaments_upcoming", description: "List upcoming tournaments.", inputSchema: listSchema, run: (p) => client.getTournamentsUpcoming(p) }),
    tool({ operationId: "get_tournaments_tournamentIdOrSlug", description: "Get a single tournament by ID or slug.", inputSchema: tournamentIdSchema, run: (p) => client.getTournament(p.tournament_id_or_slug) }),
    tool({ operationId: "get_tournaments_tournamentIdOrSlug_brackets", description: "Get the brackets of the given tournament.", inputSchema: tournamentListSchema, run: (p) => client.getTournamentBrackets(p.tournament_id_or_slug, p) }),
    tool({ operationId: "get_tournaments_tournamentIdOrSlug_matches", description: "List matches of the given tournament.", inputSchema: tournamentListSchema, run: (p) => client.getTournamentMatches(p.tournament_id_or_slug, p) }),
    tool({ operationId: "get_tournaments_tournamentIdOrSlug_players", description: "List players of the given tournament.", inputSchema: tournamentListSchema, run: (p) => client.getTournamentPlayers(p.tournament_id_or_slug, p) }),
    tool({ operationId: "get_tournaments_tournamentIdOrSlug_rosters", description: "List participants of the given tournament.", inputSchema: tournamentIdSchema, run: (p) => client.getTournamentRosters(p.tournament_id_or_slug) }),
    tool({ operationId: "get_tournaments_tournamentIdOrSlug_standings", description: "Get the standings of the given tournament.", inputSchema: tournamentPageSchema, run: (p) => client.getTournamentStandings(p.tournament_id_or_slug, p) }),
    tool({ operationId: "get_tournaments_tournamentIdOrSlug_teams", description: "List teams of the given tournament.", inputSchema: tournamentListSchema, run: (p) => client.getTournamentTeams(p.tournament_id_or_slug, p) }),

    // Videogames
    tool({ operationId: "get_videogames", description: "List videogames.", inputSchema: pageSchema, run: (p) => client.getVideogames(p) }),
    tool({ operationId: "get_videogames_videogameIdOrSlug", description: "Get a single videogame by ID or slug.", inputSchema: videogameIdSchema, run: (p) => client.getVideogame(p.videogame_id_or_slug) }),
    tool({ operationId: "get_videogames_videogameIdOrSlug_leagues", description: "List leagues of the given videogame.", inputSchema: videogameListSchema, run: (p) => client.getVideogameLeagues(p.videogame_id_or_slug, p) }),
    tool({ operationId: "get_videogames_videogameIdOrSlug_series", description: "List series of the given videogame.", inputSchema: videogameListSchema, run: (p) => client.getVideogameSeries(p.videogame_id_or_slug, p) }),
    tool({ operationId: "get_videogames_videogameIdOrSlug_tournaments", description: "List tournaments of the given videogame.", inputSchema: videogameListSchema, run: (p) => client.getVideogameTournaments(p.videogame_id_or_slug, p) }),
    tool({ operationId: "get_videogames_videogameIdOrSlug_versions", description: "List available versions of the given videogame.", inputSchema: videogameListSchema, run: (p) => client.getVideogameVersions(p.videogame_id_or_slug, p) }),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
