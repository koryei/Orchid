/**
 * One row of the endpoint table.
 *
 * [SDK method name, HTTP method, path template, path parameter, operation id,
 * whether the operation accepts a request body]
 */
export type EndpointRow = readonly [
  name: string,
  method: string,
  path: string,
  param: string,
  operationId: string,
  hasBody: boolean,
];

/** The route tuple the shared transport installs methods from. */
export type { Route } from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/routes";
