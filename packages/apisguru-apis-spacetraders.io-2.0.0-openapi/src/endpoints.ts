/**
 * Compact, table-driven endpoint registry for the SpaceTraders API.
 *
 * Every OpenAPI operation is one short row: `METHOD /path|operationId[|flags]`
 * where `flags` is `q` when the operation takes a query object and `b` when it
 * takes a JSON body. The SDK client derives its method names, path parameters
 * and Zod-free MCP wiring from this single table.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the SpaceTraders OpenAPI document, in document order. */
export const ROUTES: readonly string[] = [
  "GET /factions|get-factions|q",
  "GET /factions/{factionSymbol}|get-faction",
  "GET /my/agent|get-my-agent",
  "GET /my/contracts|get-contracts|q",
  "GET /my/contracts/{contractId}|get-contract",
  "POST /my/contracts/{contractId}/accept|accept-contract",
  "POST /my/contracts/{contractId}/deliver|deliver-contract|b",
  "POST /my/contracts/{contractId}/fulfill|fulfill-contract",
  "GET /my/ships|get-my-ships|q",
  "POST /my/ships|purchase-ship|b",
  "GET /my/ships/{shipSymbol}|get-my-ship",
  "GET /my/ships/{shipSymbol}/cargo|get-my-ship-cargo",
  "POST /my/ships/{shipSymbol}/chart|create-chart",
  "GET /my/ships/{shipSymbol}/cooldown|get-ship-cooldown",
  "POST /my/ships/{shipSymbol}/dock|dock-ship",
  "POST /my/ships/{shipSymbol}/extract|extract-resources|b",
  "POST /my/ships/{shipSymbol}/jettison|jettison|b",
  "POST /my/ships/{shipSymbol}/jump|jump-ship|b",
  "GET /my/ships/{shipSymbol}/nav|get-ship-nav",
  "PATCH /my/ships/{shipSymbol}/nav|patch-ship-nav|b",
  "POST /my/ships/{shipSymbol}/navigate|navigate-ship|b",
  "POST /my/ships/{shipSymbol}/orbit|orbit-ship",
  "POST /my/ships/{shipSymbol}/purchase|purchase-cargo|b",
  "POST /my/ships/{shipSymbol}/refine|ship-refine|b",
  "POST /my/ships/{shipSymbol}/refuel|refuel-ship",
  "POST /my/ships/{shipSymbol}/scan/ships|create-ship-ship-scan",
  "POST /my/ships/{shipSymbol}/scan/systems|create-ship-system-scan",
  "POST /my/ships/{shipSymbol}/scan/waypoints|create-ship-waypoint-scan",
  "POST /my/ships/{shipSymbol}/sell|sell-cargo|b",
  "POST /my/ships/{shipSymbol}/survey|create-survey",
  "POST /my/ships/{shipSymbol}/transfer|transfer-cargo|b",
  "POST /my/ships/{shipSymbol}/warp|warp-ship|b",
  "POST /register|register|b",
  "GET /systems|get-systems|q",
  "GET /systems/{systemSymbol}|get-system",
  "GET /systems/{systemSymbol}/waypoints|get-system-waypoints|q",
  "GET /systems/{systemSymbol}/waypoints/{waypointSymbol}|get-waypoint",
  "GET /systems/{systemSymbol}/waypoints/{waypointSymbol}/jump-gate|get-jump-gate",
  "GET /systems/{systemSymbol}/waypoints/{waypointSymbol}/market|get-market",
  "GET /systems/{systemSymbol}/waypoints/{waypointSymbol}/shipyard|get-shipyard",
];

/** Split one row into its method, path, operation id and optional flags. */
export function splitRow(row: string): { method: string; path: string; operationId: string; flags: string } {
  const [head = "", operationId = "", flags = ""] = row.split("|");
  const [method = "", path = ""] = head.split(" ");
  return { method, path, operationId, flags };
}

/** 100% of the operations defined in the SpaceTraders OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => {
  const { method, path, operationId } = splitRow(row);
  return { method, path, operationId };
});
