/**
 * Public barrel for the path-template and query-string surface of the SDK,
 * consumed by `src/index.ts`.
 */
export { CONTROL, PLACEHOLDER, WIRE, buildUrl, pathKeys } from "./buildurl.part";
export type { PathParams, QueryValue } from "./row";
