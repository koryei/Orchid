import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Article,
  type ArticleMedia,
  type ArticleReview,
  type ArticleReviewsPage,
  type ArticleReviewsSummariesPage,
  type ArticleReviewsSummary,
  type ArticleUnit,
  type ArticlesPage,
  type Brand,
  type BrandsPage,
  type CategoriesPage,
  type Category,
  type Domain,
  type Facet,
  type Filter,
  type Recommendation,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Zalando Shop API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-zalando.com-v1.0-swagger";
const SERVER_VERSION = "1.0.0";

/** Maximum characters accepted in one MCP string argument (DoS bound). */
export const MCP_MAX_STRING = 200;
/** Maximum elements accepted in one MCP array argument (DoS bound). */
export const MCP_MAX_ARRAY = 50;
/** Maximum serialized size accepted for one MCP tool call. */
export const MCP_MAX_INPUT_BYTES = 64 * 1024;

/** A non-empty, length-bounded string argument. */
const boundedText = z.string().min(1).max(MCP_MAX_STRING);
/** A non-empty, length-bounded list argument. */
const boundedList = z.array(boundedText).min(1).max(MCP_MAX_ARRAY);

const acceptLanguageSchema = z
  .enum([
    "da-DK",
    "de-AT",
    "de-CH",
    "de-DE",
    "en-GB",
    "es-ES",
    "fi-FI",
    "fr-BE",
    "fr-CH",
    "fr-FR",
    "it-IT",
    "nl-BE",
    "nl-NL",
    "no-NO",
    "pl-PL",
    "sv-SE",
  ])
  .optional()
  .describe("Shop locale selecting currency, language and article availability");

const fieldsSchema = z
  .union([boundedText, z.array(boundedText).min(1).max(MCP_MAX_ARRAY)])
  .optional()
  .describe("Comma separated list of fields to return, sub-objects use dots (brand.key)");

const pageSchema = z
  .union([z.number().int().min(1).max(1_000_000), boundedText])
  .optional()
  .describe("Page number to request");

const pageSizeSchema = z
  .union([z.number().int().min(1).max(1_000_000), boundedText])
  .optional()
  .describe("Number of elements per page");

const starRatingSchema = z
  .union([z.number().int().min(1).max(5), boundedText])
  .optional()
  .describe("Star rating bound (1-5)");

const reviewSortSchema = z
  .enum(["newest", "best", "worst", "most_helpful"])
  .optional()
  .describe("Review sort order");

const articleSortSchema = z
  .enum(["popularity", "activationdate", "pricedesc", "priceasc", "sale"])
  .optional()
  .describe("Article sort order");

const stringListSchema = boundedList.optional();

const commonShape = {
  acceptLanguage: acceptLanguageSchema,
  fields: fieldsSchema,
};

const pagingShape = {
  page: pageSchema,
  pageSize: pageSizeSchema,
};

const articleIdPath = boundedText.describe("Unique article id (SKU), e.g. BE824G002-C11");

const filterShape = {
  ageGroup: z.array(z.enum(["babies", "kids", "teen", "adult"])).max(MCP_MAX_ARRAY).optional(),
  articleId: stringListSchema,
  activationDate: z.array(z.enum(["thisWeek", "lastWeek", "lastMonth"])).max(MCP_MAX_ARRAY).optional(),
  articleModelId: stringListSchema,
  assortmentArea: z.array(z.enum(["standard", "maternity", "plusSize", "petite"])).max(MCP_MAX_ARRAY).optional(),
  brand: stringListSchema,
  brandfamily: stringListSchema,
  category: stringListSchema,
  color: z
    .array(
      z.enum([
        "black",
        "brown",
        "beige",
        "gray",
        "white",
        "blue",
        "petrol",
        "turquoise",
        "green",
        "olive",
        "yellow",
        "orange",
        "red",
        "pink",
        "purple",
        "gold",
        "silver",
        "multicolored",
      ])
    )
    .max(MCP_MAX_ARRAY)
    .optional(),
  den: z
    .array(z.enum(["den12", "den15", "den20", "den40", "den50", "den60", "den80", "den100", "den120", "den200"]))
    .max(MCP_MAX_ARRAY)
    .optional(),
  filling: z.array(boundedText).max(MCP_MAX_ARRAY).optional(),
  gender: z.array(z.enum(["male", "female"])).max(MCP_MAX_ARRAY).optional(),
  heelForm: z.array(boundedText).max(MCP_MAX_ARRAY).optional(),
  heelHeight: z.array(z.enum(["xs", "s", "m"])).max(MCP_MAX_ARRAY).optional(),
  length: boundedText.optional(),
  occasion: z
    .array(z.enum(["business", "octoberFest", "loungeWear", "evening", "party", "leisure"]))
    .max(MCP_MAX_ARRAY)
    .optional(),
  pattern: z.array(boundedText).max(MCP_MAX_ARRAY).optional(),
  price: boundedText.optional().describe("Price range, e.g. 9-90"),
  sale: z.array(boundedText).max(MCP_MAX_ARRAY).optional(),
  season: z.array(z.enum(["winter", "summer"])).max(MCP_MAX_ARRAY).optional(),
  shaftHeight: z.array(z.enum(["xs", "s", "m", "l"])).max(MCP_MAX_ARRAY).optional(),
  shaftWidth: z.array(z.enum(["s", "m", "l"])).max(MCP_MAX_ARRAY).optional(),
  shirtCollar: z.array(boundedText).max(MCP_MAX_ARRAY).optional(),
  shoeFastener: z.array(z.enum(["buckle", "belt", "lacing", "open", "zipper", "velcro"])).max(MCP_MAX_ARRAY).optional(),
  shoeToecap: z.array(z.enum(["round", "pointed", "open", "square"])).max(MCP_MAX_ARRAY).optional(),
  shopArea: z.array(z.enum(["shop", "sale"])).max(MCP_MAX_ARRAY).optional(),
  size: boundedText.optional(),
  sports: z.array(boundedText).max(MCP_MAX_ARRAY).optional(),
  technology: z.array(boundedText).max(MCP_MAX_ARRAY).optional(),
  trouserRise: z.array(z.enum(["high", "medium", "low"])).max(MCP_MAX_ARRAY).optional(),
  upperMaterial: z.array(boundedText).max(MCP_MAX_ARRAY).optional(),
  volume: z.array(z.enum(["smallest", "small", "medium", "large", "largest"])).max(MCP_MAX_ARRAY).optional(),
};

const articleReviewsInput = z
  .object({
    articleId: stringListSchema,
    articleModelId: stringListSchema,
    minStarRating: starRatingSchema,
    maxStarRating: starRatingSchema,
    sort: reviewSortSchema,
    ...pagingShape,
    ...commonShape,
  })
  .strict();

const articleReviewsSummariesInput = z
  .object({
    articleModelId: z.array(boundedText).min(1).max(MCP_MAX_ARRAY).describe("Article model ids (required)"),
    ...pagingShape,
    ...commonShape,
  })
  .strict();

const byModelIdInput = z
  .object({
    articleModelId: boundedText.describe("Article model id, e.g. K4411C00Y"),
    ...commonShape,
  })
  .strict();

const byReviewIdInput = z
  .object({
    reviewId: boundedText.describe("Unique article review id"),
    ...commonShape,
  })
  .strict();

const articleSearchInput = z
  .object({
    ...filterShape,
    articleUnitId: stringListSchema,
    fullText: boundedText.optional().describe("Free text search across article names and brands"),
    sort: articleSortSchema,
    ...pagingShape,
    ...commonShape,
  })
  .strict();

const byArticleIdInput = z
  .object({
    articleId: articleIdPath,
    ...commonShape,
  })
  .strict();

const articleReviewsByArticleInput = z
  .object({
    articleId: articleIdPath,
    minStarRating: starRatingSchema,
    maxStarRating: starRatingSchema,
    sort: reviewSortSchema,
    ...pagingShape,
    ...commonShape,
  })
  .strict();

const byUnitIdInput = z
  .object({
    articleId: articleIdPath,
    unitId: boundedText.describe("Article unit id (size level SKU)"),
    ...commonShape,
  })
  .strict();

const brandsInput = z
  .object({
    key: stringListSchema,
    name: stringListSchema,
    brandFamilyName: stringListSchema,
    brandFamilyKey: stringListSchema,
    ...pagingShape,
    ...commonShape,
  })
  .strict();

const byKeyInput = z
  .object({
    key: boundedText.describe("Unique brand key, e.g. N12"),
    ...commonShape,
  })
  .strict();

const categoriesInput = z
  .object({
    name: stringListSchema,
    type: boundedText.optional(),
    outlet: boundedText.optional(),
    hidden: boundedText.optional(),
    targetGroup: boundedText.optional(),
    key: stringListSchema,
    parentKey: stringListSchema,
    childKey: stringListSchema,
    suggestedFilter: stringListSchema,
    ...pagingShape,
    ...commonShape,
  })
  .strict();

const byCategoryKeyInput = z
  .object({
    key: z
      .union([boundedText, z.array(boundedText).min(1).max(MCP_MAX_ARRAY)])
      .describe("Category key, or an array of keys joined as a style:simple path"),
    ...commonShape,
  })
  .strict();

const facetsInput = z.object({ ...filterShape, ...commonShape }).strict();

const filtersInput = z.object({ ...commonShape }).strict();

const byFilterNameInput = z
  .object({
    filterName: boundedText.describe("Filter name, e.g. ageGroup"),
    ...commonShape,
  })
  .strict();

const recommendationsInput = z
  .object({
    articleIds: z
      .union([boundedText, z.array(boundedText).min(1).max(MCP_MAX_ARRAY)])
      .describe("Article id, or an array of ids joined as a style:simple path"),
    maxResults: boundedText.optional().describe("Maximum number of recommendations to return"),
    ...commonShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Reject hostile payloads (oversized or deeply nested) before Zod walks them. */
function preflight(input: unknown): string | null {
  const serialized = ((): string => {
    try {
      return JSON.stringify(input) ?? "";
    } catch {
      return "";
    }
  })();
  if (serialized.length > MCP_MAX_INPUT_BYTES) {
    return "Input payload too large";
  }
  let depth = 0;
  for (const char of serialized) {
    if (char === "{" || char === "[") {
      depth += 1;
      if (depth > 8) {
        return "Input nesting too deep";
      }
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  return null;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const rejected = preflight(input);
  if (rejected !== null) {
    return { content: [{ type: "text", text: rejected }], isError: true };
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_article_reviews",
      description:
        "List customer reviews for given article or article model ids with optional star-rating bounds and sorting (GET /article-reviews).",
      method: "GET",
      path: "/article-reviews",
      operationId: "getArticleReviews",
      inputSchema: articleReviewsInput,
      handler: (input) =>
        run(articleReviewsInput, input, (parsed): Promise<ArticleReviewsPage> => client.getArticleReviews(parsed)),
    },
    {
      name: "get_article_reviews_summaries",
      description:
        "Aggregated review statistics (average rating, distribution, recommendation counts) for one or more article models (GET /article-reviews-summaries).",
      method: "GET",
      path: "/article-reviews-summaries",
      operationId: "getArticleReviewsSummaries",
      inputSchema: articleReviewsSummariesInput,
      handler: (input) =>
        run(
          articleReviewsSummariesInput,
          input,
          (parsed): Promise<ArticleReviewsSummariesPage> => client.getArticleReviewsSummaries(parsed)
        ),
    },
    {
      name: "get_article_reviews_summary_by_model_id",
      description:
        "Aggregated review statistics of a single article model id (GET /article-reviews-summaries/{articleModelId}).",
      method: "GET",
      path: "/article-reviews-summaries/{articleModelId}",
      operationId: "getArticleReviewsSummaryByModelId",
      inputSchema: byModelIdInput,
      handler: (input) =>
        run(byModelIdInput, input, (parsed): Promise<ArticleReviewsSummary> =>
          client.getArticleReviewsSummaryByModelId(parsed.articleModelId, {
            acceptLanguage: parsed.acceptLanguage,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "get_article_review",
      description: "Fetch a single customer review by its review id (GET /article-reviews/{reviewId}).",
      method: "GET",
      path: "/article-reviews/{reviewId}",
      operationId: "getArticleReview",
      inputSchema: byReviewIdInput,
      handler: (input) =>
        run(byReviewIdInput, input, (parsed): Promise<ArticleReview> =>
          client.getArticleReview(parsed.reviewId, {
            acceptLanguage: parsed.acceptLanguage,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "search_articles",
      description:
        "Search the Zalando article catalog with brand, category, colour, price, size and many other filters (GET /articles).",
      method: "GET",
      path: "/articles",
      operationId: "searchArticles",
      inputSchema: articleSearchInput,
      handler: (input) =>
        run(articleSearchInput, input, (parsed): Promise<ArticlesPage> => client.searchArticles(parsed)),
    },
    {
      name: "get_article",
      description: "Fetch one article (unit prices, media, attributes) by article id (GET /articles/{articleId}).",
      method: "GET",
      path: "/articles/{articleId}",
      operationId: "getArticle",
      inputSchema: byArticleIdInput,
      handler: (input) =>
        run(byArticleIdInput, input, (parsed): Promise<Article> =>
          client.getArticle(parsed.articleId, { acceptLanguage: parsed.acceptLanguage, fields: parsed.fields })
        ),
    },
    {
      name: "get_article_media",
      description: "Fetch the image set of one article by article id (GET /articles/{articleId}/media).",
      method: "GET",
      path: "/articles/{articleId}/media",
      operationId: "getArticleMedia",
      inputSchema: byArticleIdInput,
      handler: (input) =>
        run(byArticleIdInput, input, (parsed): Promise<ArticleMedia> =>
          client.getArticleMedia(parsed.articleId, {
            acceptLanguage: parsed.acceptLanguage,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "get_article_reviews_by_article",
      description: "List the customer reviews of one article with rating bounds and sorting (GET /articles/{articleId}/reviews).",
      method: "GET",
      path: "/articles/{articleId}/reviews",
      operationId: "getArticleReviewsByArticle",
      inputSchema: articleReviewsByArticleInput,
      handler: (input) =>
        run(articleReviewsByArticleInput, input, (parsed): Promise<ArticleReviewsPage> =>
          client.getArticleReviewsByArticle(parsed.articleId, {
            minStarRating: parsed.minStarRating,
            maxStarRating: parsed.maxStarRating,
            sort: parsed.sort,
            page: parsed.page,
            pageSize: parsed.pageSize,
            acceptLanguage: parsed.acceptLanguage,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "get_article_reviews_summary",
      description: "Aggregated review statistics of one article by article id (GET /articles/{articleId}/reviews-summary).",
      method: "GET",
      path: "/articles/{articleId}/reviews-summary",
      operationId: "getArticleReviewsSummary",
      inputSchema: byArticleIdInput,
      handler: (input) =>
        run(byArticleIdInput, input, (parsed): Promise<ArticleReviewsSummary> =>
          client.getArticleReviewsSummary(parsed.articleId, {
            acceptLanguage: parsed.acceptLanguage,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "get_article_units",
      description: "List every purchasable unit (size, price, stock) of one article (GET /articles/{articleId}/units).",
      method: "GET",
      path: "/articles/{articleId}/units",
      operationId: "getArticleUnits",
      inputSchema: byArticleIdInput,
      handler: (input) =>
        run(byArticleIdInput, input, (parsed): Promise<ArticleUnit[]> =>
          client.getArticleUnits(parsed.articleId, {
            acceptLanguage: parsed.acceptLanguage,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "get_article_unit",
      description: "Fetch one purchasable unit of one article by unit id (GET /articles/{articleId}/units/{unitId}).",
      method: "GET",
      path: "/articles/{articleId}/units/{unitId}",
      operationId: "getArticleUnit",
      inputSchema: byUnitIdInput,
      handler: (input) =>
        run(byUnitIdInput, input, (parsed): Promise<ArticleUnit> =>
          client.getArticleUnit(
            parsed.articleId,
            parsed.unitId,
            { acceptLanguage: parsed.acceptLanguage, fields: parsed.fields }
          )
        ),
    },
    {
      name: "search_brands",
      description: "Search shop brands by key, name, brand family name or brand family key (GET /brands).",
      method: "GET",
      path: "/brands",
      operationId: "searchBrands",
      inputSchema: brandsInput,
      handler: (input) =>
        run(brandsInput, input, (parsed): Promise<BrandsPage> => client.searchBrands(parsed)),
    },
    {
      name: "get_brand",
      description: "Fetch a single brand by its key (GET /brands/{key}).",
      method: "GET",
      path: "/brands/{key}",
      operationId: "getBrand",
      inputSchema: byKeyInput,
      handler: (input) =>
        run(byKeyInput, input, (parsed): Promise<Brand> =>
          client.getBrand(parsed.key, { acceptLanguage: parsed.acceptLanguage, fields: parsed.fields })
        ),
    },
    {
      name: "search_categories",
      description:
        "Search the category tree by name, type, target group, parent or child keys (GET /categories).",
      method: "GET",
      path: "/categories",
      operationId: "searchCategories",
      inputSchema: categoriesInput,
      handler: (input) =>
        run(categoriesInput, input, (parsed): Promise<CategoriesPage> => client.searchCategories(parsed)),
    },
    {
      name: "get_category",
      description: "Fetch a single category by key; an array of keys is joined as a style:simple path (GET /categories/{key}).",
      method: "GET",
      path: "/categories/{key}",
      operationId: "getCategory",
      inputSchema: byCategoryKeyInput,
      handler: (input) =>
        run(byCategoryKeyInput, input, (parsed): Promise<Category> =>
          client.getCategory(parsed.key, {
            acceptLanguage: parsed.acceptLanguage,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "get_domains",
      description: "List every shop domain with country, language, currency, tax rate and shop url (GET /domains).",
      method: "GET",
      path: "/domains",
      operationId: "getDomains",
      inputSchema: z.object({}).strict(),
      handler: (input) => run(z.object({}).strict(), input, (): Promise<Domain[]> => client.getDomains()),
    },
    {
      name: "get_facets",
      description: "Compute article counts per filter value for the given catalog filters (GET /facets).",
      method: "GET",
      path: "/facets",
      operationId: "getFacets",
      inputSchema: facetsInput,
      handler: (input) => run(facetsInput, input, (parsed): Promise<Facet[]> => client.getFacets(parsed)),
    },
    {
      name: "get_filters",
      description: "List every searchable filter with its type and allowed values (GET /filters).",
      method: "GET",
      path: "/filters",
      operationId: "getFilters",
      inputSchema: filtersInput,
      handler: (input) =>
        run(filtersInput, input, (parsed): Promise<Filter[]> =>
          client.getFilters({ acceptLanguage: parsed.acceptLanguage, fields: parsed.fields })
        ),
    },
    {
      name: "get_filter",
      description: "Fetch a single filter by its name (GET /filters/{filterName}).",
      method: "GET",
      path: "/filters/{filterName}",
      operationId: "getFilter",
      inputSchema: byFilterNameInput,
      handler: (input) =>
        run(byFilterNameInput, input, (parsed): Promise<Filter> =>
          client.getFilter(parsed.filterName, {
            acceptLanguage: parsed.acceptLanguage,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "get_recommendations",
      description:
        "Fetch article recommendations for one article id or a comma separated list of ids (GET /recommendations/{articleIds}).",
      method: "GET",
      path: "/recommendations/{articleIds}",
      operationId: "getRecommendations",
      inputSchema: recommendationsInput,
      handler: (input) =>
        run(recommendationsInput, input, (parsed): Promise<Recommendation[]> =>
          client.getRecommendations(parsed.articleIds, {
            maxResults: parsed.maxResults,
            acceptLanguage: parsed.acceptLanguage,
            fields: parsed.fields,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
