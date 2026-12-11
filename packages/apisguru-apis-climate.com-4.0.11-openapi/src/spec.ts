/**
 * Operation table of the Climate FieldView Platform API.
 *
 * Every operation is one compact row, so the whole surface costs a few lines
 * of data instead of one hand-written method per endpoint.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One parsed operation row. */
export interface OperationRow {
  readonly n: string;
  readonly m: string;
  readonly p: string;
  readonly f: number;
}

/** Matches one `{name}` path parameter of a route template. */
export const P = /\{([^}]+)\}/g;

/**
 * Every operation of the OpenAPI document as one compact row:
 * `"<name> <METHOD> <path-without-/v4> <flags>"`.
 *
 * The flags select how a call's arguments are turned into a request:
 *
 * - `1` JSON request body
 * - `2` paging headers (`X-Next-Token`, `X-Limit`) and the `fieldName` filter
 * - `4` layer list headers and the layer query filters
 * - `8` download headers (`Accept`, `Range`)
 * - `16` binary response instead of JSON
 * - `32` `X-Recipient-Email` header
 * - `64` chunked upload (`Content-Range` + raw body)
 * - `128` plain query parameters
 */
const ROWS: readonly string[] = [
  "uploadBoundary POST /boundaries 1",
  "fetchBoundaries POST /boundaries/query 1",
  "fetchBoundaryById GET /boundaries/{boundaryId} 0",
  "postExport POST /exports 1",
  "fetchExportContentsById GET /exports/{exportId}/contents 24",
  "fetchExportStatusById GET /exports/{exportId}/status 0",
  "fetchFarmOrganizationByTypeAndId GET /farmOrganizations/{farmOrganizationType}/{farmOrganizationId} 0",
  "fetchFields GET /fields 2",
  "fetchAllFields GET /fields/all 2",
  "fetchFieldById GET /fields/{fieldId} 0",
  "fetchApplicationActivities GET /layers/asApplied 4",
  "fetchApplicationActivityContents GET /layers/asApplied/{activityId}/contents 24",
  "fetchHarvestActivities GET /layers/asHarvested 4",
  "fetchHarvestActivityContents GET /layers/asHarvested/{activityId}/contents 24",
  "fetchPlantingActivities GET /layers/asPlanted 4",
  "fetchPlantingActivityContents GET /layers/asPlanted/{activityId}/contents 24",
  "fetchScoutingObservations GET /layers/scoutingObservations 4",
  "fetchScoutingObservationById GET /layers/scoutingObservations/{scoutingObservationId} 0",
  "fetchScoutingObservationAttachments GET /layers/scoutingObservations/{scoutingObservationId}/attachments 2",
  "fetchScoutingObservationAttachmentContents GET /layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents 24",
  "fetchOperations GET /operations/all 128",
  "getResourceOwner GET /resourceOwners/{resourceOwnerId} 0",
  "postUpload POST /uploads 33",
  "fetchUploadStatuses POST /uploads/status/query 1",
  "chunkedUpload PUT /uploads/{uploadId} 64",
  "fetchUploadStatusById GET /uploads/{uploadId}/status 0",
];

/** Parsed rows: name, method, path and flags. */
export const OPS: readonly OperationRow[] = ROWS.map((row) => {
  const [n, m, p, f] = row.split(" ");
  return { n: n ?? "", m: m ?? "", p: `/v4${p ?? ""}`, f: Number(f ?? 0) };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((o) => ({
  method: o.m,
  path: o.p,
  operationId: o.n,
}));
