/**
 * Semantic MCP (Model Context Protocol) server surface for the Search Ads 360
 * (DoubleClick Search) API v2.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link DoubleClickSearchClient}.
 */
import { z } from "zod";
import { DoubleClickSearchClient } from "./client";
import type { CommonParameters } from "./client";

/** A single MCP tool exposing one Search Ads 360 operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: DoubleClickSearchClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: DoubleClickSearchClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: DoubleClickSearchClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** Identifier accepted in path segments; rejects separators and traversal. */
const identifier = z
  .string()
  .min(1)
  .max(128)
  .refine((value) => !/[/\\%]/.test(value) && !value.includes("..") && !/[\r\n]/.test(value), {
    message: "must not contain path separators, percent signs, CR/LF or '..'",
  });

const agencyId = identifier.describe("Numeric ID of the agency");
const advertiserId = identifier.describe("Numeric ID of the advertiser");
const engineAccountId = identifier.describe("Numeric ID of the engine account");
const customerId = identifier.describe("Customer ID of a client account in the new Search Ads 360 experience");
const reportId = identifier.describe("ID of the report request being polled");
const reportFragment = z.number().int().min(0).describe("The index of the report fragment to download");
const yyyymmdd = z
  .number()
  .int()
  .min(20091101)
  .max(99991231)
  .describe("Date in yyyymmdd format, between 20091101 and 99991231");
const rowCount = z.number().int().min(1).max(1000).describe("The number of conversions to return per call");
const startRow = z.number().int().min(0).describe("The 0-based starting index for retrieving results");

/** Google common query parameters, shared by every operation. */
const commonSchema = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().optional().describe("Quota identifier for server-side applications"),
  upload_protocol: z.string().optional().describe("Upload protocol for media"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
};

const customDimensionSchema = z
  .object({ name: z.string().optional(), value: z.string().optional() })
  .strict()
  .describe("A custom dimension attached to a conversion");

const customMetricSchema = z
  .object({ name: z.string().optional(), value: z.number().optional() })
  .strict()
  .describe("A custom metric attached to a conversion");

const conversionSchema = z
  .object({
    adGroupId: z.string().optional(),
    adId: z.string().optional(),
    adUserDataConsent: z.enum(["UNKNOWN", "GRANTED", "DENIED"]).optional(),
    advertiserId: z.string().optional(),
    agencyId: z.string().optional(),
    attributionModel: z.string().optional(),
    campaignId: z.string().optional(),
    channel: z.string().optional(),
    clickId: z.string().optional(),
    conversionId: z.string().optional(),
    conversionModifiedTimestamp: z.string().optional(),
    conversionTimestamp: z.string().optional(),
    countMillis: z.string().optional(),
    criterionId: z.string().optional(),
    currencyCode: z.string().optional(),
    customDimension: z.array(customDimensionSchema).optional(),
    customMetric: z.array(customMetricSchema).optional(),
    customerId: z.string().optional(),
    deviceType: z.string().optional(),
    dsConversionId: z.string().optional(),
    engineAccountId: z.string().optional(),
    floodlightOrderId: z.string().optional(),
    inventoryAccountId: z.string().optional(),
    productCountry: z.string().optional(),
    productGroupId: z.string().optional(),
    productId: z.string().optional(),
    productLanguage: z.string().optional(),
    quantityMillis: z.string().optional(),
    revenueMicros: z.string().optional(),
    segmentationId: z.string().optional(),
    segmentationName: z.string().optional(),
    segmentationType: z.string().optional(),
    state: z.string().optional(),
    storeId: z.string().optional(),
    type: z.string().optional(),
  })
  .strict()
  .describe("A conversion containing data relevant to Search Ads 360");

const conversionListSchema = z
  .object({ conversion: z.array(conversionSchema).optional(), kind: z.string().optional() })
  .strict()
  .describe("A list of conversions");

const availabilitySchema = z
  .object({
    advertiserId: z.string().optional(),
    agencyId: z.string().optional(),
    availabilityTimestamp: z.string().optional(),
    customerId: z.string().optional(),
    segmentationId: z.string().optional(),
    segmentationName: z.string().optional(),
    segmentationType: z.string().optional(),
  })
  .strict()
  .describe("Availability data relevant to Search Ads 360");

const updateAvailabilityRequestSchema = z
  .object({ availabilities: z.array(availabilitySchema).optional() })
  .strict()
  .describe("The request to update availability");

const columnSpecSchema = z
  .object({
    columnName: z.string().optional(),
    customDimensionName: z.string().optional(),
    customMetricName: z.string().optional(),
    endDate: z.string().optional(),
    groupByColumn: z.boolean().optional(),
    headerText: z.string().optional(),
    platformSource: z.string().optional(),
    productReportPerspective: z.string().optional(),
    savedColumnName: z.string().optional(),
    startDate: z.string().optional(),
  })
  .strict()
  .describe("A report column selector");

const reportRequestSchema = z
  .object({
    columns: z.array(columnSpecSchema).optional(),
    downloadFormat: z.string().optional(),
    filters: z
      .array(
        z
          .object({
            column: columnSpecSchema.optional(),
            operator: z.string().optional(),
            values: z.array(z.unknown()).optional(),
          })
          .strict()
      )
      .optional(),
    includeDeletedEntities: z.boolean().optional(),
    includeRemovedEntities: z.boolean().optional(),
    maxRowsPerFile: z.number().int().optional(),
    orderBy: z
      .array(z.object({ column: columnSpecSchema.optional(), sortOrder: z.string().optional() }).strict())
      .optional(),
    reportScope: z
      .object({
        adGroupId: z.string().optional(),
        adId: z.string().optional(),
        advertiserId: z.string().optional(),
        agencyId: z.string().optional(),
        campaignId: z.string().optional(),
        engineAccountId: z.string().optional(),
        keywordId: z.string().optional(),
      })
      .strict()
      .optional(),
    reportType: z.string().optional(),
    rowCount: z.number().int().optional(),
    startRow: z.number().int().optional(),
    statisticsCurrency: z.string().optional(),
    timeRange: z
      .object({
        changedAttributesSinceTimestamp: z.string().optional(),
        changedMetricsSinceTimestamp: z.string().optional(),
        endDate: z.string().optional(),
        startDate: z.string().optional(),
      })
      .strict()
      .optional(),
    verifySingleTimeZone: z.boolean().optional(),
  })
  .strict()
  .describe("A request object used to create a Search Ads 360 report");

/** Extracts the Google common parameters from validated tool input. */
function commonParams(input: {
  dollarXgafv?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}): CommonParameters {
  const out: CommonParameters = {};
  if (input.dollarXgafv !== undefined) out.dollarXgafv = input.dollarXgafv;
  if (input.access_token !== undefined) out.access_token = input.access_token;
  if (input.alt !== undefined) out.alt = input.alt;
  if (input.callback !== undefined) out.callback = input.callback;
  if (input.fields !== undefined) out.fields = input.fields;
  if (input.key !== undefined) out.key = input.key;
  if (input.oauth_token !== undefined) out.oauth_token = input.oauth_token;
  if (input.prettyPrint !== undefined) out.prettyPrint = input.prettyPrint;
  if (input.quotaUser !== undefined) out.quotaUser = input.quotaUser;
  if (input.upload_protocol !== undefined) out.upload_protocol = input.upload_protocol;
  if (input.uploadType !== undefined) out.uploadType = input.uploadType;
  return out;
}

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "conversion_get",
    description: "Retrieves a list of conversions from a Search Ads 360 engine account.",
    method: "GET",
    path: "/doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/engine/{engineAccountId}/conversion",
    inputSchema: z
      .object({
        agencyId,
        advertiserId,
        engineAccountId,
        endDate: yyyymmdd.describe("Last date (inclusive) on which to retrieve conversions"),
        rowCount,
        startDate: yyyymmdd.describe("First date (inclusive) on which to retrieve conversions"),
        startRow,
        adGroupId: z.string().optional().describe("Numeric ID of the ad group"),
        adId: z.string().optional().describe("Numeric ID of the ad"),
        campaignId: z.string().optional().describe("Numeric ID of the campaign"),
        criterionId: z.string().optional().describe("Numeric ID of the criterion"),
        customerId: customerId.optional(),
        ...commonSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.getConversions({
        agencyId: input.agencyId,
        advertiserId: input.advertiserId,
        engineAccountId: input.engineAccountId,
        endDate: input.endDate,
        rowCount: input.rowCount,
        startDate: input.startDate,
        startRow: input.startRow,
        adGroupId: input.adGroupId,
        adId: input.adId,
        campaignId: input.campaignId,
        criterionId: input.criterionId,
        customerId: input.customerId,
        ...commonParams(input),
      }),
  }),
  defineTool({
    name: "conversion_get_by_customer_id",
    description: "Retrieves a list of conversions scoped to a Search Ads 360 customer ID.",
    method: "GET",
    path: "/doubleclicksearch/v2/customer/{customerId}/conversion",
    inputSchema: z
      .object({
        customerId,
        endDate: yyyymmdd.describe("Last date (inclusive) on which to retrieve conversions"),
        rowCount,
        startDate: yyyymmdd.describe("First date (inclusive) on which to retrieve conversions"),
        startRow,
        adGroupId: z.string().optional().describe("Numeric ID of the ad group"),
        adId: z.string().optional().describe("Numeric ID of the ad"),
        advertiserId: advertiserId.optional(),
        agencyId: agencyId.optional(),
        campaignId: z.string().optional().describe("Numeric ID of the campaign"),
        criterionId: z.string().optional().describe("Numeric ID of the criterion"),
        engineAccountId: engineAccountId.optional(),
        ...commonSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.getConversionsByCustomerId({
        customerId: input.customerId,
        endDate: input.endDate,
        rowCount: input.rowCount,
        startDate: input.startDate,
        startRow: input.startRow,
        adGroupId: input.adGroupId,
        adId: input.adId,
        advertiserId: input.advertiserId,
        agencyId: input.agencyId,
        campaignId: input.campaignId,
        criterionId: input.criterionId,
        engineAccountId: input.engineAccountId,
        ...commonParams(input),
      }),
  }),
  defineTool({
    name: "conversion_insert",
    description: "Inserts a batch of new conversions into Search Ads 360.",
    method: "POST",
    path: "/doubleclicksearch/v2/conversion",
    inputSchema: z.object({ body: conversionListSchema, ...commonSchema }).strict(),
    handler: (input, client) => client.insertConversions(input.body, commonParams(input)),
  }),
  defineTool({
    name: "conversion_update",
    description: "Updates a batch of conversions in Search Ads 360.",
    method: "PUT",
    path: "/doubleclicksearch/v2/conversion",
    inputSchema: z.object({ body: conversionListSchema, ...commonSchema }).strict(),
    handler: (input, client) => client.updateConversions(input.body, commonParams(input)),
  }),
  defineTool({
    name: "conversion_update_availability",
    description: "Updates the availabilities of a batch of floodlight activities in Search Ads 360.",
    method: "POST",
    path: "/doubleclicksearch/v2/conversion/updateAvailability",
    inputSchema: z.object({ body: updateAvailabilityRequestSchema, ...commonSchema }).strict(),
    handler: (input, client) => client.updateAvailability(input.body, commonParams(input)),
  }),
  defineTool({
    name: "reports_request",
    description: "Inserts a report request into the Search Ads 360 reporting system.",
    method: "POST",
    path: "/doubleclicksearch/v2/reports",
    inputSchema: z.object({ body: reportRequestSchema, ...commonSchema }).strict(),
    handler: (input, client) => client.requestReport(input.body, commonParams(input)),
  }),
  defineTool({
    name: "reports_generate",
    description: "Generates and returns a Search Ads 360 report immediately.",
    method: "POST",
    path: "/doubleclicksearch/v2/reports/generate",
    inputSchema: z.object({ body: reportRequestSchema, ...commonSchema }).strict(),
    handler: (input, client) => client.generateReport(input.body, commonParams(input)),
  }),
  defineTool({
    name: "reports_get",
    description: "Polls for the status of a Search Ads 360 report request.",
    method: "GET",
    path: "/doubleclicksearch/v2/reports/{reportId}",
    inputSchema: z.object({ reportId, ...commonSchema }).strict(),
    handler: (input, client) => client.getReport(input.reportId, commonParams(input)),
  }),
  defineTool({
    name: "reports_get_file",
    description: "Downloads a Search Ads 360 report file encoded in UTF-8.",
    method: "GET",
    path: "/doubleclicksearch/v2/reports/{reportId}/files/{reportFragment}",
    inputSchema: z.object({ reportId, reportFragment, ...commonSchema }).strict(),
    handler: (input, client) => client.getReportFile(input.reportId, input.reportFragment, commonParams(input)),
  }),
  defineTool({
    name: "reports_get_id_mapping_file",
    description: "Downloads a CSV of ID mappings between legacy and new Search Ads 360.",
    method: "GET",
    path: "/doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/idmapping",
    inputSchema: z.object({ agencyId, advertiserId, ...commonSchema }).strict(),
    handler: (input, client) => client.getIdMappingFile(input.agencyId, input.advertiserId, commonParams(input)),
  }),
  defineTool({
    name: "saved_columns_list",
    description: "Retrieves the list of saved columns for a specified advertiser.",
    method: "GET",
    path: "/doubleclicksearch/v2/agency/{agencyId}/advertiser/{advertiserId}/savedcolumns",
    inputSchema: z.object({ agencyId, advertiserId, ...commonSchema }).strict(),
    handler: (input, client) => client.listSavedColumns(input.agencyId, input.advertiserId, commonParams(input)),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: DoubleClickSearchClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
