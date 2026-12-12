/**
 * Public types of the Custom Vision Training SDK (v2.2).
 *
 * Everything here is erased at runtime except the error class, so the module
 * costs almost nothing in the minified bundle.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays are comma-joined, `style: form, explode: false`). */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Request payload kinds accepted by the client. */
export type RequestBody = FormData | Blob | ArrayBuffer | string | object;

/** Axis-aligned bounding box in normalised image coordinates. */
export interface BoundingBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** A region annotated on an image. */
export interface Region {
  readonly tagId: string;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** A project domain. */
export interface Domain {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly exportable?: boolean;
  readonly enabled?: boolean;
}

/** Settings associated with a project. */
export interface ProjectSettings {
  readonly domainId: string;
  readonly classificationType?: string;
}

/** A Custom Vision project. */
export interface Project {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly settings?: ProjectSettings;
  readonly created?: string;
  readonly lastModified?: string;
  readonly thumbnailUri?: string;
}

/** A tag inside a project. */
export interface Tag {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly type?: string;
  readonly imageCount?: number;
}

/** A training iteration of a project. */
export interface Iteration {
  readonly id?: string;
  readonly name?: string;
  readonly projectId?: string;
  readonly domainId?: string;
  readonly isDefault?: boolean;
  readonly status?: string;
  readonly exportable?: boolean;
  readonly classificationType?: string;
  readonly created?: string;
  readonly lastModified?: string;
  readonly trainedAt?: string;
}

/** An exported iteration artifact. */
export interface Export {
  readonly platform?: string;
  readonly flavor?: string;
  readonly status?: string;
  readonly downloadUri?: string;
  readonly newerVersionAvailable?: boolean;
}

/** A training image. */
export interface Image {
  readonly id?: string;
  readonly created?: string;
  readonly width?: number;
  readonly height?: number;
  readonly originalImageUri?: string;
  readonly resizedImageUri?: string;
  readonly thumbnailUri?: string;
  readonly tags?: readonly ImageTag[];
  readonly regions?: readonly ImageRegion[];
}

/** A tag attached to an image. */
export interface ImageTag {
  readonly tagId?: string;
  readonly tagName?: string;
  readonly created?: string;
}

/** A region attached to an image. */
export interface ImageRegion {
  readonly regionId?: string;
  readonly tagId?: string;
  readonly tagName?: string;
  readonly left?: number;
  readonly top?: number;
  readonly width?: number;
  readonly height?: number;
  readonly created?: string;
}

/** A single image creation result. */
export interface ImageCreateResult {
  readonly image?: Image;
  readonly sourceUrl?: string;
  readonly status?: string;
}

/** Response of every image-creation endpoint. */
export interface ImageCreateSummary {
  readonly isBatchSuccessful?: boolean;
  readonly images?: readonly ImageCreateResult[];
}
/** Entry of an image-file batch. */
export interface ImageFileCreateEntry {
  readonly name?: string;
  readonly contents?: string;
  readonly tagIds?: readonly string[];
  readonly regions?: readonly Region[];
}

/** Batch of image files to upload. */
export interface ImageFileCreateBatch {
  readonly images?: readonly ImageFileCreateEntry[];
  readonly tagIds?: readonly string[];
}

/** Entry of an image-id batch. */
export interface ImageIdCreateEntry {
  readonly id?: string;
  readonly tagIds?: readonly string[];
  readonly regions?: readonly Region[];
}

/** Batch of predicted image ids. */
export interface ImageIdCreateBatch {
  readonly images?: readonly ImageIdCreateEntry[];
  readonly tagIds?: readonly string[];
}

/** Entry of an image-url batch. */
export interface ImageUrlCreateEntry {
  readonly url?: string;
  readonly tagIds?: readonly string[];
  readonly regions?: readonly Region[];
}

/** Batch of image urls. */
export interface ImageUrlCreateBatch {
  readonly images?: readonly ImageUrlCreateEntry[];
  readonly tagIds?: readonly string[];
}

/** A single image url payload. */
export interface ImageUrl {
  readonly url?: string;
}

/** Entry associating a region to an image. */
export interface ImageRegionCreateEntry {
  readonly imageId: string;
  readonly tagId: string;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Batch of image regions to create. */
export interface ImageRegionCreateBatch {
  readonly regions?: readonly ImageRegionCreateEntry[];
}

/** Created image region. */
export interface ImageRegionCreateResult extends ImageRegionCreateEntry {
  readonly regionId?: string;
  readonly tagName?: string;
  readonly created?: string;
}

/** Summary of a region creation request. */
export interface ImageRegionCreateSummary {
  readonly created?: readonly ImageRegionCreateResult[];
  readonly duplicated?: readonly ImageRegionCreateEntry[];
  readonly exceeded?: readonly ImageRegionCreateEntry[];
}

/** Entry associating a tag to an image. */
export interface ImageTagCreateEntry {
  readonly imageId: string;
  readonly tagId: string;
}

/** Batch of image tags to create. */
export interface ImageTagCreateBatch {
  readonly tags?: readonly ImageTagCreateEntry[];
}

/** Summary of a tag creation request. */
export interface ImageTagCreateSummary {
  readonly created?: readonly ImageTagCreateEntry[];
  readonly duplicated?: readonly ImageTagCreateEntry[];
  readonly exceeded?: readonly ImageTagCreateEntry[];
}

/** A model prediction for a tag. */
export interface Prediction {
  readonly tagId?: string;
  readonly tagName?: string;
  readonly probability?: number;
  readonly boundingBox?: BoundingBox;
}

/** Result of a quick-test classification. */
export interface ImagePrediction {
  readonly id?: string;
  readonly project?: string;
  readonly iteration?: string;
  readonly created?: string;
  readonly predictions?: readonly Prediction[];
}

/** Detailed performance of a trained iteration. */
export interface IterationPerformance {
  readonly precision?: number;
  readonly precisionStdDeviation?: number;
  readonly recall?: number;
  readonly recallStdDeviation?: number;
  readonly averagePrecision?: number;
  readonly perTagPerformance?: readonly TagPerformance[];
}

/** Per-tag performance metrics. */
export interface TagPerformance {
  readonly id?: string;
  readonly name?: string;
  readonly precision?: number;
  readonly precisionStdDeviation?: number;
  readonly recall?: number;
  readonly recallStdDeviation?: number;
  readonly averagePrecision?: number;
}

/** Performance of a single image. */
export interface ImagePerformance {
  readonly id?: string;
  readonly created?: string;
  readonly width?: number;
  readonly height?: number;
  readonly imageUri?: string;
  readonly thumbnailUri?: string;
  readonly predictions?: readonly Prediction[];
  readonly tags?: readonly ImageTag[];
  readonly regions?: readonly ImageRegion[];
}

/** Tag filter of a prediction query. */
export interface PredictionQueryTag {
  readonly id?: string;
  readonly minThreshold?: number;
  readonly maxThreshold?: number;
}

/** Continuation token of a prediction query. */
export interface PredictionQueryToken {
  readonly application?: string;
  readonly session?: string;
  readonly continuation?: string;
  readonly maxCount?: number;
  readonly orderBy?: string;
  readonly tags?: readonly PredictionQueryTag[];
  readonly iterationId?: string;
  readonly startTime?: string;
  readonly endTime?: string;
}

/** A stored prediction returned by a query. */
export interface StoredImagePrediction {
  readonly id?: string;
  readonly project?: string;
  readonly iteration?: string;
  readonly created?: string;
  readonly domain?: string;
  readonly originalImageUri?: string;
  readonly resizedImageUri?: string;
  readonly thumbnailUri?: string;
  readonly predictions?: readonly Prediction[];
}

/** Paged result of a prediction query. */
export interface PredictionQueryResult {
  readonly token?: PredictionQueryToken;
  readonly results?: readonly StoredImagePrediction[];
}

/** A proposed region with its confidence. */
export interface RegionProposal {
  readonly confidence?: number;
  readonly boundingBox?: BoundingBox;
}

/** Region proposals for an image. */
export interface ImageRegionProposal {
  readonly projectId?: string;
  readonly imageId?: string;
  readonly proposals?: readonly RegionProposal[];
}
