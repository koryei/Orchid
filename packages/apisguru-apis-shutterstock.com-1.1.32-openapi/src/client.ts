export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type Primitive = string | number | boolean;

export type QueryValue = Primitive | null | undefined | ReadonlyArray<Primitive>;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface RequestParams {
  path?: Record<string, Primitive>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface ApiResponse<T = unknown> {
  status: number;
  headers: Headers;
  data: T;
}

export interface ClientConfig {
  accessToken?: string;
  baseUrl?: string;
  fetch?: FetchLike;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export interface Endpoint {
  method: HttpMethod;
  path: string;
  operationId: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`Shutterstock API request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://api.shutterstock.com";

const ROUTES = [
  ["GET", "/v2/ai/audio/descriptors", "listCustomDescriptors"],
  ["GET", "/v2/ai/audio/instruments", "listCustomInstruments"],
  ["GET", "/v2/ai/audio/renders", "fetchRenders"],
  ["POST", "/v2/ai/audio/renders", "createAudioRenders"],
  ["GET", "/v2/audio", "getTrackList"],
  ["GET", "/v2/audio/collections", "getTrackCollectionList"],
  ["POST", "/v2/audio/collections", "createTrackCollection"],
  ["GET", "/v2/audio/collections/{id}", "getTrackCollection"],
  ["POST", "/v2/audio/collections/{id}", "renameTrackCollection"],
  ["DELETE", "/v2/audio/collections/{id}", "deleteTrackCollection"],
  ["GET", "/v2/audio/collections/{id}/items", "getTrackCollectionItems"],
  ["POST", "/v2/audio/collections/{id}/items", "addTrackCollectionItems"],
  ["DELETE", "/v2/audio/collections/{id}/items", "deleteTrackCollectionItems"],
  ["GET", "/v2/audio/genres", "listGenres"],
  ["GET", "/v2/audio/instruments", "listInstruments"],
  ["GET", "/v2/audio/licenses", "getTrackLicenseList"],
  ["POST", "/v2/audio/licenses", "licenseTrack"],
  ["POST", "/v2/audio/licenses/{id}/downloads", "downloadTracks"],
  ["GET", "/v2/audio/moods", "listMoods"],
  ["GET", "/v2/audio/search", "searchTracks"],
  ["GET", "/v2/audio/{id}", "getTrack"],
  ["POST", "/v2/bulk_search/images", "bulkSearchImages"],
  ["GET", "/v2/catalog/collections", "getCollections"],
  ["POST", "/v2/catalog/collections", "createCollection"],
  ["PATCH", "/v2/catalog/collections/{collection_id}", "updateCollection"],
  ["DELETE", "/v2/catalog/collections/{collection_id}", "deleteCollection"],
  ["POST", "/v2/catalog/collections/{collection_id}/items", "addToCollection"],
  ["DELETE", "/v2/catalog/collections/{collection_id}/items", "deleteFromCollection"],
  ["GET", "/v2/catalog/search", "searchCatalog"],
  ["GET", "/v2/contributors", "getContributorList"],
  ["GET", "/v2/contributors/{contributor_id}", "getContributor"],
  ["GET", "/v2/contributors/{contributor_id}/collections", "getContributorCollectionsList"],
  ["GET", "/v2/contributors/{contributor_id}/collections/{id}", "getContributorCollections"],
  ["GET", "/v2/contributors/{contributor_id}/collections/{id}/items", "getContributorCollectionItems"],
  ["POST", "/v2/cv/images", "uploadImage"],
  ["GET", "/v2/cv/keywords", "getKeywords"],
  ["GET", "/v2/cv/similar/images", "getSimilarImages"],
  ["GET", "/v2/cv/similar/videos", "getSimilarVideos"],
  ["GET", "/v2/editorial/categories", "getEditorialCategories"],
  ["GET", "/v2/editorial/images/categories", "listEditorialImageCategories"],
  ["GET", "/v2/editorial/images/licenses", "getEditorialImageLicenseList"],
  ["POST", "/v2/editorial/images/licenses", "licenseEditorialImages"],
  ["GET", "/v2/editorial/images/livefeeds", "getEditorialImageLivefeedList"],
  ["GET", "/v2/editorial/images/livefeeds/{id}", "getEditorialImageLivefeed"],
  ["GET", "/v2/editorial/images/livefeeds/{id}/items", "getEditorialImageLivefeedItems"],
  ["GET", "/v2/editorial/images/search", "searchEditorialImages"],
  ["GET", "/v2/editorial/images/updated", "getUpdatedEditorialImages"],
  ["GET", "/v2/editorial/images/{id}", "getEditorialImage"],
  ["POST", "/v2/editorial/licenses", "licenseEditorialImage"],
  ["GET", "/v2/editorial/livefeeds", "getEditorialLivefeedList"],
  ["GET", "/v2/editorial/livefeeds/{id}", "getEditorialLivefeed"],
  ["GET", "/v2/editorial/livefeeds/{id}/items", "getEditorialLivefeedItems"],
  ["GET", "/v2/editorial/search", "searchEditorial"],
  ["GET", "/v2/editorial/updated", "getUpdatedEditorialImage"],
  ["GET", "/v2/editorial/videos/categories", "listEditorialVideoCategories"],
  ["GET", "/v2/editorial/videos/licenses", "getEditorialVideoLicenseList"],
  ["POST", "/v2/editorial/videos/licenses", "licenseEditorialVideo"],
  ["GET", "/v2/editorial/videos/search", "searchEditorialVideos"],
  ["GET", "/v2/editorial/videos/{id}", "getEditorialVideo"],
  ["GET", "/v2/editorial/{id}", "get_/v2/editorial/{id}"],
  ["GET", "/v2/images", "getImageList"],
  ["POST", "/v2/images", "uploadEphemeralImage"],
  ["GET", "/v2/images/categories", "listImageCategories"],
  ["GET", "/v2/images/collections", "getImageCollectionList"],
  ["POST", "/v2/images/collections", "createImageCollection"],
  ["GET", "/v2/images/collections/featured", "getFeaturedImageCollectionList"],
  ["GET", "/v2/images/collections/featured/{id}", "getFeaturedImageCollection"],
  ["GET", "/v2/images/collections/featured/{id}/items", "getFeaturedImageCollectionItems"],
  ["GET", "/v2/images/collections/{id}", "getImageCollection"],
  ["POST", "/v2/images/collections/{id}", "renameImageCollection"],
  ["DELETE", "/v2/images/collections/{id}", "deleteImageCollection"],
  ["GET", "/v2/images/collections/{id}/items", "getImageCollectionItems"],
  ["POST", "/v2/images/collections/{id}/items", "addImageCollectionItems"],
  ["DELETE", "/v2/images/collections/{id}/items", "deleteImageCollectionItems"],
  ["GET", "/v2/images/licenses", "getImageLicenseList"],
  ["POST", "/v2/images/licenses", "licenseImages"],
  ["POST", "/v2/images/licenses/{id}/downloads", "downloadImage"],
  ["GET", "/v2/images/recommendations", "getImageRecommendations"],
  ["GET", "/v2/images/search", "searchImages"],
  ["GET", "/v2/images/search/suggestions", "getImageSuggestions"],
  ["POST", "/v2/images/search/suggestions", "getImageKeywordSuggestions"],
  ["GET", "/v2/images/updated", "getUpdatedImages"],
  ["GET", "/v2/images/{id}", "getImage"],
  ["GET", "/v2/images/{id}/similar", "listSimilarImages"],
  ["POST", "/v2/oauth/access_token", "createAccessToken"],
  ["GET", "/v2/oauth/authorize", "authorize"],
  ["GET", "/v2/sfx", "getSfxListDetails"],
  ["GET", "/v2/sfx/licenses", "getSfxLicenseList"],
  ["POST", "/v2/sfx/licenses", "licensesSFX"],
  ["POST", "/v2/sfx/licenses/{id}/downloads", "downloadSfx"],
  ["GET", "/v2/sfx/search", "searchSFX"],
  ["GET", "/v2/sfx/{id}", "getSfxDetails"],
  ["GET", "/v2/test", "echo"],
  ["GET", "/v2/test/validate", "validate"],
  ["GET", "/v2/user", "getUser"],
  ["GET", "/v2/user/access_token", "getAccessToken"],
  ["GET", "/v2/user/subscriptions", "getUserSubscriptionList"],
  ["GET", "/v2/videos", "getVideoList"],
  ["GET", "/v2/videos/categories", "listVideoCategories"],
  ["GET", "/v2/videos/collections", "getVideoCollectionList"],
  ["POST", "/v2/videos/collections", "createVideoCollection"],
  ["GET", "/v2/videos/collections/featured", "getFeaturedVideoCollectionList"],
  ["GET", "/v2/videos/collections/featured/{id}", "getFeaturedVideoCollection"],
  ["GET", "/v2/videos/collections/featured/{id}/items", "getFeaturedVideoCollectionItems"],
  ["GET", "/v2/videos/collections/{id}", "getVideoCollection"],
  ["POST", "/v2/videos/collections/{id}", "renameVideoCollection"],
  ["DELETE", "/v2/videos/collections/{id}", "deleteVideoCollection"],
  ["GET", "/v2/videos/collections/{id}/items", "getVideoCollectionItems"],
  ["POST", "/v2/videos/collections/{id}/items", "addVideoCollectionItems"],
  ["DELETE", "/v2/videos/collections/{id}/items", "deleteVideoCollectionItems"],
  ["GET", "/v2/videos/licenses", "getVideoLicenseList"],
  ["POST", "/v2/videos/licenses", "licenseVideos"],
  ["POST", "/v2/videos/licenses/{id}/downloads", "downloadVideos"],
  ["GET", "/v2/videos/search", "searchVideos"],
  ["GET", "/v2/videos/search/suggestions", "getVideoSuggestions"],
  ["GET", "/v2/videos/updated", "getUpdatedVideos"],
  ["GET", "/v2/videos/{id}", "getVideo"],
  ["GET", "/v2/videos/{id}/similar", "findSimilarVideos"],
] as const satisfies ReadonlyArray<readonly [HttpMethod, string, string]>;

export type OperationId = (typeof ROUTES)[number][2];

export const SDK_ENDPOINTS: Endpoint[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export type Operation = (params?: RequestParams) => Promise<ApiResponse>;

export type Api = { [K in OperationId]: Operation };

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

export class ShutterstockClient {
  readonly baseUrl: string;
  readonly timeoutMs: number;
  private readonly accessToken?: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: Record<string, string>;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = config.accessToken;
    this.fetchImpl = config.fetch ?? (globalThis.fetch as FetchLike);
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
  }

  buildUrl(pathTemplate: string, params: RequestParams = {}): string {
    const pathValues = params.path ?? {};
    const path = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = pathValues[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter "${name}" for ${pathTemplate}`);
      }
      return encodeURIComponent(String(value));
    });
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(params.query ?? {})) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  async request(method: HttpMethod, pathTemplate: string, params: RequestParams = {}): Promise<ApiResponse> {
    const url = this.buildUrl(pathTemplate, params);
    const headers = new Headers(this.defaultHeaders);
    if (this.accessToken) headers.set("Authorization", `Bearer ${this.accessToken}`);
    for (const [key, value] of Object.entries(params.headers ?? {})) headers.set(key, value);
    let payload: string | undefined;
    if (params.body !== undefined) {
      if (typeof params.body === "string") {
        payload = params.body;
      } else {
        payload = JSON.stringify(params.body);
        if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const forwardAbort = () => controller.abort();
    params.signal?.addEventListener("abort", forwardAbort);
    try {
      const response = await this.fetchImpl(url, { method, headers, body: payload, signal: controller.signal });
      const data = await parseBody(response);
      if (!response.ok) throw new ApiError(response.status, data);
      return { status: response.status, headers: response.headers, data };
    } finally {
      clearTimeout(timer);
      params.signal?.removeEventListener("abort", forwardAbort);
    }
  }
}

export function createApi(client: ShutterstockClient): Api {
  const operations = SDK_ENDPOINTS.map(
    (endpoint) =>
      [
        endpoint.operationId,
        (params?: RequestParams) => client.request(endpoint.method, endpoint.path, params),
      ] as const,
  );
  return Object.fromEntries(operations) as unknown as Api;
}

export interface ShutterstockSdk {
  client: ShutterstockClient;
  api: Api;
}

export function createSdk(config: ClientConfig = {}): ShutterstockSdk {
  const client = new ShutterstockClient(config);
  return { client, api: createApi(client) };
}
