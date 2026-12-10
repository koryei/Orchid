/**
 * Semantic MCP (Model Context Protocol) server surface for the AdMob API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link AdmobClient}.
 */
import { z } from "zod";
import { AdmobClient } from "./client";

/** A single MCP tool exposing one AdMob operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AdmobClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AdmobClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives validated
 * schema output while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: AdmobClient): Promise<unknown> => config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared schemas -------------------------------------------------------

/** Resource name of an account, e.g. `accounts/pub-9876543210987654`. */
const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Resource name, e.g. accounts/pub-9876543210987654");

/** Query parameters shared by every Google API operation. */
const googleQueryShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Partial response field selector"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
  upload_protocol: z.string().optional().describe("Upload protocol"),
};

/** Pagination parameters added by list operations. */
const pageShape = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of resources to return"),
  pageToken: z.string().optional().describe("Continuation token from a previous list call"),
};

/** Whole or partial calendar date. */
const dateSchema = z
  .object({
    year: z.number().int().min(0).max(9999).optional(),
    month: z.number().int().min(0).max(12).optional(),
    day: z.number().int().min(0).max(31).optional(),
  })
  .strict();

/** Inclusive date range. */
const dateRangeSchema = z
  .object({
    startDate: dateSchema.optional(),
    endDate: dateSchema.optional(),
  })
  .strict();

/** Localization settings for a report. */
const localizationSettingsSchema = z
  .object({
    currencyCode: z.string().optional(),
    languageCode: z.string().optional(),
  })
  .strict();

/** A list of string values used by dimension filters. */
const stringListSchema = z.object({ values: z.array(z.string()).optional() }).strict();

const mediationDimension = z.enum([
  "DIMENSION_UNSPECIFIED",
  "DATE",
  "MONTH",
  "WEEK",
  "AD_SOURCE",
  "AD_SOURCE_INSTANCE",
  "AD_UNIT",
  "APP",
  "MEDIATION_GROUP",
  "COUNTRY",
  "FORMAT",
  "PLATFORM",
  "MOBILE_OS_VERSION",
  "GMA_SDK_VERSION",
  "APP_VERSION_NAME",
  "SERVING_RESTRICTION",
]);

const mediationMetric = z.enum([
  "METRIC_UNSPECIFIED",
  "AD_REQUESTS",
  "CLICKS",
  "ESTIMATED_EARNINGS",
  "IMPRESSIONS",
  "IMPRESSION_CTR",
  "MATCHED_REQUESTS",
  "MATCH_RATE",
  "OBSERVED_ECPM",
]);

const networkDimension = z.enum([
  "DIMENSION_UNSPECIFIED",
  "DATE",
  "MONTH",
  "WEEK",
  "AD_UNIT",
  "APP",
  "AD_TYPE",
  "COUNTRY",
  "FORMAT",
  "PLATFORM",
  "MOBILE_OS_VERSION",
  "GMA_SDK_VERSION",
  "APP_VERSION_NAME",
  "SERVING_RESTRICTION",
]);

const networkMetric = z.enum([
  "METRIC_UNSPECIFIED",
  "AD_REQUESTS",
  "CLICKS",
  "ESTIMATED_EARNINGS",
  "IMPRESSIONS",
  "IMPRESSION_CTR",
  "IMPRESSION_RPM",
  "MATCHED_REQUESTS",
  "MATCH_RATE",
  "SHOW_RATE",
]);

const sortOrder = z.enum(["SORT_ORDER_UNSPECIFIED", "ASCENDING", "DESCENDING"]);

/** Mediation report specification. */
const mediationReportSpecSchema = z
  .object({
    dateRange: dateRangeSchema.optional(),
    dimensionFilters: z
      .array(
        z
          .object({ dimension: mediationDimension.optional(), matchesAny: stringListSchema.optional() })
          .strict()
      )
      .optional(),
    dimensions: z.array(mediationDimension).optional(),
    localizationSettings: localizationSettingsSchema.optional(),
    maxReportRows: z.number().int().min(1).max(100000).optional(),
    metrics: z.array(mediationMetric).min(1).optional(),
    sortConditions: z
      .array(
        z
          .object({
            dimension: mediationDimension.optional(),
            metric: mediationMetric.optional(),
            order: sortOrder.optional(),
          })
          .strict()
      )
      .optional(),
    timeZone: z.string().optional(),
  })
  .strict();

/** Network report specification. */
const networkReportSpecSchema = z
  .object({
    dateRange: dateRangeSchema.optional(),
    dimensionFilters: z
      .array(
        z.object({ dimension: networkDimension.optional(), matchesAny: stringListSchema.optional() }).strict()
      )
      .optional(),
    dimensions: z.array(networkDimension).optional(),
    localizationSettings: localizationSettingsSchema.optional(),
    maxReportRows: z.number().int().min(1).max(100000).optional(),
    metrics: z.array(networkMetric).min(1).optional(),
    sortConditions: z
      .array(
        z
          .object({
            dimension: networkDimension.optional(),
            metric: networkMetric.optional(),
            order: sortOrder.optional(),
          })
          .strict()
      )
      .optional(),
    timeZone: z.string().optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_publisher_accounts",
    description:
      "Lists the AdMob publisher accounts the credentials can access, most recently signed-in first. Supports pageSize and pageToken pagination.",
    method: "GET",
    path: "/v1/accounts",
    inputSchema: z.object({ ...googleQueryShape, ...pageShape }).strict(),
    handler: (input, client) => client.listPublisherAccounts(input),
  }),
  defineTool({
    name: "get_publisher_account",
    description: "Gets the metadata (currency, time zone, publisher id) of one AdMob publisher account.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...googleQueryShape }).strict(),
    handler: ({ name, ...query }, client) => client.getPublisherAccount(name, query),
  }),
  defineTool({
    name: "list_ad_units",
    description: "Lists the ad units defined under a publisher account with their formats and ad types.",
    method: "GET",
    path: "/v1/{parent}/adUnits",
    inputSchema: z
      .object({ parent: resourceName.describe("Account resource name, e.g. accounts/pub-1234"), ...googleQueryShape, ...pageShape })
      .strict(),
    handler: ({ parent, ...query }, client) => client.listAdUnits(parent, query),
  }),
  defineTool({
    name: "list_apps",
    description: "Lists the apps registered under a publisher account with their store metadata and approval state.",
    method: "GET",
    path: "/v1/{parent}/apps",
    inputSchema: z
      .object({ parent: resourceName.describe("Account resource name, e.g. accounts/pub-1234"), ...googleQueryShape, ...pageShape })
      .strict(),
    handler: ({ parent, ...query }, client) => client.listApps(parent, query),
  }),
  defineTool({
    name: "generate_mediation_report",
    description:
      "Generates an AdMob mediation report from a report specification (dimensions, metrics, filters, sort conditions) and returns the first streamed response element.",
    method: "POST",
    path: "/v1/{parent}/mediationReport:generate",
    inputSchema: z
      .object({
        parent: resourceName.describe("Account resource name, e.g. accounts/pub-1234"),
        body: z.object({ reportSpec: mediationReportSpecSchema.optional() }).strict(),
        ...googleQueryShape,
      })
      .strict(),
    handler: ({ parent, body, ...query }, client) => client.generateMediationReport(parent, body, query),
  }),
  defineTool({
    name: "generate_network_report",
    description:
      "Generates an AdMob network report from a report specification (dimensions, metrics, filters, sort conditions) and returns the first streamed response element.",
    method: "POST",
    path: "/v1/{parent}/networkReport:generate",
    inputSchema: z
      .object({
        parent: resourceName.describe("Account resource name, e.g. accounts/pub-1234"),
        body: z.object({ reportSpec: networkReportSpecSchema.optional() }).strict(),
        ...googleQueryShape,
      })
      .strict(),
    handler: ({ parent, body, ...query }, client) => client.generateNetworkReport(parent, body, query),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AdmobClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
