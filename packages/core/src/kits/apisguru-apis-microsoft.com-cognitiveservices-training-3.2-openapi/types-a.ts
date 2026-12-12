/** Domain model types of the Azure Custom Vision Training API v3.2. */

export type ClassificationType = "Multiclass" | "Multilabel";
export type DomainType = "Classification" | "ObjectDetection";
export type ExportPlatform = "CoreML" | "TensorFlow" | "DockerFile" | "ONNX" | "VAIDK";
export type ExportFlavor = "Linux" | "Windows" | "ONNX10" | "ONNX12" | "ARM" | "TensorFlowNormal" | "TensorFlowLite";
export type ExportStatus = "Exporting" | "Failed" | "Done";
export type ImageOrderBy = "Newest" | "Oldest";
export type PredictionOrderBy = "Newest" | "Oldest" | "Suggested";
export type TagType = "Regular" | "Negative";
export type TrainingType = "Regular" | "Advanced";
export type ProjectStatus = "Succeeded" | "Importing" | "Failed";
export type SuggestionSortBy = "UncertaintyAscending" | "UncertaintyDescending";

/** Bounding box that defines a region of an image. */
export interface BoundingBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A single tag prediction. */
export interface Prediction {
  tagId?: string;
  tagName?: string | null;
  probability?: number;
  boundingBox?: BoundingBox;
}

/** Region attached to an image or to a create batch. */
export interface Region {
  tagId: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Tag reference stored on an image. */
export interface ImageTag {
  tagId?: string;
  tagName?: string;
  created?: string;
}

/** Region stored on an image. */
export interface ImageRegion extends Region {
  regionId?: string;
  tagName?: string;
  created?: string;
}

/** Image model returned as JSON. */
export interface Image {
  id?: string;
  created?: string;
  width?: number;
  height?: number;
  resizedImageUri?: string;
  thumbnailUri?: string;
  originalImageUri?: string;
  tags?: ImageTag[] | null;
  regions?: ImageRegion[] | null;
}

/** Settings associated with a project. */
export interface ProjectSettings {
  domainId: string;
  classificationType?: ClassificationType | null;
  targetExportPlatforms?: ExportPlatform[];
  detectionParameters?: string;
  useNegativeSet?: boolean | null;
  imageProcessingSettings?: { augmentationMethods?: Record<string, boolean> | null };
}

/** Represents a project. */
export interface Project {
  id?: string;
  name: string;
  description: string | null;
  settings: ProjectSettings;
  created?: string;
  lastModified?: string;
  thumbnailUri?: string;
  drModeEnabled?: boolean | null;
  status?: ProjectStatus;
}

/** Partial project payload used by `PATCH /projects/{projectId}`. */
export type ProjectUpdate = Partial<Project>;

/** Represents a domain. */
export interface Domain {
  id?: string;
  name?: string;
  type?: DomainType;
  exportable?: boolean;
  enabled?: boolean;
}

/** Represents a tag. */
export interface Tag {
  id?: string;
  name: string;
  description: string | null;
  type: TagType;
  imageCount?: number;
}

/** Partial tag payload used by `PATCH /projects/{projectId}/tags/{tagId}`. */
export type TagUpdate = Partial<Tag>;

/** Iteration model sent over JSON. */
export interface Iteration {
  id?: string;
  name: string;
  status?: string;
  created?: string;
  lastModified?: string;
  trainedAt?: string | null;
  projectId?: string;
  exportable?: boolean;
  exportableTo?: ExportPlatform[];
  domainId?: string | null;
  classificationType?: ClassificationType | null;
  trainingType?: TrainingType;
  reservedBudgetInHours?: number;
  publishName?: string;
  originalPublishResourceId?: string;
  trainingTimeInMinutes?: number;
}

/** Partial iteration payload used by `PATCH /projects/{projectId}/iterations/{iterationId}`. */
export type IterationUpdate = Partial<Iteration>;

/** Model export descriptor. */
export interface Export {
  platform?: ExportPlatform;
  status?: ExportStatus;
  downloadUri?: string;
  flavor?: ExportFlavor | null;
  newerVersionAvailable?: boolean;
}

/** Information about a project export. */
export interface ProjectExport {
  iterationCount?: number;
  imageCount?: number;
  tagCount?: number;
  regionCount?: number;
  estimatedImportTimeInMS?: number;
  token?: string;
}

/** Result of one image creation in a batch. */
export interface ImageCreateResult {
  sourceUrl?: string;
  status?: string;
  image?: Image;
}

/** Summary of an image creation batch. */
export interface ImageCreateSummary {
  isBatchSuccessful?: boolean;
  images?: ImageCreateResult[];
}

/** Entry associating a region to an image. */
export interface ImageRegionCreateEntry extends Region {
  imageId: string;
}

/** Stored region created by a batch. */
export interface ImageRegionCreateResult extends Region {
  regionId?: string;
  imageId?: string;
  tagName?: string;
  created?: string;
}

/** Summary of a region creation batch. */
export interface ImageRegionCreateSummary {
  created?: ImageRegionCreateResult[] | null;
  duplicated?: ImageRegionCreateEntry[] | null;
  exceeded?: ImageRegionCreateEntry[] | null;
}

/** Entry associating a tag to an image. */
export interface ImageTagCreateEntry {
  imageId?: string;
  tagId?: string;
}

/** Summary of a tag creation batch. */
export interface ImageTagCreateSummary {
  created?: ImageTagCreateEntry[] | null;
  duplicated?: ImageTagCreateEntry[] | null;
  exceeded?: ImageTagCreateEntry[] | null;
}
