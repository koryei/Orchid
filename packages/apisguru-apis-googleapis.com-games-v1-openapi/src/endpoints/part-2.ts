import type { EndpointSpec } from "./types";

/** Leaderboard, score and metagame operations. */
export const ENDPOINTS_PART_2: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/games/v1/leaderboards",
    operationId: "games.leaderboards.list",
  },
  {
    method: "POST",
    path: "/games/v1/leaderboards/scores",
    operationId: "games.scores.submitMultiple",
  },
  {
    method: "GET",
    path: "/games/v1/leaderboards/{leaderboardId}",
    operationId: "games.leaderboards.get",
  },
  {
    method: "POST",
    path: "/games/v1/leaderboards/{leaderboardId}/scores",
    operationId: "games.scores.submit",
  },
  {
    method: "GET",
    path: "/games/v1/leaderboards/{leaderboardId}/scores/{collection}",
    operationId: "games.scores.list",
  },
  {
    method: "GET",
    path: "/games/v1/leaderboards/{leaderboardId}/window/{collection}",
    operationId: "games.scores.listWindow",
  },
  {
    method: "GET",
    path: "/games/v1/metagameConfig",
    operationId: "games.metagame.getMetagameConfig",
  },
  {
    method: "GET",
    path: "/games/v1/players/me/multipleApplicationPlayerIds",
    operationId: "games.players.getMultipleApplicationPlayerIds",
  },
  {
    method: "GET",
    path: "/games/v1/players/me/players/{collection}",
    operationId: "games.players.list",
  },
  {
    method: "GET",
    path: "/games/v1/players/me/scopedIds",
    operationId: "games.players.getScopedPlayerIds",
  },
  {
    method: "GET",
    path: "/games/v1/players/{playerId}",
    operationId: "games.players.get",
  },
];
