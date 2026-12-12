import type { EndpointSpec } from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/transport";
import {
  REGISTRY_PATH,
  paramNames,
  pathArgs,
} from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/registry";
import { ROWS, type Row } from "@factory/core/kits/apisguru-apis-azure.com-containerregistry-2017-10-01-swagger/rows";

export type { Row };
export { ROWS, REGISTRY_PATH, paramNames };

/** Positional path parameters of a template and whether it takes a subscription id. */
export type PathArgs = ReturnType<typeof pathArgs>;

/** Splits the placeholders of a template into positional parameters and the subscription id. */
export function pathArgsOf(template: string): PathArgs {
  return pathArgs(template);
}

/** The endpoint manifest, in OpenAPI document order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));
