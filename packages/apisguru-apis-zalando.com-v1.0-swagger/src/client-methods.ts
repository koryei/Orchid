import type {
  Article,
  ArticleMedia,
  ArticleReview,
  ArticleReviewsPage,
  ArticleReviewsSummariesPage,
  ArticleReviewsSummary,
  ArticleUnit,
  ArticlesPage,
  Brand,
  BrandsPage,
  CategoriesPage,
  Category,
  Domain,
  Facet,
  Filter,
  PathValue,
  Recommendation,
  RequestOptions,
} from "./types";

/** Parameter surface shared by the generated client methods. */
export interface OrchidClientMethods {
  getArticleReviews(params?: object, options?: RequestOptions): Promise<ArticleReviewsPage>;
  getArticleReviewsSummaries(params: object, options?: RequestOptions): Promise<ArticleReviewsSummariesPage>;
  getArticleReviewsSummaryByModelId(
    modelId: PathValue,
    params?: object,
    options?: RequestOptions
  ): Promise<ArticleReviewsSummary>;
  getArticleReview(reviewId: PathValue, params?: object, options?: RequestOptions): Promise<ArticleReview>;
  searchArticles(params?: object, options?: RequestOptions): Promise<ArticlesPage>;
  getArticle(articleId: PathValue, params?: object, options?: RequestOptions): Promise<Article>;
  getArticleMedia(articleId: PathValue, params?: object, options?: RequestOptions): Promise<ArticleMedia>;
  getArticleReviewsByArticle(
    articleId: PathValue,
    params?: object,
    options?: RequestOptions
  ): Promise<ArticleReviewsPage>;
  getArticleReviewsSummary(
    articleId: PathValue,
    params?: object,
    options?: RequestOptions
  ): Promise<ArticleReviewsSummary>;
  getArticleUnits(articleId: PathValue, params?: object, options?: RequestOptions): Promise<ArticleUnit[]>;
  getArticleUnit(
    articleId: PathValue,
    unitId: PathValue,
    params?: object,
    options?: RequestOptions
  ): Promise<ArticleUnit>;
  searchBrands(params?: object, options?: RequestOptions): Promise<BrandsPage>;
  getBrand(key: PathValue, params?: object, options?: RequestOptions): Promise<Brand>;
  searchCategories(params?: object, options?: RequestOptions): Promise<CategoriesPage>;
  getCategory(key: PathValue, params?: object, options?: RequestOptions): Promise<Category>;
  getDomains(options?: RequestOptions): Promise<Domain[]>;
  getFacets(params?: object, options?: RequestOptions): Promise<Facet[]>;
  getFilters(params?: object, options?: RequestOptions): Promise<Filter[]>;
  getFilter(filterName: PathValue, params?: object, options?: RequestOptions): Promise<Filter>;
  getRecommendations(articleIds: PathValue, params?: object, options?: RequestOptions): Promise<Recommendation[]>;
}

/** Typed client for the Zalando Shop API (methods are generated from {@link ROWS}). */
export interface OrchidClient extends OrchidClientMethods {}
