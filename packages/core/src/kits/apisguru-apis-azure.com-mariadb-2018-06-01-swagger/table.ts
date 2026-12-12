/**
 * SDK manifest built from the shared operation table, so the exposed
 * endpoints can never drift from the request engine or the MCP catalogue.
 */
import type { EndpointSpec } from "./api-params";
import { OPS } from "./endpoints";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
