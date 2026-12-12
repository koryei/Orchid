/**
 * Zero-dependency TypeScript SDK for the Azure Custom Vision Training API v3.2.
 *
 * The transport, endpoint table and domain models live in the shared kit, so
 * this package only re-exports its public surface.
 */

export {
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BinaryPayload,
  type CallOptions,
  type FetchLike,
  type QueryRecord,
  type QueryValue,
  type RequestOptions,
  type TrainingClientConfig,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/client";

export {
  ApiError,
  type EndpointSpec,
  type TrainingClientConfig as ClientOptions,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/transport";

export type {
  BoundingBox,
  ClassificationType,
  Domain,
  DomainType,
  Export,
  ExportFlavor,
  ExportPlatform,
  ExportStatus,
  Image,
  ImageCreateResult,
  ImageCreateSummary,
  ImageOrderBy,
  ImageRegion,
  ImageRegionCreateEntry,
  ImageRegionCreateResult,
  ImageRegionCreateSummary,
  ImageTag,
  ImageTagCreateEntry,
  ImageTagCreateSummary,
  Iteration,
  IterationUpdate,
  Prediction,
  PredictionOrderBy,
  Project,
  ProjectExport,
  ProjectSettings,
  ProjectStatus,
  ProjectUpdate,
  Region,
  SuggestionSortBy,
  Tag,
  TagType,
  TagUpdate,
  TrainingType,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/types-a";

export type {
  ImageFileCreateBatch,
  ImageFileCreateEntry,
  ImageIdCreateBatch,
  ImageIdCreateEntry,
  ImageListParams,
  ImagePerformance,
  ImagePrediction,
  ImageRegionCreateBatch,
  ImageRegionProposal,
  ImageTagCreateBatch,
  ImageUrl,
  ImageUrlCreateBatch,
  ImageUrlCreateEntry,
  IterationPerformance,
  PredictionQueryResult,
  PredictionQueryTag,
  PredictionQueryToken,
  QuickTestParams,
  RegionProposal,
  StoredImagePrediction,
  StoredSuggestedTagAndRegion,
  SuggestedTagAndRegion,
  SuggestedTagAndRegionQuery,
  SuggestedTagAndRegionQueryToken,
  TagFilter,
  TagPerformance,
  TrainProjectParams,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/types-b";
