import { z } from "zod";
import {
  ApiError,
  CustomSearchClient,
  type ClientOptions,
  type CseSearchParams,
  type Search,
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

/** Semantic MCP server exposing every operation of the Custom Search API v1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-customsearch-v1-openapi";
const SERVER_VERSION = "1.0";

const searchParamsSchema = z
  .object({
    q: z.string().min(1).max(2_048).optional().describe("The search query."),
    cx: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe("The Programmable Search Engine ID to use for this request."),
    c2coff: z
      .string()
      .max(16)
      .optional()
      .describe("Enables (0, default) or disables (1) Simplified and Traditional Chinese Search."),
    cr: z.string().max(256).optional().describe("Restricts results to documents from a country."),
    dateRestrict: z
      .string()
      .max(16)
      .optional()
      .describe("Restricts results by date: d[n] days, w[n] weeks, m[n] months, y[n] years."),
    exactTerms: z.string().max(1_024).optional().describe("A phrase all results must contain."),
    excludeTerms: z
      .string()
      .max(1_024)
      .optional()
      .describe("A word or phrase that must not appear in the results."),
    fileType: z.string().max(64).optional().describe("Restricts results to a file extension."),
    filter: z
      .string()
      .max(8)
      .optional()
      .describe("Duplicate content filter: 0 disables, 1 enables (default)."),
    gl: z.string().max(8).optional().describe("Geolocation of the end user (country code)."),
    googlehost: z.string().max(64).optional().describe("Deprecated local Google domain."),
    highRange: z.string().max(64).optional().describe("Ending value for an inclusive range."),
    hl: z.string().max(16).optional().describe("User interface language."),
    hq: z.string().max(1_024).optional().describe("Query terms appended with a logical AND."),
    imgColorType: z
      .enum(["imgColorTypeUndefined", "mono", "gray", "color", "trans"])
      .optional()
      .describe("Restricts images to a colour type."),
    imgDominantColor: z
      .enum([
        "imgDominantColorUndefined",
        "black",
        "blue",
        "brown",
        "gray",
        "green",
        "orange",
        "pink",
        "purple",
        "red",
        "teal",
        "white",
        "yellow",
      ])
      .optional()
      .describe("Restricts images to a dominant colour."),
    imgSize: z
      .enum(["imgSizeUndefined", "HUGE", "ICON", "LARGE", "MEDIUM", "SMALL", "XLARGE", "XXLARGE"])
      .optional()
      .describe("Restricts images to a size."),
    imgType: z
      .enum(["imgTypeUndefined", "clipart", "face", "lineart", "stock", "photo", "animated"])
      .optional()
      .describe("Restricts images to a type."),
    linkSite: z.string().max(2_048).optional().describe("Results must link to this URL."),
    lowRange: z.string().max(64).optional().describe("Starting value for an inclusive range."),
    lr: z.string().max(32).optional().describe("Restricts documents to a language."),
    num: z
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .describe("Number of search results to return (1-10)."),
    orTerms: z
      .string()
      .max(1_024)
      .optional()
      .describe("Additional terms; each result must contain at least one."),
    relatedSite: z.string().max(2_048).optional().describe("Deprecated related-site filter."),
    rights: z.string().max(256).optional().describe("Filters based on licensing."),
    safe: z
      .enum(["safeUndefined", "active", "high", "medium", "off"])
      .optional()
      .describe("Search safety level."),
    searchType: z
      .enum(["searchTypeUndefined", "image"])
      .optional()
      .describe("Search type, image for a custom image search."),
    siteSearch: z.string().max(2_048).optional().describe("Site to always include or exclude."),
    siteSearchFilter: z
      .enum(["siteSearchFilterUndefined", "e", "i"])
      .optional()
      .describe("Include (i) or exclude (e) results from siteSearch."),
    sort: z.string().max(256).optional().describe("Sort expression applied to the results."),
    start: z.number().int().min(1).optional().describe("Index of the first result to return."),
  })
  .strict();

type SearchInput = z.infer<typeof searchParamsSchema>;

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

function toParams(parsed: SearchInput): CseSearchParams {
  return parsed;
}

async function run(
  input: unknown,
  execute: (parsed: SearchInput) => Promise<Search>
): Promise<McpToolResult> {
  const parsed = searchParamsSchema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(
        `Invalid input: ${parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"} ${issue.message}`)
          .join("; ")}`
      )
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CustomSearchClient): readonly McpTool[] {
  return [
    {
      name: "search_cse",
      description:
        "Search over a website or collection of websites via GET /customsearch/v1. Returns result metadata, search information and the matching items.",
      method: "GET",
      path: "/customsearch/v1",
      operationId: "search.cse.list",
      inputSchema: searchParamsSchema,
      handler: (input) =>
        run(input, async (parsed): Promise<Search> => client.search(toParams(parsed))),
    },
    {
      name: "search_cse_siterestrict",
      description:
        "Search restricted to a small set of URL patterns via GET /customsearch/v1/siterestrict. Returns result metadata, search information and the matching items.",
      method: "GET",
      path: "/customsearch/v1/siterestrict",
      operationId: "search.cse.siterestrict.list",
      inputSchema: searchParamsSchema,
      handler: (input) =>
        run(input, async (parsed): Promise<Search> => client.searchSiteRestricted(toParams(parsed))),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CustomSearchClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CustomSearchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CustomSearchClient());

export type { ClientOptions, CseSearchParams, Search };
