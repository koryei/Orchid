/**
 * Typed surface of every generated operation method.
 */
import type { ChunkedUploadParams, DownloadParams, LayerListParams, PagingParams, RequestOptions } from "./options";
import type {
  ApplicationActivities,
  Boundaries,
  BoundariesQuery,
  Boundary,
  BoundaryUpload,
  BinaryResponse,
  CreatedExport,
  ExportRequest,
  ExportStatus,
  FarmOrganization,
  FarmOrganizationType,
  Field,
  Fields,
  HarvestActivities,
  Operations,
  PlantingActivities,
  ResourceOwner,
  ScoutingObservation,
  ScoutingObservationAttachments,
  ScoutingObservations,
  UploadRequest,
  UploadStatus,
  UploadStatusQuery,
  UploadStatuses,
  UploadedBoundaryId,
} from "./types";

/**
 * The typed surface of every operation method.
 *
 * The methods themselves are generated from the compact operation table, so
 * each operation costs one table row instead of one hand-written body. This
 * interface is erased at runtime and only exists so callers keep full
 * parameter and response types.
 */
export interface OrchidApi {
  /** `POST /v4/boundaries` */
  uploadBoundary(body: BoundaryUpload, o?: RequestOptions): Promise<UploadedBoundaryId>;
  /** `POST /v4/boundaries/query` */
  fetchBoundaries(body: BoundariesQuery, o?: RequestOptions): Promise<Boundaries>;
  /** `GET /v4/boundaries/{boundaryId}` */
  fetchBoundaryById(boundaryId: string, o?: RequestOptions): Promise<Boundary>;
  /** `POST /v4/exports` */
  postExport(body: ExportRequest, o?: RequestOptions): Promise<CreatedExport>;
  /** `GET /v4/exports/{exportId}/contents` */
  fetchExportContentsById(exportId: string, params?: DownloadParams, o?: RequestOptions): Promise<BinaryResponse>;
  /** `GET /v4/exports/{exportId}/status` */
  fetchExportStatusById(exportId: string, o?: RequestOptions): Promise<ExportStatus>;
  /** `GET /v4/farmOrganizations/{farmOrganizationType}/{farmOrganizationId}` */
  fetchFarmOrganizationByTypeAndId(
    farmOrganizationType: FarmOrganizationType,
    farmOrganizationId: string,
    o?: RequestOptions
  ): Promise<FarmOrganization>;
  /** `GET /v4/fields` */
  fetchFields(params?: PagingParams, o?: RequestOptions): Promise<Fields>;
  /** `GET /v4/fields/all` */
  fetchAllFields(params?: PagingParams, o?: RequestOptions): Promise<Fields>;
  /** `GET /v4/fields/{fieldId}` */
  fetchFieldById(fieldId: string, o?: RequestOptions): Promise<Field>;
  /** `GET /v4/layers/asApplied` */
  fetchApplicationActivities(params?: LayerListParams, o?: RequestOptions): Promise<ApplicationActivities>;
  /** `GET /v4/layers/asApplied/{activityId}/contents` */
  fetchApplicationActivityContents(
    activityId: string,
    params?: DownloadParams,
    o?: RequestOptions
  ): Promise<BinaryResponse>;
  /** `GET /v4/layers/asHarvested` */
  fetchHarvestActivities(params?: LayerListParams, o?: RequestOptions): Promise<HarvestActivities>;
  /** `GET /v4/layers/asHarvested/{activityId}/contents` */
  fetchHarvestActivityContents(activityId: string, params?: DownloadParams, o?: RequestOptions): Promise<BinaryResponse>;
  /** `GET /v4/layers/asPlanted` */
  fetchPlantingActivities(params?: LayerListParams, o?: RequestOptions): Promise<PlantingActivities>;
  /** `GET /v4/layers/asPlanted/{activityId}/contents` */
  fetchPlantingActivityContents(activityId: string, params?: DownloadParams, o?: RequestOptions): Promise<BinaryResponse>;
  /** `GET /v4/layers/scoutingObservations` */
  fetchScoutingObservations(
    params?: Omit<LayerListParams, "resourceOwnerId" | "updatedAfter">,
    o?: RequestOptions
  ): Promise<ScoutingObservations>;
  /** `GET /v4/layers/scoutingObservations/{scoutingObservationId}` */
  fetchScoutingObservationById(scoutingObservationId: string, o?: RequestOptions): Promise<ScoutingObservation>;
  /** `GET /v4/layers/scoutingObservations/{scoutingObservationId}/attachments` */
  fetchScoutingObservationAttachments(
    scoutingObservationId: string,
    params?: PagingParams,
    o?: RequestOptions
  ): Promise<ScoutingObservationAttachments>;
  /** `GET /v4/layers/scoutingObservations/{scoutingObservationId}/attachments/{attachmentId}/contents` */
  fetchScoutingObservationAttachmentContents(
    scoutingObservationId: string,
    attachmentId: string,
    params?: DownloadParams,
    o?: RequestOptions
  ): Promise<BinaryResponse>;
  /** `GET /v4/operations/all` */
  fetchOperations(params?: { resourceOwnerId?: string }, o?: RequestOptions): Promise<Operations>;
  /** `GET /v4/resourceOwners/{resourceOwnerId}` */
  getResourceOwner(resourceOwnerId: string, o?: RequestOptions): Promise<ResourceOwner>;
  /** `POST /v4/uploads` */
  postUpload(body: UploadRequest, params?: { recipientEmail?: string }, o?: RequestOptions): Promise<string>;
  /** `POST /v4/uploads/status/query` */
  fetchUploadStatuses(body: UploadStatusQuery, o?: RequestOptions): Promise<UploadStatuses>;
  /** `PUT /v4/uploads/{uploadId}` */
  chunkedUpload(uploadId: string, data: BodyInit, params: ChunkedUploadParams): Promise<void>;
  /** `GET /v4/uploads/{uploadId}/status` */
  fetchUploadStatusById(uploadId: string, o?: RequestOptions): Promise<UploadStatus>;
}
