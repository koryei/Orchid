import { z } from "zod";
import {
  ApiError,
  VtexSearchClient,
  type AutocompleteResponse,
  type FacetEntry,
  type FacetSearchResponse,
  type Product,
  type SkuOffer,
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

/** Semantic MCP server exposing every operation of the VTEX Legacy Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-search-api-1.0-openapi";
const SERVER_VERSION = "1.0";

const pathId = z
  .union([z.string().min(1), z.number().int().nonnegative()])
  .describe("Unique numeric identifier of the resource.");

const pagination = {
  _from: z.number().int().nonnegative().optional().describe("Starter page range."),
  _to: z.number().int().nonnegative().optional().describe("Finisher page range."),
};

const headerOverrides = {
  accept: z.string().min(1).optional().describe("HTTP Client Negotiation Accept Header."),
  contentType: z.string().min(1).optional().describe("Type of the content being sent."),
};

const categoryFacetsSchema = z
  .object({ categoryId: pathId, ...pagination, ...headerOverrides })
  .strict();

const searchFacetsSchema = z
  .object({
    term: z
      .string()
      .min(1)
      .describe("Term used for the facet search (categoryId, brandId, specificationId)."),
    map: z
      .string()
      .min(1)
      .describe(
        "Mapping of the term: `c` for category, `b` for brand, or `specificationFilter_{specificationId}`."
      ),
    ...pagination,
    ...headerOverrides,
  })
  .strict();

const crossSellingSchema = z.object({ productId: pathId, ...headerOverrides }).strict();

const productOffersSchema = z.object({ productId: pathId, ...headerOverrides }).strict();

const skuOffersSchema = z.object({ productId: pathId, skuId: pathId, ...headerOverrides }).strict();

const productSearchSchema = z
  .object({
    ...pagination,
    ft: z.string().min(1).optional().describe("Filter by full text."),
    fq: z
      .string()
      .min(1)
      .optional()
      .describe(
        "General filter (category, specification, price range, collection, product ID, SKU ID, reference ID, EAN13, sales channel, seller)."
      ),
    O: z.string().min(1).optional().describe("Sorting method, e.g. OrderByNameASC."),
    ...headerOverrides,
  })
  .strict();

const productUrlSchema = z
  .object({ productTextLink: z.string().min(1).describe("Product URL text link."), ...headerOverrides })
  .strict();

const productTermSchema = z
  .object({ search: z.string().min(1).describe("Term used to search products."), ...headerOverrides })
  .strict();

const autocompleteSchema = z
  .object({
    productNameContains: z
      .string()
      .min(1)
      .describe("Part of the string that will be searched, e.g. `jeans`."),
    ...headerOverrides,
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VtexSearchClient): readonly McpTool[] {
  return [
    {
      name: "get_category_facets",
      description:
        "Retrieve the names and IDs of the category facets via GET /api/catalog_system/pub/facets/category/{categoryId}.",
      method: "GET",
      path: "/api/catalog_system/pub/facets/category/{categoryId}",
      operationId: "Facetscategory",
      inputSchema: categoryFacetsSchema,
      handler: (input) =>
        run(categoryFacetsSchema, input, async (parsed): Promise<readonly FacetEntry[]> =>
          client.getCategoryFacets(parsed)
        ),
    },
    {
      name: "search_facets",
      description:
        "Retrieve products by store facets via GET /api/catalog_system/pub/facets/search/{term}.",
      method: "GET",
      path: "/api/catalog_system/pub/facets/search/{term}",
      operationId: "Facetscategory_search",
      inputSchema: searchFacetsSchema,
      handler: (input) =>
        run(searchFacetsSchema, input, async (parsed): Promise<FacetSearchResponse> =>
          client.searchFacets(parsed)
        ),
    },
    {
      name: "product_search_accessories",
      description:
        "Retrieve the product's accessories via GET /api/catalog_system/pub/products/crossselling/accessories/{productId}.",
      method: "GET",
      path: "/api/catalog_system/pub/products/crossselling/accessories/{productId}",
      operationId: "ProductSearchAccessories",
      inputSchema: crossSellingSchema,
      handler: (input) =>
        run(crossSellingSchema, input, async (parsed): Promise<readonly Product[]> =>
          client.productSearchAccessories(parsed)
        ),
    },
    {
      name: "product_search_show_together",
      description:
        "Retrieve products shown together with the product via GET /api/catalog_system/pub/products/crossselling/showtogether/{productId}.",
      method: "GET",
      path: "/api/catalog_system/pub/products/crossselling/showtogether/{productId}",
      operationId: "ProductSearchShowTogether",
      inputSchema: crossSellingSchema,
      handler: (input) =>
        run(crossSellingSchema, input, async (parsed): Promise<readonly Product[]> =>
          client.productSearchShowTogether(parsed)
        ),
    },
    {
      name: "product_search_similars",
      description:
        "Retrieve related product searches via GET /api/catalog_system/pub/products/crossselling/similars/{productId}.",
      method: "GET",
      path: "/api/catalog_system/pub/products/crossselling/similars/{productId}",
      operationId: "ProductSearchSimilars",
      inputSchema: crossSellingSchema,
      handler: (input) =>
        run(crossSellingSchema, input, async (parsed): Promise<readonly Product[]> =>
          client.productSearchSimilars(parsed)
        ),
    },
    {
      name: "product_search_suggestions",
      description:
        "Retrieve other product suggestions related to the product via GET /api/catalog_system/pub/products/crossselling/suggestions/{productId}.",
      method: "GET",
      path: "/api/catalog_system/pub/products/crossselling/suggestions/{productId}",
      operationId: "ProductSearchSuggestions",
      inputSchema: crossSellingSchema,
      handler: (input) =>
        run(crossSellingSchema, input, async (parsed): Promise<readonly Product[]> =>
          client.productSearchSuggestions(parsed)
        ),
    },
    {
      name: "product_search_who_bought_also_bought",
      description:
        "Retrieve related products that the user also bought via GET /api/catalog_system/pub/products/crossselling/whoboughtalsobought/{productId}.",
      method: "GET",
      path: "/api/catalog_system/pub/products/crossselling/whoboughtalsobought/{productId}",
      operationId: "ProductSearchWhoBoughtAlsoBought",
      inputSchema: crossSellingSchema,
      handler: (input) =>
        run(crossSellingSchema, input, async (parsed): Promise<readonly Product[]> =>
          client.productSearchWhoBoughtAlsoBought(parsed)
        ),
    },
    {
      name: "product_search_who_saw_also_bought",
      description:
        "Retrieve related products that the user saw and also bought via GET /api/catalog_system/pub/products/crossselling/whosawalsobought/{productId}.",
      method: "GET",
      path: "/api/catalog_system/pub/products/crossselling/whosawalsobought/{productId}",
      operationId: "ProductSearchWhoSawAlsoBought",
      inputSchema: crossSellingSchema,
      handler: (input) =>
        run(crossSellingSchema, input, async (parsed): Promise<readonly Product[]> =>
          client.productSearchWhoSawAlsoBought(parsed)
        ),
    },
    {
      name: "product_search_who_saw_also_saw",
      description:
        "Retrieve related products that the user also saw via GET /api/catalog_system/pub/products/crossselling/whosawalsosaw/{productId}.",
      method: "GET",
      path: "/api/catalog_system/pub/products/crossselling/whosawalsosaw/{productId}",
      operationId: "ProductSearchWhoSawAlsoSaw",
      inputSchema: crossSellingSchema,
      handler: (input) =>
        run(crossSellingSchema, input, async (parsed): Promise<readonly Product[]> =>
          client.productSearchWhoSawAlsoSaw(parsed)
        ),
    },
    {
      name: "search_product_offers",
      description:
        "Retrieve existing offers of a product via GET /api/catalog_system/pub/products/offers/{productId}.",
      method: "GET",
      path: "/api/catalog_system/pub/products/offers/{productId}",
      operationId: "ProductOffers",
      inputSchema: productOffersSchema,
      handler: (input) =>
        run(productOffersSchema, input, async (parsed): Promise<readonly SkuOffer[]> =>
          client.searchProductOffers(parsed)
        ),
    },
    {
      name: "search_sku_offers",
      description:
        "Retrieve existing offers of a SKU via GET /api/catalog_system/pub/products/offers/{productId}/sku/{skuId}.",
      method: "GET",
      path: "/api/catalog_system/pub/products/offers/{productId}/sku/{skuId}",
      operationId: "SkuOffers",
      inputSchema: skuOffersSchema,
      handler: (input) =>
        run(skuOffersSchema, input, async (parsed): Promise<readonly SkuOffer[]> =>
          client.searchSkuOffers(parsed)
        ),
    },
    {
      name: "search_products",
      description:
        "Retrieve store products filtered, sorted and paginated via GET /api/catalog_system/pub/products/search.",
      method: "GET",
      path: "/api/catalog_system/pub/products/search",
      operationId: "ProductSearchFilteredandOrdered",
      inputSchema: productSearchSchema,
      handler: (input) =>
        run(productSearchSchema, input, async (parsed): Promise<readonly Product[]> =>
          client.searchProducts(parsed)
        ),
    },
    {
      name: "search_product_by_url",
      description:
        "Retrieve the product of a URL via GET /api/catalog_system/pub/products/search/{product-text-link}/p.",
      method: "GET",
      path: "/api/catalog_system/pub/products/search/{product-text-link}/p",
      operationId: "Searchbyproducturl",
      inputSchema: productUrlSchema,
      handler: (input) =>
        run(productUrlSchema, input, async (parsed): Promise<readonly Product[]> =>
          client.searchProductByUrl(parsed)
        ),
    },
    {
      name: "search_product_by_term",
      description:
        "Retrieve products related to a search term via GET /api/catalog_system/pub/products/search/{search}.",
      method: "GET",
      path: "/api/catalog_system/pub/products/search/{search}",
      operationId: "ProductSearch",
      inputSchema: productTermSchema,
      handler: (input) =>
        run(productTermSchema, input, async (parsed): Promise<readonly Product[]> =>
          client.searchProductByTerm(parsed)
        ),
    },
    {
      name: "autocomplete",
      description:
        "Retrieve product information related to the searched string via GET /buscaautocomplete.",
      method: "GET",
      path: "/buscaautocomplete",
      operationId: "AutoComplete",
      inputSchema: autocompleteSchema,
      handler: (input) =>
        run(autocompleteSchema, input, async (parsed): Promise<AutocompleteResponse> =>
          client.autoComplete(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VtexSearchClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VtexSearchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VtexSearchClient());

export type { AutocompleteItem, AutocompleteResponse, FacetEntry, FacetSearchResponse, Product, SkuOffer } from "./client";
