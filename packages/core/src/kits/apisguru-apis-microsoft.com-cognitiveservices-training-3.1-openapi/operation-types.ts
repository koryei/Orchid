/**
 * Typed operation methods of the Training SDK, declared as one interface that
 * the `TrainingClient` class merges into itself.
 *
 * The signatures stay here and the implementations are generated from the
 * operation table in `operations.ts`, so no endpoint is ever written twice.
 */
import type {
  Domain,
  Export,
  Image,
  ImageCreateSummary,
  ImagePerformance,
  ImagePrediction,
  ImageQuery,
  ImageRegionCreateSummary,
  ImageRegionProposal,
  ImageTagCreateSummary,
  Iteration,
  IterationPerformance,
  PredictionQueryResult,
  PredictionQueryToken,
  Project,
  QueryValue,
  RequestOptions,
  SuggestedTagAndRegionQuery,
  SuggestedTagAndRegionQueryToken,
  Tag,
} from "./types";

/** Loose query bag accepted by the operation methods. */
export type OperationQuery = Record<string, QueryValue | readonly QueryValue[]>;

/** Every generated operation method of {@link TrainingClient}. */
export interface TrainingClientOperations {
  getDomains(options?: RequestOptions): Promise<Domain[]>;
  getDomain(domainId: string, options?: RequestOptions): Promise<Domain>;
  getProjects(options?: RequestOptions): Promise<Project[]>;
  createProject(query: OperationQuery, options?: RequestOptions): Promise<Project>;
  deleteProject(projectId: string, options?: RequestOptions): Promise<void>;
  getProject(projectId: string, options?: RequestOptions): Promise<Project>;
  updateProject(projectId: string, project: Project, options?: RequestOptions): Promise<Project>;
  deleteImages(projectId: string, query?: OperationQuery, options?: RequestOptions): Promise<void>;
  createImagesFromData(
    projectId: string,
    imageData: Blob | FormData,
    query?: OperationQuery,
    options?: RequestOptions
  ): Promise<ImageCreateSummary>;
  createImagesFromFiles(projectId: string, batch: unknown, options?: RequestOptions): Promise<ImageCreateSummary>;
  getImagesByIds(projectId: string, query?: OperationQuery, options?: RequestOptions): Promise<Image[]>;
  createImagesFromPredictions(
    projectId: string,
    batch: unknown,
    options?: RequestOptions
  ): Promise<ImageCreateSummary>;
  deleteImageRegions(projectId: string, regionIds: readonly string[], options?: RequestOptions): Promise<void>;
  createImageRegions(
    projectId: string,
    batch: unknown,
    options?: RequestOptions
  ): Promise<ImageRegionCreateSummary>;
  querySuggestedImages(
    projectId: string,
    iterationId: string,
    token: SuggestedTagAndRegionQueryToken,
    options?: RequestOptions
  ): Promise<SuggestedTagAndRegionQuery>;
  querySuggestedImageCount(
    projectId: string,
    iterationId: string,
    filter: OperationQuery,
    options?: RequestOptions
  ): Promise<Record<string, number>>;
  getTaggedImages(projectId: string, query?: ImageQuery, options?: RequestOptions): Promise<Image[]>;
  getTaggedImageCount(projectId: string, query?: OperationQuery, options?: RequestOptions): Promise<number>;
  deleteImageTags(
    projectId: string,
    imageIds: readonly string[],
    tagIds: readonly string[],
    options?: RequestOptions
  ): Promise<void>;
  createImageTags(projectId: string, batch: unknown, options?: RequestOptions): Promise<ImageTagCreateSummary>;
  getUntaggedImages(
    projectId: string,
    query?: Omit<ImageQuery, "tagIds">,
    options?: RequestOptions
  ): Promise<Image[]>;
  getUntaggedImageCount(projectId: string, query?: OperationQuery, options?: RequestOptions): Promise<number>;
  createImagesFromUrls(projectId: string, batch: unknown, options?: RequestOptions): Promise<ImageCreateSummary>;
  getImageRegionProposals(
    projectId: string,
    imageId: string,
    options?: RequestOptions
  ): Promise<ImageRegionProposal>;
  getIterations(projectId: string, options?: RequestOptions): Promise<Iteration[]>;
  deleteIteration(projectId: string, iterationId: string, options?: RequestOptions): Promise<void>;
  getIteration(projectId: string, iterationId: string, options?: RequestOptions): Promise<Iteration>;
  updateIteration(
    projectId: string,
    iterationId: string,
    iteration: Iteration,
    options?: RequestOptions
  ): Promise<Iteration>;
  getExports(projectId: string, iterationId: string, options?: RequestOptions): Promise<Export[]>;
  exportIteration(
    projectId: string,
    iterationId: string,
    query: OperationQuery,
    options?: RequestOptions
  ): Promise<Export>;
  getIterationPerformance(
    projectId: string,
    iterationId: string,
    query?: OperationQuery,
    options?: RequestOptions
  ): Promise<IterationPerformance>;
  getImagePerformances(
    projectId: string,
    iterationId: string,
    query?: ImageQuery,
    options?: RequestOptions
  ): Promise<ImagePerformance[]>;
  getImagePerformanceCount(
    projectId: string,
    iterationId: string,
    query?: OperationQuery,
    options?: RequestOptions
  ): Promise<number>;
  unpublishIteration(projectId: string, iterationId: string, options?: RequestOptions): Promise<void>;
  publishIteration(
    projectId: string,
    iterationId: string,
    query: { publishName: string; predictionId: string },
    options?: RequestOptions
  ): Promise<boolean>;
  deletePrediction(projectId: string, ids: readonly string[], options?: RequestOptions): Promise<void>;
  queryPredictions(
    projectId: string,
    token: PredictionQueryToken,
    options?: RequestOptions
  ): Promise<PredictionQueryResult>;
  quickTestImage(
    projectId: string,
    imageData: Blob | FormData,
    query?: OperationQuery,
    options?: RequestOptions
  ): Promise<ImagePrediction>;
  quickTestImageUrl(
    projectId: string,
    imageUrl: { url: string },
    query?: OperationQuery,
    options?: RequestOptions
  ): Promise<ImagePrediction>;
  getTags(projectId: string, query?: OperationQuery, options?: RequestOptions): Promise<Tag[]>;
  createTag(projectId: string, query: OperationQuery, options?: RequestOptions): Promise<Tag>;
  deleteTag(projectId: string, tagId: string, options?: RequestOptions): Promise<void>;
  getTag(projectId: string, tagId: string, query?: OperationQuery, options?: RequestOptions): Promise<Tag>;
  updateTag(projectId: string, tagId: string, tag: Tag, options?: RequestOptions): Promise<Tag>;
  suggestTagsAndRegions(
    projectId: string,
    iterationId: string,
    imageIds: readonly string[],
    options?: RequestOptions
  ): Promise<readonly unknown[]>;
  trainProject(projectId: string, query?: OperationQuery, options?: RequestOptions): Promise<Iteration>;
}
