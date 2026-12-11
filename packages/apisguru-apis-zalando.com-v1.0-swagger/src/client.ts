/**
 * Zero-dependency TypeScript SDK for the Zalando Shop API
 * (`apisguru-apis-zalando.com-v1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every `(method, path)` pair of the OpenAPI document is listed in
 * {@link SDK_ENDPOINTS} and implemented as a typed client method.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS: readonly (readonly [string, string])[] = [
  ["/article-reviews", "getArticleReviews"],
  ["/article-reviews-summaries", "getArticleReviewsSummaries"],
  ["/article-reviews-summaries/{articleModelId}", "getArticleReviewsSummaryByModelId"],
  ["/article-reviews/{reviewId}", "getArticleReview"],
  ["/articles", "searchArticles"],
  ["/articles/{articleId}", "getArticle"],
  ["/articles/{articleId}/media", "getArticleMedia"],
  ["/articles/{articleId}/reviews", "getArticleReviewsByArticle"],
  ["/articles/{articleId}/reviews-summary", "getArticleReviewsSummary"],
  ["/articles/{articleId}/units", "getArticleUnits"],
  ["/articles/{articleId}/units/{unitId}", "getArticleUnit"],
  ["/brands", "searchBrands"],
  ["/brands/{key}", "getBrand"],
  ["/categories", "searchCategories"],
  ["/categories/{key}", "getCategory"],
  ["/domains", "getDomains"],
  ["/facets", "getFacets"],
  ["/filters", "getFilters"],
  ["/filters/{filterName}", "getFilter"],
  ["/recommendations/{articleIds}", "getRecommendations"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([path, operationId]) => ({
  method: "GET",
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A single scalar query-string value. */
export type QueryValue = string | number | boolean | null | undefined;

/** A query-string value: scalar or a repeated (`explode: true`) array. */
export type QueryInput = QueryValue | readonly (string | number | boolean)[];

/** A path parameter: scalar or a `style: simple` array joined with commas. */
export type PathValue = string | number | readonly string[];

/** Shop locale accepted by the `Accept-Language` header. */
export type AcceptLanguage =
  | "da-DK"
  | "de-AT"
  | "de-CH"
  | "de-DE"
  | "en-GB"
  | "es-ES"
  | "fi-FI"
  | "fr-BE"
  | "fr-CH"
  | "fr-FR"
  | "it-IT"
  | "nl-BE"
  | "nl-NL"
  | "no-NO"
  | "pl-PL"
  | "sv-SE";

/** Age group of an article. */
export type ArticleAgeGroup = "BABY" | "CHILD" | "TEEN" | "ADULT";

/** Gender an article is made for. */
export type ArticleGender = "MALE" | "FEMALE";

/** Collection season of an article. */
export type ArticleSeason = "SUMMER" | "WINTER" | "ALL";

/** Target group of a category. */
export type CategoryTargetGroup = "ALL" | "WOMEN" | "MEN" | "KIDS";

/** Type of a filter exposed by the shop. */
export type FilterType = "SKU" | "KEY" | "ENUM" | "STRING" | "RANGE";

/** Activation window filter. */
export type ActivationDate = "thisWeek" | "lastWeek" | "lastMonth";

/** Age group search filter. */
export type AgeGroupFilter = "babies" | "kids" | "teen" | "adult";

/** Assortment area search filter. */
export type AssortmentArea = "standard" | "maternity" | "plusSize" | "petite";

/** Colour search filter. */
export type Color =
  | "black"
  | "brown"
  | "beige"
  | "gray"
  | "white"
  | "blue"
  | "petrol"
  | "turquoise"
  | "green"
  | "olive"
  | "yellow"
  | "orange"
  | "red"
  | "pink"
  | "purple"
  | "gold"
  | "silver"
  | "multicolored";

/** Denier search filter. */
export type Den =
  | "den12"
  | "den15"
  | "den20"
  | "den40"
  | "den50"
  | "den60"
  | "den80"
  | "den100"
  | "den120"
  | "den200";

/** Filling material search filter. */
export type Filling =
  | "angora"
  | "baumwolle"
  | "daunen"
  | "fell"
  | "fleece"
  | "frottee"
  | "kaschmir"
  | "lammfell"
  | "leder"
  | "lederimitat"
  | "merinowolle"
  | "microfaser"
  | "mohair"
  | "satin"
  | "schurwolle"
  | "seide"
  | "sonstige"
  | "textil"
  | "warm"
  | "wolle";

/** Gender search filter. */
export type GenderFilter = "male" | "female";

/** Heel form search filter. */
export type HeelForm =
  | "block"
  | "flat"
  | "wedge"
  | "penny"
  | "funnel"
  | "plateau"
  | "plateauBoots"
  | "wedgeHidden"
  | "plateauHidden"
  | "plateauHeels";

/** Size-bucket search filter. */
export type SizeBucket = "xs" | "s" | "m";

/** Occasion search filter. */
export type Occasion = "business" | "octoberFest" | "loungeWear" | "evening" | "party" | "leisure";

/** Pattern search filter. */
export type Pattern =
  | "animalPrint"
  | "checkered"
  | "colored"
  | "floral"
  | "polkaDot"
  | "striped"
  | "paisley"
  | "plain"
  | "print"
  | "burnout"
  | "herringBone"
  | "camouflage"
  | "flecked"
  | "pinstripe"
  | "gradient"
  | "photoPrint";

/** Season search filter. */
export type SeasonFilter = "winter" | "summer";

/** Shaft height search filter. */
export type ShaftHeight = "xs" | "s" | "m" | "l";

/** Shaft width search filter. */
export type ShaftWidth = "s" | "m" | "l";

/** Shoe fastener search filter. */
export type ShoeFastener = "buckle" | "belt" | "lacing" | "open" | "zipper" | "velcro";

/** Shoe toe cap search filter. */
export type ShoeToecap = "round" | "pointed" | "open" | "square";

/** Shop area search filter. */
export type ShopArea = "shop" | "sale";

/** Trouser rise search filter. */
export type TrouserRise = "high" | "medium" | "low";

/** Volume search filter. */
export type Volume = "smallest" | "small" | "medium" | "large" | "largest";

/** Article sort order. */
export type ArticleSort = "popularity" | "activationdate" | "pricedesc" | "priceasc" | "sale";

/** Article review sort order. */
export type ArticleReviewSort = "newest" | "best" | "worst" | "most_helpful";

/** Sport activity search filter. */
export type Sports =
  | "outdoor"
  | "skiSnow"
  | "running"
  | "training"
  | "football"
  | "handball"
  | "basketball"
  | "volleyball"
  | "golf"
  | "tennis"
  | "beach"
  | "skate"
  | "riding"
  | "cycling"
  | "sailing"
  | "badminton"
  | "dancing"
  | "snowboard"
  | "swimming";

/** Garment technology search filter. */
export type Technology =
  | "clima365"
  | "climacool"
  | "climalite"
  | "climaproof"
  | "climawarm"
  | "driFit"
  | "flywire"
  | "formotion"
  | "omniHeat"
  | "polartec"
  | "primaloft"
  | "staywarm"
  | "techfit"
  | "thinsulate"
  | "venturi"
  | "h2no"
  | "dermizax"
  | "performanceShell"
  | "softShell"
  | "windstopper"
  | "proShell"
  | "hydratic"
  | "pacliteShell"
  | "activeShell"
  | "goreTex"
  | "hyvent"
  | "texapore"
  | "precip";

/** Shirt collar search filter. */
export type ShirtCollar =
  | "lapelCollar"
  | "mandarinCollar"
  | "hood"
  | "poloNeck"
  | "poloShirt"
  | "cowlNeck"
  | "roundNeck"
  | "scarfCollar"
  | "boatNeck"
  | "vNeck"
  | "buttonDown"
  | "turnDownCollar"
  | "highCollar"
  | "linedCollar"
  | "shirtCollar"
  | "cutawayCollar"
  | "doubleCollar"
  | "peterPanCollar"
  | "kentCollar"
  | "cupShapedCollar"
  | "contrastCollar"
  | "maoCollar"
  | "wingCollar"
  | "tabCollar"
  | "volantCollar"
  | "shawlCollar"
  | "envelope"
  | "lowVNeck"
  | "cacheCeour"
  | "lowRoundNeck"
  | "backless"
  | "henley"
  | "squareNeck"
  | "offTheShoulder";

/** Upper material search filter. */
export type UpperMaterial =
  | "batiste"
  | "caoutchouc"
  | "cashmere"
  | "damask"
  | "down"
  | "feathers"
  | "felt"
  | "flanelette"
  | "flannel"
  | "fleece"
  | "imitationLeather"
  | "jacquard"
  | "jersey"
  | "leather"
  | "linen"
  | "linon"
  | "mesh"
  | "microfiber"
  | "mohair"
  | "other"
  | "percale"
  | "polyester"
  | "renforce"
  | "satin"
  | "seersucker"
  | "silk"
  | "synthetic"
  | "textile"
  | "towelling"
  | "varnish"
  | "velours"
  | "viscose"
  | "wool"
  | "cord"
  | "denim"
  | "rib"
  | "braided"
  | "crocheted"
  | "hardshell"
  | "softshell"
  | "lace"
  | "sweat";

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Selects the shop (currency, language, availability). Sent as `Accept-Language`. */
  acceptLanguage?: AcceptLanguage;
  /** Comma separated list of fields to return; sub-objects use dots (`brand.key`). */
  fields?: string | readonly string[];
}

/** Paging parameters. */
export interface PagingParams {
  /** Requested page number. */
  page?: number | string;
  /** Requested page size. */
  pageSize?: number | string;
}

/** Review aggregation parameters. */
export interface ReviewParams extends CommonParams, PagingParams {
  /** Minimum star rating of the returned reviews. */
  minStarRating?: number | string;
  /** Maximum star rating of the returned reviews. */
  maxStarRating?: number | string;
  /** Sort order of the reviews. */
  sort?: ArticleReviewSort;
}

/** Catalog filters supported by `/articles` and `/facets`. */
export interface CatalogFilterParams extends CommonParams {
  ageGroup?: readonly AgeGroupFilter[];
  articleId?: readonly string[];
  activationDate?: readonly ActivationDate[];
  articleModelId?: readonly string[];
  assortmentArea?: readonly AssortmentArea[];
  brand?: readonly string[];
  brandfamily?: readonly string[];
  category?: readonly string[];
  color?: readonly Color[];
  den?: readonly Den[];
  filling?: readonly string[];
  gender?: readonly GenderFilter[];
  heelForm?: readonly string[];
  heelHeight?: readonly SizeBucket[];
  length?: string;
  occasion?: readonly Occasion[];
  pattern?: readonly string[];
  price?: string;
  sale?: readonly string[];
  season?: readonly SeasonFilter[];
  shaftHeight?: readonly ShaftHeight[];
  shaftWidth?: readonly ShaftWidth[];
  shirtCollar?: readonly string[];
  shoeFastener?: readonly ShoeFastener[];
  shoeToecap?: readonly ShoeToecap[];
  shopArea?: readonly ShopArea[];
  size?: string;
  sports?: readonly string[];
  technology?: readonly string[];
  trouserRise?: readonly TrouserRise[];
  upperMaterial?: readonly string[];
  volume?: readonly Volume[];
}

/** Parameters of `GET /articles`. */
export interface ArticleSearchParams extends CatalogFilterParams, PagingParams {
  articleUnitId?: readonly string[];
  fullText?: string;
  sort?: ArticleSort;
}

/** Parameters of `GET /article-reviews`. */
export interface ArticleReviewsParams extends ReviewParams {
  articleId?: readonly string[];
  articleModelId?: readonly string[];
}

/** Parameters of `GET /article-reviews-summaries`. */
export interface ArticleReviewsSummariesParams extends CommonParams, PagingParams {
  /** Article model ids whose review summaries are returned (required). */
  articleModelId: readonly string[];
}

/** Parameters of `GET /brands`. */
export interface BrandSearchParams extends CommonParams, PagingParams {
  key?: readonly string[];
  name?: readonly string[];
  brandFamilyName?: readonly string[];
  brandFamilyKey?: readonly string[];
}

/** Parameters of `GET /categories`. */
export interface CategorySearchParams extends CommonParams, PagingParams {
  name?: readonly string[];
  type?: string;
  outlet?: string;
  hidden?: string;
  targetGroup?: string;
  key?: readonly string[];
  parentKey?: readonly string[];
  childKey?: readonly string[];
  suggestedFilter?: readonly string[];
}

/** Parameters of `GET /recommendations/{articleIds}`. */
export interface RecommendationParams extends CommonParams {
  /** Maximum number of recommendations to return. */
  maxResults?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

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
}

/** A generic JSON object as returned by the shop API. */
export type JsonObject = Record<string, unknown>;

/** Paged response envelope (`Page` schema). */
export interface PageEnvelope<T = JsonObject> {
  readonly content: readonly T[];
  readonly page?: number;
  readonly size?: number;
  readonly totalElements?: number;
  readonly totalPages?: number;
}

/** Price of an article unit. */
export interface ArticlePrice {
  readonly currency: string;
  readonly value: number;
  readonly formatted: string;
}

/** One image of an article. */
export interface ArticleImage {
  readonly orderNumber: number;
  readonly type: string;
  readonly thumbnailHdUrl: string;
  readonly smallUrl: string;
  readonly smallHdUrl: string;
  readonly mediumUrl: string;
  readonly mediumHdUrl: string;
  readonly largeUrl: string;
  readonly largeHdUrl: string;
}

/** Media block of an article. */
export interface ArticleMedia {
  readonly images: readonly ArticleImage[];
}

/** Purchasable unit (size) of an article. */
export interface ArticleUnit {
  readonly id: string;
  readonly size: string;
  readonly price: ArticlePrice;
  readonly originalPrice: ArticlePrice;
  readonly available: boolean;
  readonly stock: number;
  readonly partnerId?: string;
}

/** An article attribute such as fabric or fit. */
export interface ArticleAttribute {
  readonly name: string;
  readonly values: readonly string[];
}

/** Brand family of a brand. */
export interface BrandFamily {
  readonly key: string;
  readonly name: string;
  readonly shopUrl: string;
}

/** A shop brand. */
export interface Brand {
  readonly key: string;
  readonly name: string;
  readonly shopUrl: string;
  readonly logoUrl?: string;
  readonly logoLargeUrl?: string;
  readonly brandFamily?: BrandFamily;
}

/** A single article. */
export interface Article {
  readonly id: string;
  readonly modelId: string;
  readonly name: string;
  readonly shopUrl: string;
  readonly color: string;
  readonly available: boolean;
  readonly season: ArticleSeason;
  readonly seasonYear: string;
  readonly activationDate: string;
  readonly additionalInfos: readonly string[];
  readonly genders: readonly ArticleGender[];
  readonly ageGroups: readonly ArticleAgeGroup[];
  readonly brand: Brand;
  readonly categoryKeys: readonly string[];
  readonly attributes: readonly ArticleAttribute[];
  readonly units: readonly ArticleUnit[];
  readonly media: ArticleMedia;
  readonly tags?: readonly string[];
}

/** Paged list of articles. */
export type ArticlesPage = PageEnvelope<Article>;

/** Size ratings attached to a review. */
export interface ArticleSizeRatings {
  readonly OVERALL?: number;
  readonly SHOE_WIDTH?: number;
  readonly CHEST?: number;
  readonly CHEST_GIRTH?: number;
  readonly COLLAR_SIZE?: number;
  readonly CUP_SIZE?: number;
  readonly HIPS_OR_REAR?: number;
  readonly LEG_FIT?: number;
  readonly LENGTH?: number;
  readonly SHOULDERS?: number;
  readonly SLEEVES?: number;
  readonly BOOTLEG_WIDTH?: number;
}

/** A customer review of an article. */
export interface ArticleReview {
  readonly reviewId: string;
  readonly articleId: string;
  readonly articleModelId: string;
  readonly language: string;
  readonly title: string;
  readonly description: string;
  readonly created: string;
  readonly rating: number;
  readonly helpfulCount: number;
  readonly unhelpfulCount: number;
  readonly recommend?: boolean;
  readonly customerCity?: string;
  readonly customerCountry?: string;
  readonly customerNickname?: string;
  readonly articleSizeRatings?: ArticleSizeRatings;
}

/** Paged list of article reviews. */
export type ArticleReviewsPage = PageEnvelope<ArticleReview>;

/** Aggregated review statistics of one article model. */
export interface ArticleReviewsSummary {
  readonly articleModelId: string;
  readonly averageStarRating: number;
  readonly numberOfUserReviews: number;
  readonly numberOfUserRecommendations: number;
  readonly numberOfUserPositiveRecommendations: number;
  readonly starRatingDistribution: Readonly<Record<"1" | "2" | "3" | "4" | "5", number>>;
  readonly articleSizeRatings?: ArticleSizeRatings;
}

/** Paged list of review summaries. */
export type ArticleReviewsSummariesPage = PageEnvelope<ArticleReviewsSummary>;

/** A shop category node. */
export interface Category {
  readonly key: string;
  readonly name: string;
  readonly childKeys: readonly string[];
  readonly targetGroup: CategoryTargetGroup;
  readonly suggestedFilters: readonly string[];
  readonly cid?: number;
  readonly hidden?: boolean;
  readonly outlet?: boolean;
  readonly parentKey?: string;
  readonly type?: string;
}

/** Paged list of categories. */
export type CategoriesPage = PageEnvelope<Category>;

/** Paged list of brands. */
export type BrandsPage = PageEnvelope<Brand>;

/** A shop domain (country/language/currency combination). */
export interface Domain {
  readonly languageCode: string;
  readonly countryCode: string;
  readonly currencyCode: string;
  readonly taxRate: number;
  readonly rootCategoryKey: string;
  readonly shopUrl: string;
}

/** One calculated facet value. */
export interface FacetValue {
  readonly key: string;
  readonly displayName: string;
  readonly count: number;
}

/** Facet counts for one filter. */
export interface Facet {
  readonly filter: string;
  readonly facets: readonly FacetValue[];
}

/** One value of an enum filter. */
export interface FilterValue {
  readonly key: string;
  readonly displayName: string;
}

/** A searchable filter offered by the shop. */
export interface Filter {
  readonly name: string;
  readonly multiValue: boolean;
  readonly type: FilterType;
  readonly values: readonly FilterValue[];
}

/** A recommended article stub. */
export interface Recommendation {
  readonly id: string;
  readonly modelId: string;
  readonly name: string;
  readonly shopUrl: string;
  readonly media: ArticleMedia;
}

/** Detail of a single validation error. */
export interface ErrorDetail {
  readonly key?: string;
  readonly name?: string;
  readonly value?: string;
  readonly invalidName?: boolean;
  readonly invalidValues?: readonly string[];
}

/** Error envelope returned by the API. */
export interface ErrorMessage {
  readonly status: number;
  readonly message: string;
  readonly errors?: readonly ErrorDetail[];
}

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

type QueryBag = Record<string, QueryInput>;

const BASE_URL = "https://api.zalando.com";
const ACCEPT_LANGUAGE: AcceptLanguage = "en-GB";
const RETRYABLE = [429, 502, 503, 504];
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode one path parameter (`style: simple` arrays joined with commas). */
function encodePathSegment(value: PathValue): string {
  if (Array.isArray(value)) {
    return value.map((item) => encodeURIComponent(String(item))).join(",");
  }
  return String(value)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

/** Build a path from literal segments and encoded parameters. */
function route(...parts: PathValue[]): string {
  return parts.map(encodePathSegment).join("/");
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Keep the named parameters that are actually set. */
function pick(source: object, spec: string): QueryBag {
  const values = source as Record<string, QueryInput>;
  const bag: QueryBag = {};
  for (const key of spec.split(" ")) {
    if (values[key] !== undefined) {
      bag[key] = values[key];
    }
  }
  return bag;
}

/**
 * Typed client for the Zalando Shop API.
 *
 * @example
 * const client = new OrchidClient();
 * const article = await client.getArticle("BE824G002-C11");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryBag = {}): URL {
    if (ABSOLUTE_URL.test(path) || path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      this.appendQuery(url.searchParams, key, value);
    }
    return url;
  }

  private appendQuery(params: URLSearchParams, key: string, value: QueryInput): void {
    if (value === undefined || value === null || value === "") {
      return;
    }
    if (Array.isArray(value)) {
      const items = value.filter((item) => item !== "").map((item) => String(item));
      if (items.length === 0) {
        return;
      }
      if (key === "sale") {
        params.append(key, items.join(","));
      } else {
        for (const item of items) {
          params.append(key, item);
        }
      }
      return;
    }
    params.append(key, String(value));
  }

  private call<T>(path: string, params: object, spec: string, options: RequestOptions): Promise<T> {
    return this.request<T>("GET", path, pick(params, spec), options);
  }

  /** `GET /article-reviews` — reviews across articles or article models. */
  getArticleReviews(
    params: ArticleReviewsParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleReviewsPage> {
    return this.call(
      "/article-reviews",
      params,
      "articleId articleModelId minStarRating maxStarRating sort page pageSize fields",
      options
    );
  }

  /** `GET /article-reviews-summaries` — aggregated review statistics per article model. */
  getArticleReviewsSummaries(
    params: ArticleReviewsSummariesParams,
    options: RequestOptions = {}
  ): Promise<ArticleReviewsSummariesPage> {
    return this.call("/article-reviews-summaries", params, "articleModelId page pageSize fields", options);
  }

  /** `GET /article-reviews-summaries/{articleModelId}` — summary of one article model. */
  getArticleReviewsSummaryByModelId(
    articleModelId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleReviewsSummary> {
    return this.call(route("/article-reviews-summaries", articleModelId), params, "fields", options);
  }

  /** `GET /article-reviews/{reviewId}` — one review by id. */
  getArticleReview(
    reviewId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleReview> {
    return this.call(route("/article-reviews", reviewId), params, "fields", options);
  }

  /** `GET /articles` — search the article catalog. */
  searchArticles(params: ArticleSearchParams = {}, options: RequestOptions = {}): Promise<ArticlesPage> {
    return this.call(
      "/articles",
      params,
      "ageGroup articleId activationDate articleModelId assortmentArea brand brandfamily category color den filling gender heelForm heelHeight length occasion pattern price sale season shaftHeight shaftWidth shirtCollar shoeFastener shoeToecap shopArea size sports technology trouserRise upperMaterial volume articleUnitId fullText page pageSize sort fields",
      options
    );
  }

  /** `GET /articles/{articleId}` — one article by id. */
  getArticle(articleId: PathValue, params: CommonParams = {}, options: RequestOptions = {}): Promise<Article> {
    return this.call(route("/articles", articleId), params, "fields", options);
  }

  /** `GET /articles/{articleId}/media` — images of one article. */
  getArticleMedia(
    articleId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleMedia> {
    return this.call(route("/articles", articleId, "media"), params, "fields", options);
  }

  /** `GET /articles/{articleId}/reviews` — reviews of one article. */
  getArticleReviewsByArticle(
    articleId: PathValue,
    params: ReviewParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleReviewsPage> {
    return this.call(
      route("/articles", articleId, "reviews"),
      params,
      "minStarRating maxStarRating sort page pageSize fields",
      options
    );
  }

  /** `GET /articles/{articleId}/reviews-summary` — review summary of one article. */
  getArticleReviewsSummary(
    articleId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleReviewsSummary> {
    return this.call(route("/articles", articleId, "reviews-summary"), params, "fields", options);
  }

  /** `GET /articles/{articleId}/units` — purchasable units of one article. */
  getArticleUnits(
    articleId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleUnit[]> {
    return this.call(route("/articles", articleId, "units"), params, "fields", options);
  }

  /** `GET /articles/{articleId}/units/{unitId}` — one unit of one article. */
  getArticleUnit(
    articleId: PathValue,
    unitId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleUnit> {
    return this.call(route("/articles", articleId, "units", unitId), params, "fields", options);
  }

  /** `GET /brands` — search brands. */
  searchBrands(params: BrandSearchParams = {}, options: RequestOptions = {}): Promise<BrandsPage> {
    return this.call("/brands", params, "key name brandFamilyName brandFamilyKey page pageSize fields", options);
  }

  /** `GET /brands/{key}` — one brand by key. */
  getBrand(key: PathValue, params: CommonParams = {}, options: RequestOptions = {}): Promise<Brand> {
    return this.call(route("/brands", key), params, "fields", options);
  }

  /** `GET /categories` — search categories. */
  searchCategories(params: CategorySearchParams = {}, options: RequestOptions = {}): Promise<CategoriesPage> {
    return this.call(
      "/categories",
      params,
      "name type outlet hidden targetGroup key parentKey childKey suggestedFilter page pageSize fields",
      options
    );
  }

  /** `GET /categories/{key}` — one category by key (a `style: simple` array path). */
  getCategory(key: PathValue, params: CommonParams = {}, options: RequestOptions = {}): Promise<Category> {
    return this.call(route("/categories", key), params, "fields", options);
  }

  /** `GET /domains` — every shop domain. */
  getDomains(options: RequestOptions = {}): Promise<Domain[]> {
    return this.request<Domain[]>("GET", "/domains", {}, options);
  }

  /** `GET /facets` — facet counts for the given filters. */
  getFacets(params: CatalogFilterParams = {}, options: RequestOptions = {}): Promise<Facet[]> {
    return this.call(
      "/facets",
      params,
      "ageGroup articleId activationDate articleModelId assortmentArea brand brandfamily category color den filling gender heelForm heelHeight length occasion pattern price sale season shaftHeight shaftWidth shirtCollar shoeFastener shoeToecap shopArea size sports technology trouserRise upperMaterial volume fields",
      options
    );
  }

  /** `GET /filters` — every searchable filter. */
  getFilters(params: CommonParams = {}, options: RequestOptions = {}): Promise<Filter[]> {
    return this.call("/filters", params, "fields", options);
  }

  /** `GET /filters/{filterName}` — one filter by name. */
  getFilter(filterName: PathValue, params: CommonParams = {}, options: RequestOptions = {}): Promise<Filter> {
    return this.call(route("/filters", filterName), params, "fields", options);
  }

  /** `GET /recommendations/{articleIds}` — recommendations for one or more articles. */
  getRecommendations(
    articleIds: PathValue,
    params: RecommendationParams = {},
    options: RequestOptions = {}
  ): Promise<Recommendation[]> {
    return this.call(route("/recommendations", articleIds), params, "maxResults fields", options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryBag,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, headerValue(value));
    }
    headers.set("Accept", "application/json");
    headers.set("Accept-Language", ACCEPT_LANGUAGE);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const body = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return body as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await wait(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, body);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await wait(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
