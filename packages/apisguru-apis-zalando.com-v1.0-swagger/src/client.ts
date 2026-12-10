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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/article-reviews", operationId: "getArticleReviews" },
  { method: "GET", path: "/article-reviews-summaries", operationId: "getArticleReviewsSummaries" },
  {
    method: "GET",
    path: "/article-reviews-summaries/{articleModelId}",
    operationId: "getArticleReviewsSummaryByModelId",
  },
  { method: "GET", path: "/article-reviews/{reviewId}", operationId: "getArticleReview" },
  { method: "GET", path: "/articles", operationId: "searchArticles" },
  { method: "GET", path: "/articles/{articleId}", operationId: "getArticle" },
  { method: "GET", path: "/articles/{articleId}/media", operationId: "getArticleMedia" },
  { method: "GET", path: "/articles/{articleId}/reviews", operationId: "getArticleReviewsByArticle" },
  { method: "GET", path: "/articles/{articleId}/reviews-summary", operationId: "getArticleReviewsSummary" },
  { method: "GET", path: "/articles/{articleId}/units", operationId: "getArticleUnits" },
  { method: "GET", path: "/articles/{articleId}/units/{unitId}", operationId: "getArticleUnit" },
  { method: "GET", path: "/brands", operationId: "searchBrands" },
  { method: "GET", path: "/brands/{key}", operationId: "getBrand" },
  { method: "GET", path: "/categories", operationId: "searchCategories" },
  { method: "GET", path: "/categories/{key}", operationId: "getCategory" },
  { method: "GET", path: "/domains", operationId: "getDomains" },
  { method: "GET", path: "/facets", operationId: "getFacets" },
  { method: "GET", path: "/filters", operationId: "getFilters" },
  { method: "GET", path: "/filters/{filterName}", operationId: "getFilter" },
  { method: "GET", path: "/recommendations/{articleIds}", operationId: "getRecommendations" },
];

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

const DEFAULT_BASE_URL = "https://api.zalando.com";
const DEFAULT_ACCEPT_LANGUAGE: AcceptLanguage = "en-GB";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const COMMA_JOINED_QUERY = new Set<string>(["sale"]);
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a path parameter. `style: simple` arrays are encoded item by item and
 * joined with a literal comma, matching the OpenAPI serialization rules.
 */
function encodePathSegment(value: PathValue): string {
  if (Array.isArray(value)) {
    return value.map((item) => encodeURIComponent(String(item))).join(",");
  }
  return String(value)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

function sleep(ms: number): Promise<void> {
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

type QueryBag = Record<string, QueryInput>;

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
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
      if (COMMA_JOINED_QUERY.has(key)) {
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

  private commonQuery(params: CommonParams): QueryBag {
    return { fields: params.fields };
  }

  private filterQuery(params: CatalogFilterParams): QueryBag {
    return {
      ageGroup: params.ageGroup,
      articleId: params.articleId,
      activationDate: params.activationDate,
      articleModelId: params.articleModelId,
      assortmentArea: params.assortmentArea,
      brand: params.brand,
      brandfamily: params.brandfamily,
      category: params.category,
      color: params.color,
      den: params.den,
      filling: params.filling,
      gender: params.gender,
      heelForm: params.heelForm,
      heelHeight: params.heelHeight,
      length: params.length,
      occasion: params.occasion,
      pattern: params.pattern,
      price: params.price,
      sale: params.sale,
      season: params.season,
      shaftHeight: params.shaftHeight,
      shaftWidth: params.shaftWidth,
      shirtCollar: params.shirtCollar,
      shoeFastener: params.shoeFastener,
      shoeToecap: params.shoeToecap,
      shopArea: params.shopArea,
      size: params.size,
      sports: params.sports,
      technology: params.technology,
      trouserRise: params.trouserRise,
      upperMaterial: params.upperMaterial,
      volume: params.volume,
    };
  }

  /** `GET /article-reviews` — reviews across articles or article models. */
  async getArticleReviews(
    params: ArticleReviewsParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleReviewsPage> {
    return this.request<ArticleReviewsPage>(
      "GET",
      "/article-reviews",
      {
        articleId: params.articleId,
        articleModelId: params.articleModelId,
        minStarRating: params.minStarRating,
        maxStarRating: params.maxStarRating,
        sort: params.sort,
        page: params.page,
        pageSize: params.pageSize,
        ...this.commonQuery(params),
      },
      options
    );
  }

  /** `GET /article-reviews-summaries` — aggregated review statistics per article model. */
  async getArticleReviewsSummaries(
    params: ArticleReviewsSummariesParams,
    options: RequestOptions = {}
  ): Promise<ArticleReviewsSummariesPage> {
    return this.request<ArticleReviewsSummariesPage>(
      "GET",
      "/article-reviews-summaries",
      {
        articleModelId: params.articleModelId,
        page: params.page,
        pageSize: params.pageSize,
        ...this.commonQuery(params),
      },
      options
    );
  }

  /** `GET /article-reviews-summaries/{articleModelId}` — summary of one article model. */
  async getArticleReviewsSummaryByModelId(
    articleModelId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleReviewsSummary> {
    return this.request<ArticleReviewsSummary>(
      "GET",
      `/article-reviews-summaries/${encodePathSegment(articleModelId)}`,
      this.commonQuery(params),
      options
    );
  }

  /** `GET /article-reviews/{reviewId}` — one review by id. */
  async getArticleReview(
    reviewId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleReview> {
    return this.request<ArticleReview>(
      "GET",
      `/article-reviews/${encodePathSegment(reviewId)}`,
      this.commonQuery(params),
      options
    );
  }

  /** `GET /articles` — search the article catalog. */
  async searchArticles(params: ArticleSearchParams = {}, options: RequestOptions = {}): Promise<ArticlesPage> {
    return this.request<ArticlesPage>(
      "GET",
      "/articles",
      {
        ...this.filterQuery(params),
        articleUnitId: params.articleUnitId,
        fullText: params.fullText,
        page: params.page,
        pageSize: params.pageSize,
        sort: params.sort,
      },
      options
    );
  }

  /** `GET /articles/{articleId}` — one article by id. */
  async getArticle(articleId: PathValue, params: CommonParams = {}, options: RequestOptions = {}): Promise<Article> {
    return this.request<Article>(
      "GET",
      `/articles/${encodePathSegment(articleId)}`,
      this.commonQuery(params),
      options
    );
  }

  /** `GET /articles/{articleId}/media` — images of one article. */
  async getArticleMedia(
    articleId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleMedia> {
    return this.request<ArticleMedia>(
      "GET",
      `/articles/${encodePathSegment(articleId)}/media`,
      this.commonQuery(params),
      options
    );
  }

  /** `GET /articles/{articleId}/reviews` — reviews of one article. */
  async getArticleReviewsByArticle(
    articleId: PathValue,
    params: ReviewParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleReviewsPage> {
    return this.request<ArticleReviewsPage>(
      "GET",
      `/articles/${encodePathSegment(articleId)}/reviews`,
      {
        minStarRating: params.minStarRating,
        maxStarRating: params.maxStarRating,
        sort: params.sort,
        page: params.page,
        pageSize: params.pageSize,
        ...this.commonQuery(params),
      },
      options
    );
  }

  /** `GET /articles/{articleId}/reviews-summary` — review summary of one article. */
  async getArticleReviewsSummary(
    articleId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleReviewsSummary> {
    return this.request<ArticleReviewsSummary>(
      "GET",
      `/articles/${encodePathSegment(articleId)}/reviews-summary`,
      this.commonQuery(params),
      options
    );
  }

  /** `GET /articles/{articleId}/units` — purchasable units of one article. */
  async getArticleUnits(
    articleId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleUnit[]> {
    return this.request<ArticleUnit[]>(
      "GET",
      `/articles/${encodePathSegment(articleId)}/units`,
      this.commonQuery(params),
      options
    );
  }

  /** `GET /articles/{articleId}/units/{unitId}` — one unit of one article. */
  async getArticleUnit(
    articleId: PathValue,
    unitId: PathValue,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ArticleUnit> {
    return this.request<ArticleUnit>(
      "GET",
      `/articles/${encodePathSegment(articleId)}/units/${encodePathSegment(unitId)}`,
      this.commonQuery(params),
      options
    );
  }

  /** `GET /brands` — search brands. */
  async searchBrands(params: BrandSearchParams = {}, options: RequestOptions = {}): Promise<BrandsPage> {
    return this.request<BrandsPage>(
      "GET",
      "/brands",
      {
        key: params.key,
        name: params.name,
        brandFamilyName: params.brandFamilyName,
        brandFamilyKey: params.brandFamilyKey,
        page: params.page,
        pageSize: params.pageSize,
        ...this.commonQuery(params),
      },
      options
    );
  }

  /** `GET /brands/{key}` — one brand by key. */
  async getBrand(key: PathValue, params: CommonParams = {}, options: RequestOptions = {}): Promise<Brand> {
    return this.request<Brand>("GET", `/brands/${encodePathSegment(key)}`, this.commonQuery(params), options);
  }

  /** `GET /categories` — search categories. */
  async searchCategories(params: CategorySearchParams = {}, options: RequestOptions = {}): Promise<CategoriesPage> {
    return this.request<CategoriesPage>(
      "GET",
      "/categories",
      {
        name: params.name,
        type: params.type,
        outlet: params.outlet,
        hidden: params.hidden,
        targetGroup: params.targetGroup,
        key: params.key,
        parentKey: params.parentKey,
        childKey: params.childKey,
        suggestedFilter: params.suggestedFilter,
        page: params.page,
        pageSize: params.pageSize,
        ...this.commonQuery(params),
      },
      options
    );
  }

  /** `GET /categories/{key}` — one category by key (a `style: simple` array path). */
  async getCategory(key: PathValue, params: CommonParams = {}, options: RequestOptions = {}): Promise<Category> {
    return this.request<Category>("GET", `/categories/${encodePathSegment(key)}`, this.commonQuery(params), options);
  }

  /** `GET /domains` — every shop domain. */
  async getDomains(options: RequestOptions = {}): Promise<Domain[]> {
    return this.request<Domain[]>("GET", "/domains", {}, options);
  }

  /** `GET /facets` — facet counts for the given filters. */
  async getFacets(params: CatalogFilterParams = {}, options: RequestOptions = {}): Promise<Facet[]> {
    return this.request<Facet[]>("GET", "/facets", this.filterQuery(params), options);
  }

  /** `GET /filters` — every searchable filter. */
  async getFilters(params: CommonParams = {}, options: RequestOptions = {}): Promise<Filter[]> {
    return this.request<Filter[]>("GET", "/filters", this.commonQuery(params), options);
  }

  /** `GET /filters/{filterName}` — one filter by name. */
  async getFilter(filterName: PathValue, params: CommonParams = {}, options: RequestOptions = {}): Promise<Filter> {
    return this.request<Filter>(
      "GET",
      `/filters/${encodePathSegment(filterName)}`,
      this.commonQuery(params),
      options
    );
  }

  /** `GET /recommendations/{articleIds}` — recommendations for one or more articles. */
  async getRecommendations(
    articleIds: PathValue,
    params: RecommendationParams = {},
    options: RequestOptions = {}
  ): Promise<Recommendation[]> {
    return this.request<Recommendation[]>(
      "GET",
      `/recommendations/${encodePathSegment(articleIds)}`,
      { maxResults: params.maxResults, ...this.commonQuery(params) },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryBag,
    options: RequestOptions
  ): Promise<T> {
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
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        headers.set("Accept-Language", DEFAULT_ACCEPT_LANGUAGE);

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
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
