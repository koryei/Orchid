import type { EndpointRow } from "./row";

/** OpenAPI operations 71-80 of the GameSparks Game Details API. */
export const ENDPOINTS_PART_3: readonly EndpointRow[] = [
  { method: "POST", path: "/restv2/game/{apiKey}/restore", operationId: "restoreDeletedGameUsingPOST" },
  { method: "POST", path: "/restv2/game/{gameApiKey}/region/{regionCode}", operationId: "setGameRegionUsingPOST" },
  { method: "GET", path: "/restv2/game/{gameApiKey}/regions", operationId: "getGameRegionOptionsUsingGET" },
  { method: "GET", path: "/restv2/games", operationId: "listUsingGET" },
  { method: "GET", path: "/restv2/games/deleted", operationId: "listDeletedUsingGET" },
];
