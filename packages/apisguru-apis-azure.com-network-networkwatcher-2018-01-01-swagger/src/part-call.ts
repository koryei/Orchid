/**
 * Input coercion shared by the generated methods.
 */
import type { Params, PathParams } from "./types";

/** Narrows the flat method input to the path parameters the route template reads. */
export function pathParamsOf(params: Params): PathParams {
  return params as PathParams;
}
