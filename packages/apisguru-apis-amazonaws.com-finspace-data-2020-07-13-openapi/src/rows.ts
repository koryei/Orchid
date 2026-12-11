/**
 * Compact operation table for the Amazon FinSpace Data API.
 *
 * Each row is one OpenAPI operation encoded as `"METHOD path OperationId"`.
 * The SDK client, the endpoint manifest and the MCP server are all derived
 * from this single table by loops, so adding an operation never means writing
 * a method, a schema or a manifest entry by hand.
 */

/** Every operation of the API, as `"METHOD path OperationId"`. */
export const ROWS = [
  "POST /permission-group/{permissionGroupId}/users/{userId} AssociateUserToPermissionGroup",
  "DELETE /permission-group/{permissionGroupId}/users/{userId} DisassociateUserFromPermissionGroup",
  "POST /datasets/{datasetId}/changesetsv2 CreateChangeset",
  "GET /datasets/{datasetId}/changesetsv2 ListChangesets",
  "POST /datasets/{datasetId}/dataviewsv2 CreateDataView",
  "GET /datasets/{datasetId}/dataviewsv2 ListDataViews",
  "POST /datasetsv2 CreateDataset",
  "GET /datasetsv2 ListDatasets",
  "POST /permission-group CreatePermissionGroup",
  "POST /user CreateUser",
  "DELETE /datasetsv2/{datasetId} DeleteDataset",
  "GET /datasetsv2/{datasetId} GetDataset",
  "PUT /datasetsv2/{datasetId} UpdateDataset",
  "DELETE /permission-group/{permissionGroupId} DeletePermissionGroup",
  "GET /permission-group/{permissionGroupId} GetPermissionGroup",
  "PUT /permission-group/{permissionGroupId} UpdatePermissionGroup",
  "POST /user/{userId}/disable DisableUser",
  "POST /user/{userId}/enable EnableUser",
  "GET /datasets/{datasetId}/changesetsv2/{changesetId} GetChangeset",
  "PUT /datasets/{datasetId}/changesetsv2/{changesetId} UpdateChangeset",
  "GET /datasets/{datasetId}/dataviewsv2/{dataviewId} GetDataView",
  "POST /datasets/{datasetId}/dataviewsv2/{dataviewId}/external-access-details GetExternalDataViewAccessDetails",
  "GET /credentials/programmatic#environmentId GetProgrammaticAccessCredentials",
  "GET /user/{userId} GetUser",
  "PUT /user/{userId} UpdateUser",
  "POST /workingLocationV1 GetWorkingLocation",
  "GET /permission-group#maxResults ListPermissionGroups",
  "GET /user/{userId}/permission-groups#maxResults ListPermissionGroupsByUser",
  "GET /user#maxResults ListUsers",
  "GET /permission-group/{permissionGroupId}/users#maxResults ListUsersByPermissionGroup",
  "POST /user/{userId}/password ResetUserPassword",
] as const;

/** One row of {@link ROWS}. */
export type Row = (typeof ROWS)[number];

/** The three fields of a row, split apart. */
export interface RowParts {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Operation id encoded in a row, e.g. `"GetUser"`. */
export type OperationId<R extends string = Row> = R extends `${string} ${string} ${infer I}`
  ? I
  : never;

/** camelCase method name of an operation id, e.g. `GetUser` -> `getUser`. */
export type MethodName<I extends string = OperationId> = I extends `${infer H}${infer T}`
  ? `${Lowercase<H>}${T}`
  : never;

/** Union of every generated camelCase SDK method name. */
export type OperationNames = MethodName<OperationId>;

/** Splits `"METHOD path OperationId"` into its three fields. */
export function rowParts(row: string): RowParts {
  const method = row.slice(0, row.indexOf(" "));
  const rest = row.slice(method.length + 1);
  const at = rest.lastIndexOf(" ");
  return { method, path: rest.slice(0, at), operationId: rest.slice(at + 1) };
}

/** camelCase method name for an operation id, e.g. `GetUser` -> `getUser`. */
export function rowName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Names of the `{placeholders}` used by a path template. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/**
 * Query parameter names documented after `#` in a path template, e.g.
 * `/user#maxResults` documents that `maxResults` travels as a query value.
 */
export function fragmentKeys(path: string): string[] {
  const at = path.indexOf("#");
  return at < 0 ? [] : path.slice(at + 1).split("&");
}
