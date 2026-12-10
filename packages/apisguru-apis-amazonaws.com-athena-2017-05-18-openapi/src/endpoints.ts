
/** URL path prefix shared by every Athena JSON-RPC style operation. */
const TARGET_PREFIX = "/#X-Amz-Target=AmazonAthena.";

/** Builds the spec path for an operation, e.g. `/#X-Amz-Target=AmazonAthena.GetSession`. */
export function operationPath(operationId: string): string {
  return `${TARGET_PREFIX}${operationId}`;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATION_IDS = [
  "BatchGetNamedQuery",
  "BatchGetPreparedStatement",
  "BatchGetQueryExecution",
  "CancelCapacityReservation",
  "CreateCapacityReservation",
  "CreateDataCatalog",
  "CreateNamedQuery",
  "CreateNotebook",
  "CreatePreparedStatement",
  "CreatePresignedNotebookUrl",
  "CreateWorkGroup",
  "DeleteCapacityReservation",
  "DeleteDataCatalog",
  "DeleteNamedQuery",
  "DeleteNotebook",
  "DeletePreparedStatement",
  "DeleteWorkGroup",
  "ExportNotebook",
  "GetCalculationExecution",
  "GetCalculationExecutionCode",
  "GetCalculationExecutionStatus",
  "GetCapacityAssignmentConfiguration",
  "GetCapacityReservation",
  "GetDataCatalog",
  "GetDatabase",
  "GetNamedQuery",
  "GetNotebookMetadata",
  "GetPreparedStatement",
  "GetQueryExecution",
  "GetQueryResults",
  "GetQueryRuntimeStatistics",
  "GetSession",
  "GetSessionStatus",
  "GetTableMetadata",
  "GetWorkGroup",
  "ImportNotebook",
  "ListApplicationDPUSizes",
  "ListCalculationExecutions",
  "ListCapacityReservations",
  "ListDataCatalogs",
  "ListDatabases",
  "ListEngineVersions",
  "ListExecutors",
  "ListNamedQueries",
  "ListNotebookMetadata",
  "ListNotebookSessions",
  "ListPreparedStatements",
  "ListQueryExecutions",
  "ListSessions",
  "ListTableMetadata",
  "ListTagsForResource",
  "ListWorkGroups",
  "PutCapacityAssignmentConfiguration",
  "StartCalculationExecution",
  "StartQueryExecution",
  "StartSession",
  "StopCalculationExecution",
  "StopQueryExecution",
  "TagResource",
  "TerminateSession",
  "UntagResource",
  "UpdateCapacityReservation",
  "UpdateDataCatalog",
  "UpdateNamedQuery",
  "UpdateNotebook",
  "UpdateNotebookMetadata",
  "UpdatePreparedStatement",
  "UpdateWorkGroup",
] as const;

/** Union of every Athena operation ID declared by this SDK. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK, in spec order. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec & { readonly operationId: OperationId }> =
  OPERATION_IDS.map((operationId) => ({
    method: "POST",
    path: operationPath(operationId),
    operationId,
  }));
