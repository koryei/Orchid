/** Remaining domain model types of the Training API v3.2. */

import type {
  BoundingBox,
  ExportPlatform,
  ImageOrderBy,
  ImageRegion,
  ImageRegionCreateEntry,
  ImageTag,
  ImageTagCreateEntry,
  Iteration,
  Prediction,
  PredictionOrderBy,
  Region,
  SuggestionSortBy,
  TagType,
  TrainingType,
} from "./types-a";

/** Region proposal with confidence. */
export interface RegionProposal {
  confidence?: number;
  boundingBox?: BoundingBox;
}

/** Region proposals for a single image. */
export interface ImageRegionProposal {
  projectId?: string;
  imageId?: string;
  proposals?: RegionProposal[];
}

/** Performance of a single tag. */
export interface TagPerformance {
  id?: string;
  name?: string;
  precision?: number;
  precisionStdDeviation?: number;
  recall?: number;
  recallStdDeviation?: number;
  averagePrecision?: number | null;
}

/** Detailed performance data of a trained iteration. */
export interface IterationPerformance {
  precision?: number;
  precisionStdDeviation?: number;
  recall?: number;
  recallStdDeviation?: number;
  averagePrecision?: number | null;
  perTagPerformance?: TagPerformance[];
}

/** Image performance model. */
export interface ImagePerformance {
  id?: string;
  created?: string;
  width?: number;
  height?: number;
  imageUri?: string;
  thumbnailUri?: string;
  predictions?: Prediction[] | null;
  tags?: ImageTag[] | null;
  regions?: ImageRegion[] | null;
}

/** Stored prediction of an image sent to the prediction endpoint. */
export interface StoredImagePrediction {
  id?: string;
  project?: string;
  iteration?: string;
  created?: string;
  predictions?: Prediction[];
  originalImageUri?: string;
  resizedImageUri?: string;
  thumbnailUri?: string;
  domain?: string;
}

/** Tag filter used while querying predictions. */
export interface PredictionQueryTag {
  id?: string;
  minThreshold?: number;
  maxThreshold?: number;
}

/** Continuation token for prediction queries. */
export interface PredictionQueryToken {
  session?: string;
  continuation?: string;
  maxCount?: number;
  orderBy?: PredictionOrderBy;
  tags?: PredictionQueryTag[];
  iterationId?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  application?: string;
}

/** Result of a prediction query. */
export interface PredictionQueryResult {
  token?: PredictionQueryToken;
  results?: StoredImagePrediction[];
}

/** Continuation token for suggested tag/region queries. */
export interface SuggestedTagAndRegionQueryToken {
  tagIds?: string[];
  threshold?: number;
  session?: string;
  continuation?: string;
  maxCount?: number;
  sortBy?: SuggestionSortBy;
}

/** Suggested tags and regions for one stored image. */
export interface StoredSuggestedTagAndRegion {
  id?: string;
  project?: string;
  iteration?: string;
  created?: string;
  predictions?: Prediction[];
  width?: number;
  height?: number;
  resizedImageUri?: string;
  thumbnailUri?: string;
  originalImageUri?: string;
  domain?: string;
  predictionUncertainty?: number;
}

/** Result of a suggested tag/region query. */
export interface SuggestedTagAndRegionQuery {
  token?: SuggestedTagAndRegionQueryToken;
  results?: StoredSuggestedTagAndRegion[];
}

/** Suggested tags and regions for one image. */
export interface SuggestedTagAndRegion {
  id?: string;
  project?: string;
  iteration?: string;
  created?: string;
  predictions?: Prediction[];
  predictionUncertainty?: number;
}

/** Filter used to count suggested tags. */
export interface TagFilter {
  tagIds?: string[];
  threshold?: number;
}

/** Result of an image prediction request. */
export interface ImagePrediction {
  id?: string;
  project?: string;
  iteration?: string;
  created?: string;
  predictions?: Prediction[];
}

/** Image url reference. */
export interface ImageUrl {
  url: string;
}

/** Entry of a file based image batch. */
export interface ImageFileCreateEntry {
  name?: string;
  contents?: string;
  tagIds?: string[];
  regions?: Region[];
}

/** File based image batch. */
export interface ImageFileCreateBatch {
  images?: ImageFileCreateEntry[];
  tagIds?: string[];
}

/** Entry of an id based image batch. */
export interface ImageIdCreateEntry {
  id?: string;
  tagIds?: string[];
  regions?: Region[];
}

/** Id based image batch. */
export interface ImageIdCreateBatch {
  images?: ImageIdCreateEntry[];
  tagIds?: string[];
}

/** Region creation batch. */
export interface ImageRegionCreateBatch {
  regions?: ImageRegionCreateEntry[];
}

/** Tag creation batch. */
export interface ImageTagCreateBatch {
  tags?: ImageTagCreateEntry[];
}

/** Entry of a url based image batch. */
export interface ImageUrlCreateEntry {
  url: string;
  tagIds?: string[];
  regions?: Region[];
}

/** Url based image batch. */
export interface ImageUrlCreateBatch {
  images?: ImageUrlCreateEntry[];
  tagIds?: string[];
}

/** Parameters accepted by the training-parameter aware `trainProject` call. */
export interface TrainProjectParams {
  trainingType?: TrainingType;
  reservedBudgetInHours?: number;
  forceTrain?: boolean;
  notificationEmailAddress?: string;
  trainingParameters?: { selectedTags?: string[] };
}

/** Iteration-scoped quick test parameters. */
export interface QuickTestParams {
  iterationId?: string;
  store?: boolean;
}

/** Paging parameters shared by the image listing endpoints. */
export interface ImageListParams {
  iterationId?: string;
  tagIds?: readonly string[];
  orderBy?: ImageOrderBy;
  take?: number;
  skip?: number;
}

/** Model surface re-exports kept for API compatibility. */
export type ModelTagType = TagType;
export type ModelIteration = Iteration;
export type ModelExportPlatform = ExportPlatform;
