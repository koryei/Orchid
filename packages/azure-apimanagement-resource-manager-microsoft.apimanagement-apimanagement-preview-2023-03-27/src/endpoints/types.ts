/**
 * Shared shapes for the table-driven endpoint catalogue.
 *
 * Every row is a short tuple so the whole 90-operation catalogue compresses to
 * a few kilobytes once minified and gzipped.
 */

export type HttpMethod = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS";

/** One row of the catalogue: HTTP method, path suffix, OpenAPI operationId. */
export type Row = readonly [method: HttpMethod, suffix: string, operationId: string];

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Common Azure Resource Manager prefix shared by every operation in the spec. */
export const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Azure API version pinned by the OpenAPI document. */
export const API_VERSION = "2023-03-01-preview";
