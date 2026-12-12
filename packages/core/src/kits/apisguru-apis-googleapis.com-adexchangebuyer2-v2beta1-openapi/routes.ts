/**
 * Routing table of the Ad Exchange Buyer API II.
 *
 * One row per OpenAPI operation. The rows live in the package itself (two
 * files, part 1 and part 2); this module holds the row format, the named query
 * groups and the expansion into full routes.
 */

/** One row of the route table: method, path template, tool name, query names. */
export type RouteRow = readonly [method: string, path: string, tool: string, query?: string];

/** Declares rows while keeping their literal types for the generated API. */
export function defineRows<const R extends readonly RouteRow[]>(rows: R): R {
  return rows;
}

/** Named query parameter groups that rows reference by name. */
export const QUERY_GROUPS: Readonly<Record<string, readonly string[]>> = {
  gq: [
    "alt",
    "fields",
    "key",
    "prettyPrint",
    "quotaUser",
    "access_token",
    "oauth_token",
    "callback",
    "uploadType",
    "upload_protocol",
    "$.xgafv",
  ],
  page: ["pageSize", "pageToken"],
  proposal: ["filter", "filterSyntax"],
};

/** Groups that always carry the Google query parameters as well. */
const GROUPS_WITH_GOOGLE_QUERY: readonly string[] = ["page"];

/** One fully expanded route: method, path, tool name and query names. */
export interface RouteSpec<T extends string = string> {
  readonly method: string;
  readonly path: string;
  readonly tool: T;
  readonly query: readonly string[];
}

/**
 * Expands compact rows into full routes. A query cell is a comma separated
 * list of parameter names or group names (`gq`, `page`, `proposal`), and the
 * `page` group always implies the Google query group.
 */
export function buildRoutes<R extends readonly RouteRow[]>(
  rows: R
): readonly RouteSpec<R[number][2]>[] {
  return rows.map(([method, path, tool, query]) => {
    const names: string[] = [];
    const push = (name: string): void => {
      if (!names.includes(name)) {
        names.push(name);
      }
    };
    const tokens = (query ?? "").split(",").filter((token) => token.length > 0);
    for (const token of tokens) {
      for (const name of QUERY_GROUPS[token] ?? [token]) {
        push(name);
      }
    }
    if (tokens.some((token) => GROUPS_WITH_GOOGLE_QUERY.includes(token))) {
      for (const name of QUERY_GROUPS["gq"] ?? []) {
        push(name);
      }
    }
    return { method, path, tool, query: names };
  });
}
