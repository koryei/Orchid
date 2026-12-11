/**
 * Response models of the Climate FieldView Platform API.
 */

/** Free-form metadata map attached to uploads. */
export interface Metadata {
  readonly [key: string]: JsonValue;
}

/** JSON-compatible value used by free-form payload properties. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Area with units (units are always hectare). */
export interface Area {
  readonly q: number;
  readonly u: string;
}

/** GeoJSON point with float coordinates. */
export interface Point {
  readonly coordinates: readonly number[];
  readonly type: string;
}

/** GeoJSON geometry accepted by the boundary endpoints. */
export interface Geometry {
  readonly type: "Point" | "Polygon" | "MultiPolygon";
  readonly coordinates: readonly unknown[];
}

/** Boundary properties map. */
export interface BoundaryProperties {
  readonly area: Area;
  readonly centroid: Point;
}

/** Arbitrary boundary (GeoJSON feature). */
export interface Boundary {
  readonly id: string;
  readonly type: "Feature";
  readonly geometry: Geometry;
  readonly properties: BoundaryProperties;
}

/** A batch of boundary results. */
export interface Boundaries {
  readonly type: "FeatureCollection";
  readonly features: readonly Boundary[];
}

/** Request body for uploading a boundary geometry. */
export interface BoundaryUpload {
  readonly geometry: Geometry;
}

/** Request body for a batched boundary lookup. */
export interface BoundariesQuery {
  readonly ids: readonly string[];
}

/** Identifier of a successfully uploaded boundary. */
export interface UploadedBoundaryId {
  readonly id?: string;
}

/** Identifier of a newly created export. */
export interface CreatedExport {
  readonly id: string;
}

/** Export content types supported by the platform. */
export type ExportContentType =
  | "application/vnd.climate.acrsi.geojson"
  | "application/vnd.climate.harvest.geojson";

/** Client request to export data from a user. */
export interface ExportRequest {
  readonly contentType: ExportContentType;
  readonly definition?: { readonly [key: string]: JsonValue };
}

/** Current export processing statuses. */
export type ExportState = "PROCESSING" | "INVALID" | "EXPIRED" | "COMPLETED" | "NO_DATA";

/** Status of a previously requested export. */
export interface ExportStatus {
  readonly status: ExportState;
  readonly checksum?: string;
  readonly error?: string;
  readonly size?: number;
  readonly xNextToken?: string;
}

/** Type of a farm organization. */
export type FarmOrganizationType = "farm";

/** Logical representation of a farm organization. */
export interface FarmOrganization {
  readonly id: string;
  readonly name: string;
  readonly type: FarmOrganizationType;
}

/** Parent reference of a farm organization. */
export interface Parent {
  readonly id: string;
  readonly type: FarmOrganizationType;
}

/** Logical representation of a Field. */
export interface Field {
  readonly id: string;
  readonly name: string;
  readonly boundaryId: string;
  readonly resourceOwnerId: string;
  readonly parent: Parent;
}

/** A batch of field results. */
export interface Fields {
  readonly results: readonly Field[];
}

/** Logical representation of an operation. */
export interface Operation {
  readonly id: string;
  readonly name: string;
  readonly resourceOwnerId: string;
}

/** A batch of operation results. */
export interface Operations {
  readonly results: readonly Operation[];
}

/** Summary of an agronomic activity layer. */
export interface ActivitySummary {
  readonly id: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly length: number;
  readonly fieldIds: readonly string[];
}

/** A batch of activity summaries. */
export interface ActivityBatch {
  readonly results: readonly ActivitySummary[];
}

/** A batch of application activities. */
export type ApplicationActivities = ActivityBatch;

/** A batch of harvest activities. */
export type HarvestActivities = ActivityBatch;

/** A batch of planting activities. */
export type PlantingActivities = ActivityBatch;

/** Scouting tag attached to a scouting observation. */
export interface ScoutingTag {
  readonly code: string;
}

/** A scouting observation summary returned by the list endpoint. */
export interface ScoutingObservationSummary {
  readonly id: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly updatedAt: string;
}

/** A batch of scouting observations. */
export interface ScoutingObservations {
  readonly results: readonly ScoutingObservationSummary[];
}

/** Full scouting observation record. */
export interface ScoutingObservation {
  readonly id: string;
  readonly title: string;
  readonly note: string;
  readonly location: Geometry;
  readonly startTime: string;
  readonly endTime: string;
  readonly updatedAt: string;
  readonly fieldIds: readonly string[];
  readonly tags: readonly ScoutingTag[];
  readonly timespan: "PERMANENT" | "SEASONAL";
  readonly locationDisplayColor: string;
  readonly status: "ACTIVE" | "DELETED";
}

/** Attachment metadata of a scouting observation. */
export interface ScoutingObservationAttachment {
  readonly id: string;
  readonly updatedAt: string;
  readonly contentType: string;
  readonly length: number;
  readonly status: "ACTIVE" | "DELETED";
}

/** A batch of scouting observation attachments. */
export interface ScoutingObservationAttachments {
  readonly results: readonly ScoutingObservationAttachment[];
}

/** Content types accepted by the upload endpoint. */
export type UploadContentType =
  | "image/vnd.climate.thermal.geotiff"
  | "image/vnd.climate.ndvi.geotiff"
  | "image/vnd.climate.rgb.geotiff"
  | "image/vnd.climate.rgb-nir.geotiff"
  | "image/vnd.climate.rgb-cir.geotiff"
  | "image/vnd.climate.waterstress.geotiff"
  | "image/vnd.climate.elevation.geotiff"
  | "image/vnd.climate.raw.geotiff"
  | "application/vnd.climate.field.geojson"
  | "application/vnd.climate.rx.planting.shp"
  | "application/vnd.climate.prescription.zones.shp"
  | "application/vnd.climate.modus.xml"
  | "application/vnd.climate.stand-count.geojson"
  | "application/vnd.climate.weed-count.geojson"
  | "application/vnd.climate.as-applied.zip"
  | "application/vnd.climate.as-planted.zip"
  | "application/vnd.climate.as-harvested.zip";

/** Client request to upload data for a user. */
export interface UploadRequest {
  readonly contentType: UploadContentType;
  readonly md5: string;
  readonly length: number;
  readonly metadata?: Metadata;
}

/** Status of a single upload. */
export interface UploadStatus {
  readonly id: string;
  readonly status: "UPLOADING" | "INVALID" | "PENDING" | "INBOX" | "DECLINED" | "IMPORTING" | "SUCCESS";
}

/** A batch of upload statuses. */
export interface UploadStatuses {
  readonly results: readonly UploadStatus[];
}

/** Request body for a batched upload status lookup. */
export interface UploadStatusQuery {
  readonly ids: readonly string[];
}

/** Raw binary response returned by the download endpoints. */
export interface BinaryResponse {
  readonly status: number;
  readonly contentRange: string | null;
  readonly nextToken: string | null;
  readonly body: ArrayBuffer;
}

/** Logical representation of a resource owner. */
export interface ResourceOwner {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}
