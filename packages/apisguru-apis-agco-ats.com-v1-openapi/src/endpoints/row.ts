/** One declarative route row: HTTP method, path template, path parameter names. */
export type RouteRow = readonly [method: string, path: string, params: readonly string[]];

/** A named group of route rows keyed by operation id. */
export type RouteTable = Record<string, RouteRow>;
