import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Halo Stats API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Definition of a semantic tool bound to one operation. */
interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: OrchidClient, input: z.infer<Schema>) => Promise<JsonValue>;
}

const SERVER_NAME = "apisguru-apis-haloapi.com-stats-1.0-swagger";
const SERVER_VERSION = "1.0";

const matchSchema = z.object({ matchId: z.string().min(1).describe("Unique Match ID") }).strict();

const companySchema = z.object({ companyId: z.string().min(1).describe("Unique Company ID") }).strict();

const playerSchema = z.object({ player: z.string().min(1).describe("Player Gamertag") }).strict();

const playerMatchesSchema = z
  .object({
    player: z.string().min(1).describe("Player Gamertag"),
    modes: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated game modes: arena, campaign, custom, customlocal, warzone"),
    start: z.number().int().min(0).optional().describe("0-based index of the first result"),
    count: z.number().int().min(1).max(25).optional().describe("Maximum number of results (1-25)"),
    includeTimes: z.boolean().optional().describe("Populate the time component of MatchCompletedDate"),
  })
  .strict();

const leaderboardSchema = z
  .object({
    seasonId: z.string().min(1).describe("Season ID"),
    playlistId: z.string().min(1).describe("Playlist ID"),
    count: z.number().int().min(1).max(250).optional().describe("Maximum number of results (1-250)"),
  })
  .strict();

const serviceRecordsSchema = z
  .object({
    players: z.string().min(1).describe("Comma separated Gamertags (up to 32)"),
    seasonId: z.string().min(1).optional().describe("Season ID, NonSeasonal, or omitted for current"),
  })
  .strict();

const warsPlayerMatchesSchema = z
  .object({
    player: z.string().min(1).describe("Player Gamertag"),
    matchType: z.string().min(1).optional().describe("Match type filter: custom or matchmaking"),
    start: z.number().int().min(0).optional().describe("0-based index of the first result"),
    count: z.number().int().min(1).max(25).optional().describe("Maximum number of results (1-25)"),
  })
  .strict();

const warsSeasonStatsSchema = z
  .object({
    player: z.string().min(1).describe("Player Gamertag"),
    seasonId: z.string().min(1).describe("Season ID or current"),
  })
  .strict();

const playlistRatingSchema = z
  .object({
    playlistId: z.string().min(1).describe("Playlist ID"),
    players: z.string().min(1).describe("Comma separated Gamertags (up to 6)"),
  })
  .strict();

const xpSchema = z
  .object({ players: z.string().min(1).describe("Comma separated Gamertags (up to 6)") })
  .strict();

function textResult(data: JsonValue): McpToolResult {
  const text = typeof data === "string" ? data : (JSON.stringify(data) ?? "null");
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

function makeTool<Schema extends z.ZodTypeAny>(client: OrchidClient, def: ToolDef<Schema>): McpTool {
  const handler = async (input: unknown): Promise<McpToolResult> => {
    const parsed = def.inputSchema.safeParse(input);
    if (!parsed.success) {
      return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
    }
    try {
      return textResult(await def.execute(client, parsed.data));
    } catch (error) {
      return errorResult(error);
    }
  };
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(client, {
      name: "halo5_match_result_arena",
      description: "Halo 5 - Match Result - Arena: detailed statistics for an Arena match.",
      method: "GET",
      path: "/h5/arena/matches/{matchId}",
      operationId: "Halo-5-Match-Result-Arena",
      inputSchema: matchSchema,
      execute: (c, i) => c.halo5MatchResultArena(i),
    }),
    makeTool(client, {
      name: "halo5_match_result_campaign",
      description: "Halo 5 - Match Result - Campaign: detailed statistics for a Campaign match.",
      method: "GET",
      path: "/h5/campaign/matches/{matchId}",
      operationId: "Halo-5-Match-Result-Campaign",
      inputSchema: matchSchema,
      execute: (c, i) => c.halo5MatchResultCampaign(i),
    }),
    makeTool(client, {
      name: "halo5_company",
      description: "Halo 5 - Company: name, status and members of a Company.",
      method: "GET",
      path: "/h5/companies/{companyId}",
      operationId: "Halo-5-Company",
      inputSchema: companySchema,
      execute: (c, i) => c.halo5Company(i),
    }),
    makeTool(client, {
      name: "halo5_company_commendations",
      description: "Halo 5 - Company Commendations: commendation state for a Company.",
      method: "GET",
      path: "/h5/companies/{companyId}/commendations",
      operationId: "Halo-5-Company-Commendations",
      inputSchema: companySchema,
      execute: (c, i) => c.halo5CompanyCommendations(i),
    }),
    makeTool(client, {
      name: "halo5_match_result_custom",
      description: "Halo 5 - Match Result - Custom: detailed statistics for a Custom match.",
      method: "GET",
      path: "/h5/custom/matches/{matchId}",
      operationId: "Halo-5-Match-Result-Custom",
      inputSchema: matchSchema,
      execute: (c, i) => c.halo5MatchResultCustom(i),
    }),
    makeTool(client, {
      name: "halo5_match_result_custom_local",
      description: "Halo 5 - Match Result - Custom Local: detailed statistics for a local Custom match.",
      method: "GET",
      path: "/h5/customlocal/matches/{matchId}",
      operationId: "Halo-5-Match-Result-Custom-Local",
      inputSchema: matchSchema,
      execute: (c, i) => c.halo5MatchResultCustomLocal(i),
    }),
    makeTool(client, {
      name: "halo5_match_events",
      description: "Halo 5 - Match Events: chronological events describing a completed match.",
      method: "GET",
      path: "/h5/matches/{matchId}/events",
      operationId: "Halo-5-Match-Events",
      inputSchema: matchSchema,
      execute: (c, i) => c.halo5MatchEvents(i),
    }),
    makeTool(client, {
      name: "halo5_leaderboard_player_csr",
      description: "Halo 5 - Leaderboard - Player CSR: top players for a playlist in a season.",
      method: "GET",
      path: "/h5/player-leaderboards/csr/{seasonId}/{playlistId}",
      operationId: "Halo-5-Leaderboard-Player-CSR",
      inputSchema: leaderboardSchema,
      execute: (c, i) => c.halo5LeaderboardPlayerCsr(i),
    }),
    makeTool(client, {
      name: "halo5_player_commendations",
      description: "Halo 5 - Player Commendations: commendation state for a Player.",
      method: "GET",
      path: "/h5/players/{player}/commendations",
      operationId: "Halo-5-Player-Commendations",
      inputSchema: playerSchema,
      execute: (c, i) => c.halo5PlayerCommendations(i),
    }),
    makeTool(client, {
      name: "halo5_player_match_history",
      description: "Halo 5 - Player Match History: recent completed matches for a Player.",
      method: "GET",
      path: "/h5/players/{player}/matches",
      operationId: "Halo-5-Player-Match-History",
      inputSchema: playerMatchesSchema,
      execute: (c, i) => c.halo5PlayerMatchHistory(i),
    }),
    makeTool(client, {
      name: "halo5_player_service_records_arena",
      description: "Halo 5 - Player Service Records - Arena: lifetime Arena statistics.",
      method: "GET",
      path: "/h5/servicerecords/arena",
      operationId: "Halo-5-Player-Service-Records-Arena",
      inputSchema: serviceRecordsSchema,
      execute: (c, i) => c.halo5ServiceRecordsArena(i),
    }),
    makeTool(client, {
      name: "halo5_player_service_records_campaign",
      description: "Halo 5 - Player Service Records - Campaign: lifetime Campaign statistics.",
      method: "GET",
      path: "/h5/servicerecords/campaign",
      operationId: "Halo-5-Player-Service-Records-Campaign",
      inputSchema: serviceRecordsSchema,
      execute: (c, i) => c.halo5ServiceRecordsCampaign(i),
    }),
    makeTool(client, {
      name: "halo5_player_service_records_custom",
      description: "Halo 5 - Player Service Records - Custom: lifetime Custom statistics.",
      method: "GET",
      path: "/h5/servicerecords/custom",
      operationId: "Halo-5-Player-Service-Records-Custom",
      inputSchema: serviceRecordsSchema,
      execute: (c, i) => c.halo5ServiceRecordsCustom(i),
    }),
    makeTool(client, {
      name: "halo5_player_service_records_custom_local",
      description: "Halo 5 - Player Service Records - Custom Local: lifetime Custom Local statistics.",
      method: "GET",
      path: "/h5/servicerecords/customlocal",
      operationId: "Halo-5-Player-Service-Records-Custom-Local",
      inputSchema: serviceRecordsSchema,
      execute: (c, i) => c.halo5ServiceRecordsCustomLocal(i),
    }),
    makeTool(client, {
      name: "halo5_player_service_records_warzone",
      description: "Halo 5 - Player Service Records - Warzone: lifetime Warzone statistics.",
      method: "GET",
      path: "/h5/servicerecords/warzone",
      operationId: "Halo-5-Player-Service-Records-Warzone",
      inputSchema: serviceRecordsSchema,
      execute: (c, i) => c.halo5ServiceRecordsWarzone(i),
    }),
    makeTool(client, {
      name: "halo5_match_result_warzone",
      description: "Halo 5 - Match Result - Warzone: detailed statistics for a Warzone match.",
      method: "GET",
      path: "/h5/warzone/matches/{matchId}",
      operationId: "Halo-5-Match-Result-Warzone",
      inputSchema: matchSchema,
      execute: (c, i) => c.halo5MatchResultWarzone(i),
    }),
    makeTool(client, {
      name: "halo5_pc_match_result_custom",
      description: "Halo 5 PC - Match Result - Custom: detailed statistics for a PC Custom match.",
      method: "GET",
      path: "/h5pc/custom/matches/{matchId}",
      operationId: "Halo-5-PC-Match-Result-Custom",
      inputSchema: matchSchema,
      execute: (c, i) => c.halo5PcMatchResultCustom(i),
    }),
    makeTool(client, {
      name: "halo5_pc_player_match_history",
      description: "Halo 5 PC - Player Match History: recent completed matches for a Player.",
      method: "GET",
      path: "/h5pc/players/{player}/matches",
      operationId: "Halo-5-PC-Player-Match-History",
      inputSchema: playerMatchesSchema,
      execute: (c, i) => c.halo5PcPlayerMatchHistory(i),
    }),
    makeTool(client, {
      name: "halo5_pc_player_service_records_custom",
      description: "Halo 5 PC - Player Service Records - Custom: lifetime Custom statistics.",
      method: "GET",
      path: "/h5pc/servicerecords/custom",
      operationId: "Halo-5-PC-Player-Service-Records-Custom",
      inputSchema: serviceRecordsSchema,
      execute: (c, i) => c.halo5PcServiceRecordsCustom(i),
    }),
    makeTool(client, {
      name: "halowars2_match_result",
      description: "Halo Wars 2 - Match Result: detailed statistics for a match.",
      method: "GET",
      path: "/hw2/matches/{matchId}",
      operationId: "Halo-Wars-2-Match-Result",
      inputSchema: matchSchema,
      execute: (c, i) => c.haloWars2MatchResult(i),
    }),
    makeTool(client, {
      name: "halowars2_match_events",
      description: "Halo Wars 2 - Match Events: chronological events describing a completed match.",
      method: "GET",
      path: "/hw2/matches/{matchId}/events",
      operationId: "Halo-Wars-2-Match-Events",
      inputSchema: matchSchema,
      execute: (c, i) => c.haloWars2MatchEvents(i),
    }),
    makeTool(client, {
      name: "halowars2_leaderboard_player_csr",
      description: "Halo Wars 2 - Leaderboard - Player CSR: top players for a playlist in a season.",
      method: "GET",
      path: "/hw2/player-leaderboards/csr/{seasonId}/{playlistId}",
      operationId: "Halo-Wars-2-Leaderboard-Player-CSR",
      inputSchema: leaderboardSchema,
      execute: (c, i) => c.haloWars2LeaderboardPlayerCsr(i),
    }),
    makeTool(client, {
      name: "halowars2_player_campaign_progress",
      description: "Halo Wars 2 - Player Campaign Progress: campaign progress for a Player.",
      method: "GET",
      path: "/hw2/players/{player}/campaign-progress",
      operationId: "Halo-Wars-2-Player-Campaign-Progress",
      inputSchema: playerSchema,
      execute: (c, i) => c.haloWars2PlayerCampaignProgress(i),
    }),
    makeTool(client, {
      name: "halowars2_player_match_history",
      description: "Halo Wars 2 - Player Match History: matches a Player has participated in.",
      method: "GET",
      path: "/hw2/players/{player}/matches",
      operationId: "Halo-Wars-2-Player-Match-History",
      inputSchema: warsPlayerMatchesSchema,
      execute: (c, i) => c.haloWars2PlayerMatchHistory(i),
    }),
    makeTool(client, {
      name: "halowars2_player_stats_summary",
      description: "Halo Wars 2 - Player Stats Summary: lifetime aggregations for a Player.",
      method: "GET",
      path: "/hw2/players/{player}/stats",
      operationId: "Halo-Wars-2-Player-Stats-Summary",
      inputSchema: playerSchema,
      execute: (c, i) => c.haloWars2PlayerStatsSummary(i),
    }),
    makeTool(client, {
      name: "halowars2_player_season_stats_summary",
      description: "Halo Wars 2 - Player Season Stats Summary: aggregations across a Season.",
      method: "GET",
      path: "/hw2/players/{player}/stats/seasons/{seasonId}",
      operationId: "Halo-Wars-2-Player-Season-Stats-Summary",
      inputSchema: warsSeasonStatsSchema,
      execute: (c, i) => c.haloWars2PlayerSeasonStatsSummary(i),
    }),
    makeTool(client, {
      name: "halowars2_player_playlist_ratings",
      description: "Halo Wars 2 - Player Playlist Ratings: ratings for one or more Players.",
      method: "GET",
      path: "/hw2/playlist/{playlistId}/rating",
      operationId: "Halo-Wars-2-Player-Playlist-Ratings",
      inputSchema: playlistRatingSchema,
      execute: (c, i) => c.haloWars2PlayerPlaylistRatings(i),
    }),
    makeTool(client, {
      name: "halowars2_player_xps",
      description: "Halo Wars 2 - Player XPs: XP and rank information for one or more players.",
      method: "GET",
      path: "/hw2/xp",
      operationId: "Halo-Wars-2-Player-XPs",
      inputSchema: xpSchema,
      execute: (c, i) => c.haloWars2PlayerXps(i),
    }),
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
