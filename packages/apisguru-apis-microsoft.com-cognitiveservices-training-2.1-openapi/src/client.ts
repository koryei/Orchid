/**
 * Zero-dependency TypeScript SDK for the Azure Custom Vision Training API (v2.1).
 *
 * Every operation is one row of the endpoint table; each method is a thin
 * typed wrapper over the shared transport, which owns origin locking, retries
 * and abort handling.
 */
import { TRAINING_ROWS, methodName, mustRow } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.1-openapi/endpoints";
import { TrainingTransport, TrainingApiError, type RequestOptions, type TrainingClientConfig } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.1-openapi/transport";
import type {
  Domain,
  Export,
  ExportFlavor,
  ExportPlatform,
  Image,
  ImageCreateSummary,
  ImageFileCreateBatch,
  ImageIdCreateBatch,
  ImagePerformance,
  ImagePrediction,
  ImageRegionCreateBatch,
  ImageRegionCreateSummary,
  ImageRegionProposal,
  ImageTagCreateBatch,
  ImageTagCreateSummary,
  ImageUrl,
  ImageUrlCreateBatch,
  Iteration,
  IterationPerformance,
  JsonObject,
  PredictionQueryResult,
  PredictionQueryToken,
  Project,
  Tag,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.1-openapi/types";

export type * from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.1-openapi/types";
export { TrainingApiError } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.1-openapi/transport";
export type { RequestOptions, TrainingClientConfig } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.1-openapi/transport";

/** Default service endpoint of the v2.1 training API. */
export const DEFAULT_BASE_URL =
  "https://southcentralus.api.cognitive.microsoft.com/customvision/v2.1/Training";

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TRAINING_ROWS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Azure Custom Vision Training API.
 *
 * One method per operation, all sharing the same transport instance.
 */
export class TrainingApiClient extends TrainingTransport {
  constructor(config: TrainingClientConfig = {}) {
    super(DEFAULT_BASE_URL, config);
  }

  /** Runs any operation by its operation id with a flat input object. */
  invoke(operationId: string, input: Record<string, unknown> = {}, options?: RequestOptions): Promise<unknown> {
    return this.call(mustRow(operationId), input, options);
  }

  getDomains(o?: RequestOptions): Promise<Domain[]> { return this.call<Domain[]>(mustRow("GetDomains"), {}, o); }
  getDomain(p: { domainId: string }, o?: RequestOptions): Promise<Domain> { return this.call<Domain>(mustRow("GetDomain"), p, o); }
  getProjects(o?: RequestOptions): Promise<Project[]> { return this.call<Project[]>(mustRow("GetProjects"), {}, o); }
  createProject(p: JsonObject, o?: RequestOptions): Promise<Project> { return this.call<Project>(mustRow("CreateProject"), p, o); }
  deleteProject(p: { projectId: string }, o?: RequestOptions): Promise<void> { return this.call<void>(mustRow("DeleteProject"), p, o); }
  getProject(p: { projectId: string }, o?: RequestOptions): Promise<Project> { return this.call<Project>(mustRow("GetProject"), p, o); }
  updateProject(p: JsonObject, o?: RequestOptions): Promise<Project> { return this.call<Project>(mustRow("UpdateProject"), p, o); }
  deleteImages(p: JsonObject, o?: RequestOptions): Promise<void> { return this.call<void>(mustRow("DeleteImages"), p, o); }
  createImagesFromData(p: JsonObject, o?: RequestOptions): Promise<ImageCreateSummary> { return this.call<ImageCreateSummary>(mustRow("CreateImagesFromData"), p, o); }
  createImagesFromFiles(p: { projectId: string; batch: ImageFileCreateBatch }, o?: RequestOptions): Promise<ImageCreateSummary> { return this.call<ImageCreateSummary>(mustRow("CreateImagesFromFiles"), p, o); }
  getImagesByIds(p: JsonObject, o?: RequestOptions): Promise<Image[]> { return this.call<Image[]>(mustRow("GetImagesByIds"), p, o); }
  createImagesFromPredictions(p: { projectId: string; batch: ImageIdCreateBatch }, o?: RequestOptions): Promise<ImageCreateSummary> { return this.call<ImageCreateSummary>(mustRow("CreateImagesFromPredictions"), p, o); }
  deleteImageRegions(p: JsonObject, o?: RequestOptions): Promise<void> { return this.call<void>(mustRow("DeleteImageRegions"), p, o); }
  createImageRegions(p: { projectId: string; batch: ImageRegionCreateBatch }, o?: RequestOptions): Promise<ImageRegionCreateSummary> { return this.call<ImageRegionCreateSummary>(mustRow("CreateImageRegions"), p, o); }
  getTaggedImages(p: JsonObject, o?: RequestOptions): Promise<Image[]> { return this.call<Image[]>(mustRow("GetTaggedImages"), p, o); }
  getTaggedImageCount(p: JsonObject, o?: RequestOptions): Promise<number> { return this.call<number>(mustRow("GetTaggedImageCount"), p, o); }
  deleteImageTags(p: JsonObject, o?: RequestOptions): Promise<void> { return this.call<void>(mustRow("DeleteImageTags"), p, o); }
  createImageTags(p: { projectId: string; batch: ImageTagCreateBatch }, o?: RequestOptions): Promise<ImageTagCreateSummary> { return this.call<ImageTagCreateSummary>(mustRow("CreateImageTags"), p, o); }
  getUntaggedImages(p: JsonObject, o?: RequestOptions): Promise<Image[]> { return this.call<Image[]>(mustRow("GetUntaggedImages"), p, o); }
  getUntaggedImageCount(p: JsonObject, o?: RequestOptions): Promise<number> { return this.call<number>(mustRow("GetUntaggedImageCount"), p, o); }
  createImagesFromUrls(p: { projectId: string; batch: ImageUrlCreateBatch }, o?: RequestOptions): Promise<ImageCreateSummary> { return this.call<ImageCreateSummary>(mustRow("CreateImagesFromUrls"), p, o); }
  getIterations(p: { projectId: string }, o?: RequestOptions): Promise<Iteration[]> { return this.call<Iteration[]>(mustRow("GetIterations"), p, o); }
  deleteIteration(p: JsonObject, o?: RequestOptions): Promise<void> { return this.call<void>(mustRow("DeleteIteration"), p, o); }
  getIteration(p: JsonObject, o?: RequestOptions): Promise<Iteration> { return this.call<Iteration>(mustRow("GetIteration"), p, o); }
  updateIteration(p: JsonObject, o?: RequestOptions): Promise<Iteration> { return this.call<Iteration>(mustRow("UpdateIteration"), p, o); }
  getExports(p: JsonObject, o?: RequestOptions): Promise<Export[]> { return this.call<Export[]>(mustRow("GetExports"), p, o); }
  exportIteration(p: { projectId: string; iterationId: string; platform: ExportPlatform; flavor?: ExportFlavor }, o?: RequestOptions): Promise<Export> { return this.call<Export>(mustRow("ExportIteration"), p, o); }
  getIterationPerformance(p: JsonObject, o?: RequestOptions): Promise<IterationPerformance> { return this.call<IterationPerformance>(mustRow("GetIterationPerformance"), p, o); }
  getImagePerformances(p: JsonObject, o?: RequestOptions): Promise<ImagePerformance[]> { return this.call<ImagePerformance[]>(mustRow("GetImagePerformances"), p, o); }
  getImagePerformanceCount(p: JsonObject, o?: RequestOptions): Promise<number> { return this.call<number>(mustRow("GetImagePerformanceCount"), p, o); }
  deletePrediction(p: JsonObject, o?: RequestOptions): Promise<void> { return this.call<void>(mustRow("DeletePrediction"), p, o); }
  queryPredictions(p: { projectId: string; token: PredictionQueryToken }, o?: RequestOptions): Promise<PredictionQueryResult> { return this.call<PredictionQueryResult>(mustRow("QueryPredictions"), p, o); }
  quickTestImage(p: JsonObject, o?: RequestOptions): Promise<ImagePrediction> { return this.call<ImagePrediction>(mustRow("QuickTestImage"), p, o); }
  quickTestImageUrl(p: { projectId: string; imageUrl: ImageUrl }, o?: RequestOptions): Promise<ImagePrediction> { return this.call<ImagePrediction>(mustRow("QuickTestImageUrl"), p, o); }
  getTags(p: JsonObject, o?: RequestOptions): Promise<Tag[]> { return this.call<Tag[]>(mustRow("GetTags"), p, o); }
  createTag(p: JsonObject, o?: RequestOptions): Promise<Tag> { return this.call<Tag>(mustRow("CreateTag"), p, o); }
  deleteTag(p: { projectId: string; tagId: string }, o?: RequestOptions): Promise<void> { return this.call<void>(mustRow("DeleteTag"), p, o); }
  getTag(p: JsonObject, o?: RequestOptions): Promise<Tag> { return this.call<Tag>(mustRow("GetTag"), p, o); }
  updateTag(p: JsonObject, o?: RequestOptions): Promise<Tag> { return this.call<Tag>(mustRow("UpdateTag"), p, o); }
  trainProject(p: { projectId: string }, o?: RequestOptions): Promise<Iteration> { return this.call<Iteration>(mustRow("TrainProject"), p, o); }
  getImageRegionProposals(p: JsonObject, o?: RequestOptions): Promise<ImageRegionProposal> { return this.call<ImageRegionProposal>(mustRow("GetImageRegionProposals"), p, o); }

  /** Method name of every operation, in table order. */
  static readonly methodNames: readonly string[] = TRAINING_ROWS.map((row) => methodName(row.operationId));
}

/** Creates a client with the given configuration. */
export function createClient(config: TrainingClientConfig = {}): TrainingApiClient {
  return new TrainingApiClient(config);
}
