/**
 * Zero-dependency TypeScript SDK for the Azure Custom Vision Training API v3.2.
 *
 * Every operation is one row of the endpoint table; this class only wires the
 * rows to the shared transport, so the whole surface stays small.
 */

import { ROUTES, SDK_ENDPOINTS, buildBody, routing, templateParams } from "./endpoints";
import {
  TrainingTransport,
  queryOptions,
  toBlob,
  type BinaryPayload,
  type CallOptions,
  type FetchLike,
  type QueryRecord,
  type QueryValue,
  type RequestOptions,
  type TrainingClientConfig,
} from "./transport";
import type {
  Domain,
  Export,
  Image,
  ImageCreateSummary,
  ImageRegionCreateSummary,
  ImageTagCreateSummary,
  Iteration,
  IterationUpdate,
  Project,
  ProjectExport,
  Tag,
  TagUpdate,
} from "./types-a";
import type {
  ImageListParams,
  ImagePerformance,
  ImagePrediction,
  ImageRegionProposal,
  IterationPerformance,
  PredictionQueryResult,
  QuickTestParams,
  SuggestedTagAndRegion,
  SuggestedTagAndRegionQuery,
  TrainProjectParams,
} from "./types-b";

export type {
  BinaryPayload,
  CallOptions,
  FetchLike,
  QueryRecord,
  QueryValue,
  RequestOptions,
  TrainingClientConfig,
};

const BASE = "https://southcentralus.api.cognitive.microsoft.com/customvision/v3.2/training";

const FALLBACK = { method: "GET", path: "/", operationId: "" };

/**
 * Typed client for the Azure Custom Vision Training API v3.2.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.TRAINING_KEY });
 * const projects = await client.getProjects();
 */
export class OrchidClient extends TrainingTransport {
  constructor(options: TrainingClientConfig = {}) {
    super(options, BASE);
  }

  private send<T>(row: number, args: readonly string[], options: CallOptions): Promise<T> {
    const route = ROUTES[row] ?? FALLBACK;
    const params: Record<string, string> = {};
    templateParams(route.path).forEach((name, index) => {
      params[name] = args[index] ?? "";
    });
    return this.request<T>(route.method, route.path, params, options);
  }

  /** Execute a row from a flat MCP-style input object. */
  invoke<T>(row: number, input: Record<string, unknown>, options: RequestOptions = {}): Promise<T> {
    const route = ROUTES[row] ?? FALLBACK;
    const names = templateParams(route.path);
    const flat = Object.fromEntries(Object.entries(input).filter(([key]) => !names.includes(key)));
    const plan = routing(row, Object.keys(flat));
    const query: QueryRecord = {};
    for (const field of plan.query) {
      const value = flat[field];
      if (value !== undefined && value !== null) {
        query[field] = value as QueryValue;
      }
    }
    let form: FormData | undefined;
    if (plan.form.length > 0) {
      form = new FormData();
      for (const field of plan.form) {
        const value = flat[field];
        if (value !== undefined) {
          form.append(field, toBlob(value as BinaryPayload), "image");
        }
      }
    }
    return this.send<T>(
      row,
      names.map((name) => String(input[name] ?? "")),
      { ...options, query, body: buildBody(plan.body, flat), form }
    );
  }

  getDomains(options: RequestOptions = {}): Promise<Domain[]> {
    return this.send(0, [], options);
  }

  getDomain(domainId: string, options: RequestOptions = {}): Promise<Domain> {
    return this.send(1, [domainId], options);
  }

  getProjects(options: RequestOptions = {}): Promise<Project[]> {
    return this.send(2, [], options);
  }

  createProject(params: QueryRecord, options: RequestOptions = {}): Promise<Project> {
    return this.send(3, [], queryOptions(options, params));
  }

  importProject(token: string, options: RequestOptions = {}): Promise<Project> {
    return this.send(4, [], queryOptions(options, { token }));
  }

  deleteProject(projectId: string, options: RequestOptions = {}): Promise<void> {
    return this.send(5, [projectId], options);
  }

  getProject(projectId: string, options: RequestOptions = {}): Promise<Project> {
    return this.send(6, [projectId], options);
  }

  updateProject(projectId: string, body: unknown, options: RequestOptions = {}): Promise<Project> {
    return this.send(7, [projectId], { ...options, body });
  }

  exportProject(projectId: string, options: RequestOptions = {}): Promise<ProjectExport> {
    return this.send(8, [projectId], options);
  }

  deleteImages(projectId: string, params: QueryRecord = {}, options: RequestOptions = {}): Promise<void> {
    return this.send(9, [projectId], queryOptions(options, params));
  }

  createImagesFromData(
    projectId: string,
    params: { imageData: BinaryPayload; tagIds?: readonly string[] },
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    const form = new FormData();
    form.append("imageData", toBlob(params.imageData), "image");
    return this.send(10, [projectId], { ...queryOptions(options, { tagIds: params.tagIds }), form });
  }

  createImagesFromFiles(projectId: string, body: unknown, options: RequestOptions = {}): Promise<ImageCreateSummary> {
    return this.send(11, [projectId], { ...options, body });
  }

  getImagesByIds(projectId: string, params: QueryRecord = {}, options: RequestOptions = {}): Promise<Image[]> {
    return this.send(12, [projectId], queryOptions(options, params));
  }

  createImagesFromPredictions(
    projectId: string,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.send(13, [projectId], { ...options, body });
  }

  deleteImageRegions(projectId: string, regionIds: readonly string[], options: RequestOptions = {}): Promise<void> {
    return this.send(14, [projectId], queryOptions(options, { regionIds }));
  }

  createImageRegions(
    projectId: string,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<ImageRegionCreateSummary> {
    return this.send(15, [projectId], { ...options, body });
  }

  querySuggestedImages(
    projectId: string,
    iterationId: string,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<SuggestedTagAndRegionQuery> {
    return this.send(16, [projectId], { ...queryOptions(options, { iterationId }), body });
  }

  querySuggestedImageCount(
    projectId: string,
    iterationId: string,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<Record<string, number>> {
    return this.send(17, [projectId], { ...queryOptions(options, { iterationId }), body });
  }

  getTaggedImages(projectId: string, params: QueryRecord = {}, options: RequestOptions = {}): Promise<Image[]> {
    return this.send(18, [projectId], queryOptions(options, params));
  }

  getTaggedImageCount(projectId: string, params: QueryRecord = {}, options: RequestOptions = {}): Promise<number> {
    return this.send(19, [projectId], queryOptions(options, params));
  }

  deleteImageTags(projectId: string, params: QueryRecord, options: RequestOptions = {}): Promise<void> {
    return this.send(20, [projectId], queryOptions(options, params));
  }

  createImageTags(projectId: string, body: unknown, options: RequestOptions = {}): Promise<ImageTagCreateSummary> {
    return this.send(21, [projectId], { ...options, body });
  }

  getUntaggedImages(projectId: string, params: QueryRecord = {}, options: RequestOptions = {}): Promise<Image[]> {
    return this.send(22, [projectId], queryOptions(options, params));
  }

  getUntaggedImageCount(projectId: string, params: QueryRecord = {}, options: RequestOptions = {}): Promise<number> {
    return this.send(23, [projectId], queryOptions(options, params));
  }

  createImagesFromUrls(projectId: string, body: unknown, options: RequestOptions = {}): Promise<ImageCreateSummary> {
    return this.send(24, [projectId], { ...options, body });
  }

  getImageRegionProposals(
    projectId: string,
    imageId: string,
    options: RequestOptions = {}
  ): Promise<ImageRegionProposal> {
    return this.send(25, [projectId, imageId], options);
  }

  getIterations(projectId: string, options: RequestOptions = {}): Promise<Iteration[]> {
    return this.send(26, [projectId], options);
  }

  deleteIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<void> {
    return this.send(27, [projectId, iterationId], options);
  }

  getIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<Iteration> {
    return this.send(28, [projectId, iterationId], options);
  }

  updateIteration(
    projectId: string,
    iterationId: string,
    body: IterationUpdate | unknown,
    options: RequestOptions = {}
  ): Promise<Iteration> {
    return this.send(29, [projectId, iterationId], { ...options, body });
  }

  getExports(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<Export[]> {
    return this.send(30, [projectId, iterationId], options);
  }

  exportIteration(
    projectId: string,
    iterationId: string,
    params: QueryRecord,
    options: RequestOptions = {}
  ): Promise<Export> {
    return this.send(31, [projectId, iterationId], queryOptions(options, params));
  }

  getIterationPerformance(
    projectId: string,
    iterationId: string,
    params: QueryRecord = {},
    options: RequestOptions = {}
  ): Promise<IterationPerformance> {
    return this.send(32, [projectId, iterationId], queryOptions(options, params));
  }

  getImagePerformances(
    projectId: string,
    iterationId: string,
    params: ImageListParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePerformance[]> {
    return this.send(33, [projectId, iterationId], queryOptions(options, { ...params }));
  }

  getImagePerformanceCount(
    projectId: string,
    iterationId: string,
    params: QueryRecord = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.send(34, [projectId, iterationId], queryOptions(options, params));
  }

  unpublishIteration(projectId: string, iterationId: string, options: RequestOptions = {}): Promise<void> {
    return this.send(35, [projectId, iterationId], options);
  }

  publishIteration(
    projectId: string,
    iterationId: string,
    params: QueryRecord,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.send(36, [projectId, iterationId], queryOptions(options, params));
  }

  deletePrediction(projectId: string, ids: readonly string[], options: RequestOptions = {}): Promise<void> {
    return this.send(37, [projectId], queryOptions(options, { ids }));
  }

  queryPredictions(projectId: string, body: unknown, options: RequestOptions = {}): Promise<PredictionQueryResult> {
    return this.send(38, [projectId], { ...options, body });
  }

  quickTestImage(
    projectId: string,
    params: QuickTestParams & { imageData: BinaryPayload },
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    const form = new FormData();
    form.append("imageData", toBlob(params.imageData), "image");
    return this.send(39, [projectId], {
      ...queryOptions(options, { iterationId: params.iterationId, store: params.store }),
      form,
    });
  }

  quickTestImageUrl(
    projectId: string,
    body: unknown,
    params: QuickTestParams = {},
    options: RequestOptions = {}
  ): Promise<ImagePrediction> {
    return this.send(40, [projectId], {
      ...queryOptions(options, { iterationId: params.iterationId, store: params.store }),
      body,
    });
  }

  getTags(projectId: string, params: QueryRecord = {}, options: RequestOptions = {}): Promise<Tag[]> {
    return this.send(41, [projectId], queryOptions(options, params));
  }

  createTag(projectId: string, params: QueryRecord, options: RequestOptions = {}): Promise<Tag> {
    return this.send(42, [projectId], queryOptions(options, params));
  }

  deleteTag(projectId: string, tagId: string, options: RequestOptions = {}): Promise<void> {
    return this.send(43, [projectId, tagId], options);
  }

  getTag(projectId: string, tagId: string, params: QueryRecord = {}, options: RequestOptions = {}): Promise<Tag> {
    return this.send(44, [projectId, tagId], queryOptions(options, params));
  }

  updateTag(projectId: string, tagId: string, body: TagUpdate | unknown, options: RequestOptions = {}): Promise<Tag> {
    return this.send(45, [projectId, tagId], { ...options, body });
  }

  suggestTagsAndRegions(
    projectId: string,
    params: QueryRecord,
    options: RequestOptions = {}
  ): Promise<SuggestedTagAndRegion[]> {
    return this.send(46, [projectId], queryOptions(options, params));
  }

  trainProject(projectId: string, params: TrainProjectParams = {}, options: RequestOptions = {}): Promise<Iteration> {
    const { trainingParameters, ...query } = params;
    return this.send(47, [projectId], { ...queryOptions(options, { ...query }), body: trainingParameters });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: TrainingClientConfig = {}): OrchidClient {
  return new OrchidClient(options);
}

export { SDK_ENDPOINTS };
