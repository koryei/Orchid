/**
 * Domain vocabulary of the Azure Custom Vision Training API (v2.1).
 *
 * Every model is a loose JSON object with the documented members typed, so a
 * response can be indexed by any field the service adds later.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for the training client. */
export interface TrainingClientConfig {
  baseUrl?: string;
  trainingKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

export type Classifier = "Multiclass" | "Multilabel";
export type DomainType = "Classification" | "ObjectDetection";
export type OrderBy = "Newest" | "Oldest";
export type PredictionOrderBy = OrderBy | "Suggested";
export type ExportPlatform = "CoreML" | "TensorFlow" | "DockerFile" | "ONNX";
export type ExportFlavor = "Linux" | "Windows";
export type ExportStatus = "Exporting" | "Failed" | "Done";
export type ImageUploadStatus =
  | "OK"
  | "OKDuplicate"
  | "ErrorSource"
  | "ErrorImageFormat"
  | "ErrorImageSize"
  | "ErrorStorage"
  | "ErrorLimitExceed"
  | "ErrorTagLimitExceed"
  | "ErrorRegionLimitExceed"
  | "ErrorUnknown";

/** A Custom Vision domain. */
export interface Domain extends JsonObject {
  enabled?: boolean;
  exportable?: boolean;
  id?: string;
  name?: string;
  type?: DomainType;
}

/** Settings attached to a project. */
export interface ProjectSettings extends JsonObject {
  classificationType?: Classifier;
  domainId?: string;
}

/** A training project. */
export interface Project extends JsonObject {
  created?: string;
  description?: string;
  id?: string;
  lastModified?: string;
  name?: string;
  settings?: ProjectSettings;
  thumbnailUri?: string;
}

/** A project tag. */
export interface Tag extends JsonObject {
  description?: string;
  id?: string;
  imageCount?: number;
  name?: string;
}

/** One trained iteration of a project. */
export interface Iteration extends JsonObject {
  classificationType?: Classifier;
  created?: string;
  domainId?: string;
  exportable?: boolean;
  id?: string;
  isDefault?: boolean;
  lastModified?: string;
  name?: string;
  projectId?: string;
  status?: string;
  trainedAt?: string;
}

/** One exported iteration artifact. */
export interface Export extends JsonObject {
  downloadUri?: string;
  flavor?: ExportFlavor;
  newerVersionAvailable?: boolean;
  platform?: ExportPlatform;
  status?: ExportStatus;
}

/** Axis-aligned rectangle in normalized coordinates. */
export interface BoundingBox extends JsonObject {
  height?: number;
  left?: number;
  top?: number;
  width?: number;
}

/** One tag prediction for an image. */
export interface Prediction extends JsonObject {
  boundingBox?: BoundingBox;
  probability?: number;
  tagId?: string;
  tagName?: string;
}

/** Tag assignment record on an image. */
export interface ImageTag extends JsonObject {
  created?: string;
  tagId?: string;
  tagName?: string;
}

/** Region annotation on an image. */
export interface ImageRegion extends JsonObject {
  created?: string;
  height?: number;
  left?: number;
  regionId?: string;
  tagId?: string;
  tagName?: string;
  top?: number;
  width?: number;
}

/** A training image. */
export interface Image extends JsonObject {
  created?: string;
  height?: number;
  id?: string;
  imageUri?: string;
  regions?: ImageRegion[];
  tags?: ImageTag[];
  thumbnailUri?: string;
  width?: number;
}

/** Result of uploading one image. */
export interface ImageCreateResult extends JsonObject {
  image?: Image;
  sourceUrl?: string;
  status?: ImageUploadStatus;
}

/** Result of a batch image upload. */
export interface ImageCreateSummary extends JsonObject {
  images?: ImageCreateResult[];
  isBatchSuccessful?: boolean;
}

/** Image performance model. */
export interface ImagePerformance extends JsonObject {
  created?: string;
  height?: number;
  id?: string;
  imageUri?: string;
  predictions?: Prediction[];
  regions?: ImageRegion[];
  tags?: ImageTag[];
  thumbnailUri?: string;
  width?: number;
}

/** Prediction produced by a quick test. */
export interface ImagePrediction extends JsonObject {
  created?: string;
  id?: string;
  iteration?: string;
  predictions?: Prediction[];
  project?: string;
}

/** Region proposal for one image. */
export interface RegionProposal extends JsonObject {
  boundingBox?: BoundingBox;
  confidence?: number;
}

/** Region proposals returned for an image. */
export interface ImageRegionProposal extends JsonObject {
  imageId?: string;
  projectId?: string;
  proposals?: RegionProposal[];
}

/** Per-tag performance metrics. */
export interface TagPerformance extends JsonObject {
  averagePrecision?: number;
  id?: string;
  name?: string;
  precision?: number;
  precisionStdDeviation?: number;
  recall?: number;
  recallStdDeviation?: number;
}

/** Detailed iteration performance metrics. */
export interface IterationPerformance extends JsonObject {
  averagePrecision?: number;
  perTagPerformance?: TagPerformance[];
  precision?: number;
  precisionStdDeviation?: number;
  recall?: number;
  recallStdDeviation?: number;
}

/** Threshold filter used when querying predictions. */
export interface PredictionQueryTag extends JsonObject {
  id?: string;
  maxThreshold?: number;
  minThreshold?: number;
}

/** Cursor token used to page through stored predictions. */
export interface PredictionQueryToken extends JsonObject {
  application?: string;
  continuation?: string;
  endTime?: string;
  iterationId?: string;
  maxCount?: number;
  orderBy?: PredictionOrderBy;
  session?: string;
  startTime?: string;
  tags?: PredictionQueryTag[];
}

/** Stored prediction result. */
export interface StoredImagePrediction extends JsonObject {
  created?: string;
  domain?: string;
  id?: string;
  imageUri?: string;
  iteration?: string;
  predictions?: Prediction[];
  project?: string;
  thumbnailUri?: string;
}

/** Paged prediction query response. */
export interface PredictionQueryResult extends JsonObject {
  results?: StoredImagePrediction[];
  token?: PredictionQueryToken;
}

/** Image referenced by URL. */
export interface ImageUrl extends JsonObject {
  url?: string;
}

/** Region annotation to create. */
export interface Region extends JsonObject {
  height: number;
  left: number;
  tagId: string;
  top: number;
  width: number;
}

/** One file-based image entry. */
export interface ImageFileCreateEntry extends JsonObject {
  contents?: string;
  name?: string;
  regions?: Region[];
  tagIds?: string[];
}

/** Batch of file-based images. */
export interface ImageFileCreateBatch extends JsonObject {
  images?: ImageFileCreateEntry[];
  tagIds?: string[];
}

/** One prediction-id image entry. */
export interface ImageIdCreateEntry extends JsonObject {
  id?: string;
  regions?: Region[];
  tagIds?: string[];
}

/** Batch of prediction-id images. */
export interface ImageIdCreateBatch extends JsonObject {
  images?: ImageIdCreateEntry[];
  tagIds?: string[];
}

/** One url-based image entry. */
export interface ImageUrlCreateEntry extends JsonObject {
  regions?: Region[];
  tagIds?: string[];
  url?: string;
}

/** Batch of url-based images. */
export interface ImageUrlCreateBatch extends JsonObject {
  images?: ImageUrlCreateEntry[];
  tagIds?: string[];
}

/** Region to create on an image. */
export interface ImageRegionCreateEntry extends JsonObject {
  height: number;
  imageId: string;
  left: number;
  tagId: string;
  top: number;
  width: number;
}

/** Batch of regions to create. */
export interface ImageRegionCreateBatch extends JsonObject {
  regions?: ImageRegionCreateEntry[];
}

/** Created region result. */
export interface ImageRegionCreateResult extends JsonObject {
  created?: string;
  height?: number;
  imageId?: string;
  left?: number;
  regionId?: string;
  tagId?: string;
  tagName?: string;
  top?: number;
  width?: number;
}

/** Summary of a region creation batch. */
export interface ImageRegionCreateSummary extends JsonObject {
  created?: ImageRegionCreateResult[];
  duplicated?: ImageRegionCreateEntry[];
  exceeded?: ImageRegionCreateEntry[];
}

/** Image/tag association to create. */
export interface ImageTagCreateEntry extends JsonObject {
  imageId?: string;
  tagId?: string;
}

/** Batch of image/tag associations. */
export interface ImageTagCreateBatch extends JsonObject {
  tags?: ImageTagCreateEntry[];
}

/** Summary of an image tag creation batch. */
export interface ImageTagCreateSummary extends JsonObject {
  created?: ImageTagCreateEntry[];
  duplicated?: ImageTagCreateEntry[];
  exceeded?: ImageTagCreateEntry[];
}
