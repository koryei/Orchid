/**
 * Zero-dependency TypeScript SDK for the ART19 Content API.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so it
 * runs unchanged in browsers, Bun, Deno and Node 18+.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined | null;

export type QueryParams = { readonly [key: string]: QueryValue };

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly token?: string;
  readonly credential?: string;
  readonly headers?: { readonly [key: string]: string };
  readonly fetch?: FetchLike;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface ResourceIdentifier {
  readonly id?: string;
  readonly type?: string;
}

export interface Links {
  readonly first?: string;
  readonly last?: string;
  readonly next?: string;
  readonly prev?: string;
  readonly self?: string;
}

export interface ResourceLink {
  readonly self?: string;
}

export interface JsonApiError {
  readonly code?: string;
  readonly detail?: string;
  readonly status?: string;
  readonly title?: string;
  readonly source?: { readonly parameter?: string; readonly pointer?: string };
}

export interface JsonApiResource {
  readonly id?: string;
  readonly type?: string;
  readonly attributes?: unknown;
  readonly relationships?: unknown;
}

export interface JsonApiDocument<TData> {
  readonly data: TData;
  readonly links?: Links;
  readonly included?: readonly JsonApiResource[];
  readonly errors?: readonly JsonApiError[];
}

export type ClassificationType = "AlternateFeedType" | "Genre" | "Industry" | "Language" | "MediaRating";

export type ClassifiedType = "Series" | "Season" | "Episode";

export type AdDealStatus = "active" | "inactive" | "pending_active" | "pending_inactive";

export interface ClassificationAttributes {
  readonly created_at?: string;
  readonly display_name?: string;
  readonly metadata?: { readonly [key: string]: Json };
  readonly parent_id?: string;
  readonly tree_path?: readonly string[];
  readonly type?: ClassificationType;
  readonly updated_at?: string;
  readonly value?: string;
  readonly value_path?: string;
}

export interface Classification extends JsonApiResource {
  readonly attributes?: ClassificationAttributes;
}

export interface ClassificationInclusionAttributes {
  readonly classification_id?: string;
  readonly classification_type?: ClassificationType;
  readonly classified_id?: string;
  readonly classified_type?: ClassifiedType;
  readonly created_at?: string;
  readonly position?: number;
  readonly primary?: boolean;
  readonly updated_at?: string;
}

export interface ClassificationInclusion extends JsonApiResource {
  readonly attributes?: ClassificationInclusionAttributes;
}

export interface CreditAttributes {
  readonly created_at?: string;
  readonly position?: number;
  readonly type?: string;
  readonly updated_at?: string;
}

export interface Credit extends JsonApiResource {
  readonly attributes?: CreditAttributes;
}

export interface EpisodeAttributes {
  readonly allow_user_comments?: boolean;
  readonly cascaded_cover_image_id?: string;
  readonly cover_image_id?: string;
  readonly created_at?: string;
  readonly description?: string;
  readonly description_is_html?: boolean;
  readonly description_plain?: string;
  readonly file_name?: string;
  readonly itunes_type?: "full" | "bonus" | "trailer";
  readonly listen_count?: number;
  readonly premium_status?: "active" | "inactive" | "force-active" | "force-inactive";
  readonly published?: boolean;
  readonly release_end_at?: string;
  readonly release_immediately?: boolean;
  readonly released_at?: string;
  readonly rss_guid?: string;
  readonly season_id?: string;
  readonly series_id?: string;
  readonly sort_title?: string;
  readonly status?: "active" | "inactive";
  readonly title?: string;
  readonly updated_at?: string;
}

export interface Episode extends JsonApiResource {
  readonly attributes?: EpisodeAttributes;
}

export interface ImageAttributes {
  readonly bucket_id?: string;
  readonly bucket_type?: "AdRepAccount" | "Agency" | "Network" | "Series" | "User";
  readonly created_at?: string;
  readonly crop_data?: {
    readonly height?: number;
    readonly left?: number;
    readonly top?: number;
    readonly width?: number;
  };
  readonly status?: "invalid" | "processing" | "uploaded" | "valid";
  readonly updated_at?: string;
}

export interface Image extends JsonApiResource {
  readonly attributes?: ImageAttributes;
}

export interface MediaAssetAttributes {
  readonly attachment_id?: string;
  readonly attachment_type?: "Image" | "Segment" | "SegmentList";
  readonly cdn_url?: string;
  readonly content_type?: string;
  readonly created_at?: string;
  readonly file_name?: string;
  readonly file_size?: number;
  readonly size_height?: number;
  readonly size_width?: number;
  readonly style?: string;
  readonly updated_at?: string;
}

export interface MediaAsset extends JsonApiResource {
  readonly attributes?: MediaAssetAttributes;
}

export interface NetworkAttributes {
  readonly copyright?: string;
  readonly created_at?: string;
  readonly description?: string;
  readonly description_is_html?: boolean;
  readonly description_plain?: string;
  readonly facebook_url?: string;
  readonly instagram_url?: string;
  readonly linkedin_url?: string;
  readonly name?: string;
  readonly public_email?: string;
  readonly public_page_enabled?: boolean;
  readonly slug?: string;
  readonly tumblr_url?: string;
  readonly twitter_url?: string;
  readonly updated_at?: string;
  readonly website_url?: string;
}

export interface Network extends JsonApiResource {
  readonly attributes?: NetworkAttributes;
}

export interface PersonAttributes {
  readonly avatar_id?: string;
  readonly biography?: string;
  readonly born?: string;
  readonly created_at?: string;
  readonly died?: string;
  readonly first_name?: string;
  readonly from_country?: string;
  readonly from_locality?: string;
  readonly from_region?: string;
  readonly last_name?: string;
  readonly public_email?: string;
  readonly updated_at?: string;
}

export interface Person extends JsonApiResource {
  readonly attributes?: PersonAttributes;
}

export interface SeasonAttributes {
  readonly cascaded_cover_image_id?: string;
  readonly cover_image_id?: string;
  readonly created_at?: string;
  readonly description?: string;
  readonly description_is_html?: boolean;
  readonly description_plain?: string;
  readonly first_released_episode_id?: string;
  readonly last_released_episode_id?: string;
  readonly season_number?: number;
  readonly sort_title?: string;
  readonly status?: "active" | "inactive";
  readonly title?: string;
  readonly updated_at?: string;
}

export interface Season extends JsonApiResource {
  readonly attributes?: SeasonAttributes;
}

export interface SeriesAttributes {
  readonly cover_image_id?: string;
  readonly created_at?: string;
  readonly description?: string;
  readonly description_is_html?: boolean;
  readonly description_plain?: string;
  readonly podcast_subscription_url?: string;
  readonly public_page_enabled?: boolean;
  readonly public_title?: string;
  readonly rss_author?: string;
  readonly rss_copyright?: string;
  readonly rss_email?: string;
  readonly rss_owner?: string;
  readonly slug?: string;
  readonly sort_title?: string;
  readonly status?: "active" | "inactive";
  readonly title?: string;
  readonly type?: "Series";
  readonly updated_at?: string;
  readonly website_url?: string;
}

export interface Series extends JsonApiResource {
  readonly attributes?: SeriesAttributes;
}

export interface CollectionQuery {
  readonly ids?: readonly string[];
  readonly pageNumber?: number;
  readonly pageSize?: number;
  readonly sort?: string | readonly string[];
}

export interface ClassificationInclusionQuery extends CollectionQuery {
  readonly classificationId?: string;
  readonly classificationType?: ClassificationType;
  readonly classifiedId?: string;
  readonly classifiedType?: ClassifiedType;
  readonly q?: string;
}

export interface ClassificationQuery extends CollectionQuery {
  readonly type?: ClassificationType;
  readonly q?: string;
  readonly isCountry?: boolean | string;
}

export interface CreditQuery extends CollectionQuery {
  readonly creditableId?: string;
  readonly creditableType?: ClassifiedType;
}

export interface EpisodeQuery extends CollectionQuery {
  readonly includedInInventoryCalendar?: string;
  readonly month?: string;
  readonly published?: boolean;
  readonly q?: string;
  readonly releasedAfter?: string;
  readonly releasedBefore?: string;
  readonly rss?: boolean;
  readonly seasonId?: string;
  readonly seriesId?: string;
  readonly year?: string;
}

export interface IdsQuery {
  readonly ids: readonly string[];
}

export interface NetworkQuery extends CollectionQuery {
  readonly q?: string;
  readonly adRepAccountId?: string;
  readonly adDealStatus?: AdDealStatus | readonly AdDealStatus[];
}

export interface PersonQuery extends CollectionQuery {
  readonly q?: string;
}

export interface SeasonQuery extends CollectionQuery {
  readonly seriesId?: string;
  readonly q?: string;
}

export interface SeriesQuery extends CollectionQuery {
  readonly adRepAccountId?: string;
  readonly networkId?: string;
  readonly q?: string;
}

export interface SiblingQuery {
  readonly rss?: boolean;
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

const DEFAULT_BASE_URL = "https://art19.com";
const JSON_API_MEDIA_TYPE = "application/vnd.api+json";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function isValueArray(value: QueryValue): value is readonly (string | number)[] {
  return Array.isArray(value);
}

function applyQuery(url: URL, query?: QueryParams): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (isValueArray(value)) {
      if (value.length === 0) continue;
      if (key.endsWith("[]")) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, value.map(String).join(","));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  applyQuery(url, query);
  return url;
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/classification_inclusions", operationId: "getClassificationInclusionCollection" },
  { method: "GET", path: "/classification_inclusions/{id}", operationId: "getClassificationInclusion" },
  { method: "GET", path: "/classifications", operationId: "getClassificationCollection" },
  { method: "GET", path: "/classifications/{id}", operationId: "getClassification" },
  { method: "GET", path: "/credits", operationId: "getCreditCollection" },
  { method: "GET", path: "/credits/{id}", operationId: "getCredit" },
  { method: "GET", path: "/episodes", operationId: "getEpisodeCollection" },
  { method: "GET", path: "/episodes/{id}", operationId: "getEpisode" },
  { method: "GET", path: "/episodes/{id}/next_sibling", operationId: "getEpisodeNextSibling" },
  { method: "GET", path: "/episodes/{id}/previous_sibling", operationId: "getEpisodePreviousSibling" },
  { method: "GET", path: "/images", operationId: "getImageCollection" },
  { method: "GET", path: "/images/{id}", operationId: "getImage" },
  { method: "GET", path: "/media_assets", operationId: "getMediaAssetCollection" },
  { method: "GET", path: "/media_assets/{id}", operationId: "getMediaAsset" },
  { method: "GET", path: "/networks", operationId: "getNetworkCollection" },
  { method: "GET", path: "/networks/{id}", operationId: "getNetwork" },
  { method: "GET", path: "/people", operationId: "getPersonCollection" },
  { method: "GET", path: "/people/{id}", operationId: "getPerson" },
  { method: "GET", path: "/seasons", operationId: "getSeasonCollection" },
  { method: "GET", path: "/seasons/{id}", operationId: "getSeason" },
  { method: "GET", path: "/series", operationId: "getSeriesCollection" },
  { method: "GET", path: "/series/{id}", operationId: "getSeries" },
];

export class Art19Client {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: JSON_API_MEDIA_TYPE };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.token !== undefined) {
      const credential = assertSafeHeader("credential", config.credential ?? "");
      headers.Authorization = `Token token="${assertSafeHeader("token", config.token)}", credential="${credential}"`;
    }
    this.defaultHeaders = headers;
  }

  private async send<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      let response: Response;
      try {
        response = await this.fetchImpl(url.toString(), { method, headers, signal: controller.signal });
      } catch (error) {
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
        continue;
      } finally {
        clearTimeout(timer);
      }
      const text = await response.text();
      if (response.ok) {
        return parseBody(text) as T;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
        const retryAfter = Number(response.headers.get("retry-after") ?? "0");
        const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
        await sleep(delay);
        attempt += 1;
        continue;
      }
      throw new ApiError(`ART19 request failed with status ${response.status}`, response.status, parseBody(text));
    }
  }

  getClassificationInclusions(query?: ClassificationInclusionQuery): Promise<JsonApiDocument<ClassificationInclusion[]>> {
    return this.send("GET", "/classification_inclusions", undefined, {
      query: {
        "ids[]": query?.ids,
        "page[number]": query?.pageNumber,
        "page[size]": query?.pageSize,
        classification_id: query?.classificationId,
        classification_type: query?.classificationType,
        classified_id: query?.classifiedId,
        classified_type: query?.classifiedType,
        q: query?.q,
        sort: query?.sort,
      },
    });
  }

  getClassificationInclusion(id: string): Promise<JsonApiDocument<ClassificationInclusion>> {
    return this.send("GET", "/classification_inclusions/{id}", { id });
  }

  getClassifications(query?: ClassificationQuery): Promise<JsonApiDocument<Classification[]>> {
    return this.send("GET", "/classifications", undefined, {
      query: {
        "ids[]": query?.ids,
        "page[number]": query?.pageNumber,
        "page[size]": query?.pageSize,
        type: query?.type,
        q: query?.q,
        is_country: query?.isCountry === undefined ? undefined : String(query.isCountry),
        sort: query?.sort,
      },
    });
  }

  getClassification(id: string): Promise<JsonApiDocument<Classification>> {
    return this.send("GET", "/classifications/{id}", { id });
  }

  getCredits(query?: CreditQuery): Promise<JsonApiDocument<Credit[]>> {
    return this.send("GET", "/credits", undefined, {
      query: {
        "ids[]": query?.ids,
        "page[number]": query?.pageNumber,
        "page[size]": query?.pageSize,
        creditable_id: query?.creditableId,
        creditable_type: query?.creditableType,
        sort: query?.sort,
      },
    });
  }

  getCredit(id: string): Promise<JsonApiDocument<Credit>> {
    return this.send("GET", "/credits/{id}", { id });
  }

  getEpisodes(query?: EpisodeQuery): Promise<JsonApiDocument<Episode[]>> {
    return this.send("GET", "/episodes", undefined, {
      query: {
        "ids[]": query?.ids,
        "page[number]": query?.pageNumber,
        "page[size]": query?.pageSize,
        included_in_inventory_calendar: query?.includedInInventoryCalendar,
        month: query?.month,
        published: query?.published,
        q: query?.q,
        released_after: query?.releasedAfter,
        released_before: query?.releasedBefore,
        rss: query?.rss,
        season_id: query?.seasonId,
        series_id: query?.seriesId,
        sort: query?.sort,
        year: query?.year,
      },
    });
  }

  getEpisode(id: string): Promise<JsonApiDocument<Episode>> {
    return this.send("GET", "/episodes/{id}", { id });
  }

  getEpisodeNextSibling(id: string, query?: SiblingQuery): Promise<JsonApiDocument<Episode>> {
    return this.send("GET", "/episodes/{id}/next_sibling", { id }, { query: { rss: query?.rss } });
  }

  getEpisodePreviousSibling(id: string, query?: SiblingQuery): Promise<JsonApiDocument<Episode>> {
    return this.send("GET", "/episodes/{id}/previous_sibling", { id }, { query: { rss: query?.rss } });
  }

  getImages(query: IdsQuery): Promise<JsonApiDocument<Image[]>> {
    return this.send("GET", "/images", undefined, { query: { "ids[]": query.ids } });
  }

  getImage(id: string): Promise<JsonApiDocument<Image>> {
    return this.send("GET", "/images/{id}", { id });
  }

  getMediaAssets(query: IdsQuery): Promise<JsonApiDocument<MediaAsset[]>> {
    return this.send("GET", "/media_assets", undefined, { query: { "ids[]": query.ids } });
  }

  getMediaAsset(id: string): Promise<JsonApiDocument<MediaAsset>> {
    return this.send("GET", "/media_assets/{id}", { id });
  }

  getNetworks(query?: NetworkQuery): Promise<JsonApiDocument<Network[]>> {
    return this.send("GET", "/networks", undefined, {
      query: {
        "ids[]": query?.ids,
        "page[number]": query?.pageNumber,
        "page[size]": query?.pageSize,
        q: query?.q,
        ad_rep_account_id: query?.adRepAccountId,
        ad_deal_status: query?.adDealStatus,
        sort: query?.sort,
      },
    });
  }

  getNetwork(id: string): Promise<JsonApiDocument<Network>> {
    return this.send("GET", "/networks/{id}", { id });
  }

  getPeople(query?: PersonQuery): Promise<JsonApiDocument<Person[]>> {
    return this.send("GET", "/people", undefined, {
      query: {
        "ids[]": query?.ids,
        "page[number]": query?.pageNumber,
        "page[size]": query?.pageSize,
        q: query?.q,
        sort: query?.sort,
      },
    });
  }

  getPerson(id: string): Promise<JsonApiDocument<Person>> {
    return this.send("GET", "/people/{id}", { id });
  }

  getSeasons(query?: SeasonQuery): Promise<JsonApiDocument<Season[]>> {
    return this.send("GET", "/seasons", undefined, {
      query: {
        "ids[]": query?.ids,
        "page[number]": query?.pageNumber,
        "page[size]": query?.pageSize,
        series_id: query?.seriesId,
        q: query?.q,
        sort: query?.sort,
      },
    });
  }

  getSeason(id: string): Promise<JsonApiDocument<Season>> {
    return this.send("GET", "/seasons/{id}", { id });
  }

  getSeries(query?: SeriesQuery): Promise<JsonApiDocument<Series[]>> {
    return this.send("GET", "/series", undefined, {
      query: {
        "ids[]": query?.ids,
        "page[number]": query?.pageNumber,
        "page[size]": query?.pageSize,
        ad_rep_account_id: query?.adRepAccountId,
        network_id: query?.networkId,
        q: query?.q,
        sort: query?.sort,
      },
    });
  }

  getSeriesById(id: string): Promise<JsonApiDocument<Series>> {
    return this.send("GET", "/series/{id}", { id });
  }
}

export function createClient(config: ClientConfig = {}): Art19Client {
  return new Art19Client(config);
}
