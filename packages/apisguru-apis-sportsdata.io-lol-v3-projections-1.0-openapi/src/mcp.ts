import { z } from "zod";
import {
  LolProjectionsClient,
  type ClientOptions,
  type DfsSlate,
  type PlayerGameProjection,
} from "./client.js";

const FormatSchema = z
  .enum(["json", "xml"])
  .describe("Desired response format. Valid entries are json or xml.");

const DateSchema = z
  .string()
  .min(1)
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date must use the YYYY-MM-DD shape")
  .describe("The date of the game(s), for example 2019-01-20.");

export const DfsSlatesByDateInput = z
  .object({
    format: FormatSchema,
    date: DateSchema,
  })
  .strict();

export const PlayerGameProjectionStatsByDateInput = z
  .object({
    format: FormatSchema,
    date: DateSchema,
  })
  .strict();

export const PlayerGameProjectionStatsByPlayerInput = z
  .object({
    format: FormatSchema,
    date: DateSchema,
    playerId: z
      .string()
      .min(1)
      .describe("Unique FantasyData player id, for example 100001500."),
  })
  .strict();

export type DfsSlatesByDateInput = z.infer<typeof DfsSlatesByDateInput>;
export type PlayerGameProjectionStatsByDateInput = z.infer<typeof PlayerGameProjectionStatsByDateInput>;
export type PlayerGameProjectionStatsByPlayerInput = z.infer<typeof PlayerGameProjectionStatsByPlayerInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type AnyMcpTool = McpTool<unknown, unknown>;

function asTool<TInput, TOutput>(tool: McpTool<TInput, TOutput>): AnyMcpTool {
  return tool as unknown as AnyMcpTool;
}

export function createDfsSlatesByDateTool(options: ClientOptions = {}): McpTool<DfsSlatesByDateInput, DfsSlate[]> {
  return {
    name: "dfs_slates_by_date",
    description:
      "List the daily fantasy sports slates, their games and rostered players for a given date.",
    method: "GET",
    path: "/{format}/DfsSlatesByDate/{date}",
    operationId: "DfsSlatesByDate",
    inputSchema: DfsSlatesByDateInput,
    handler: async (input: DfsSlatesByDateInput): Promise<DfsSlate[]> => {
      const parsed = DfsSlatesByDateInput.parse(input);
      return new LolProjectionsClient(options).dfsSlatesByDate(parsed.format, parsed.date);
    },
  };
}

export function createProjectedPlayerGameStatsByDateTool(
  options: ClientOptions = {},
): McpTool<PlayerGameProjectionStatsByDateInput, PlayerGameProjection[]> {
  return {
    name: "projected_player_game_stats_by_date",
    description:
      "Projected League of Legends player game statistics for every player active on a given date.",
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByDate/{date}",
    operationId: "ProjectedPlayerGameStatsByDate",
    inputSchema: PlayerGameProjectionStatsByDateInput,
    handler: async (input: PlayerGameProjectionStatsByDateInput): Promise<PlayerGameProjection[]> => {
      const parsed = PlayerGameProjectionStatsByDateInput.parse(input);
      return new LolProjectionsClient(options).projectedPlayerGameStatsByDate(parsed.format, parsed.date);
    },
  };
}

export function createProjectedPlayerGameStatsByPlayerTool(
  options: ClientOptions = {},
): McpTool<PlayerGameProjectionStatsByPlayerInput, PlayerGameProjection[]> {
  return {
    name: "projected_player_game_stats_by_player",
    description:
      "Projected League of Legends game statistics for a single player on a given date, keyed by player id.",
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
    operationId: "ProjectedPlayerGameStatsByPlayer",
    inputSchema: PlayerGameProjectionStatsByPlayerInput,
    handler: async (input: PlayerGameProjectionStatsByPlayerInput): Promise<PlayerGameProjection[]> => {
      const parsed = PlayerGameProjectionStatsByPlayerInput.parse(input);
      return new LolProjectionsClient(options).projectedPlayerGameStatsByPlayer(
        parsed.format,
        parsed.date,
        parsed.playerId,
      );
    },
  };
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  asTool(createDfsSlatesByDateTool()),
  asTool(createProjectedPlayerGameStatsByDateTool()),
  asTool(createProjectedPlayerGameStatsByPlayerTool()),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
