/**
 * Zero-dependency TypeScript SDK for the HHS Media Services API v2
 * (`apisguru-apis-hhs.gov-2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { InputRejected, redactSecrets, safeHeader, safeQueryValue, safeSegment, safeUrl } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/resources.json", operationId: "searchResources" },
  { method: "GET", path: "/resources/campaigns.json", operationId: "listCampaigns" },
  { method: "GET", path: "/resources/campaigns/{id}.json", operationId: "getCampaign" },
  { method: "GET", path: "/resources/campaigns/{id}/media.json", operationId: "listCampaignMedia" },
  { method: "GET", path: "/resources/campaigns/{id}/syndicate.{format}", operationId: "syndicateCampaign" },
  { method: "GET", path: "/resources/languages.json", operationId: "listLanguages" },
  { method: "GET", path: "/resources/languages/{id}.json", operationId: "getLanguage" },
  { method: "GET", path: "/resources/media.json", operationId: "listMedia" },
  { method: "GET", path: "/resources/media/featured.json", operationId: "listFeaturedMedia" },
  { method: "GET", path: "/resources/media/mostPopularMedia.{format}", operationId: "listMostPopularMedia" },
  { method: "GET", path: "/resources/media/searchResults.json", operationId: "searchMedia" },
  { method: "GET", path: "/resources/media/{id}.json", operationId: "getMedia" },
  { method: "GET", path: "/resources/media/{id}/content", operationId: "getMediaContent" },
  { method: "GET", path: "/resources/media/{id}/embed.json", operationId: "getMediaEmbed" },
  { method: "GET", path: "/resources/media/{id}/preview.jpg", operationId: "getMediaPreview" },
  { method: "GET", path: "/resources/media/{id}/relatedMedia.{format}", operationId: "listRelatedMedia" },
  { method: "GET", path: "/resources/media/{id}/syndicate.{format}", operationId: "syndicateMedia" },
  { method: "GET", path: "/resources/media/{id}/thumbnail.jpg", operationId: "getMediaThumbnail" },
  { method: "GET", path: "/resources/media/{id}/youtubeMetaData.json", operationId: "getMediaYoutubeMetadata" },
  { method: "GET", path: "/resources/mediaTypes.{format}", operationId: "listMediaTypes" },
  { method: "GET", path: "/resources/sources.json", operationId: "listSources" },
  { method: "GET", path: "/resources/sources/{id}.json", operationId: "getSource" },
  { method: "GET", path: "/resources/sources/{id}/syndicate.{format}", operationId: "syndicateSource" },
  { method: "GET", path: "/resources/tags.{format}", operationId: "listTags" },
  { method: "GET", path: "/resources/tags/tagLanguages.{format}", operationId: "listTagLanguages" },
  { method: "GET", path: "/resources/tags/tagTypes.{format}", operationId: "listTagTypes" },
  { method: "GET", path: "/resources/tags/{id}.{format}", operationId: "getTag" },
  { method: "GET", path: "/resources/tags/{id}/media.{format}", operationId: "listTagMedia" },
  { method: "GET", path: "/resources/tags/{id}/related.{format}", operationId: "listRelatedTags" },
  { method: "GET", path: "/resources/tags/{id}/syndicate.{format}", operationId: "syndicateTag" },
  { method: "GET", path: "/resources/userMediaLists/{id}.json", operationId: "getUserMediaList" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Envelope metadata returned alongside every collection payload. */
export interface Meta {
  status?: number;
  pagination?: Pagination;
  messages?: Message[];
}

/** Pagination block describing a collection response. */
export interface Pagination {
  count?: number;
  total?: number;
  max?: number;
  offset?: number;
  pageNum?: number;
  totalPages?: number;
  sort?: string;
  currentUrl?: string;
  nextUrl?: string;
  previousUrl?: string;
}

/** Error message entry inside {@link Meta}. */
export interface Message {
  errorCode?: string;
  errorDetail?: string;
  errorMessage?: string;
  userMessage?: string;
}

/** Standard HHS Media Services response envelope. */
export interface Wrapped<T> {
  callback?: string;
  meta?: Meta;
  results?: T[];
}

/** A syndication source (agency) publishing media. */
export interface Source {
  id?: number;
  name?: string;
  acronym?: string;
  contactEmail?: string;
  largeLogoUrl?: string;
  smallLogoUrl?: string;
  websiteUrl?: string;
}

/** A language a media item is written in. */
export interface Language {
  id?: number;
  name?: string;
  isoCode?: string;
  isActive?: boolean;
}

/** A syndication campaign grouping media items. */
export interface Campaign {
  id?: number;
  name?: string;
  description?: string;
  contactEmail?: string;
  startDate?: string;
  endDate?: string;
  source?: Source;
}

/** A media item published through the syndication system. */
export interface MediaItem {
  id?: number;
  name?: string;
  description?: string;
  mediaType?: string;
  sourceUrl?: string;
  targetUrl?: string;
  hash?: string;
  createdBy?: string;
  customThumbnailUrl?: string;
  language?: Language;
}

/** A tag type grouping tags. */
export interface TagType {
  id?: number;
  name?: string;
}

/** A tag language descriptor. */
export interface TagLanguage {
  id?: number;
  name?: string;
  isoCode?: string;
  isActive?: boolean;
}

/** A tag attached to media items. */
export interface Tag {
  id?: number;
  name?: string;
  language?: TagLanguage;
  type?: TagType;
}

/** A media type descriptor. */
export interface MediaTypeHolder {
  name?: string;
  description?: string;
}

/** Rendered syndication payload for one media item. */
export interface SyndicateMarshaller {
  id?: number;
  name?: string;
  description?: string;
  content?: string;
  mediaType?: string;
  sourceUrl?: string;
}

/** Arbitrary JSON object payload (previews, thumbnails, resources). */
export type JsonObject = Record<string, unknown>;

/** Youtube metadata block for a video media item. */
export interface YoutubeMetadataResponse {
  callback?: string;
  meta?: Meta;
  results?: JsonObject[];
}

/** Common listing parameters supported by every collection endpoint. */
export interface ListParams {
  max?: number;
  offset?: number;
  sort?: string;
}

/** Listing parameters with an explicit ordering flag. */
export interface OrderedListParams extends ListParams {
  order?: string;
}

/** Parameters accepted by {@link OrchidClient.searchResources}. */
export interface SearchParams extends ListParams {
  q: string;
}

/** Parameters accepted by {@link OrchidClient.getCampaign} and other by-id lookups. */
export interface IdParam {
  id: number;
}

/** Parameters accepted by the `.{format}` rendering endpoints. */
export interface FormatParam {
  format: string;
}

/** Display method accepted by the HTML syndication endpoints. */
export interface DisplayMethodParam {
  displayMethod?: string;
}

/** Parameters accepted by the campaign media listing. */
export interface CampaignMediaParams extends ListParams, IdParam {}

/** Parameters accepted by the campaign syndication endpoint. */
export interface CampaignSyndicateParams extends IdParam, FormatParam, DisplayMethodParam {}

/** Parameters accepted by the source syndication endpoint. */
export interface SourceSyndicateParams extends IdParam, FormatParam, DisplayMethodParam {}

/** Parameters accepted by the tag syndication endpoint. */
export interface TagSyndicateParams extends IdParam, FormatParam, DisplayMethodParam {}

/** Parameters accepted by {@link OrchidClient.listMedia}. */
export interface MediaListParams extends OrderedListParams {
  mediaTypes?: string;
  name?: string;
  collectionId?: number;
  nameContains?: string;
  descriptionContains?: string;
  sourceUrl?: string;
  sourceUrlContains?: string;
  customThumbnailUrl?: string;
  customThumbnailUrlContains?: string;
  dateContentAuthored?: string;
  dateContentUpdated?: string;
  dateContentPublished?: string;
  dateContentReviewed?: string;
  dateSyndicationCaptured?: string;
  dateSyndicationUpdated?: string;
  contentAuthoredSinceDate?: string;
  contentAuthoredBeforeDate?: string;
  contentAuthoredInRange?: string;
  contentUpdatedSinceDate?: string;
  contentUpdatedBeforeDate?: string;
  contentUpdatedInRange?: string;
  contentPublishedSinceDate?: string;
  contentPublishedBeforeDate?: string;
  contentPublishedInRange?: string;
  contentReviewedSinceDate?: string;
  contentReviewedBeforeDate?: string;
  contentReviewedInRange?: string;
  syndicationCapturedSinceDate?: string;
  syndicationCapturedBeforeDate?: string;
  syndicationCapturedInRange?: string;
  syndicationUpdatedSinceDate?: string;
  syndicationUpdatedBeforeDate?: string;
  syndicationUpdatedInRange?: string;
  syndicationVisibleSinceDate?: string;
  syndicationVisibleBeforeDate?: string;
  syndicationVisibleInRange?: string;
  languageId?: number;
  languageName?: string;
  languageIsoCode?: string;
  hash?: string;
  hashContains?: string;
  sourceId?: number;
  sourceName?: string;
  sourceNameContains?: string;
  sourceAcronym?: string;
  sourceAcronymContains?: string;
  tagIds?: string;
  restrictToSet?: string;
  createdBy?: string;
}

/** Parameters accepted by {@link OrchidClient.listMostPopularMedia}. */
export interface PopularMediaParams extends FormatParam, ListParams {}

/** Parameters accepted by {@link OrchidClient.searchMedia}. */
export interface MediaSearchParams extends SearchParams {}

/** Parameters accepted by {@link OrchidClient.getMediaContent}. */
export interface MediaContentParams extends IdParam {
  calledByBuild?: boolean;
}

/** Parameters accepted by {@link OrchidClient.getMediaEmbed}. */
export interface MediaEmbedParams extends IdParam {
  flavor?: string;
  width?: number;
  height?: number;
  iframeName?: string;
  excludeJquery?: boolean;
  excludeDiv?: boolean;
  divId?: string;
  displayMethod?: string;
}

/** Parameters accepted by {@link OrchidClient.listRelatedMedia}. */
export interface RelatedMediaParams extends IdParam, FormatParam, ListParams {}

/** Parameters accepted by {@link OrchidClient.syndicateMedia}. */
export interface MediaSyndicateParams extends IdParam, FormatParam {
  cssClass?: string;
  stripStyles?: boolean;
  stripScripts?: boolean;
  stripImages?: boolean;
  stripBreaks?: boolean;
  stripClasses?: boolean;
  fontSize?: number;
  imageFloat?: string;
  imageMargin?: string;
  autoplay?: boolean;
  rel?: boolean;
}

/** Parameters accepted by {@link OrchidClient.listTags}. */
export interface TagListParams extends ListParams, FormatParam {
  name?: string;
  nameContains?: string;
  mediaId?: number;
  typeId?: number;
  typeName?: string;
}

/** Parameters accepted by {@link OrchidClient.listTagMedia}. */
export interface TagMediaParams extends IdParam, FormatParam, ListParams {}

/** Parameters accepted by {@link OrchidClient.listRelatedTags}. */
export interface RelatedTagParams extends IdParam, FormatParam, ListParams {}

/** Parameters accepted by {@link OrchidClient.getTag}. */
export interface TagByIdParams extends IdParam, FormatParam {}

/** Parameters accepted by {@link OrchidClient.getUserMediaList}. */
export interface UserMediaListParams extends IdParam, DisplayMethodParam {}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /**
   * Single-flight OAuth token refresh.
   *
   * Concurrent callers share one in-flight refresh, so a burst of 401s can
   * never mint (or leak) more than one token.
   */
  refreshToken?: () => Promise<string>;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://api.digitalmedia.hhs.gov/api/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RESPONSE_CHARS = 8_000_000;

/** Encode a single path parameter, rejecting traversal sequences. */
function seg(value: string | number): string {
  return safeSegment(value);
}

function sanitizeHeaderValue(value: string): string {
  return safeHeader("X-Custom", value)[1];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length > MAX_RESPONSE_CHARS) {
    throw new ApiError("Response body too large", 0, undefined);
  }
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, undefined);
    }
    return text.slice(0, 512);
  }
}

/**
 * Typed client for the HHS Media Services API v2.
 *
 * @example
 * const client = new OrchidClient();
 * const campaigns = await client.listCampaigns({ max: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshToken?: () => Promise<string>;
  private refreshing: Promise<string> | null = null;
  private accessToken: string | null = null;
  private refreshCount = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshToken = options.refreshToken;
  }

  /** How many token refreshes have actually run (mutex observability). */
  get tokenRefreshes(): number {
    return this.refreshCount;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: object): URL {
    return safeUrl(this.baseUrl, path, query);
  }

  /**
   * Refresh the access token at most once at a time.
   *
   * Concurrent callers await the same promise, so a refresh race cannot
   * produce duplicate tokens or leave a half-updated credential behind.
   */
  async refreshAccessToken(): Promise<string> {
    if (!this.refreshToken) {
      throw new InputRejected("No token refresher configured");
    }
    if (this.refreshing) {
      return this.refreshing;
    }
    const pending = this.refreshToken().then(
      (token) => {
        this.accessToken = redactSecrets(token) === token ? token : "";
        this.refreshCount += 1;
        this.refreshing = null;
        return token;
      },
      (error: unknown) => {
        this.refreshing = null;
        throw error;
      }
    );
    this.refreshing = pending;
    return pending;
  }

  /** `GET /resources.json` — global search across resources. */
  async searchResources(params: SearchParams, options: RequestOptions = {}): Promise<Wrapped<JsonObject>> {
    return this.request("GET", "/resources.json", params, options);
  }

  /** `GET /resources/campaigns.json` — list campaigns. */
  async listCampaigns(params: ListParams = {}, options: RequestOptions = {}): Promise<Wrapped<Campaign>> {
    return this.request("GET", "/resources/campaigns.json", params, options);
  }

  /** `GET /resources/campaigns/{id}.json` — campaign by id. */
  async getCampaign(params: IdParam, options: RequestOptions = {}): Promise<Wrapped<Campaign>> {
    return this.request("GET", `/resources/campaigns/${seg(params.id)}.json`, undefined, options);
  }

  /** `GET /resources/campaigns/{id}/media.json` — media items of a campaign. */
  async listCampaignMedia(
    params: CampaignMediaParams,
    options: RequestOptions = {}
  ): Promise<Wrapped<MediaItem>> {
    const query = { max: params.max, offset: params.offset, sort: params.sort };
    return this.request("GET", `/resources/campaigns/${seg(params.id)}/media.json`, query, options);
  }

  /** `GET /resources/campaigns/{id}/syndicate.{format}` — syndicated campaign media. */
  async syndicateCampaign(
    params: CampaignSyndicateParams,
    options: RequestOptions = {}
  ): Promise<Wrapped<SyndicateMarshaller>> {
    const path = `/resources/campaigns/${seg(params.id)}/syndicate.${seg(params.format)}`;
    return this.request("GET", path, { displayMethod: params.displayMethod }, options);
  }

  /** `GET /resources/languages.json` — list languages. */
  async listLanguages(params: ListParams = {}, options: RequestOptions = {}): Promise<Wrapped<Language>[]> {
    return this.request("GET", "/resources/languages.json", params, options);
  }

  /** `GET /resources/languages/{id}.json` — language by id. */
  async getLanguage(params: IdParam, options: RequestOptions = {}): Promise<Wrapped<Language>[]> {
    return this.request("GET", `/resources/languages/${seg(params.id)}.json`, undefined, options);
  }

  /** `GET /resources/media.json` — list media items. */
  async listMedia(params: MediaListParams = {}, options: RequestOptions = {}): Promise<Wrapped<MediaItem>[]> {
    return this.request("GET", "/resources/media.json", params, options);
  }

  /** `GET /resources/media/featured.json` — featured media items. */
  async listFeaturedMedia(params: ListParams = {}, options: RequestOptions = {}): Promise<MediaItem[]> {
    return this.request("GET", "/resources/media/featured.json", params, options);
  }

  /** `GET /resources/media/mostPopularMedia.{format}` — highest rated media. */
  async listMostPopularMedia(
    params: PopularMediaParams,
    options: RequestOptions = {}
  ): Promise<Wrapped<MediaItem>[]> {
    const path = `/resources/media/mostPopularMedia.${seg(params.format)}`;
    return this.request("GET", path, { max: params.max, offset: params.offset, sort: params.sort }, options);
  }

  /** `GET /resources/media/searchResults.json` — full media search. */
  async searchMedia(
    params: MediaSearchParams,
    options: RequestOptions = {}
  ): Promise<Wrapped<MediaItem>[]> {
    const query = { q: params.q, max: params.max, offset: params.offset, sort: params.sort };
    return this.request("GET", "/resources/media/searchResults.json", query, options);
  }

  /** `GET /resources/media/{id}.json` — media item by id. */
  async getMedia(params: IdParam, options: RequestOptions = {}): Promise<Wrapped<MediaItem>[]> {
    return this.request("GET", `/resources/media/${seg(params.id)}.json`, undefined, options);
  }

  /** `GET /resources/media/{id}/content` — raw media content. */
  async getMediaContent(params: MediaContentParams, options: RequestOptions = {}): Promise<string> {
    const path = `/resources/media/${seg(params.id)}/content`;
    return this.request("GET", path, { calledByBuild: params.calledByBuild }, options);
  }

  /** `GET /resources/media/{id}/embed.json` — embed code for a media item. */
  async getMediaEmbed(params: MediaEmbedParams, options: RequestOptions = {}): Promise<string> {
    const query = {
      flavor: params.flavor,
      width: params.width,
      height: params.height,
      iframeName: params.iframeName,
      excludeJquery: params.excludeJquery,
      excludeDiv: params.excludeDiv,
      divId: params.divId,
      displayMethod: params.displayMethod,
    };
    return this.request("GET", `/resources/media/${seg(params.id)}/embed.json`, query, options);
  }

  /** `GET /resources/media/{id}/preview.jpg` — JPG preview. */
  async getMediaPreview(params: IdParam, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", `/resources/media/${seg(params.id)}/preview.jpg`, undefined, options);
  }

  /** `GET /resources/media/{id}/relatedMedia.{format}` — related media items. */
  async listRelatedMedia(
    params: RelatedMediaParams,
    options: RequestOptions = {}
  ): Promise<Wrapped<MediaItem>[]> {
    const path = `/resources/media/${seg(params.id)}/relatedMedia.${seg(params.format)}`;
    return this.request("GET", path, { max: params.max, offset: params.offset, sort: params.sort }, options);
  }

  /** `GET /resources/media/{id}/syndicate.{format}` — syndicated content. */
  async syndicateMedia(
    params: MediaSyndicateParams,
    options: RequestOptions = {}
  ): Promise<Wrapped<SyndicateMarshaller>> {
    const query = {
      cssClass: params.cssClass,
      stripStyles: params.stripStyles,
      stripScripts: params.stripScripts,
      stripImages: params.stripImages,
      stripBreaks: params.stripBreaks,
      stripClasses: params.stripClasses,
      "font-size": params.fontSize,
      imageFloat: params.imageFloat,
      imageMargin: params.imageMargin,
      autoplay: params.autoplay,
      rel: params.rel,
    };
    return this.request("GET", `/resources/media/${seg(params.id)}/syndicate.${seg(params.format)}`, query, options);
  }

  /** `GET /resources/media/{id}/thumbnail.jpg` — JPG thumbnail. */
  async getMediaThumbnail(params: IdParam, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", `/resources/media/${seg(params.id)}/thumbnail.jpg`, undefined, options);
  }

  /** `GET /resources/media/{id}/youtubeMetaData.json` — Youtube metadata. */
  async getMediaYoutubeMetadata(
    params: IdParam,
    options: RequestOptions = {}
  ): Promise<YoutubeMetadataResponse> {
    return this.request("GET", `/resources/media/${seg(params.id)}/youtubeMetaData.json`, undefined, options);
  }

  /** `GET /resources/mediaTypes.{format}` — available media types. */
  async listMediaTypes(params: FormatParam, options: RequestOptions = {}): Promise<Wrapped<MediaTypeHolder>[]> {
    return this.request("GET", `/resources/mediaTypes.${seg(params.format)}`, undefined, options);
  }

  /** `GET /resources/sources.json` — list syndication sources. */
  async listSources(params: ListParams = {}, options: RequestOptions = {}): Promise<Wrapped<Source>[]> {
    return this.request("GET", "/resources/sources.json", params, options);
  }

  /** `GET /resources/sources/{id}.json` — source by id. */
  async getSource(params: IdParam, options: RequestOptions = {}): Promise<Wrapped<Source>[]> {
    return this.request("GET", `/resources/sources/${seg(params.id)}.json`, undefined, options);
  }

  /** `GET /resources/sources/{id}/syndicate.{format}` — syndicated source media. */
  async syndicateSource(
    params: SourceSyndicateParams,
    options: RequestOptions = {}
  ): Promise<Wrapped<MediaItem>[]> {
    const path = `/resources/sources/${seg(params.id)}/syndicate.${seg(params.format)}`;
    return this.request("GET", path, { displayMethod: params.displayMethod }, options);
  }

  /** `GET /resources/tags.{format}` — list tags. */
  async listTags(params: TagListParams, options: RequestOptions = {}): Promise<Wrapped<Tag>[]> {
    const query = {
      sort: params.sort,
      max: params.max,
      offset: params.offset,
      name: params.name,
      nameContains: params.nameContains,
      mediaId: params.mediaId,
      typeId: params.typeId,
      typeName: params.typeName,
    };
    return this.request("GET", `/resources/tags.${seg(params.format)}`, query, options);
  }

  /** `GET /resources/tags/tagLanguages.{format}` — list tag languages. */
  async listTagLanguages(params: FormatParam, options: RequestOptions = {}): Promise<Wrapped<TagLanguage>[]> {
    return this.request("GET", `/resources/tags/tagLanguages.${seg(params.format)}`, undefined, options);
  }

  /** `GET /resources/tags/tagTypes.{format}` — list tag types. */
  async listTagTypes(params: FormatParam, options: RequestOptions = {}): Promise<Wrapped<TagType>[]> {
    return this.request("GET", `/resources/tags/tagTypes.${seg(params.format)}`, undefined, options);
  }

  /** `GET /resources/tags/{id}.{format}` — tag by id. */
  async getTag(params: TagByIdParams, options: RequestOptions = {}): Promise<Wrapped<Tag>[]> {
    return this.request("GET", `/resources/tags/${seg(params.id)}.${seg(params.format)}`, undefined, options);
  }

  /** `GET /resources/tags/{id}/media.{format}` — media items for a tag. */
  async listTagMedia(params: TagMediaParams, options: RequestOptions = {}): Promise<Wrapped<MediaItem>[]> {
    const path = `/resources/tags/${seg(params.id)}/media.${seg(params.format)}`;
    return this.request("GET", path, { sort: params.sort, max: params.max, offset: params.offset }, options);
  }

  /** `GET /resources/tags/{id}/related.{format}` — related tags. */
  async listRelatedTags(params: RelatedTagParams, options: RequestOptions = {}): Promise<Wrapped<Tag>[]> {
    const path = `/resources/tags/${seg(params.id)}/related.${seg(params.format)}`;
    return this.request("GET", path, { sort: params.sort, max: params.max, offset: params.offset }, options);
  }

  /** `GET /resources/tags/{id}/syndicate.{format}` — syndicated tag media. */
  async syndicateTag(params: TagSyndicateParams, options: RequestOptions = {}): Promise<string> {
    const path = `/resources/tags/${seg(params.id)}/syndicate.${seg(params.format)}`;
    return this.request("GET", path, { displayMethod: params.displayMethod }, options);
  }

  /** `GET /resources/userMediaLists/{id}.json` — user media list by id. */
  async getUserMediaList(
    params: UserMediaListParams,
    options: RequestOptions = {}
  ): Promise<Wrapped<MediaItem>[]> {
    const path = `/resources/userMediaLists/${seg(params.id)}.json`;
    return this.request("GET", path, { displayMethod: params.displayMethod }, options);
  }

  private async request<T>(method: string, path: string, query: object | undefined, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          const [name, safeValue] = safeHeader(key, value);
          headers.set(name, safeValue);
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== null && this.accessToken !== "") {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.refreshToken && attempt < this.maxRetries) {
          const token = await this.refreshAccessToken();
          const [name, safeValue] = safeHeader("Authorization", `Bearer ${token}`);
          headers.set(name, safeValue);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof InputRejected) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export { safeQueryValue };
