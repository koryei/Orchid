import { z } from "zod";
import { ApiError, TravelPartnerClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Travel Partner API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-google.com-v3-openapi";
const SERVER_VERSION = "v3";

/** Resource name such as `accounts/123` or `accounts/123/brands/abc`. */
const resourceName = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(3)
    .max(512)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._~:-]*(?:\/[A-Za-z0-9][A-Za-z0-9._~:-]*)*$/, `${label} must be a resource name`)
    .describe(`${label} (example: ${example})`);

const parentName = resourceName("parent", "accounts/123456789");
const nameParam = resourceName("name", "accounts/123456789/brands/my-brand");

const jsonBody = z.record(z.string(), z.unknown()).describe("JSON request body");

const globalQueryFields = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Quota user identifier."),
  upload_protocol: z.string().optional().describe("Upload protocol for media."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
};

const globalQuery = z.object(globalQueryFields).strict();

const reportQuery = z
  .object({
    ...globalQueryFields,
    aggregateBy: z.string().optional().describe("Comma-separated list of fields to segment metrics by."),
    filter: z.string().optional().describe("Filter expression; the date field is required."),
    pageSize: z.number().int().min(1).max(10_000).optional().describe("Maximum number of results."),
    pageToken: z.string().optional().describe("Token for the next page."),
  })
  .strict();

const hotelViewsQuery = z
  .object({
    ...globalQueryFields,
    filter: z.string().optional().describe("Filter expression over hotelId, liveOnGoogle and matchStatus."),
    pageSize: z.number().int().min(1).optional().describe("Number of elements per page."),
    pageToken: z.string().optional().describe("Token of the page to retrieve."),
  })
  .strict();

const reconciliationListQuery = z
  .object({
    ...globalQueryFields,
    endDate: z.string().optional().describe("End of the date range, yyyy-mm-dd[THH[:MM[:SS]]]."),
    startDate: z.string().optional().describe("Beginning of the date range, yyyy-mm-dd[THH[:MM[:SS]]]."),
  })
  .strict();

const reconciliationGetQuery = z
  .object({
    ...globalQueryFields,
    includeMatchedPrices: z.boolean().optional().describe("Add matched prices into the report."),
    includeNonScoring: z.boolean().optional().describe("Add non-account impacting rows into the report."),
    includePixels: z.boolean().optional().describe("Add pixel signals into the report."),
  })
  .strict();

const brandPatchQuery = z
  .object({
    ...globalQueryFields,
    allowMissing: z.boolean().optional().describe("Create the brand when it is not found."),
    updateMask: z.string().optional().describe("Field mask of the fields to update, e.g. brand.display_names."),
  })
  .strict();

const setLiveOnGoogleSchema = z
  .object({
    account: resourceName("account", "accounts/123456789"),
    body: jsonBody.describe("SetLiveOnGoogleRequest payload."),
    query: globalQuery.optional(),
  })
  .strict();

const nameOnlySchema = z.object({ name: nameParam, query: globalQuery.optional() }).strict();

const reconciliationGetSchema = z
  .object({ name: nameParam, query: reconciliationGetQuery.optional() })
  .strict();

const brandPatchSchema = z
  .object({ name: nameParam, body: jsonBody.describe("Brand payload."), query: brandPatchQuery.optional() })
  .strict();

const reportQuerySchema = z
  .object({ name: nameParam, query: reportQuery.optional() })
  .strict();

const parentGlobalSchema = z.object({ parent: parentName, query: globalQuery.optional() }).strict();

const parentBodySchema = z
  .object({ parent: parentName, body: jsonBody, query: globalQuery.optional() })
  .strict();

const createBrandSchema = z
  .object({
    parent: parentName,
    brandId: z.string().min(1).max(255).describe("Required. The partner-determined brand identifier."),
    body: jsonBody.describe("Brand payload."),
    query: globalQuery.optional(),
  })
  .strict();

const hotelViewsSchema = z
  .object({ parent: parentName, query: hotelViewsQuery.optional() })
  .strict();

const reconciliationListSchema = z
  .object({ parent: parentName, query: reconciliationListQuery.optional() })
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
export function createMcpTools(client: TravelPartnerClient): readonly McpTool[] {
  return [
    {
      name: "hotels_set_live_on_google",
      description:
        "Collection-level custom method to update the Live on Google status for multiple properties. Each call can turn on or off multiple hotels.",
      method: "POST",
      path: "/v3/{account}/hotels:setLiveOnGoogle",
      operationId: "travelpartner.accounts.hotels.setLiveOnGoogle",
      inputSchema: setLiveOnGoogleSchema,
      handler: (input) =>
        run(setLiveOnGoogleSchema, input, async (parsed) =>
          client.setLiveOnGoogle(parsed.account, parsed.body, parsed.query ?? {})
        ),
    },
    {
      name: "account_links_delete",
      description: "Deletes an account link.",
      method: "DELETE",
      path: "/v3/{name}",
      operationId: "travelpartner.accounts.accountLinks.delete",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed) => client.deleteAccountLink(parsed.name, parsed.query ?? {})),
    },
    {
      name: "reconciliation_reports_get",
      description: "Returns a reconciliation report.",
      method: "GET",
      path: "/v3/{name}",
      operationId: "travelpartner.accounts.reconciliationReports.get",
      inputSchema: reconciliationGetSchema,
      handler: (input) =>
        run(reconciliationGetSchema, input, async (parsed) =>
          client.getReconciliationReport(parsed.name, parsed.query ?? {})
        ),
    },
    {
      name: "brands_patch",
      description: "Updates a brand.",
      method: "PATCH",
      path: "/v3/{name}",
      operationId: "travelpartner.accounts.brands.patch",
      inputSchema: brandPatchSchema,
      handler: (input) =>
        run(brandPatchSchema, input, async (parsed) =>
          client.patchBrand(parsed.name, parsed.body, parsed.query ?? {})
        ),
    },
    {
      name: "free_booking_links_report_views_query",
      description: "Queries a free booking links report for a specific account.",
      method: "GET",
      path: "/v3/{name}/freeBookingLinksReportViews:query",
      operationId: "travelpartner.accounts.freeBookingLinksReportViews.query",
      inputSchema: reportQuerySchema,
      handler: (input) =>
        run(reportQuerySchema, input, async (parsed) =>
          client.queryFreeBookingLinksReport(parsed.name, parsed.query ?? {})
        ),
    },
    {
      name: "participation_report_views_query",
      description: "Queries a participation report for a particular account.",
      method: "GET",
      path: "/v3/{name}/participationReportViews:query",
      operationId: "travelpartner.accounts.participationReportViews.query",
      inputSchema: reportQuerySchema,
      handler: (input) =>
        run(reportQuerySchema, input, async (parsed) =>
          client.queryParticipationReport(parsed.name, parsed.query ?? {})
        ),
    },
    {
      name: "property_performance_report_views_query",
      description: "Queries a property performance report for a specific account.",
      method: "GET",
      path: "/v3/{name}/propertyPerformanceReportViews:query",
      operationId: "travelpartner.accounts.propertyPerformanceReportViews.query",
      inputSchema: reportQuerySchema,
      handler: (input) =>
        run(reportQuerySchema, input, async (parsed) =>
          client.queryPropertyPerformanceReport(parsed.name, parsed.query ?? {})
        ),
    },
    {
      name: "account_links_list",
      description: "Returns the account links for a Hotel Center account.",
      method: "GET",
      path: "/v3/{parent}/accountLinks",
      operationId: "travelpartner.accounts.accountLinks.list",
      inputSchema: parentGlobalSchema,
      handler: (input) =>
        run(parentGlobalSchema, input, async (parsed) => client.listAccountLinks(parsed.parent, parsed.query ?? {})),
    },
    {
      name: "account_links_create",
      description: "Creates a new account link between a Hotel Center account and a Google Ads account.",
      method: "POST",
      path: "/v3/{parent}/accountLinks",
      operationId: "travelpartner.accounts.accountLinks.create",
      inputSchema: parentBodySchema,
      handler: (input) =>
        run(parentBodySchema, input, async (parsed) =>
          client.createAccountLink(parsed.parent, parsed.body, parsed.query ?? {})
        ),
    },
    {
      name: "brands_list",
      description: "Returns the brands for a partner account.",
      method: "GET",
      path: "/v3/{parent}/brands",
      operationId: "travelpartner.accounts.brands.list",
      inputSchema: parentGlobalSchema,
      handler: (input) =>
        run(parentGlobalSchema, input, async (parsed) => client.listBrands(parsed.parent, parsed.query ?? {})),
    },
    {
      name: "brands_create",
      description: "Creates a new brand.",
      method: "POST",
      path: "/v3/{parent}/brands",
      operationId: "travelpartner.accounts.brands.create",
      inputSchema: createBrandSchema,
      handler: (input) =>
        run(createBrandSchema, input, async (parsed) =>
          client.createBrand(parsed.parent, parsed.brandId, parsed.body, parsed.query ?? {})
        ),
    },
    {
      name: "hotel_views_list",
      description: "Returns the list of hotel views.",
      method: "GET",
      path: "/v3/{parent}/hotelViews",
      operationId: "travelpartner.accounts.hotelViews.list",
      inputSchema: hotelViewsSchema,
      handler: (input) =>
        run(hotelViewsSchema, input, async (parsed) => client.listHotelViews(parsed.parent, parsed.query ?? {})),
    },
    {
      name: "hotel_views_summarize",
      description: "Returns summarized information about hotels.",
      method: "GET",
      path: "/v3/{parent}/hotelViews:summarize",
      operationId: "travelpartner.accounts.hotelViews.summarize",
      inputSchema: parentGlobalSchema,
      handler: (input) =>
        run(parentGlobalSchema, input, async (parsed) =>
          client.summarizeHotelViews(parsed.parent, parsed.query ?? {})
        ),
    },
    {
      name: "icons_list",
      description: "Returns the icons for a partner account.",
      method: "GET",
      path: "/v3/{parent}/icons",
      operationId: "travelpartner.accounts.icons.list",
      inputSchema: parentGlobalSchema,
      handler: (input) =>
        run(parentGlobalSchema, input, async (parsed) => client.listIcons(parsed.parent, parsed.query ?? {})),
    },
    {
      name: "icons_create",
      description: "Uploads a new icon and starts its review process.",
      method: "POST",
      path: "/v3/{parent}/icons",
      operationId: "travelpartner.accounts.icons.create",
      inputSchema: parentBodySchema,
      handler: (input) =>
        run(parentBodySchema, input, async (parsed) => client.createIcon(parsed.parent, parsed.body, parsed.query ?? {})),
    },
    {
      name: "listings_verify",
      description: "Returns verified listings with data issues and serving eligibilities.",
      method: "POST",
      path: "/v3/{parent}/listings:verify",
      operationId: "travelpartner.accounts.listings.verify",
      inputSchema: parentBodySchema,
      handler: (input) =>
        run(parentBodySchema, input, async (parsed) =>
          client.verifyListings(parsed.parent, parsed.body, parsed.query ?? {})
        ),
    },
    {
      name: "price_accuracy_views_list",
      description: "Lists the available price accuracy views.",
      method: "GET",
      path: "/v3/{parent}/priceAccuracyViews",
      operationId: "travelpartner.accounts.priceAccuracyViews.list",
      inputSchema: parentGlobalSchema,
      handler: (input) =>
        run(parentGlobalSchema, input, async (parsed) =>
          client.listPriceAccuracyViews(parsed.parent, parsed.query ?? {})
        ),
    },
    {
      name: "price_accuracy_views_summarize",
      description: "Returns the price accuracy summary.",
      method: "GET",
      path: "/v3/{parent}/priceAccuracyViews:summarize",
      operationId: "travelpartner.accounts.priceAccuracyViews.summarize",
      inputSchema: parentGlobalSchema,
      handler: (input) =>
        run(parentGlobalSchema, input, async (parsed) =>
          client.summarizePriceAccuracy(parsed.parent, parsed.query ?? {})
        ),
    },
    {
      name: "price_coverage_views_list",
      description: "Returns the entire price coverage history.",
      method: "GET",
      path: "/v3/{parent}/priceCoverageViews",
      operationId: "travelpartner.accounts.priceCoverageViews.list",
      inputSchema: parentGlobalSchema,
      handler: (input) =>
        run(parentGlobalSchema, input, async (parsed) =>
          client.listPriceCoverageViews(parsed.parent, parsed.query ?? {})
        ),
    },
    {
      name: "price_coverage_views_latest",
      description: "Returns the latest price coverage view in full detail.",
      method: "GET",
      path: "/v3/{parent}/priceCoverageViews:latest",
      operationId: "travelpartner.accounts.priceCoverageViews.getLatest",
      inputSchema: parentGlobalSchema,
      handler: (input) =>
        run(parentGlobalSchema, input, async (parsed) =>
          client.getLatestPriceCoverage(parsed.parent, parsed.query ?? {})
        ),
    },
    {
      name: "reconciliation_reports_list",
      description: "Returns a list of the names of created reconciliation reports.",
      method: "GET",
      path: "/v3/{parent}/reconciliationReports",
      operationId: "travelpartner.accounts.reconciliationReports.list",
      inputSchema: reconciliationListSchema,
      handler: (input) =>
        run(reconciliationListSchema, input, async (parsed) =>
          client.listReconciliationReports(parsed.parent, parsed.query ?? {})
        ),
    },
    {
      name: "reconciliation_reports_create",
      description: "Creates a reconciliation report and uploads it to Google.",
      method: "POST",
      path: "/v3/{parent}/reconciliationReports",
      operationId: "travelpartner.accounts.reconciliationReports.create",
      inputSchema: parentBodySchema,
      handler: (input) =>
        run(parentBodySchema, input, async (parsed) =>
          client.createReconciliationReport(parsed.parent, parsed.body, parsed.query ?? {})
        ),
    },
    {
      name: "reconciliation_reports_validate",
      description: "Validates a reconciliation report.",
      method: "POST",
      path: "/v3/{parent}/reconciliationReports:validate",
      operationId: "travelpartner.accounts.reconciliationReports.validate",
      inputSchema: parentBodySchema,
      handler: (input) =>
        run(parentBodySchema, input, async (parsed) =>
          client.validateReconciliationReport(parsed.parent, parsed.body, parsed.query ?? {})
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TravelPartnerClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TravelPartnerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TravelPartnerClient());

export type { ClientOptions };
