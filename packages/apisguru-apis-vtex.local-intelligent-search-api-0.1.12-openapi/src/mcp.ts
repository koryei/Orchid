import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutocompleteSearchSuggestions,
  type Banners,
  type Correction,
  type Facets,
  type ProductSearch,
  type SearchSuggestions,
  type TopSearches,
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

/** Semantic MCP server exposing every operation of the Intelligent Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-intelligent-search-api-0.1.12-openapi";
const SERVER_VERSION = "0.1.12";

const querySchema = z
  .string()
  .optional()
  .describe("Search term. It can contain any character.");

const localeSchema = z
  .string()
  .min(2)
  .max(35)
  .optional()
  .describe("Target language as a BCP 47 language code, e.g. en-US");

const facetsSchema = z
  .string()
  .min(1)
  .max(2000)
  .describe(
    "Facet path in the form /${facetKey1}/${facetValue1}/.../${facetKeyN}/${facetValueN}, e.g. category-1/clothing/category-2/shirt"
  );

const hideUnavailableItemsSchema = z
  .boolean()
  .optional()
  .describe("Whether the result should hide unavailable items (true) or not (false)");

const countSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Number of products per page (default 24)");

const pageSchema = z.number().int().min(1).optional().describe("Current search page (default 1)");

const sortSchema = z
  .enum([
    "price:desc",
    "price:asc",
    "orders:desc",
    "name:desc",
    "name:asc",
    "release:desc",
    "discount:desc",
  ])
  .optional()
  .describe("Sort type; relevance order is used when omitted");

const simulationBehaviorSchema = z
  .enum(["default", "skip", "only1P"])
  .optional()
  .describe("Simulation behavior: default, skip or only1P");

const termInputSchema = z
  .object({ query: querySchema, locale: localeSchema })
  .strict();

const bannersInputSchema = z
  .object({ facets: facetsSchema, query: querySchema, locale: localeSchema })
  .strict();

const facetsInputSchema = z
  .object({
    facets: facetsSchema,
    query: querySchema,
    locale: localeSchema,
    hideUnavailableItems: hideUnavailableItemsSchema,
  })
  .strict();

const productSearchInputSchema = z
  .object({
    facets: facetsSchema,
    query: querySchema,
    simulationBehavior: simulationBehaviorSchema,
    count: countSchema,
    page: pageSchema,
    sort: sortSchema,
    locale: localeSchema,
    hideUnavailableItems: hideUnavailableItemsSchema,
  })
  .strict();

const topSearchesInputSchema = z.object({ locale: localeSchema }).strict();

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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "autocomplete_suggestions",
      description:
        "List the suggested terms and attributes similar to the search term (GET /autocomplete_suggestions).",
      method: "GET",
      path: "/autocomplete_suggestions",
      operationId: "autocompleteSuggestions",
      inputSchema: termInputSchema,
      handler: (input) =>
        run(termInputSchema, input, async (parsed): Promise<AutocompleteSearchSuggestions> =>
          client.autocompleteSuggestions({ query: parsed.query, locale: parsed.locale })
        ),
    },
    {
      name: "banners",
      description: "List the banners registered for a given query (GET /banners/{facets}).",
      method: "GET",
      path: "/banners/{facets}",
      operationId: "banners",
      inputSchema: bannersInputSchema,
      handler: (input) =>
        run(bannersInputSchema, input, async (parsed): Promise<Banners> =>
          client.banners({ facets: parsed.facets, query: parsed.query, locale: parsed.locale })
        ),
    },
    {
      name: "correction_search",
      description: "Try to correct a misspelled term from the search (GET /correction_search).",
      method: "GET",
      path: "/correction_search",
      operationId: "correctionSearch",
      inputSchema: termInputSchema,
      handler: (input) =>
        run(termInputSchema, input, async (parsed): Promise<Correction> =>
          client.correctionSearch({ query: parsed.query, locale: parsed.locale })
        ),
    },
    {
      name: "facets",
      description: "List the possible facets for a given query (GET /facets/{facets}).",
      method: "GET",
      path: "/facets/{facets}",
      operationId: "facets",
      inputSchema: facetsInputSchema,
      handler: (input) =>
        run(facetsInputSchema, input, async (parsed): Promise<Facets> =>
          client.facets({
            facets: parsed.facets,
            query: parsed.query,
            locale: parsed.locale,
            hideUnavailableItems: parsed.hideUnavailableItems,
          })
        ),
    },
    {
      name: "product_search",
      description:
        "List the products for a given query, with paging, sorting and simulation controls (GET /product_search/{facets}).",
      method: "GET",
      path: "/product_search/{facets}",
      operationId: "productSearch",
      inputSchema: productSearchInputSchema,
      handler: (input) =>
        run(productSearchInputSchema, input, async (parsed): Promise<ProductSearch> =>
          client.productSearch({
            facets: parsed.facets,
            query: parsed.query,
            simulationBehavior: parsed.simulationBehavior,
            count: parsed.count,
            page: parsed.page,
            sort: parsed.sort,
            locale: parsed.locale,
            hideUnavailableItems: parsed.hideUnavailableItems,
          })
        ),
    },
    {
      name: "search_suggestions",
      description: "List suggested terms similar to the search term (GET /search_suggestions).",
      method: "GET",
      path: "/search_suggestions",
      operationId: "searchSuggestions",
      inputSchema: termInputSchema,
      handler: (input) =>
        run(termInputSchema, input, async (parsed): Promise<SearchSuggestions> =>
          client.searchSuggestions({ query: parsed.query, locale: parsed.locale })
        ),
    },
    {
      name: "top_searches",
      description: "List the 10 most searched terms (GET /top_searches).",
      method: "GET",
      path: "/top_searches",
      operationId: "topSearches",
      inputSchema: topSearchesInputSchema,
      handler: (input) =>
        run(topSearchesInputSchema, input, async (parsed): Promise<TopSearches> =>
          client.topSearches({ locale: parsed.locale })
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
