import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CommonParams,
  type SearchAnalyticsQueryRequest,
  type SitemapsListParams,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-webmasters-v3-openapi";
const SERVER_VERSION = "0.0.1";

const commonSchema = z
  .object({
    alt: z.literal("json").optional().describe("Data format for the response"),
    fields: z.string().optional().describe("Selector specifying which fields to include"),
    key: z.string().optional().describe("API key identifying the project"),
    oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
    quotaUser: z.string().max(40).optional().describe("Opaque user identifier for quota"),
    userIp: z.string().optional().describe("Deprecated quota identifier; prefer quotaUser"),
  })
  .strict();

const siteUrlSchema = z
  .string()
  .min(1)
  .describe("URI of the property as defined in Search Console, e.g. https://www.example.com/");

const feedpathSchema = z
  .string()
  .min(1)
  .describe("URL of the actual sitemap, e.g. https://www.example.com/sitemap.xml");

const listSitesSchema = commonSchema;

const siteSchema = z.object({ siteUrl: siteUrlSchema }).merge(commonSchema).strict();

const sitemapsSchema = z
  .object({
    siteUrl: siteUrlSchema,
    sitemapIndex: z
      .string()
      .optional()
      .describe("A URL of a site's sitemap index, e.g. https://www.example.com/sitemapindex.xml"),
  })
  .merge(commonSchema)
  .strict();

const sitemapSchema = z
  .object({ siteUrl: siteUrlSchema, feedpath: feedpathSchema })
  .merge(commonSchema)
  .strict();

const dimensionFilterSchema = z
  .object({
    dimension: z.string().optional(),
    expression: z.string().optional(),
    operator: z.string().optional(),
  })
  .strict();

const dimensionFilterGroupSchema = z
  .object({
    filters: z.array(dimensionFilterSchema).optional(),
    groupType: z.string().optional(),
  })
  .strict();

const querySchema = z
  .object({
    siteUrl: siteUrlSchema,
    aggregationType: z.string().optional().describe("How data is aggregated (auto, byPage, byProperty)"),
    dataState: z.string().optional().describe("all for fresh data, final for finalized data"),
    dimensionFilterGroups: z.array(dimensionFilterGroupSchema).optional(),
    dimensions: z.array(z.string()).optional().describe("Dimensions to group results by"),
    endDate: z.string().optional().describe("End date of the range, YYYY-MM-DD"),
    rowLimit: z.number().int().min(1).max(5000).optional().describe("Maximum rows to return"),
    searchType: z.string().optional().describe("Search type filter, e.g. web"),
    startDate: z.string().optional().describe("Start date of the range, YYYY-MM-DD"),
    startRow: z.number().int().min(0).optional().describe("Zero-based index of the first row"),
  })
  .merge(commonSchema)
  .strict();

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

function commonParams(parsed: z.infer<typeof commonSchema>): CommonParams {
  return {
    alt: parsed.alt,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    userIp: parsed.userIp,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "sites_list",
      description: "Lists the user's Search Console sites from GET /sites.",
      method: "GET",
      path: "/sites",
      operationId: "webmasters.sites.list",
      inputSchema: listSitesSchema,
      handler: (input) =>
        run(listSitesSchema, input, (parsed) => client.listSites(commonParams(parsed))),
    },
    {
      name: "sites_get",
      description: "Retrieves information about a specific Search Console site from GET /sites/{siteUrl}.",
      method: "GET",
      path: "/sites/{siteUrl}",
      operationId: "webmasters.sites.get",
      inputSchema: siteSchema,
      handler: (input) =>
        run(siteSchema, input, (parsed) => client.getSite(parsed.siteUrl, commonParams(parsed))),
    },
    {
      name: "sites_add",
      description: "Adds a site to the user's Search Console sites via PUT /sites/{siteUrl}.",
      method: "PUT",
      path: "/sites/{siteUrl}",
      operationId: "webmasters.sites.add",
      inputSchema: siteSchema,
      handler: (input) =>
        run(siteSchema, input, async (parsed) => {
          await client.addSite(parsed.siteUrl, commonParams(parsed));
          return { siteUrl: parsed.siteUrl, added: true };
        }),
    },
    {
      name: "sites_delete",
      description: "Removes a site from the user's Search Console sites via DELETE /sites/{siteUrl}.",
      method: "DELETE",
      path: "/sites/{siteUrl}",
      operationId: "webmasters.sites.delete",
      inputSchema: siteSchema,
      handler: (input) =>
        run(siteSchema, input, async (parsed) => {
          await client.deleteSite(parsed.siteUrl, commonParams(parsed));
          return { siteUrl: parsed.siteUrl, deleted: true };
        }),
    },
    {
      name: "searchanalytics_query",
      description:
        "Queries Search Analytics rows grouped by the requested dimensions via POST /sites/{siteUrl}/searchAnalytics/query.",
      method: "POST",
      path: "/sites/{siteUrl}/searchAnalytics/query",
      operationId: "webmasters.searchanalytics.query",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, (parsed) => {
          const { siteUrl, ...rest } = parsed;
          const body: SearchAnalyticsQueryRequest = {};
          if (rest.aggregationType !== undefined) body.aggregationType = rest.aggregationType;
          if (rest.dataState !== undefined) body.dataState = rest.dataState;
          if (rest.dimensionFilterGroups !== undefined) {
            body.dimensionFilterGroups = rest.dimensionFilterGroups;
          }
          if (rest.dimensions !== undefined) body.dimensions = rest.dimensions;
          if (rest.endDate !== undefined) body.endDate = rest.endDate;
          if (rest.rowLimit !== undefined) body.rowLimit = rest.rowLimit;
          if (rest.searchType !== undefined) body.searchType = rest.searchType;
          if (rest.startDate !== undefined) body.startDate = rest.startDate;
          if (rest.startRow !== undefined) body.startRow = rest.startRow;
          return client.querySearchAnalytics(siteUrl, body, commonParams(rest));
        }),
    },
    {
      name: "sitemaps_list",
      description: "Lists sitemaps submitted for a site via GET /sites/{siteUrl}/sitemaps.",
      method: "GET",
      path: "/sites/{siteUrl}/sitemaps",
      operationId: "webmasters.sitemaps.list",
      inputSchema: sitemapsSchema,
      handler: (input) =>
        run(sitemapsSchema, input, (parsed) => {
          const params: SitemapsListParams = {
            ...commonParams(parsed),
            sitemapIndex: parsed.sitemapIndex,
          };
          return client.listSitemaps(parsed.siteUrl, params);
        }),
    },
    {
      name: "sitemaps_get",
      description: "Retrieves information about a specific sitemap via GET /sites/{siteUrl}/sitemaps/{feedpath}.",
      method: "GET",
      path: "/sites/{siteUrl}/sitemaps/{feedpath}",
      operationId: "webmasters.sitemaps.get",
      inputSchema: sitemapSchema,
      handler: (input) =>
        run(sitemapSchema, input, (parsed) =>
          client.getSitemap(parsed.siteUrl, parsed.feedpath, commonParams(parsed))
        ),
    },
    {
      name: "sitemaps_submit",
      description: "Submits a sitemap for a site via PUT /sites/{siteUrl}/sitemaps/{feedpath}.",
      method: "PUT",
      path: "/sites/{siteUrl}/sitemaps/{feedpath}",
      operationId: "webmasters.sitemaps.submit",
      inputSchema: sitemapSchema,
      handler: (input) =>
        run(sitemapSchema, input, async (parsed) => {
          await client.submitSitemap(parsed.siteUrl, parsed.feedpath, commonParams(parsed));
          return { siteUrl: parsed.siteUrl, feedpath: parsed.feedpath, submitted: true };
        }),
    },
    {
      name: "sitemaps_delete",
      description: "Deletes a sitemap from a site via DELETE /sites/{siteUrl}/sitemaps/{feedpath}.",
      method: "DELETE",
      path: "/sites/{siteUrl}/sitemaps/{feedpath}",
      operationId: "webmasters.sitemaps.delete",
      inputSchema: sitemapSchema,
      handler: (input) =>
        run(sitemapSchema, input, async (parsed) => {
          await client.deleteSitemap(parsed.siteUrl, parsed.feedpath, commonParams(parsed));
          return { siteUrl: parsed.siteUrl, feedpath: parsed.feedpath, deleted: true };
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

export type { ClientOptions };
