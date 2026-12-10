import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AreaResponse,
  type DailyQualityResponse,
  type OverallQualityResponse,
  type ReportResponse,
  type SiteResponse,
  type SiteTypeLayer,
  type SiteTypeResponse,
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

/** Semantic MCP server exposing every operation of the WebTRIS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-highwaysengland.co.uk-v1-openapi";
const SERVER_VERSION = "1.0.0";

const versionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version path segment (the {version} of /v{version}/...), defaults to 1");

const idListSchema = z.string().min(1).describe("Comma separated list of ids, e.g. 1,2,3");

const ddmmyyyySchema = z
  .string()
  .regex(/^\d{8}$/, "expected ddmmyyyy")
  .describe("Date in ddmmyyyy format, e.g. 31012016");

const pageSchema = z.number().int().min(0).describe("Page offset to return");
const pageSizeSchema = z.number().int().min(1).describe("Number of rows to return");
const reportSubTypeSchema = z.number().int().optional().describe("Optional report sub type id");
const reportTypeSchema = z.string().min(1).describe("Report type, e.g. Daily, Monthly, Annual");

const areasInput = z.object({ version: versionSchema }).strict();

const areasByIdsInput = z.object({ area_Ids: idListSchema, version: versionSchema }).strict();

const dailyQualityInput = z
  .object({
    siteId: z.string().min(1).describe("WebTRIS site id"),
    start_date: ddmmyyyySchema,
    end_date: ddmmyyyySchema,
    version: versionSchema,
  })
  .strict();

const overallQualityInput = z
  .object({
    sites: idListSchema,
    start_date: ddmmyyyySchema,
    end_date: ddmmyyyySchema,
    version: versionSchema,
  })
  .strict();

const reportInput = z
  .object({
    report_type: reportTypeSchema,
    sites: idListSchema,
    start_date: ddmmyyyySchema,
    end_date: ddmmyyyySchema,
    page: pageSchema,
    page_size: pageSizeSchema,
    reportSubTypeId: reportSubTypeSchema,
    version: versionSchema,
  })
  .strict();

const reportRangeInput = z
  .object({
    start_date: ddmmyyyySchema,
    end_date: ddmmyyyySchema,
    report_type: reportTypeSchema,
    sites: idListSchema,
    page: pageSchema,
    page_size: pageSizeSchema,
    reportSubTypeId: reportSubTypeSchema,
    version: versionSchema,
  })
  .strict();

const sitesInput = z.object({ version: versionSchema }).strict();

const sitesSelectedInput = z.object({ site_Ids: idListSchema, version: versionSchema }).strict();

const siteTypesInput = z.object({ version: versionSchema }).strict();

const siteTypeLayerInput = z
  .object({
    siteType_Id: z.number().int().describe("1 = MIDAS, 2 = TAME, 3 = TMU, 4 = TRADS Legacy"),
    version: versionSchema,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function pin(client: OrchidClient, version?: string): OrchidClient {
  return version === undefined || version === client.version ? client : client.withVersion(version);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "areas_get",
      description: "Returns the list of National Highways areas (GET /v{version}/areas).",
      method: "GET",
      path: "/v{version}/areas",
      operationId: "Areas_Get",
      inputSchema: areasInput,
      handler: (input) =>
        run(areasInput, input, (parsed): Promise<AreaResponse> => pin(client, parsed.version).areasGet()),
    },
    {
      name: "areas_get_by_ids",
      description: "Returns details of the selected area(s) (GET /v{version}/areas/{area_Ids}).",
      method: "GET",
      path: "/v{version}/areas/{area_Ids}",
      operationId: "Areas_GetByIds",
      inputSchema: areasByIdsInput,
      handler: (input) =>
        run(areasByIdsInput, input, (parsed): Promise<AreaResponse> =>
          pin(client, parsed.version).areasGetByIds(parsed.area_Ids)
        ),
    },
    {
      name: "quality_get_daily",
      description: "Returns daily data quality for a site between two dates (GET /v{version}/quality/daily).",
      method: "GET",
      path: "/v{version}/quality/daily",
      operationId: "Quality_GetDailyDataQualityForSite",
      inputSchema: dailyQualityInput,
      handler: (input) =>
        run(dailyQualityInput, input, (parsed): Promise<DailyQualityResponse> =>
          pin(client, parsed.version).qualityGetDaily(parsed.siteId, parsed.start_date, parsed.end_date)
        ),
    },
    {
      name: "quality_get_overall",
      description: "Returns overall data quality across sites between two dates (GET /v{version}/quality/overall).",
      method: "GET",
      path: "/v{version}/quality/overall",
      operationId: "Quality_GetOverallDataQualityForSites",
      inputSchema: overallQualityInput,
      handler: (input) =>
        run(overallQualityInput, input, (parsed): Promise<OverallQualityResponse> =>
          pin(client, parsed.version).qualityGetOverall(parsed.sites, parsed.start_date, parsed.end_date)
        ),
    },
    {
      name: "reports_index",
      description: "Gets a paged WebTRIS report of a given type (GET /v{version}/reports/{report_type}).",
      method: "GET",
      path: "/v{version}/reports/{report_type}",
      operationId: "Reports_Index",
      inputSchema: reportInput,
      handler: (input) =>
        run(reportInput, input, (parsed): Promise<ReportResponse> =>
          pin(client, parsed.version).reportsIndex(parsed.report_type, {
            sites: parsed.sites,
            start_date: parsed.start_date,
            end_date: parsed.end_date,
            page: parsed.page,
            page_size: parsed.page_size,
            reportSubTypeId: parsed.reportSubTypeId,
          })
        ),
    },
    {
      name: "reports_index_by_date_range",
      description:
        "Gets a paged WebTRIS report for an explicit date range (GET /v{version}/reports/{start_date}/to/{end_date}/{report_type}).",
      method: "GET",
      path: "/v{version}/reports/{start_date}/to/{end_date}/{report_type}",
      operationId: "Reports_IndexByDateRange",
      inputSchema: reportRangeInput,
      handler: (input) =>
        run(reportRangeInput, input, (parsed): Promise<ReportResponse> =>
          pin(client, parsed.version).reportsIndexByDateRange(
            parsed.start_date,
            parsed.end_date,
            parsed.report_type,
            {
              sites: parsed.sites,
              start_date: parsed.start_date,
              end_date: parsed.end_date,
              page: parsed.page,
              page_size: parsed.page_size,
              reportSubTypeId: parsed.reportSubTypeId,
            }
          )
        ),
    },
    {
      name: "sites_index",
      description: "Get a list of WebTRIS sites (GET /v{version}/sites).",
      method: "GET",
      path: "/v{version}/sites",
      operationId: "Sites_Index",
      inputSchema: sitesInput,
      handler: (input) =>
        run(sitesInput, input, (parsed): Promise<SiteResponse> => pin(client, parsed.version).sitesIndex()),
    },
    {
      name: "sites_get_selected",
      description: "Get the selected WebTRIS sites by id (GET /v{version}/sites/{site_Ids}).",
      method: "GET",
      path: "/v{version}/sites/{site_Ids}",
      operationId: "Sites_GetSelected",
      inputSchema: sitesSelectedInput,
      handler: (input) =>
        run(sitesSelectedInput, input, (parsed): Promise<SiteResponse> =>
          pin(client, parsed.version).sitesGetSelected(parsed.site_Ids)
        ),
    },
    {
      name: "sitetypes_index",
      description: "Return the list of site types (GET /v{version}/sitetypes).",
      method: "GET",
      path: "/v{version}/sitetypes",
      operationId: "SiteTypes_Index",
      inputSchema: siteTypesInput,
      handler: (input) =>
        run(siteTypesInput, input, (parsed): Promise<SiteTypeResponse> => pin(client, parsed.version).siteTypesIndex()),
    },
    {
      name: "sitetypes_get_sites",
      description:
        "Returns the layer metadata for the site type specified (GET /v{version}/sitetypes/{siteType_Id}/sites).",
      method: "GET",
      path: "/v{version}/sitetypes/{siteType_Id}/sites",
      operationId: "SiteTypes_GetSitesForPublicFacingAPI",
      inputSchema: siteTypeLayerInput,
      handler: (input) =>
        run(siteTypeLayerInput, input, (parsed): Promise<SiteTypeLayer> =>
          pin(client, parsed.version).siteTypesGetSites(parsed.siteType_Id)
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
