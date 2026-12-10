import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Botify API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-botify.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Recursive schema for arbitrary JSON values. */
const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ])
);

/** Schema for a JSON object payload. */
const jsonObjectSchema = z.record(z.string(), jsonValueSchema);

const username = z.string().min(1).describe("User's identifier");
const projectSlug = z.string().min(1).describe("Project's identifier");
const analysisSlug = z.string().min(1).describe("Analysis' identifier");
const pageParam = z.number().int().optional().describe("Page number");
const sizeParam = z.number().int().optional().describe("Page size");
const areaCurrent = z
  .enum(["current", "disappeared", "new", "search_engines_orphans"])
  .optional()
  .describe("Analysis context to execute the query");

const analysisScope = { username, project_slug: projectSlug, analysis_slug: analysisSlug };

const urlsQuerySchema = z
  .object({
    fields: z.array(z.string()).optional().describe("Fields to return (c.f. URLs datamodel)"),
    filters: jsonObjectSchema.optional().describe("Filter tree applied to the query"),
    sort: z.array(jsonObjectSchema).optional().describe("Sort clauses"),
  })
  .strict();

const urlsAggsQuerySchema = z
  .object({
    aggs: z.array(jsonObjectSchema).optional().describe("Aggregation clauses"),
    filters: jsonObjectSchema.optional().describe("Filter tree applied to every aggregation"),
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

function defineTool<Schema extends z.ZodTypeAny>(tool: McpTool<Schema>): McpTool {
  return tool;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const analysesSchema = z.object({ username, project_slug: projectSlug, page: pageParam, size: sizeParam }).strict();
  const analysisSchema = z.object({ ...analysisScope }).strict();
  const analysisPagedSchema = z
    .object({ ...analysisScope, page: pageParam, size: sizeParam })
    .strict();
  const listTypeSchema = z
    .object({ ...analysisScope, list_type: z.enum(["crawled", "errors"]).describe("URLs list type") })
    .strict();

  return [
    defineTool({
      name: "get_project_analyses",
      description: "List all analyses for a project (GET /analyses/{username}/{project_slug}).",
      method: "GET",
      path: "/analyses/{username}/{project_slug}",
      operationId: "getProjectAnalyses",
      inputSchema: analysesSchema,
      handler: (input) =>
        run(analysesSchema, input, async (parsed) =>
          client.getProjectAnalyses(parsed.username, parsed.project_slug, { page: parsed.page, size: parsed.size })
        ),
    }),
    defineTool({
      name: "get_analysis_summary",
      description: "Get an Analysis detail (GET .../{analysis_slug}).",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}",
      operationId: "getAnalysisSummary",
      inputSchema: analysisSchema,
      handler: (input) =>
        run(analysisSchema, input, async (parsed) =>
          client.getAnalysisSummary(parsed.username, parsed.project_slug, parsed.analysis_slug)
        ),
    }),
    defineTool({
      name: "get_crawl_statistics",
      description: "Return global statistics for an analysis.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics",
      operationId: "getCrawlStatistics",
      inputSchema: analysisSchema,
      handler: (input) =>
        run(analysisSchema, input, async (parsed) =>
          client.getCrawlStatistics(parsed.username, parsed.project_slug, parsed.analysis_slug)
        ),
    }),
    defineTool({
      name: "get_crawl_statistics_by_frequency",
      description: "Return crawl statistics grouped by time frequency (1 min, 5 mins or 60 min) for an analysis.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics/time",
      operationId: "getCrawlStatisticsByFrequency",
      inputSchema: z
        .object({
          ...analysisScope,
          limit: z.number().int().optional().describe("Max number of elements to retrieve"),
          frequency: z.enum(["1mn", "5mn", "60mn"]).describe("Aggregation frequency"),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...analysisScope,
            limit: z.number().int().optional(),
            frequency: z.enum(["1mn", "5mn", "60mn"]),
          })
          .strict();
        return run(schema, input, async (parsed) =>
          client.getCrawlStatisticsByFrequency(parsed.username, parsed.project_slug, parsed.analysis_slug, {
            frequency: parsed.frequency,
            limit: parsed.limit,
          })
        );
      },
    }),
    defineTool({
      name: "get_crawl_statistics_urls",
      description: "Return a list of 1000 latest URLs crawled (all crawled URLs or only URLs with HTTP errors).",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/crawl_statistics/urls/{list_type}",
      operationId: "getCrawlStatisticsUrls",
      inputSchema: listTypeSchema,
      handler: (input) =>
        run(listTypeSchema, input, async (parsed) =>
          client.getCrawlStatisticsUrls(parsed.username, parsed.project_slug, parsed.analysis_slug, parsed.list_type)
        ),
    }),
    defineTool({
      name: "get_ganalytics_orphan_urls",
      description: "List of Orphan URLs: URLs with visits in Google Analytics but never crawled.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/ganalytics/orphan_urls/{medium}/{source}",
      operationId: "getGanalyticsOrphanURLs",
      inputSchema: z
        .object({
          ...analysisScope,
          medium: z.enum(["organic", "social"]).describe("Type of traffic"),
          source: z.string().min(1).describe("Traffic source name"),
          page: pageParam,
          size: sizeParam,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...analysisScope,
            medium: z.enum(["organic", "social"]),
            source: z.string().min(1),
            page: z.number().int().optional(),
            size: z.number().int().optional(),
          })
          .strict();
        return run(schema, input, async (parsed) =>
          client.getGanalyticsOrphanURLs(
            parsed.username,
            parsed.project_slug,
            parsed.analysis_slug,
            parsed.medium,
            parsed.source,
            { page: parsed.page, size: parsed.size }
          )
        );
      },
    }),
    defineTool({
      name: "get_links_percentiles",
      description: "Get inlinks percentiles.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/links/percentiles",
      operationId: "getLinksPercentiles",
      inputSchema: analysisSchema,
      handler: (input) =>
        run(analysisSchema, input, async (parsed) =>
          client.getLinksPercentiles(parsed.username, parsed.project_slug, parsed.analysis_slug)
        ),
    }),
    defineTool({
      name: "get_page_rank_lost",
      description: "Lost pagerank.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/pagerank/lost",
      operationId: "getPageRankLost",
      inputSchema: analysisSchema,
      handler: (input) =>
        run(analysisSchema, input, async (parsed) =>
          client.getPageRankLost(parsed.username, parsed.project_slug, parsed.analysis_slug)
        ),
    }),
    defineTool({
      name: "get_sitemaps_report",
      description: "Get global information of the sitemaps found (indexes, invalid URLs, etc.).",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/report",
      operationId: "getSitemapsReport",
      inputSchema: analysisSchema,
      handler: (input) =>
        run(analysisSchema, input, async (parsed) =>
          client.getSitemapsReport(parsed.username, parsed.project_slug, parsed.analysis_slug)
        ),
    }),
    defineTool({
      name: "get_sitemaps_samples_out_of_config",
      description: "Sample list of URLs found in sitemaps but outside of the crawl perimeter.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/samples/out_of_config",
      operationId: "getSitemapsSamplesOutOfConfig",
      inputSchema: analysisPagedSchema,
      handler: (input) =>
        run(analysisPagedSchema, input, async (parsed) =>
          client.getSitemapsSamplesOutOfConfig(parsed.username, parsed.project_slug, parsed.analysis_slug, {
            page: parsed.page,
            size: parsed.size,
          })
        ),
    }),
    defineTool({
      name: "get_sitemaps_samples_sitemaps_only",
      description: "Sample list of URLs found in sitemaps and allowed by the project scope but not crawled.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/sitemaps/samples/sitemap_only",
      operationId: "getSitemapsSamplesSitemapsOnly",
      inputSchema: analysisPagedSchema,
      handler: (input) =>
        run(analysisPagedSchema, input, async (parsed) =>
          client.getSitemapsSamplesSitemapsOnly(parsed.username, parsed.project_slug, parsed.analysis_slug, {
            page: parsed.page,
            size: parsed.size,
          })
        ),
    }),
    defineTool({
      name: "get_links_top_domains",
      description: "Top domains.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/top_domains/domains",
      operationId: "getLinksTopDomains",
      inputSchema: analysisPagedSchema,
      handler: (input) =>
        run(analysisPagedSchema, input, async (parsed) =>
          client.getLinksTopDomains(parsed.username, parsed.project_slug, parsed.analysis_slug, {
            page: parsed.page,
            size: parsed.size,
          })
        ),
    }),
    defineTool({
      name: "get_links_top_subdomains",
      description: "Top subdomains.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/features/top_domains/subdomains",
      operationId: "getLinksTopSubdomains",
      inputSchema: analysisPagedSchema,
      handler: (input) =>
        run(analysisPagedSchema, input, async (parsed) =>
          client.getLinksTopSubdomains(parsed.username, parsed.project_slug, parsed.analysis_slug, {
            page: parsed.page,
            size: parsed.size,
          })
        ),
    }),
    defineTool({
      name: "get_urls",
      description: "Executes a query and returns a paginated response of URLs.",
      method: "POST",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls",
      operationId: "getUrls",
      inputSchema: z
        .object({ ...analysisScope, area: areaCurrent, page: pageParam, size: sizeParam, body: urlsQuerySchema })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...analysisScope,
            area: z.enum(["current", "disappeared", "new", "search_engines_orphans"]).optional(),
            page: z.number().int().optional(),
            size: z.number().int().optional(),
            body: urlsQuerySchema,
          })
          .strict();
        return run(schema, input, async (parsed) =>
          client.getUrls(parsed.username, parsed.project_slug, parsed.analysis_slug, parsed.body, {
            area: parsed.area,
            page: parsed.page,
            size: parsed.size,
          })
        );
      },
    }),
    defineTool({
      name: "get_urls_aggs",
      description: "Query aggregator: accepts multiple queries at once.",
      method: "POST",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/aggs",
      operationId: "getUrlsAggs",
      inputSchema: z
        .object({ ...analysisScope, area: areaCurrent, body: z.array(urlsAggsQuerySchema).min(1) })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...analysisScope,
            area: z.enum(["current", "disappeared", "new", "search_engines_orphans"]).optional(),
            body: z.array(urlsAggsQuerySchema).min(1),
          })
          .strict();
        return run(schema, input, async (parsed) =>
          client.getUrlsAggs(parsed.username, parsed.project_slug, parsed.analysis_slug, parsed.body, {
            area: parsed.area,
          })
        );
      },
    }),
    defineTool({
      name: "get_urls_datamodel",
      description: "Gets an Analysis datamodel.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/datamodel",
      operationId: "getUrlsDatamodel",
      inputSchema: z.object({ ...analysisScope, area: areaCurrent }).strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...analysisScope,
            area: z.enum(["current", "disappeared", "new", "search_engines_orphans"]).optional(),
          })
          .strict();
        return run(schema, input, async (parsed) =>
          client.getUrlsDatamodel(parsed.username, parsed.project_slug, parsed.analysis_slug, { area: parsed.area })
        );
      },
    }),
    defineTool({
      name: "get_urls_exports",
      description: "A list of the CSV exports requests and their current status.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/export",
      operationId: "getUrlsExports",
      inputSchema: analysisPagedSchema,
      handler: (input) =>
        run(analysisPagedSchema, input, async (parsed) =>
          client.getUrlsExports(parsed.username, parsed.project_slug, parsed.analysis_slug, {
            page: parsed.page,
            size: parsed.size,
          })
        ),
    }),
    defineTool({
      name: "create_urls_export",
      description: "Creates a new UrlExport object and starts a task exporting the results into a CSV.",
      method: "POST",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/export",
      operationId: "createUrlsExport",
      inputSchema: z.object({ ...analysisScope, area: areaCurrent, body: urlsQuerySchema }).strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...analysisScope,
            area: z.enum(["current", "disappeared", "new", "search_engines_orphans"]).optional(),
            body: urlsQuerySchema,
          })
          .strict();
        return run(schema, input, async (parsed) =>
          client.createUrlsExport(parsed.username, parsed.project_slug, parsed.analysis_slug, parsed.body, {
            area: parsed.area,
          })
        );
      },
    }),
    defineTool({
      name: "get_urls_export_status",
      description: "Checks the status of a CSV UrlExportJob object.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/export/{url_export_id}",
      operationId: "getUrlsExportStatus",
      inputSchema: z
        .object({ ...analysisScope, url_export_id: z.string().min(1).describe("Url Export ID") })
        .strict(),
      handler: (input) => {
        const schema = z.object({ ...analysisScope, url_export_id: z.string().min(1) }).strict();
        return run(schema, input, async (parsed) =>
          client.getUrlsExportStatus(parsed.username, parsed.project_slug, parsed.analysis_slug, parsed.url_export_id)
        );
      },
    }),
    defineTool({
      name: "get_urls_suggested_filters",
      description: "Return most frequent segments (suggested patterns) for a Botify Query.",
      method: "POST",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/suggested_filters",
      operationId: "getUrlsSuggestedFilters",
      inputSchema: z
        .object({
          ...analysisScope,
          area: z.enum(["current", "new"]).optional().describe("Analysis context"),
          body: urlsAggsQuerySchema,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...analysisScope,
            area: z.enum(["current", "new"]).optional(),
            body: urlsAggsQuerySchema,
          })
          .strict();
        return run(schema, input, async (parsed) =>
          client.getUrlsSuggestedFilters(parsed.username, parsed.project_slug, parsed.analysis_slug, parsed.body, {
            area: parsed.area,
          })
        );
      },
    }),
    defineTool({
      name: "get_url_detail",
      description: "Gets the detail of an URL for an analysis.",
      method: "GET",
      path: "/analyses/{username}/{project_slug}/{analysis_slug}/urls/{url}",
      operationId: "getUrlDetail",
      inputSchema: z
        .object({
          ...analysisScope,
          url: z.string().min(1).describe("(Urlencoded) searched URL"),
          fields: z.array(z.string()).optional().describe("Comma separated list of fields to return"),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...analysisScope,
            url: z.string().min(1),
            fields: z.array(z.string()).optional(),
          })
          .strict();
        return run(schema, input, async (parsed) =>
          client.getUrlDetail(parsed.username, parsed.project_slug, parsed.analysis_slug, parsed.url, {
            fields: parsed.fields,
          })
        );
      },
    }),
    defineTool({
      name: "get_user_projects",
      description: "List all active projects for the user.",
      method: "GET",
      path: "/projects/{username}",
      operationId: "getUserProjects",
      inputSchema: z.object({ username, page: pageParam, size: sizeParam }).strict(),
      handler: (input) => {
        const schema = z.object({ username, page: z.number().int().optional(), size: z.number().int().optional() }).strict();
        return run(schema, input, async (parsed) =>
          client.getUserProjects(parsed.username, { page: parsed.page, size: parsed.size })
        );
      },
    }),
    defineTool({
      name: "test_url_rewriting_rules",
      description: "Match and replace parts of a URL based on rules passed in POST data.",
      method: "POST",
      path: "/projects/{username}/{project_slug}/features/url_rewriting/rules_validator",
      operationId: "testUrlRewritingRules",
      inputSchema: z.object({ username, project_slug: projectSlug, body: jsonObjectSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ username, project_slug: projectSlug, body: jsonObjectSchema }).strict();
        return run(schema, input, async (parsed) =>
          client.testUrlRewritingRules(parsed.username, parsed.project_slug, parsed.body)
        );
      },
    }),
    defineTool({
      name: "get_saved_filters",
      description: "List all the project's saved filters (name, ID and filter value).",
      method: "GET",
      path: "/projects/{username}/{project_slug}/filters",
      operationId: "getSavedFilters",
      inputSchema: z.object({ username, project_slug: projectSlug, page: pageParam, size: sizeParam }).strict(),
      handler: (input) => {
        const schema = z
          .object({ username, project_slug: projectSlug, page: z.number().int().optional(), size: z.number().int().optional() })
          .strict();
        return run(schema, input, async (parsed) =>
          client.getSavedFilters(parsed.username, parsed.project_slug, { page: parsed.page, size: parsed.size })
        );
      },
    }),
    defineTool({
      name: "get_saved_filter",
      description: "Retrieves a specific saved filter's name, ID and filter value.",
      method: "GET",
      path: "/projects/{username}/{project_slug}/filters/{identifier}",
      operationId: "getSavedFilter",
      inputSchema: z
        .object({ username, project_slug: projectSlug, identifier: z.string().min(1).describe("Saved Filter's identifier") })
        .strict(),
      handler: (input) => {
        const schema = z.object({ username, project_slug: projectSlug, identifier: z.string().min(1) }).strict();
        return run(schema, input, async (parsed) =>
          client.getSavedFilter(parsed.username, parsed.project_slug, parsed.identifier)
        );
      },
    }),
    defineTool({
      name: "get_project_urls_aggs",
      description: "Project query aggregator executed on every completed analysis of the project.",
      method: "POST",
      path: "/projects/{username}/{project_slug}/urls/aggs",
      operationId: "getProjectUrlsAggs",
      inputSchema: z
        .object({
          username,
          project_slug: projectSlug,
          area: z.enum(["current", "disappeared", "new"]).optional().describe("Analysis context"),
          last_analysis_slug: z.string().optional().describe("Last analysis on the trend"),
          nb_analyses: z.number().int().min(1).max(20).optional().describe("Max number of analysis to return"),
          body: z.array(urlsAggsQuerySchema).min(1),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            username,
            project_slug: projectSlug,
            area: z.enum(["current", "disappeared", "new"]).optional(),
            last_analysis_slug: z.string().optional(),
            nb_analyses: z.number().int().min(1).max(20).optional(),
            body: z.array(urlsAggsQuerySchema).min(1),
          })
          .strict();
        return run(schema, input, async (parsed) =>
          client.getProjectUrlsAggs(parsed.username, parsed.project_slug, parsed.body, {
            area: parsed.area,
            last_analysis_slug: parsed.last_analysis_slug,
            nb_analyses: parsed.nb_analyses,
          })
        );
      },
    }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions, JsonObject };
