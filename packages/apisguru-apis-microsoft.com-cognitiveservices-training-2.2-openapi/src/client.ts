/**
 * Zero-dependency TypeScript SDK for the Microsoft Custom Vision Training API
 * v2.2. The request pipeline lives in `@factory/core`; this file keeps only the
 * typed operation wrappers over the shared endpoint table.
 */
import {
  TrainingClientBase,
  type ClientOptions,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/client";
import { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/endpoints";
import { imageForm } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/transport";
import type {
  Domain,
  Export,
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
  PathValue,
  PredictionQueryResult,
  PredictionQueryToken,
  Project,
  QueryValue,
  RequestBody,
  Tag,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/types";

export { SDK_ENDPOINTS };
export { ApiError } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/transport";
export type { ClientOptions, RequestOptions };
export type * from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/types";

/** Typed client for the Microsoft Custom Vision Training API v2.2. */
export class TrainingClient extends TrainingClientBase {
  /** Runs one operation by method, path template, path/query values and payload. */
  request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>,
    body?: RequestBody,
    o: RequestOptions = {}
  ): Promise<T> {
    return this.call<T>(method, path, pathParams, query, body, o);
  }

  /** `GET /domains` — get a list of the available domains. */
  getDomains(o: RequestOptions = {}): Promise<readonly Domain[]> {
    return this.call("GET", "/domains", {}, undefined, undefined, o);
  }

  /** `GET /domains/{domainId}` — get information about a specific domain. */
  getDomain(domainId: string, o: RequestOptions = {}): Promise<Domain> {
    return this.call("GET", "/domains/{domainId}", { domainId }, undefined, undefined, o);
  }

  /** `GET /projects` — get your projects. */
  getProjects(o: RequestOptions = {}): Promise<readonly Project[]> {
    return this.call("GET", "/projects", {}, undefined, undefined, o);
  }

  /** `POST /projects` — create a project. */
  createProject(
    name: string,
    params: { description?: string; domainId?: string; classificationType?: string } = {},
    o: RequestOptions = {}
  ): Promise<Project> {
    return this.call("POST", "/projects", {}, { name, ...params }, undefined, o);
  }

  /** `DELETE /projects/{projectId}` — delete a specific project. */
  deleteProject(projectId: string, o: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/projects/{projectId}", { projectId }, undefined, undefined, o);
  }

  /** `GET /projects/{projectId}` — get a specific project. */
  getProject(projectId: string, o: RequestOptions = {}): Promise<Project> {
    return this.call("GET", "/projects/{projectId}", { projectId }, undefined, undefined, o);
  }

  /** `PATCH /projects/{projectId}` — update a specific project. */
  updateProject(projectId: string, body: Project, o: RequestOptions = {}): Promise<Project> {
    return this.call("PATCH", "/projects/{projectId}", { projectId }, undefined, body, o);
  }

  /** `DELETE /projects/{projectId}/images` — delete images from the training set. */
  deleteImages(projectId: string, imageIds: readonly string[], o: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/projects/{projectId}/images", { projectId }, { imageIds }, undefined, o);
  }

  /** `POST /projects/{projectId}/images` — add images from raw binary data. */
  createImagesFromData(
    projectId: string,
    imageData: Blob | Uint8Array,
    tagIds?: readonly string[],
    o: RequestOptions = {}
  ): Promise<ImageCreateSummary> {
    return this.call("POST", "/projects/{projectId}/images", { projectId }, { tagIds }, imageForm(imageData), o);
  }

  /** `POST /projects/{projectId}/images/files` — add a batch of image files. */
  createImagesFromFiles(projectId: string, body: ImageFileCreateBatch, o: RequestOptions = {}): Promise<ImageCreateSummary> {
    return this.call("POST", "/projects/{projectId}/images/files", { projectId }, undefined, body, o);
  }

  /** `GET /projects/{projectId}/images/id` — get images by id for an iteration. */
  getImagesByIds(
    projectId: string,
    params: { imageIds?: readonly string[]; iterationId?: string } = {},
    o: RequestOptions = {}
  ): Promise<readonly Image[]> {
    return this.call("GET", "/projects/{projectId}/images/id", { projectId }, params, undefined, o);
  }

  /** `POST /projects/{projectId}/images/predictions` — add predicted images. */
  createImagesFromPredictions(projectId: string, body: ImageIdCreateBatch, o: RequestOptions = {}): Promise<ImageCreateSummary> {
    return this.call("POST", "/projects/{projectId}/images/predictions", { projectId }, undefined, body, o);
  }

  /** `DELETE /projects/{projectId}/images/regions` — delete a set of image regions. */
  deleteImageRegions(projectId: string, regionIds: readonly string[], o: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/projects/{projectId}/images/regions", { projectId }, { regionIds }, undefined, o);
  }

  /** `POST /projects/{projectId}/images/regions` — create a set of image regions. */
  createImageRegions(projectId: string, body: ImageRegionCreateBatch, o: RequestOptions = {}): Promise<ImageRegionCreateSummary> {
    return this.call("POST", "/projects/{projectId}/images/regions", { projectId }, undefined, body, o);
  }

  /** `GET /projects/{projectId}/images/tagged` — get tagged images. */
  getTaggedImages(
    projectId: string,
    params: { iterationId?: string; tagIds?: readonly string[]; orderBy?: string; take?: number; skip?: number } = {},
    o: RequestOptions = {}
  ): Promise<readonly Image[]> {
    return this.call("GET", "/projects/{projectId}/images/tagged", { projectId }, params, undefined, o);
  }

  /** `GET /projects/{projectId}/images/tagged/count` — count tagged images. */
  getTaggedImageCount(
    projectId: string,
    params: { iterationId?: string; tagIds?: readonly string[] } = {},
    o: RequestOptions = {}
  ): Promise<number> {
    return this.call("GET", "/projects/{projectId}/images/tagged/count", { projectId }, params, undefined, o);
  }

  /** `DELETE /projects/{projectId}/images/tags` — remove tags from images. */
  deleteImageTags(projectId: string, imageIds: readonly string[], tagIds: readonly string[], o: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/projects/{projectId}/images/tags", { projectId }, { imageIds, tagIds }, undefined, o);
  }

  /** `POST /projects/{projectId}/images/tags` — associate images with tags. */
  createImageTags(projectId: string, body: ImageTagCreateBatch, o: RequestOptions = {}): Promise<ImageTagCreateSummary> {
    return this.call("POST", "/projects/{projectId}/images/tags", { projectId }, undefined, body, o);
  }

  /** `GET /projects/{projectId}/images/untagged` — get untagged images. */
  getUntaggedImages(
    projectId: string,
    params: { iterationId?: string; orderBy?: string; take?: number; skip?: number } = {},
    o: RequestOptions = {}
  ): Promise<readonly Image[]> {
    return this.call("GET", "/projects/{projectId}/images/untagged", { projectId }, params, undefined, o);
  }

  /** `GET /projects/{projectId}/images/untagged/count` — count untagged images. */
  getUntaggedImageCount(projectId: string, params: { iterationId?: string } = {}, o: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/projects/{projectId}/images/untagged/count", { projectId }, params, undefined, o);
  }

  /** `POST /projects/{projectId}/images/urls` — add images from urls. */
  createImagesFromUrls(projectId: string, body: ImageUrlCreateBatch, o: RequestOptions = {}): Promise<ImageCreateSummary> {
    return this.call("POST", "/projects/{projectId}/images/urls", { projectId }, undefined, body, o);
  }

  /** `GET /projects/{projectId}/iterations` — get iterations for the project. */
  getIterations(projectId: string, o: RequestOptions = {}): Promise<readonly Iteration[]> {
    return this.call("GET", "/projects/{projectId}/iterations", { projectId }, undefined, undefined, o);
  }

  /** `DELETE /projects/{projectId}/iterations/{iterationId}` — delete an iteration. */
  deleteIteration(projectId: string, iterationId: string, o: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/projects/{projectId}/iterations/{iterationId}", { projectId, iterationId }, undefined, undefined, o);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}` — get a specific iteration. */
  getIteration(projectId: string, iterationId: string, o: RequestOptions = {}): Promise<Iteration> {
    return this.call("GET", "/projects/{projectId}/iterations/{iterationId}", { projectId, iterationId }, undefined, undefined, o);
  }

  /** `PATCH /projects/{projectId}/iterations/{iterationId}` — update an iteration. */
  updateIteration(projectId: string, iterationId: string, body: Iteration, o: RequestOptions = {}): Promise<Iteration> {
    return this.call("PATCH", "/projects/{projectId}/iterations/{iterationId}", { projectId, iterationId }, undefined, body, o);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/export` — list exports. */
  getExports(projectId: string, iterationId: string, o: RequestOptions = {}): Promise<readonly Export[]> {
    return this.call("GET", "/projects/{projectId}/iterations/{iterationId}/export", { projectId, iterationId }, undefined, undefined, o);
  }

  /** `POST /projects/{projectId}/iterations/{iterationId}/export` — export an iteration. */
  exportIteration(projectId: string, iterationId: string, platform: string, flavor?: string, o: RequestOptions = {}): Promise<Export> {
    return this.call("POST", "/projects/{projectId}/iterations/{iterationId}/export", { projectId, iterationId }, { platform, flavor }, undefined, o);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance` — iteration performance. */
  getIterationPerformance(
    projectId: string,
    iterationId: string,
    params: { threshold?: number; overlapThreshold?: number } = {},
    o: RequestOptions = {}
  ): Promise<IterationPerformance> {
    return this.call("GET", "/projects/{projectId}/iterations/{iterationId}/performance", { projectId, iterationId }, params, undefined, o);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images` — per-image performance. */
  getImagePerformances(
    projectId: string,
    iterationId: string,
    params: { tagIds?: readonly string[]; orderBy?: string; take?: number; skip?: number } = {},
    o: RequestOptions = {}
  ): Promise<readonly ImagePerformance[]> {
    return this.call("GET", "/projects/{projectId}/iterations/{iterationId}/performance/images", { projectId, iterationId }, params, undefined, o);
  }

  /** `GET /projects/{projectId}/iterations/{iterationId}/performance/images/count` — count. */
  getImagePerformanceCount(projectId: string, iterationId: string, tagIds?: readonly string[], o: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/projects/{projectId}/iterations/{iterationId}/performance/images/count", { projectId, iterationId }, { tagIds }, undefined, o);
  }

  /** `DELETE /projects/{projectId}/predictions` — delete predicted images. */
  deletePrediction(projectId: string, ids: readonly string[], o: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/projects/{projectId}/predictions", { projectId }, { ids }, undefined, o);
  }

  /** `POST /projects/{projectId}/predictions/query` — query stored predictions. */
  queryPredictions(projectId: string, body: PredictionQueryToken, o: RequestOptions = {}): Promise<PredictionQueryResult> {
    return this.call("POST", "/projects/{projectId}/predictions/query", { projectId }, undefined, body, o);
  }

  /** `POST /projects/{projectId}/quicktest/image` — quick test an image. */
  quickTestImage(projectId: string, imageData: Blob | Uint8Array, iterationId?: string, o: RequestOptions = {}): Promise<ImagePrediction> {
    return this.call("POST", "/projects/{projectId}/quicktest/image", { projectId }, { iterationId }, imageForm(imageData), o);
  }

  /** `POST /projects/{projectId}/quicktest/url` — quick test an image url. */
  quickTestImageUrl(projectId: string, body: ImageUrl, iterationId?: string, o: RequestOptions = {}): Promise<ImagePrediction> {
    return this.call("POST", "/projects/{projectId}/quicktest/url", { projectId }, { iterationId }, body, o);
  }

  /** `GET /projects/{projectId}/tags` — get the tags of a project. */
  getTags(projectId: string, params: { iterationId?: string } = {}, o: RequestOptions = {}): Promise<readonly Tag[]> {
    return this.call("GET", "/projects/{projectId}/tags", { projectId }, params, undefined, o);
  }

  /** `POST /projects/{projectId}/tags` — create a tag. */
  createTag(projectId: string, name: string, params: { description?: string; type?: string } = {}, o: RequestOptions = {}): Promise<Tag> {
    return this.call("POST", "/projects/{projectId}/tags", { projectId }, { name, ...params }, undefined, o);
  }

  /** `DELETE /projects/{projectId}/tags/{tagId}` — delete a tag. */
  deleteTag(projectId: string, tagId: string, o: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/projects/{projectId}/tags/{tagId}", { projectId, tagId }, undefined, undefined, o);
  }

  /** `GET /projects/{projectId}/tags/{tagId}` — get a specific tag. */
  getTag(projectId: string, tagId: string, params: { iterationId?: string } = {}, o: RequestOptions = {}): Promise<Tag> {
    return this.call("GET", "/projects/{projectId}/tags/{tagId}", { projectId, tagId }, params, undefined, o);
  }

  /** `PATCH /projects/{projectId}/tags/{tagId}` — update a tag. */
  updateTag(projectId: string, tagId: string, body: Tag, o: RequestOptions = {}): Promise<Tag> {
    return this.call("PATCH", "/projects/{projectId}/tags/{tagId}", { projectId, tagId }, undefined, body, o);
  }

  /** `POST /projects/{projectId}/train` — queue the project for training. */
  trainProject(projectId: string, o: RequestOptions = {}): Promise<Iteration> {
    return this.call("POST", "/projects/{projectId}/train", { projectId }, undefined, undefined, o);
  }

  /** `POST /{projectId}/images/{imageId}/regionproposals` — region proposals for an image. */
  getImageRegionProposals(projectId: string, imageId: string, o: RequestOptions = {}): Promise<ImageRegionProposal> {
    return this.call("POST", "/{projectId}/images/{imageId}/regionproposals", { projectId, imageId }, undefined, undefined, o);
  }
}

/** Convenience factory mirroring `new TrainingClient(options)`. */
export function createClient(options: ClientOptions = {}): TrainingClient {
  return new TrainingClient(options);
}
