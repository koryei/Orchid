import { ROUTES, placeholderNames, type RouteRow } from "./endpoints";
import { unpackCall } from "./dispatch";
import { fillPath } from "./security";
import type { OrchidClient } from "./client";

/**
 * Generate every typed method from the route table.
 *
 * Methods are `async`, so every validation failure rejects instead of throwing.
 */
export function defineOperation(
  target: { prototype: OrchidClient },
  row: RouteRow,
  names: readonly string[]
): void {
  Object.defineProperty(target.prototype, row.operationId, {
    configurable: true,
    writable: true,
    value: async function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
      const call = unpackCall(names, args);
      if (row.flag.includes("p")) {
        call.params.webVersion = call.params.webVersion ?? true;
      }
      return this.request(fillPath(row.path, call.pathValues), call.options, call.params, row.flag.includes("r"));
    },
  });
}

/** Install every operation of {@link ROUTES} on a client class. */
export function defineOperations(target: { prototype: OrchidClient }): void {
  for (const row of ROUTES) {
    defineOperation(target, row, placeholderNames(row.path));
  }
}
