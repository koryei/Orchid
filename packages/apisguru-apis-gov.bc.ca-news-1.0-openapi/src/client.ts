/**
 * Zero-dependency TypeScript SDK for the BC Gov News API
 * (`apisguru-apis-gov.bc.ca-news-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/FacebookPosts/ByUri", operationId: "FacebookPosts_GetByUri" },
  { method: "GET", path: "/api/Home", operationId: "Home_Get" },
  { method: "GET", path: "/api/Ministries", operationId: "Ministries_GetAll" },
  { method: "GET", path: "/api/Ministries/{key}", operationId: "Ministries_GetOne" },
  { method: "GET", path: "/api/Ministries/{key}/Minister", operationId: "Ministries_GetMinister" },
  { method: "GET", path: "/api/Newsletters", operationId: "Newsletters_GetAll" },
  { method: "GET", path: "/api/Newsletters/Images/{guid}", operationId: "Newsletters_GetImage" },
  { method: "GET", path: "/api/Newsletters/{newsletterKey}", operationId: "Newsletters_GetOne" },
  {
    method: "GET",
    path: "/api/Newsletters/{newsletterKey}/Editions/{editionKey}",
    operationId: "Newsletters_GetEdition",
  },
  {
    method: "GET",
    path: "/api/Newsletters/{newsletterKey}/Editions/{editionKey}/Articles/{articleKey}",
    operationId: "Newsletters_GetArticle",
  },
  { method: "GET", path: "/api/Posts", operationId: "Posts_Get" },
  { method: "GET", path: "/api/Posts/Keys/{indexKind}/{indexKey}", operationId: "Posts_GetAllKeys" },
  { method: "GET", path: "/api/Posts/Keys/{reference}", operationId: "Posts_GetKeyFromReference" },
  { method: "GET", path: "/api/Posts/Latest/{indexKind}/{indexKey}", operationId: "Posts_GetLatest" },
  { method: "GET", path: "/api/Posts/LatestMediaUri/{mediaType}", operationId: "Posts_GetLatestMediaUri" },
  { method: "GET", path: "/api/Posts/{key}", operationId: "Posts_GetOne" },
  { method: "GET", path: "/api/ResourceLinks", operationId: "ResourceLinks_GetAll" },
  { method: "GET", path: "/api/Sectors", operationId: "Sectors_GetAll" },
  { method: "GET", path: "/api/Sectors/{key}", operationId: "Sectors_GetOne" },
  { method: "GET", path: "/api/Services", operationId: "Services_GetAll" },
  { method: "GET", path: "/api/Services/{key}", operationId: "Services_GetOne" },
  { method: "GET", path: "/api/Slides", operationId: "Slides_GetAll" },
  { method: "GET", path: "/api/Slides/{id}", operationId: "Slides_GetOne" },
  { method: "GET", path: "/api/Tags", operationId: "Tags_GetAll" },
  { method: "GET", path: "/api/Tags/{key}", operationId: "Tags_GetOne" },
  { method: "GET", path: "/api/Themes", operationId: "Themes_GetAll" },
  { method: "GET", path: "/api/Themes/{key}", operationId: "Themes_GetOne" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string bag: scalars, repeated list values, or nothing. */
export type QueryBag = Record<string, QueryValue | readonly (string | number)[]>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
}

/** Shared trailing parameters of every operation. */
export interface VersionedParams {
  /** The requested API version (default `1.0`). */
  apiVersion?: string;
}

/** Paging and filtering parameters of the post listing operations. */
export interface PostListParams extends VersionedParams {
  /** One of: releases, stories, factsheets, updates or default. */
  postKind?: string;
  /** Number of posts to return. */
  count?: number;
  /** Number of posts to skip. */
  skip?: number;
}

/** Parameters accepted by {@link OrchidClient.postsGet}. */
export interface PostsParams extends VersionedParams {
  /** Keys of the posts to resolve. */
  postKeys?: readonly string[];
}

/** Base model shared by every news entity. */
export interface DataModel {
  key?: string;
  timestamp?: string;
}

/** Indexed content category (home, ministry, sector, service, tag, theme). */
export interface Category extends DataModel {
  kind?: string;
  name?: string;
  isActive?: boolean;
  featurePostKey?: string;
  topPostKey?: string;
  audioUri?: string;
  flickrUri?: string;
  youtubeUri?: string;
  twitterFeedUsername?: string;
}

/** Home page content. */
export interface Home extends Category {
  liveWebcastFlashMediaManifestUrl?: string;
  liveWebcastM3uPlaylist?: string;
}

/** Contact details of a ministry office. */
export interface Contact {
  emailAddress?: string;
  fullName?: string;
  mobileNumber?: string;
  phoneNumber?: string;
}

/** Link to a related resource. */
export interface ResourceLink extends DataModel {
  uri?: string;
}

/** Ministry record. */
export interface Ministry extends Category {
  childMinistryKey?: string;
  parentMinistryKey?: string;
  contactUser?: Contact;
  secondContactUser?: Contact;
  displayAdditionalName?: string;
  ministerName?: string;
  ministryUrl?: string;
  weekendContactNumber?: string;
  newsletterLinks?: ResourceLink[];
  serviceLinks?: ResourceLink[];
  topicLinks?: ResourceLink[];
}

/** Minister record. */
export interface Minister extends DataModel {
  details?: string;
  emailHtml?: string;
  headline?: string;
  photo?: string;
  post?: string;
  summary?: string;
}

/** Media asset attached to a post. */
export interface Asset {
  key?: string;
  label?: string;
  length?: number;
}

/** Contact block of a document. */
export interface DocumentContact {
  details?: string;
  title?: string;
}

/** Downloadable document attached to a post. */
export interface Document {
  byline?: string;
  contacts?: DocumentContact[];
  detailsHtml?: string;
  headline?: string;
  languageId?: number;
  pageTitle?: string;
  subheadline?: string;
}

/** News release, story, factsheet or update. */
export interface Post extends DataModel {
  assetUrl?: string;
  atomId?: string;
  azureAssets?: Asset[];
  documents?: Document[];
  facebookPictureUri?: string;
  hasMediaAssets?: boolean;
  isNewsOnDemand?: boolean;
  keywords?: string;
  kind?: string;
  leadMinistryKey?: string;
  location?: string;
  ministryKeys?: string[];
  publishDate?: string;
  redirectUri?: string;
  reference?: string;
  sectorKeys?: string[];
  serviceKeys?: string[];
  socialMediaHeadline?: string;
  socialMediaSummary?: string;
  summary?: string;
}

/** Generic key/value pair returned by the key index endpoints. */
export interface KeyValuePair {
  key?: string;
  value?: string;
}

/** Newsletter publication. */
export interface Newsletter extends DataModel {
  description?: string;
  editions?: KeyValuePair[];
  ministryName?: string;
  name?: string;
}

/** Single newsletter edition. */
export interface Edition extends DataModel {
  htmlBody?: string;
  name?: string;
}

/** Image attached to a newsletter edition. */
export interface EditionImage extends DataModel {
  fileName?: string;
  imageBytes?: string;
  imageType?: string;
}

/** Article belonging to a newsletter edition. */
export interface Article extends DataModel {
  editionName?: string;
  htmlBody?: string;
}

/** Facebook post mirrored by the news service. */
export interface FacebookPost extends DataModel {
  content?: string;
  facebookObjectId?: number;
  pictureUri?: string;
  postComments?: number;
  postLikes?: number;
  postShares?: number;
  poster?: string;
  posterLikes?: number;
  posterLogo?: string;
  posterSubtitle?: string;
  type?: string;
}

/** Home page slide / carousel entry. */
export interface Slide extends DataModel {
  actionLabel?: string;
  actionUri?: string;
  facebookPostUri?: string;
  headline?: string;
  image?: string;
  imageType?: string;
  justify?: string;
  slideId?: string;
  summary?: string;
}

/** Sector record (same shape as a category). */
export type Sector = Category;
/** Service record (same shape as a category). */
export type Service = Category;
/** Tag record (same shape as a category). */
export type Tag = Category;
/** Theme record (same shape as a category). */
export type Theme = Category;

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://news.api.gov.bc.ca";
const DEFAULT_API_VERSION = "1.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function isList(value: QueryValue | readonly (string | number)[]): value is readonly (string | number)[] {
  return Array.isArray(value);
}

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("CRLF header injection blocked");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value.trim().length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function parseBody(text: string): { parsed: boolean; value: unknown } {
  if (text.length === 0) {
    return { parsed: true, value: undefined };
  }
  try {
    return { parsed: true, value: JSON.parse(text) };
  } catch {
    return { parsed: false, value: text };
  }
}

function versionQuery(apiVersion?: string): QueryBag {
  return { "api-version": apiVersion ?? DEFAULT_API_VERSION };
}

/**
 * Typed client for the BC Gov News API.
 *
 * @example
 * const client = new OrchidClient();
 * const home = await client.homeGet();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryBag = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (isList(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api/FacebookPosts/ByUri` — Facebook post for a Uri. */
  facebookPostsGetByUri(uri?: string, apiVersion?: string, options: RequestOptions = {}): Promise<FacebookPost> {
    return this.get<FacebookPost>("/api/FacebookPosts/ByUri", {}, { uri, ...versionQuery(apiVersion) }, options);
  }

  /** `GET /api/Home` — top level content for the home page. */
  homeGet(apiVersion?: string, options: RequestOptions = {}): Promise<Home> {
    return this.get<Home>("/api/Home", {}, versionQuery(apiVersion), options);
  }

  /** `GET /api/Ministries` — all ministries. */
  ministriesGetAll(apiVersion?: string, options: RequestOptions = {}): Promise<Ministry[]> {
    return this.get<Ministry[]>("/api/Ministries", {}, versionQuery(apiVersion), options);
  }

  /** `GET /api/Ministries/{key}` — ministry for a ministry key. */
  ministriesGetOne(key: string, apiVersion?: string, options: RequestOptions = {}): Promise<Ministry> {
    return this.get<Ministry>("/api/Ministries/{key}", { key }, versionQuery(apiVersion), options);
  }

  /** `GET /api/Ministries/{key}/Minister` — minister of a ministry key. */
  ministriesGetMinister(key: string, apiVersion?: string, options: RequestOptions = {}): Promise<Minister> {
    return this.get<Minister>("/api/Ministries/{key}/Minister", { key }, versionQuery(apiVersion), options);
  }

  /** `GET /api/Newsletters` — all newsletters. */
  newslettersGetAll(apiVersion?: string, options: RequestOptions = {}): Promise<Newsletter[]> {
    return this.get<Newsletter[]>("/api/Newsletters", {}, versionQuery(apiVersion), options);
  }

  /** `GET /api/Newsletters/Images/{guid}` — edition image by guid. */
  newslettersGetImage(guid: string, apiVersion?: string, options: RequestOptions = {}): Promise<EditionImage> {
    return this.get<EditionImage>("/api/Newsletters/Images/{guid}", { guid }, versionQuery(apiVersion), options);
  }

  /** `GET /api/Newsletters/{newsletterKey}` — one newsletter. */
  newslettersGetOne(
    newsletterKey: string,
    apiVersion?: string,
    options: RequestOptions = {}
  ): Promise<Newsletter> {
    return this.get<Newsletter>(
      "/api/Newsletters/{newsletterKey}",
      { newsletterKey },
      versionQuery(apiVersion),
      options
    );
  }

  /** `GET /api/Newsletters/{newsletterKey}/Editions/{editionKey}` — one edition. */
  newslettersGetEdition(
    newsletterKey: string,
    editionKey: string,
    apiVersion?: string,
    options: RequestOptions = {}
  ): Promise<Edition> {
    return this.get<Edition>(
      "/api/Newsletters/{newsletterKey}/Editions/{editionKey}",
      { newsletterKey, editionKey },
      versionQuery(apiVersion),
      options
    );
  }

  /** `GET /api/Newsletters/{newsletterKey}/Editions/{editionKey}/Articles/{articleKey}`. */
  newslettersGetArticle(
    newsletterKey: string,
    editionKey: string,
    articleKey: string,
    apiVersion?: string,
    options: RequestOptions = {}
  ): Promise<Article> {
    return this.get<Article>(
      "/api/Newsletters/{newsletterKey}/Editions/{editionKey}/Articles/{articleKey}",
      { newsletterKey, editionKey, articleKey },
      versionQuery(apiVersion),
      options
    );
  }

  /** `GET /api/Posts` — posts associated with the given keys. */
  postsGet(params: PostsParams = {}, options: RequestOptions = {}): Promise<Post[]> {
    return this.get<Post[]>(
      "/api/Posts",
      {},
      { postKeys: params.postKeys, ...versionQuery(params.apiVersion) },
      options
    );
  }

  /** `GET /api/Posts/Keys/{indexKind}/{indexKey}` — all keys for an index. */
  postsGetAllKeys(
    indexKind: string,
    indexKey: string,
    params: PostListParams = {},
    options: RequestOptions = {}
  ): Promise<KeyValuePair[]> {
    return this.get<KeyValuePair[]>(
      "/api/Posts/Keys/{indexKind}/{indexKey}",
      { indexKind, indexKey },
      { postKind: params.postKind, count: params.count, skip: params.skip, ...versionQuery(params.apiVersion) },
      options
    );
  }

  /** `GET /api/Posts/Keys/{reference}` — post key for a reference. */
  postsGetKeyFromReference(
    reference: string,
    apiVersion?: string,
    options: RequestOptions = {}
  ): Promise<KeyValuePair> {
    return this.get<KeyValuePair>("/api/Posts/Keys/{reference}", { reference }, versionQuery(apiVersion), options);
  }

  /** `GET /api/Posts/Latest/{indexKind}/{indexKey}` — latest posts for an index. */
  postsGetLatest(
    indexKind: string,
    indexKey: string,
    params: PostListParams = {},
    options: RequestOptions = {}
  ): Promise<Post[]> {
    return this.get<Post[]>(
      "/api/Posts/Latest/{indexKind}/{indexKey}",
      { indexKind, indexKey },
      { postKind: params.postKind, count: params.count, skip: params.skip, ...versionQuery(params.apiVersion) },
      options
    );
  }

  /** `GET /api/Posts/LatestMediaUri/{mediaType}` — latest social media post uri. */
  postsGetLatestMediaUri(mediaType: string, apiVersion?: string, options: RequestOptions = {}): Promise<string> {
    return this.get<string>("/api/Posts/LatestMediaUri/{mediaType}", { mediaType }, versionQuery(apiVersion), options);
  }

  /** `GET /api/Posts/{key}` — post for a key. */
  postsGetOne(key: string, apiVersion?: string, options: RequestOptions = {}): Promise<Post> {
    return this.get<Post>("/api/Posts/{key}", { key }, versionQuery(apiVersion), options);
  }

  /** `GET /api/ResourceLinks` — all resource links. */
  resourceLinksGetAll(apiVersion?: string, options: RequestOptions = {}): Promise<ResourceLink[]> {
    return this.get<ResourceLink[]>("/api/ResourceLinks", {}, versionQuery(apiVersion), options);
  }

  /** `GET /api/Sectors` — all sectors. */
  sectorsGetAll(apiVersion?: string, options: RequestOptions = {}): Promise<Sector[]> {
    return this.get<Sector[]>("/api/Sectors", {}, versionQuery(apiVersion), options);
  }

  /** `GET /api/Sectors/{key}` — sector for a key. */
  sectorsGetOne(key: string, apiVersion?: string, options: RequestOptions = {}): Promise<Sector> {
    return this.get<Sector>("/api/Sectors/{key}", { key }, versionQuery(apiVersion), options);
  }

  /** `GET /api/Services` — all services. */
  servicesGetAll(apiVersion?: string, options: RequestOptions = {}): Promise<Service[]> {
    return this.get<Service[]>("/api/Services", {}, versionQuery(apiVersion), options);
  }

  /** `GET /api/Services/{key}` — service for a key. */
  servicesGetOne(key: string, apiVersion?: string, options: RequestOptions = {}): Promise<Service> {
    return this.get<Service>("/api/Services/{key}", { key }, versionQuery(apiVersion), options);
  }

  /** `GET /api/Slides` — all slides. */
  slidesGetAll(apiVersion?: string, options: RequestOptions = {}): Promise<Slide[]> {
    return this.get<Slide[]>("/api/Slides", {}, versionQuery(apiVersion), options);
  }

  /** `GET /api/Slides/{id}` — slide for an id. */
  slidesGetOne(id: string, apiVersion?: string, options: RequestOptions = {}): Promise<Slide> {
    return this.get<Slide>("/api/Slides/{id}", { id }, versionQuery(apiVersion), options);
  }

  /** `GET /api/Tags` — all tags. */
  tagsGetAll(apiVersion?: string, options: RequestOptions = {}): Promise<Tag[]> {
    return this.get<Tag[]>("/api/Tags", {}, versionQuery(apiVersion), options);
  }

  /** `GET /api/Tags/{key}` — tag for a key. */
  tagsGetOne(key: string, apiVersion?: string, options: RequestOptions = {}): Promise<Tag> {
    return this.get<Tag>("/api/Tags/{key}", { key }, versionQuery(apiVersion), options);
  }

  /** `GET /api/Themes` — all themes. */
  themesGetAll(apiVersion?: string, options: RequestOptions = {}): Promise<Theme[]> {
    return this.get<Theme[]>("/api/Themes", {}, versionQuery(apiVersion), options);
  }

  /** `GET /api/Themes/{key}` — theme for a key. */
  themesGetOne(key: string, apiVersion?: string, options: RequestOptions = {}): Promise<Theme> {
    return this.get<Theme>("/api/Themes/{key}", { key }, versionQuery(apiVersion), options);
  }

  private async get<T>(
    template: string,
    pathParams: Record<string, string>,
    query: QueryBag,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(template, pathParams), query);
    let failure: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const onAbort = (): void => controller.abort();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      options.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        const response = await this.fetchFn(url.toString(), {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const { parsed, value } = parseBody(await response.text());
        if (response.ok) {
          const contentType = response.headers.get("Content-Type") ?? "";
          if (!parsed && contentType.includes("json")) {
            throw new ApiError("Malformed JSON response", response.status, value);
          }
          return value as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await delay(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${template}`, response.status, value);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        failure = error;
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }

    throw failure instanceof Error ? failure : new Error(`Request failed: GET ${template}`);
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
