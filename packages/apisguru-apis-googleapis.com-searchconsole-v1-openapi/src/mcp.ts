import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CommonParams,
  type InspectUrlIndexResponse,
  type RunMobileFriendlyTestResponse,
  type SearchAnalyticsQueryResponse,
  type SitemapsListResponse,
  type SitesListResponse,
  type WmxSite,
  type WmxSitemap,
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

/** Semantic MCP server exposing every operation of the Search Console API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-searchconsole-v1-openapi";
const SERVER_VERSION = "1.0.0";

const siteUrlSchema = z
  .string()
  .min(1)
  .describe("The URI of the property as defined in Search Console, e.g. http://www.example.com/ or sc-domain:example.com");

const feedpathSchema = z
  .string()
  .min(1)
  .describe("The URL of the actual sitemap, e.g. http://www.example.com/sitemap.xml");

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key that identifies the project"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier, at most 40 characters"),
  uploadProtocol: z.string().optional().describe("Upload protocol for media, e.g. raw or multipart"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media, e.g. media or multipart"),
};

const inspectBodySchema = z
  .object({
    inspectionUrl: z.string().min(1).describe("Required. URL to inspect; must be under siteUrl"),
    languageCode: z.string().optional().describe("IETF BCP-47 language code for translated issue messages"),
    siteUrl: z.string().min(1).describe("Required. Property URL as defined in Search Console"),
  })
  .strict();

const mobileFriendlyBodySchema = z
  .object({
    requestScreenshot: z.boolean().optional().describe("Whether a screenshot is requested; default false"),
    url: z.string().min(1).describe("URL for inspection"),
  })
  .strict();

const dimensionFilterSchema = z
  .object({
    dimension: z.enum(["QUERY", "PAGE", "COUNTRY", "DEVICE", "SEARCH_APPEARANCE"]).optional(),
    expression: z.string().optional(),
    operator: z
      .enum(["EQUALS", "NOT_EQUALS", "CONTAINS", "NOT_CONTAINS", "INCLUDING_REGEX", "EXCLUDING_REGEX"])
      .optional(),
  })
  .strict();

const dimensionFilterGroupSchema = z
  .object({
    filters: z.array(dimensionFilterSchema).optional(),
    groupType: z.enum(["AND"]).optional(),
  })
  .strict();

const searchTypeSchema = z.enum(["WEB", "IMAGE", "VIDEO", "NEWS", "DISCOVER", "GOOGLE_NEWS"]);

const searchAnalyticsBodySchema = z
  .object({
    aggregationType: z.enum(["AUTO", "BY_PROPERTY", "BY_PAGE", "BY_NEWS_SHOWCASE_PANEL"]).optional(),
    dataState: z.enum(["DATA_STATE_UNSPECIFIED", "FINAL", "ALL"]).optional(),
    dimensionFilterGroups: z.array(dimensionFilterGroupSchema).optional(),
    dimensions: z
      .array(z.enum(["DATE", "QUERY", "PAGE", "COUNTRY", "DEVICE", "SEARCH_APPEARANCE"]))
      .optional(),
    endDate: z.string().optional().describe("End date of the range in YYYY-MM-DD (PST)"),
    rowLimit: z.number().int().min(1).max(25_000).optional(),
    searchType: searchTypeSchema.optional(),
    startDate: z.string().optional().describe("Start date of the range in YYYY-MM-DD (PST)"),
    startRow: z.number().int().min(0).optional(),
    type: searchTypeSchema.optional(),
  })
  .strict();

const noParamsSchema = z.object(commonFields).strict();

const siteParamsSchema = z.object({ siteUrl: siteUrlSchema, ...commonFields }).strict();

const sitemapParamsSchema = z
  .object({ siteUrl: siteUrlSchema, feedpath: feedpathSchema, ...commonFields })
  .strict();

const sitemapsListSchema = z
  .object({
    siteUrl: siteUrlSchema,
    sitemapIndex: z
      .string()
      .optional()
      .describe("A URL of a site's sitemap index, e.g. http://www.example.com/sitemapindex.xml"),
    ...commonFields,
  })
  .strict();

const inspectSchema = z.object({ body: inspectBodySchema, ...commonFields }).strict();

const mobileFriendlySchema = z.object({ body: mobileFriendlyBodySchema, ...commonFields }).strict();

const searchAnalyticsSchema = z
  .object({ siteUrl: siteUrlSchema, body: searchAnalyticsBodySchema, ...commonFields })
  .strict();

function commonParams(input: z.infer<typeof noParamsSchema>): CommonParams {
  return {
    xgafv: input.xgafv,
    accessToken: input.accessToken,
    alt: input.alt,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauthToken: input.oauthToken,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    uploadProtocol: input.uploadProtocol,
    uploadType: input.uploadType,
  };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "url_inspection_inspect",
      description:
        "Inspect a URL in Google's index and return AMP, index status, mobile usability and rich results analysis (POST /v1/urlInspection/index:inspect).",
      method: "POST",
      path: "/v1/urlInspection/index:inspect",
      operationId: "searchconsole.urlInspection.index.inspect",
      inputSchema: inspectSchema,
      handler: (input) =>
        run(
          inspectSchema,
          input,
          async (parsed): Promise<InspectUrlIndexResponse> =>
            client.urlInspectionInspect(parsed.body, commonParams(parsed))
        ),
    },
    {
      name: "mobile_friendly_test_run",
      description:
        "Run the Mobile-Friendly Test for a URL and return the verdict, issues and optional screenshot (POST /v1/urlTestingTools/mobileFriendlyTest:run).",
      method: "POST",
      path: "/v1/urlTestingTools/mobileFriendlyTest:run",
      operationId: "searchconsole.urlTestingTools.mobileFriendlyTest.run",
      inputSchema: mobileFriendlySchema,
      handler: (input) =>
        run(
          mobileFriendlySchema,
          input,
          async (parsed): Promise<RunMobileFriendlyTestResponse> =>
            client.mobileFriendlyTestRun(parsed.body, commonParams(parsed))
        ),
    },
    {
      name: "sites_list",
      description: "List every Search Console site the authenticated user can access (GET /webmasters/v3/sites).",
      method: "GET",
      path: "/webmasters/v3/sites",
      operationId: "webmasters.sites.list",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(
          noParamsSchema,
          input,
          async (parsed): Promise<SitesListResponse> => client.sitesList(commonParams(parsed))
        ),
    },
    {
      name: "sites_get",
      description: "Retrieve permission information about one Search Console site (GET /webmasters/v3/sites/{siteUrl}).",
      method: "GET",
      path: "/webmasters/v3/sites/{siteUrl}",
      operationId: "webmasters.sites.get",
      inputSchema: siteParamsSchema,
      handler: (input) =>
        run(
          siteParamsSchema,
          input,
          async (parsed): Promise<WmxSite> => client.sitesGet(parsed.siteUrl, commonParams(parsed))
        ),
    },
    {
      name: "sites_delete",
      description: "Remove a site from the user's Search Console sites (DELETE /webmasters/v3/sites/{siteUrl}).",
      method: "DELETE",
      path: "/webmasters/v3/sites/{siteUrl}",
      operationId: "webmasters.sites.delete",
      inputSchema: siteParamsSchema,
      handler: (input) =>
        run(siteParamsSchema, input, async (parsed): Promise<void> => {
          await client.sitesDelete(parsed.siteUrl, commonParams(parsed));
          return undefined;
        }),
    },
    {
      name: "sites_add",
      description: "Add a site to the user's Search Console sites (PUT /webmasters/v3/sites/{siteUrl}).",
      method: "PUT",
      path: "/webmasters/v3/sites/{siteUrl}",
      operationId: "webmasters.sites.add",
      inputSchema: siteParamsSchema,
      handler: (input) =>
        run(siteParamsSchema, input, async (parsed): Promise<void> => {
          await client.sitesAdd(parsed.siteUrl, commonParams(parsed));
          return undefined;
        }),
    },
    {
      name: "search_analytics_query",
      description:
        "Query Search Console performance data with dimensions, filters and a date range (POST /webmasters/v3/sites/{siteUrl}/searchAnalytics/query).",
      method: "POST",
      path: "/webmasters/v3/sites/{siteUrl}/searchAnalytics/query",
      operationId: "webmasters.searchanalytics.query",
      inputSchema: searchAnalyticsSchema,
      handler: (input) =>
        run(
          searchAnalyticsSchema,
          input,
          async (parsed): Promise<SearchAnalyticsQueryResponse> =>
            client.searchAnalyticsQuery(parsed.siteUrl, parsed.body, commonParams(parsed))
        ),
    },
    {
      name: "sitemaps_list",
      description:
        "List the sitemaps submitted for a site, or included in a sitemap index file (GET /webmasters/v3/sites/{siteUrl}/sitemaps).",
      method: "GET",
      path: "/webmasters/v3/sites/{siteUrl}/sitemaps",
      operationId: "webmasters.sitemaps.list",
      inputSchema: sitemapsListSchema,
      handler: (input) =>
        run(
          sitemapsListSchema,
          input,
          async (parsed): Promise<SitemapsListResponse> =>
            client.sitemapsList(
              parsed.siteUrl,
              { sitemapIndex: parsed.sitemapIndex },
              commonParams(parsed)
            )
        ),
    },
    {
      name: "sitemaps_get",
      description: "Retrieve information about a specific sitemap (GET /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}).",
      method: "GET",
      path: "/webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
      operationId: "webmasters.sitemaps.get",
      inputSchema: sitemapParamsSchema,
      handler: (input) =>
        run(
          sitemapParamsSchema,
          input,
          async (parsed): Promise<WmxSitemap> =>
            client.sitemapsGet(parsed.siteUrl, parsed.feedpath, commonParams(parsed))
        ),
    },
    {
      name: "sitemaps_delete",
      description:
        "Delete a sitemap from the Sitemaps report (DELETE /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}).",
      method: "DELETE",
      path: "/webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
      operationId: "webmasters.sitemaps.delete",
      inputSchema: sitemapParamsSchema,
      handler: (input) =>
        run(sitemapParamsSchema, input, async (parsed): Promise<void> => {
          await client.sitemapsDelete(parsed.siteUrl, parsed.feedpath, commonParams(parsed));
          return undefined;
        }),
    },
    {
      name: "sitemaps_submit",
      description:
        "Submit a sitemap for a site (PUT /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}).",
      method: "PUT",
      path: "/webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
      operationId: "webmasters.sitemaps.submit",
      inputSchema: sitemapParamsSchema,
      handler: (input) =>
        run(sitemapParamsSchema, input, async (parsed): Promise<void> => {
          await client.sitemapsSubmit(parsed.siteUrl, parsed.feedpath, commonParams(parsed));
          return undefined;
        }),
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
