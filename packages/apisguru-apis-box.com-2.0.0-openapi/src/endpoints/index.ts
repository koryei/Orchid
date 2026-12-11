import { PATHS_A } from "./part-1";
import { PATHS_B } from "./part-2";

/** Every path key of the OpenAPI document. */
export const PATHS: readonly string[] = [...PATHS_A, ...PATHS_B];

export {
  HTTP_METHODS,
  endpointOperationId,
  pathParameters,
  requestPath,
  toEndpoints,
  type EndpointSpec,
} from "./types";
