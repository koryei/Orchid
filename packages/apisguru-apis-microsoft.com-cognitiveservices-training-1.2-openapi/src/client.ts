/**
 * Zero-dependency TypeScript SDK for the Custom Vision Training API (v1.2).
 * Uses only Web Standards: fetch, URL, Headers, FormData, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface KeyPair {
  PrimaryKey?: string;
  SecondaryKey?: string;
}

export interface ApiKeys {
  PredictionKeys?: KeyPair;
  TrainingKeys?: KeyPair;
}

export interface Quota {
  TimeUntilReset?: string;
  Total?: number;
  Used?: number;
}

export interface PerProjectQuota {
  Images?: Quota;
  Iterations?: Quota;
  ProjectId?: string;
  Tags?: Quota;
}

export interface AccountQuota {
  PerProject?: PerProjectQuota[];
  Predictions?: Quota;
  Projects?: Quota;
  Tier?: string;
}

export interface Account {
  Email?: string;
  Keys?: ApiKeys;
  Quotas?: AccountQuota;
  UserName?: string;
}

export interface Domain {
  Exportable?: boolean;
  Id?: string;
  Name?: string;
}

export type ExportPlatform = "CoreML" | "TensorFlow";
export type ExportStatus = "Exporting" | "Failed" | "Done";

export interface ExportModel {
  DownloadUri?: string;
  Platform?: ExportPlatform;
  Status?: ExportStatus;
}

export interface ImageTag {
  Created?: string;
  TagId?: string;
}

export interface PredictionTag {
  Probability?: number;
  Tag?: string;
  TagId?: string;
}

export interface Image {
  Created?: string;
  Height?: number;
  Id?: string;
  ImageUri?: string;
  Predictions?: PredictionTag[];
  Tags?: ImageTag[];
  ThumbnailUri?: string;
  Width?: number;
}

export type ImageCreateStatus =
  | "OK"
  | "OKDuplicate"
  | "ErrorSource"
  | "ErrorImageFormat"
  | "ErrorImageSize"
  | "ErrorStorage"
  | "ErrorLimitExceed"
  | "ErrorTagLimitExceed"
  | "ErrorUnknown";

export interface ImageCreateResult {
  Image?: Image;
  SourceUrl?: string;
  Status?: ImageCreateStatus;
}

export interface ImageCreateSummary {
  Images?: ImageCreateResult[];
  IsBatchSuccessful?: boolean;
}

export interface ImageFileCreateEntry {
  Contents?: string;
  Name?: string;
  TagIds?: string[];
}

export interface ImageFileCreateBatch {
  Images?: ImageFileCreateEntry[];
  TagIds?: string[];
}

export interface ImageIdCreateEntry {
  Id?: string;
  TagIds?: string[];
}

export interface ImageIdCreateBatch {
  Images?: ImageIdCreateEntry[];
  TagIds?: string[];
}

export interface ImageUrlCreateEntry {
  TagIds?: string[];
  Url?: string;
}

export interface ImageUrlCreateBatch {
  Images?: ImageUrlCreateEntry[];
  TagIds?: string[];
}

export interface ImageTagCreateEntry {
  ImageId?: string;
  TagId?: string;
}

export interface ImageTagCreateBatch {
  Tags?: ImageTagCreateEntry[];
}

export interface ImageTagCreateSummary {
  Created?: ImageTagCreateEntry[];
  Duplicated?: ImageTagCreateEntry[];
  Exceeded?: ImageTagCreateEntry[];
}

export interface ImageTagPrediction {
  Probability?: number;
  Tag?: string;
  TagId?: string;
}

export interface ImagePredictionResult {
  Created?: string;
  Id?: string;
  Iteration?: string;
  Predictions?: ImageTagPrediction[];
  Project?: string;
}

export interface ImageUrl {
  Url?: string;
}

export interface Iteration {
  Created?: string;
  DomainId?: string;
  Exportable?: boolean;
  Id?: string;
  IsDefault?: boolean;
  LastModified?: string;
  Name?: string;
  ProjectId?: string;
  Status?: string;
  TrainedAt?: string;
}

export interface TagPerformance {
  Id?: string;
  Name?: string;
  Precision?: number;
  PrecisionStdDeviation?: number;
  Recall?: number;
  RecallStdDeviation?: number;
}

export interface IterationPerformance {
  PerTagPerformance?: TagPerformance[];
  Precision?: number;
  PrecisionStdDeviation?: number;
  Recall?: number;
  RecallStdDeviation?: number;
}

export interface Prediction {
  Created?: string;
  Id?: string;
  ImageUri?: string;
  Iteration?: string;
  Predictions?: PredictionTag[];
  Project?: string;
  ThumbnailUri?: string;
}

export type PredictionOrderBy = "Newest" | "Oldest" | "Suggested";

export interface PredictionQueryTag {
  Id?: string;
  MaxThreshold?: number;
  MinThreshold?: number;
}

export interface PredictionQueryToken {
  Application?: string;
  Continuation?: string;
  EndTime?: string;
  IterationId?: string;
  MaxCount?: number;
  OrderBy?: PredictionOrderBy;
  Session?: string;
  StartTime?: string;
  Tags?: PredictionQueryTag[];
}

export interface PredictionQuery {
  Results?: Prediction[];
  Token?: PredictionQueryToken;
}

export interface ProjectSettings {
  DomainId?: string;
}

export interface Project {
  Created?: string;
  CurrentIterationId?: string;
  Description?: string;
  Id?: string;
  LastModified?: string;
  Name?: string;
  Settings?: ProjectSettings;
  ThumbnailUri?: string;
}

export interface Tag {
  Description?: string;
  Id?: string;
  ImageCount?: number;
  Name?: string;
}

export interface TagList {
  Tags?: Tag[];
  TotalTaggedImages?: number;
  TotalUntaggedImages?: number;
}

export type ImageOrderBy = "Newest" | "Oldest";

export interface ListImagesParams {
  iterationId?: string;
  orderBy?: ImageOrderBy;
  take?: number;
  skip?: number;
}

export interface GetTaggedImagesParams extends ListImagesParams {
  projectId: string;
  tagIds?: string[];
}

export interface GetUntaggedImagesParams extends ListImagesParams {
  projectId: string;
}

export interface DeleteImagesParams {
  projectId: string;
  imageIds: string[];
}

export interface DeleteImageTagsParams {
  projectId: string;
  imageIds: string[];
  tagIds: string[];
}

export interface CreateImagesFromDataParams {
  projectId: string;
  tagIds?: string[];
  imageData: Blob;
}

export interface CreateProjectParams {
  name: string;
  description?: string;
  domainId?: string;
}

export interface ExportIterationParams {
  projectId: string;
  iterationId: string;
  platform: string;
}

export interface GetIterationPerformanceParams {
  projectId: string;
  iterationId: string;
  threshold: number;
}

export interface DeletePredictionParams {
  projectId: string;
  ids: string[];
}

export interface QuickTestImageParams {
  projectId: string;
  iterationId?: string;
  imageData: Blob;
}

export interface QuickTestImageUrlParams {
  projectId: string;
  iterationId?: string;
  imageUrl: ImageUrl;
}

export interface CreateTagParams {
  projectId: string;
  name: string;
  description?: string;
}

export interface GetTagParams {
  projectId: string;
  tagId: string;
  iterationId?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/account", operationId: "GetAccountInfo" },
  { method: "GET", path: "/domains", operationId: "GetDomains" },
  { method: "GET", path: "/domains/{domainId}", operationId: "GetDomain" },
  { method: "GET", path: "/projects", operationId: "GetProjects" },
  { method: "POST", path: "/projects", operationId: "CreateProject" },
  { method: "DELETE", path: "/projects/{projectId}", operationId: "DeleteProject" },
  { method: "GET", path: "/projects/{projectId}", operationId: "GetProject" },
  { method: "PATCH", path: "/projects/{projectId}", operationId: "UpdateProject" },
  { method: "DELETE", path: "/projects/{projectId}/images", operationId: "DeleteImages" },
  { method: "POST", path: "/projects/{projectId}/images", operationId: "CreateImagesFromData" },
  { method: "POST", path: "/projects/{projectId}/images/files", operationId: "CreateImagesFromFiles" },
  { method: "POST", path: "/projects/{projectId}/images/predictions", operationId: "CreateImagesFromPredictions" },
  { method: "GET", path: "/projects/{projectId}/images/tagged", operationId: "GetTaggedImages" },
  { method: "DELETE", path: "/projects/{projectId}/images/tags", operationId: "DeleteImageTags" },
  { method: "POST", path: "/projects/{projectId}/images/tags", operationId: "PostImageTags" },
  { method: "GET", path: "/projects/{projectId}/images/untagged", operationId: "GetUntaggedImages" },
  { method: "POST", path: "/projects/{projectId}/images/urls", operationId: "CreateImagesFromUrls" },
  { method: "GET", path: "/projects/{projectId}/iterations", operationId: "GetIterations" },
  { method: "DELETE", path: "/projects/{projectId}/iterations/{iterationId}", operationId: "DeleteIteration" },
  { method: "GET", path: "/projects/{projectId}/iterations/{iterationId}", operationId: "GetIteration" },
  { method: "PATCH", path: "/projects/{projectId}/iterations/{iterationId}", operationId: "UpdateIteration" },
  { method: "GET", path: "/projects/{projectId}/iterations/{iterationId}/export", operationId: "GetExports" },
  { method: "POST", path: "/projects/{projectId}/iterations/{iterationId}/export", operationId: "ExportIteration" },
  { method: "GET", path: "/projects/{projectId}/iterations/{iterationId}/performance", operationId: "GetIterationPerformance" },
  { method: "DELETE", path: "/projects/{projectId}/predictions", operationId: "DeletePrediction" },
  { method: "POST", path: "/projects/{projectId}/predictions/query", operationId: "QueryPredictionResults" },
  { method: "POST", path: "/projects/{projectId}/quicktest/image", operationId: "QuickTestImage" },
  { method: "POST", path: "/projects/{projectId}/quicktest/url", operationId: "QuickTestImageUrl" },
  { method: "GET", path: "/projects/{projectId}/tags", operationId: "GetTags" },
  { method: "POST", path: "/projects/{projectId}/tags", operationId: "CreateTag" },
  { method: "DELETE", path: "/projects/{projectId}/tags/{tagId}", operationId: "DeleteTag" },
  { method: "GET", path: "/projects/{projectId}/tags/{tagId}", operationId: "GetTag" },
  { method: "PATCH", path: "/projects/{projectId}/tags/{tagId}", operationId: "UpdateTag" },
  { method: "POST", path: "/projects/{projectId}/train", operationId: "TrainProject" },
];

export const DEFAULT_BASE_URL = "https://southcentralus.api.cognitive.microsoft.com/customvision/v1.2/Training";

type QueryScalar = string | number | boolean;
type QueryValue = QueryScalar | readonly QueryScalar[] | undefined | null;

interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  json?: unknown;
  form?: FormData;
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      url.searchParams.set(key, value.map((entry) => String(entry)).join(","));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class TrainingClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private buildUrl(template: string, pathParams?: Record<string, string>, query?: Record<string, QueryValue>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url.toString();
  }

  private async request<T>(method: string, template: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(template, options.pathParams, options.query);
    const body = options.form ?? (options.json === undefined ? undefined : JSON.stringify(options.json));
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.apiKey) {
        headers.set("Training-Key", sanitizeHeaderValue(this.apiKey));
      }
      if (options.json !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  async getAccountInfo(): Promise<Account> {
    return this.request<Account>("GET", "/account");
  }

  async getDomains(): Promise<Domain[]> {
    return this.request<Domain[]>("GET", "/domains");
  }

  async getDomain(domainId: string): Promise<Domain> {
    return this.request<Domain>("GET", "/domains/{domainId}", { pathParams: { domainId } });
  }

  async getProjects(): Promise<Project[]> {
    return this.request<Project[]>("GET", "/projects");
  }

  async createProject(params: CreateProjectParams): Promise<Project> {
    return this.request<Project>("POST", "/projects", {
      query: { name: params.name, description: params.description, domainId: params.domainId },
    });
  }

  async deleteProject(projectId: string): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}", { pathParams: { projectId } });
  }

  async getProject(projectId: string): Promise<Project> {
    return this.request<Project>("GET", "/projects/{projectId}", { pathParams: { projectId } });
  }

  async updateProject(projectId: string, project: Project): Promise<Project> {
    return this.request<Project>("PATCH", "/projects/{projectId}", {
      pathParams: { projectId },
      json: project,
    });
  }

  async deleteImages(params: DeleteImagesParams): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}/images", {
      pathParams: { projectId: params.projectId },
      query: { imageIds: params.imageIds },
    });
  }

  async createImagesFromData(params: CreateImagesFromDataParams): Promise<ImageCreateSummary> {
    const form = new FormData();
    form.append("imageData", params.imageData);
    return this.request<ImageCreateSummary>("POST", "/projects/{projectId}/images", {
      pathParams: { projectId: params.projectId },
      query: { tagIds: params.tagIds },
      form,
    });
  }

  async createImagesFromFiles(projectId: string, batch: ImageFileCreateBatch): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>("POST", "/projects/{projectId}/images/files", {
      pathParams: { projectId },
      json: batch,
    });
  }

  async createImagesFromPredictions(projectId: string, batch: ImageIdCreateBatch): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>("POST", "/projects/{projectId}/images/predictions", {
      pathParams: { projectId },
      json: batch,
    });
  }

  async getTaggedImages(params: GetTaggedImagesParams): Promise<Image[]> {
    return this.request<Image[]>("GET", "/projects/{projectId}/images/tagged", {
      pathParams: { projectId: params.projectId },
      query: {
        iterationId: params.iterationId,
        tagIds: params.tagIds,
        orderBy: params.orderBy,
        take: params.take,
        skip: params.skip,
      },
    });
  }

  async deleteImageTags(params: DeleteImageTagsParams): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}/images/tags", {
      pathParams: { projectId: params.projectId },
      query: { imageIds: params.imageIds, tagIds: params.tagIds },
    });
  }

  async postImageTags(projectId: string, batch: ImageTagCreateBatch): Promise<ImageTagCreateSummary> {
    return this.request<ImageTagCreateSummary>("POST", "/projects/{projectId}/images/tags", {
      pathParams: { projectId },
      json: batch,
    });
  }

  async getUntaggedImages(params: GetUntaggedImagesParams): Promise<Image[]> {
    return this.request<Image[]>("GET", "/projects/{projectId}/images/untagged", {
      pathParams: { projectId: params.projectId },
      query: {
        iterationId: params.iterationId,
        orderBy: params.orderBy,
        take: params.take,
        skip: params.skip,
      },
    });
  }

  async createImagesFromUrls(projectId: string, batch: ImageUrlCreateBatch): Promise<ImageCreateSummary> {
    return this.request<ImageCreateSummary>("POST", "/projects/{projectId}/images/urls", {
      pathParams: { projectId },
      json: batch,
    });
  }

  async getIterations(projectId: string): Promise<Iteration[]> {
    return this.request<Iteration[]>("GET", "/projects/{projectId}/iterations", { pathParams: { projectId } });
  }

  async deleteIteration(projectId: string, iterationId: string): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}/iterations/{iterationId}", {
      pathParams: { projectId, iterationId },
    });
  }

  async getIteration(projectId: string, iterationId: string): Promise<Iteration> {
    return this.request<Iteration>("GET", "/projects/{projectId}/iterations/{iterationId}", {
      pathParams: { projectId, iterationId },
    });
  }

  async updateIteration(projectId: string, iterationId: string, iteration: Iteration): Promise<Iteration> {
    return this.request<Iteration>("PATCH", "/projects/{projectId}/iterations/{iterationId}", {
      pathParams: { projectId, iterationId },
      json: iteration,
    });
  }

  async getExports(projectId: string, iterationId: string): Promise<ExportModel[]> {
    return this.request<ExportModel[]>("GET", "/projects/{projectId}/iterations/{iterationId}/export", {
      pathParams: { projectId, iterationId },
    });
  }

  async exportIteration(params: ExportIterationParams): Promise<ExportModel> {
    return this.request<ExportModel>("POST", "/projects/{projectId}/iterations/{iterationId}/export", {
      pathParams: { projectId: params.projectId, iterationId: params.iterationId },
      query: { platform: params.platform },
    });
  }

  async getIterationPerformance(params: GetIterationPerformanceParams): Promise<IterationPerformance> {
    return this.request<IterationPerformance>("GET", "/projects/{projectId}/iterations/{iterationId}/performance", {
      pathParams: { projectId: params.projectId, iterationId: params.iterationId },
      query: { threshold: params.threshold },
    });
  }

  async deletePrediction(params: DeletePredictionParams): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}/predictions", {
      pathParams: { projectId: params.projectId },
      query: { ids: params.ids },
    });
  }

  async queryPredictionResults(projectId: string, token: PredictionQueryToken): Promise<PredictionQuery> {
    return this.request<PredictionQuery>("POST", "/projects/{projectId}/predictions/query", {
      pathParams: { projectId },
      json: token,
    });
  }

  async quickTestImage(params: QuickTestImageParams): Promise<ImagePredictionResult> {
    const form = new FormData();
    form.append("imageData", params.imageData);
    return this.request<ImagePredictionResult>("POST", "/projects/{projectId}/quicktest/image", {
      pathParams: { projectId: params.projectId },
      query: { iterationId: params.iterationId },
      form,
    });
  }

  async quickTestImageUrl(params: QuickTestImageUrlParams): Promise<ImagePredictionResult> {
    return this.request<ImagePredictionResult>("POST", "/projects/{projectId}/quicktest/url", {
      pathParams: { projectId: params.projectId },
      query: { iterationId: params.iterationId },
      json: params.imageUrl,
    });
  }

  async getTags(projectId: string, iterationId?: string): Promise<TagList> {
    return this.request<TagList>("GET", "/projects/{projectId}/tags", {
      pathParams: { projectId },
      query: { iterationId },
    });
  }

  async createTag(params: CreateTagParams): Promise<Tag> {
    return this.request<Tag>("POST", "/projects/{projectId}/tags", {
      pathParams: { projectId: params.projectId },
      query: { name: params.name, description: params.description },
    });
  }

  async deleteTag(projectId: string, tagId: string): Promise<void> {
    return this.request<void>("DELETE", "/projects/{projectId}/tags/{tagId}", {
      pathParams: { projectId, tagId },
    });
  }

  async getTag(params: GetTagParams): Promise<Tag> {
    return this.request<Tag>("GET", "/projects/{projectId}/tags/{tagId}", {
      pathParams: { projectId: params.projectId, tagId: params.tagId },
      query: { iterationId: params.iterationId },
    });
  }

  async updateTag(projectId: string, tagId: string, tag: Tag): Promise<Tag> {
    return this.request<Tag>("PATCH", "/projects/{projectId}/tags/{tagId}", {
      pathParams: { projectId, tagId },
      json: tag,
    });
  }

  async trainProject(projectId: string): Promise<Iteration> {
    return this.request<Iteration>("POST", "/projects/{projectId}/train", { pathParams: { projectId } });
  }
}

export function createClient(options: ClientOptions = {}): TrainingClient {
  return new TrainingClient(options);
}
