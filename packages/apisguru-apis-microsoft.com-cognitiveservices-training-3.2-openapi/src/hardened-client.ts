/**
 * Hardened SDK client: the same 48 operations as {@link OrchidClient}, with
 * hostile input neutralised before it reaches the network.
 *
 * - every URL is checked for dot-segments, encoded dots/slashes and control
 *   characters, and the resolved origin must match the configured base;
 * - query bags and JSON bodies are rebuilt without `__proto__`,
 *   `constructor` or `prototype` keys;
 * - header names and values are refused when they contain CR/LF or other
 *   control characters, so no header can be injected through options.
 */

import {
  OrchidClient,
  type ClientOptions,
  type ImageCreateSummary,
  type ImageFileCreateBatch,
  type ImageIdCreateBatch,
  type ImagePrediction,
  type ImageRegionCreateBatch,
  type ImageRegionCreateSummary,
  type ImageTagCreateBatch,
  type ImageTagCreateSummary,
  type ImageUrl,
  type ImageUrlCreateBatch,
  type Iteration,
  type IterationUpdate,
  type PredictionQueryResult,
  type PredictionQueryToken,
  type Project,
  type ProjectUpdate,
  type QueryRecord,
  type QuickTestParams,
  type RequestOptions,
  type Tag,
  type TagUpdate,
  type TrainProjectParams,
} from "./client";
import { assertSafePath, hasControlCharacters, sanitizePayload } from "./security";

const TOKEN_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

function assertCleanHeaders(headers: Readonly<Record<string, string>>): void {
  for (const [name, value] of Object.entries(headers)) {
    if (!TOKEN_PATTERN.test(name)) {
      throw new Error("Invalid header name");
    }
    if (hasControlCharacters(value)) {
      throw new Error("Invalid CRLF sequence in header value");
    }
  }
}

function cleanQuery(query: QueryRecord | undefined): QueryRecord {
  const out: QueryRecord = {};
  for (const [key, value] of Object.entries((sanitizePayload(query ?? {}) ?? {}) as Record<string, unknown>)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.map((entry) => String(entry));
    }
  }
  return out;
}

/** Drop-in replacement for {@link OrchidClient} that treats every argument as hostile. */
export class HardenedClient extends OrchidClient {
  constructor(options: ClientOptions = {}) {
    super({ ...options, headers: options.headers === undefined ? undefined : { ...options.headers } });
    if (options.headers !== undefined) {
      assertCleanHeaders(options.headers);
    }
    const base = new URL(this.baseUrl);
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
  }

  /** Same-origin URL whose path cannot escape the configured base path. */
  override buildUrl(path: string, query?: QueryRecord): URL {
    assertSafePath(path);
    return super.buildUrl(path, cleanQuery(query));
  }

  override updateProject(projectId: string, body: ProjectUpdate, options?: RequestOptions): Promise<Project> {
    return super.updateProject(projectId, sanitizePayload(body) as ProjectUpdate, options);
  }

  override updateIteration(
    projectId: string,
    iterationId: string,
    body: IterationUpdate,
    options?: RequestOptions
  ): Promise<Iteration> {
    return super.updateIteration(projectId, iterationId, sanitizePayload(body) as IterationUpdate, options);
  }

  override updateTag(projectId: string, tagId: string, body: TagUpdate, options?: RequestOptions): Promise<Tag> {
    return super.updateTag(projectId, tagId, sanitizePayload(body) as TagUpdate, options);
  }

  override createImagesFromFiles(
    projectId: string,
    body: ImageFileCreateBatch,
    options?: RequestOptions
  ): Promise<ImageCreateSummary> {
    return super.createImagesFromFiles(projectId, sanitizePayload(body) as ImageFileCreateBatch, options);
  }

  override createImagesFromPredictions(
    projectId: string,
    body: ImageIdCreateBatch,
    options?: RequestOptions
  ): Promise<ImageCreateSummary> {
    return super.createImagesFromPredictions(projectId, sanitizePayload(body) as ImageIdCreateBatch, options);
  }

  override createImageRegions(
    projectId: string,
    body: ImageRegionCreateBatch,
    options?: RequestOptions
  ): Promise<ImageRegionCreateSummary> {
    return super.createImageRegions(projectId, sanitizePayload(body) as ImageRegionCreateBatch, options);
  }

  override createImageTags(
    projectId: string,
    body: ImageTagCreateBatch,
    options?: RequestOptions
  ): Promise<ImageTagCreateSummary> {
    return super.createImageTags(projectId, sanitizePayload(body) as ImageTagCreateBatch, options);
  }

  override createImagesFromUrls(
    projectId: string,
    body: ImageUrlCreateBatch,
    options?: RequestOptions
  ): Promise<ImageCreateSummary> {
    return super.createImagesFromUrls(projectId, sanitizePayload(body) as ImageUrlCreateBatch, options);
  }

  override queryPredictions(
    projectId: string,
    body: PredictionQueryToken,
    options?: RequestOptions
  ): Promise<PredictionQueryResult> {
    return super.queryPredictions(projectId, sanitizePayload(body) as PredictionQueryToken, options);
  }

  override quickTestImageUrl(
    projectId: string,
    body: ImageUrl,
    params?: QuickTestParams,
    options?: RequestOptions
  ): Promise<ImagePrediction> {
    return super.quickTestImageUrl(projectId, sanitizePayload(body) as ImageUrl, params, options);
  }

  override trainProject(projectId: string, params?: TrainProjectParams, options?: RequestOptions): Promise<Iteration> {
    return super.trainProject(projectId, sanitizePayload(params ?? {}) as TrainProjectParams, options);
  }
}
