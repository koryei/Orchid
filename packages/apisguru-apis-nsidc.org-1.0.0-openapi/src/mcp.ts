import { z } from "zod";
import { ApiError, NsidcClient, type SearchParams, type SortKey, type Source } from "./client";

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

/** Semantic MCP server exposing every operation of the NSIDC web service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nsidc.org-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const sourceValues = ["NSIDC", "ADE"] as const;

const sortKeyValues = [
  "score,,desc",
  "spatial_area,,asc",
  "spatial_area,,desc",
  "temporal_duration,,asc",
  "temporal_duration,,desc",
  "updated,,desc",
] as const;

const searchTermsSchema = z
  .string()
  .min(1)
  .optional()
  .describe("URL-encoded keyword or keywords desired by the client (OpenSearch 1.1)");

const countSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Number of search results per page (OpenSearch 1.1, default 25)");

const startIndexSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("First search result desired by the client (OpenSearch 1.1, default 1)");

const spatialSchema = z
  .string()
  .regex(/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/)
  .optional()
  .describe("Bounding box as four comma separated values W,S,E,N (OpenSearch-Geo 1.0)");

const sortKeysSchema = z
  .enum(sortKeyValues)
  .optional()
  .describe("Result ordering: relevance, spatial area, temporal duration or update time");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Date in yyyy-mm-dd format");

const facetFiltersSchema = z
  .string()
  .min(2)
  .optional()
  .describe("URL-encoded JSON object mapping facet names to arrays of selected values");

const sourceSchema = z
  .enum(sourceValues)
  .optional()
  .describe("Which source to query: NSIDC directly or the Arctic Data Explorer (ADE)");

const searchInputSchema = z
  .object({
    searchTerms: searchTermsSchema,
    count: countSchema,
    startIndex: startIndexSchema,
    spatial: spatialSchema,
    sortKeys: sortKeysSchema,
    startDate: dateSchema,
    endDate: dateSchema,
    facetFilters: facetFiltersSchema,
    source: sourceSchema,
  })
  .strict();

const descriptionInputSchema = z.object({}).strict();

const suggestInputSchema = z
  .object({
    q: z.string().min(2).describe("Partial search terms typed into the interface"),
    source: z.enum(sourceValues).describe("Which source to query: NSIDC or the Arctic Data Explorer"),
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

function toSearchParams(parsed: z.infer<typeof searchInputSchema>): SearchParams {
  return {
    searchTerms: parsed.searchTerms,
    count: parsed.count,
    startIndex: parsed.startIndex,
    spatial: parsed.spatial,
    sortKeys: parsed.sortKeys as SortKey | undefined,
    startDate: parsed.startDate,
    endDate: parsed.endDate,
    facetFilters: parsed.facetFilters,
    source: parsed.source as Source | undefined,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NsidcClient): readonly McpTool[] {
  return [
    {
      name: "facets",
      description:
        "View the facet information corresponding to a search, using the same parameters as the OpenSearch endpoint (GET /Facets).",
      method: "GET",
      path: "/Facets",
      operationId: "facets",
      inputSchema: searchInputSchema,
      handler: (input) =>
        run(searchInputSchema, input, async (parsed): Promise<string> =>
          client.facets(toSearchParams(parsed))
        ),
    },
    {
      name: "open_search",
      description:
        "Search NSIDC data documents using the OpenSearch 1.1 specification with Geo and SRU extensions, returning Atom XML (GET /OpenSearch).",
      method: "GET",
      path: "/OpenSearch",
      operationId: "open search",
      inputSchema: searchInputSchema,
      handler: (input) =>
        run(searchInputSchema, input, async (parsed): Promise<string> =>
          client.openSearch(toSearchParams(parsed))
        ),
    },
    {
      name: "opensearch_description",
      description:
        "Describe the web interface of NSIDC's data search engine as an OpenSearch description document (GET /OpenSearchDescription).",
      method: "GET",
      path: "/OpenSearchDescription",
      operationId: "opensearch description",
      inputSchema: descriptionInputSchema,
      handler: (input) =>
        run(descriptionInputSchema, input, async (): Promise<string> => client.openSearchDescription()),
    },
    {
      name: "suggest",
      description:
        "Suggest search terms based on a partial query, following the OpenSearch Suggestions 1.0 extension (GET /suggest).",
      method: "GET",
      path: "/suggest",
      operationId: "id",
      inputSchema: suggestInputSchema,
      handler: (input) =>
        run(suggestInputSchema, input, async (parsed): Promise<string> =>
          client.suggest({ q: parsed.q, source: parsed.source as Source })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NsidcClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NsidcClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NsidcClient());
