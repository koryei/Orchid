/**
 * Operation catalogue for the OAM OpenAPI document.
 *
 * Every `(METHOD, path)` pair defined by the specification is declared once here
 * and reused by the SDK client, the MCP server and the tests so endpoint parity
 * cannot drift between them.
 */

/** HTTP methods used by the OAM API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

/** Static routing metadata for one operation. */
export interface OperationMetadata {
  readonly operationId: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly pathParams: readonly string[];
  readonly queryParams: readonly string[];
}

/** Routing metadata for 100% of the operations in the OpenAPI document. */
export const OPERATIONS_METADATA = [
  { operationId: "CreateLink", method: "POST", path: "/CreateLink", pathParams: [], queryParams: [] },
  { operationId: "CreateSink", method: "POST", path: "/CreateSink", pathParams: [], queryParams: [] },
  { operationId: "DeleteLink", method: "POST", path: "/DeleteLink", pathParams: [], queryParams: [] },
  { operationId: "DeleteSink", method: "POST", path: "/DeleteSink", pathParams: [], queryParams: [] },
  { operationId: "GetLink", method: "POST", path: "/GetLink", pathParams: [], queryParams: [] },
  { operationId: "GetSink", method: "POST", path: "/GetSink", pathParams: [], queryParams: [] },
  { operationId: "GetSinkPolicy", method: "POST", path: "/GetSinkPolicy", pathParams: [], queryParams: [] },
  {
    operationId: "ListAttachedLinks",
    method: "POST",
    path: "/ListAttachedLinks",
    pathParams: [],
    queryParams: ["MaxResults", "NextToken"],
  },
  {
    operationId: "ListLinks",
    method: "POST",
    path: "/ListLinks",
    pathParams: [],
    queryParams: ["MaxResults", "NextToken"],
  },
  {
    operationId: "ListSinks",
    method: "POST",
    path: "/ListSinks",
    pathParams: [],
    queryParams: ["MaxResults", "NextToken"],
  },
  {
    operationId: "ListTagsForResource",
    method: "GET",
    path: "/tags/{ResourceArn}",
    pathParams: ["ResourceArn"],
    queryParams: [],
  },
  {
    operationId: "TagResource",
    method: "PUT",
    path: "/tags/{ResourceArn}",
    pathParams: ["ResourceArn"],
    queryParams: [],
  },
  {
    operationId: "UntagResource",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    pathParams: ["ResourceArn"],
    queryParams: ["tagKeys"],
  },
  { operationId: "PutSinkPolicy", method: "POST", path: "/PutSinkPolicy", pathParams: [], queryParams: [] },
  { operationId: "UpdateLink", method: "POST", path: "/UpdateLink", pathParams: [], queryParams: [] },
] as const satisfies readonly OperationMetadata[];

/** Union of all OAM operation IDs. */
export type OamOperationId = (typeof OPERATIONS_METADATA)[number]["operationId"];

/** Operation metadata indexed by operation ID. */
export const OPERATION_BY_ID: ReadonlyMap<string, OperationMetadata> = new Map(
  OPERATIONS_METADATA.map((operation) => [operation.operationId, operation])
);
