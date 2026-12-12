import { ROUTES_PART_1 } from "./part-1";
import { ROUTES_PART_2 } from "./part-2";
import { ROUTES_PART_3 } from "./part-3";
import { ROUTES_PART_4 } from "./part-4";
import type { RouteRow, RouteTable } from "./row";

export type { RouteRow, RouteTable };

/** Path parameter names of one route, in template order. */
export type RouteParams = readonly string[];

/** One route, materialised from its table row. */
export interface Route {
  readonly method: string;
  readonly path: string;
  readonly params: RouteParams;
}

const PARTS: readonly RouteTable[] = [ROUTES_PART_1, ROUTES_PART_2, ROUTES_PART_3, ROUTES_PART_4];

/** Every operation of the AGCO API, keyed by operation id. */
export const ROUTES: Record<string, Route> = (() => {
  const merged: Record<string, Route> = {};
  for (const part of PARTS) {
    for (const [operationId, row] of Object.entries(part)) {
      const [method, path, params] = row as RouteRow;
      merged[operationId] = { method, path, params };
    }
  }
  return merged;
})();
