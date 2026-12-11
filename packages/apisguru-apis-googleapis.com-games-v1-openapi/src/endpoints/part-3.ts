import type { EndpointSpec } from "./types";

/** Player progression, snapshot, recall, revision and stats operations. */
export const ENDPOINTS_PART_3: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/games/v1/players/{playerId}/achievements",
    operationId: "games.achievements.list",
  },
  {
    method: "GET",
    path: "/games/v1/players/{playerId}/categories/{collection}",
    operationId: "games.metagame.listCategoriesByPlayer",
  },
  {
    method: "GET",
    path: "/games/v1/players/{playerId}/leaderboards/{leaderboardId}/scores/{timeSpan}",
    operationId: "games.scores.get",
  },
  {
    method: "GET",
    path: "/games/v1/players/{playerId}/snapshots",
    operationId: "games.snapshots.list",
  },
  {
    method: "GET",
    path: "/games/v1/recall/tokens/{sessionId}",
    operationId: "games.recall.retrieveTokens",
  },
  {
    method: "POST",
    path: "/games/v1/recall:linkPersona",
    operationId: "games.recall.linkPersona",
  },
  {
    method: "POST",
    path: "/games/v1/recall:resetPersona",
    operationId: "games.recall.resetPersona",
  },
  {
    method: "POST",
    path: "/games/v1/recall:unlinkPersona",
    operationId: "games.recall.unlinkPersona",
  },
  {
    method: "GET",
    path: "/games/v1/revisions/check",
    operationId: "games.revisions.check",
  },
  {
    method: "GET",
    path: "/games/v1/snapshots/{snapshotId}",
    operationId: "games.snapshots.get",
  },
  {
    method: "GET",
    path: "/games/v1/stats",
    operationId: "games.stats.get",
  },
];
