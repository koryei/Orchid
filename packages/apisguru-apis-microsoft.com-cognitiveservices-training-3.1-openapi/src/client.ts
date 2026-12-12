/**
 * Zero-dependency TypeScript SDK for the Microsoft Custom Vision Training API
 * v3.1 (`apisguru-apis-microsoft.com-cognitiveservices-training-3.1-openapi`).
 *
 * The request engine, operation table, hostile-input guards, shared types and
 * endpoint manifest live in `@factory/core`; this file is the package's public
 * surface.
 */

export {
  DEFAULT_BASE_URL,
  TrainingClient,
  createClient,
  type OperationQuery,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.1-openapi/operations-install";

export {
  ApiError,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.1-openapi/guards";

export {
  SDK_ENDPOINTS,
  type EndpointSpec,
  type HttpMethod,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.1-openapi/endpoints";

export type {
  BoundingBox,
  ClassificationType,
  ClientOptions,
  Domain,
  Export,
  ExportFlavor,
  ExportPlatform,
  FetchLike,
  Image,
  ImageCreateSummary,
  ImagePerformance,
  ImagePrediction,
  ImageQuery,
  ImageRegionCreateSummary,
  ImageRegionProposal,
  ImageTag,
  ImageTagCreateSummary,
  Iteration,
  IterationPerformance,
  OrderBy,
  Prediction,
  PredictionQueryResult,
  PredictionQueryToken,
  Project,
  ProjectSettings,
  QueryBag,
  QueryValue,
  Region,
  RequestOptions,
  SuggestedTagAndRegionQuery,
  SuggestedTagAndRegionQueryToken,
  Tag,
  TagType,
  TokenProvider,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.1-openapi/types";
