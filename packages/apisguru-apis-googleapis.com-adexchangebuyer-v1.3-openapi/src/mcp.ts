import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Account,
  type AccountsList,
  type BillingInfo,
  type BillingInfoList,
  type Budget,
  type ClientOptions,
  type Creative,
  type CreativesList,
  type DirectDeal,
  type DirectDealsList,
  type PerformanceReportList,
  type PretargetingConfig,
  type PretargetingConfigList,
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

/** Semantic MCP server exposing every operation of the Ad Exchange Buyer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-adexchangebuyer-v1.3-openapi";
const SERVER_VERSION = "1.3";

const commonQuery = {
  alt: z.string().optional().describe("Data format for the response (json)."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the calling project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Opaque string representing a user for quota purposes."),
  userIp: z.string().optional().describe("Deprecated legacy quota identifier; use quotaUser instead."),
} as const;

const bidderLocationSchema = z
  .object({
    maximumQps: z.number().int().optional().describe("Maximum queries per second Ad Exchange will send."),
    region: z.string().optional().describe("Geographical region: ASIA, EUROPE, US_EAST or US_WEST."),
    url: z.string().optional().describe("URL to which bid requests are sent."),
  })
  .strict();

const accountSchema = z
  .object({
    bidderLocation: z.array(bidderLocationSchema).optional().describe("Bidder locations with distinct URLs."),
    cookieMatchingNid: z.string().optional().describe("nid parameter used in cookie match requests."),
    cookieMatchingUrl: z.string().optional().describe("Base URL used in cookie match requests."),
    id: z.number().int().optional().describe("Account id."),
    kind: z.string().optional().describe("Resource type."),
    maximumActiveCreatives: z.number().int().optional().describe("Maximum number of active creatives."),
    maximumTotalQps: z.number().int().optional().describe("Upper bound for the sum of bidderLocation.maximumQps."),
    numberActiveCreatives: z.number().int().optional().describe("Creatives active in the last 30 days."),
  })
  .strict();

const budgetSchema = z
  .object({
    accountId: z.string().optional().describe("Account id; required for get and update requests."),
    billingId: z.string().optional().describe("Billing id selecting the adgroup."),
    budgetAmount: z.string().optional().describe("Daily budget amount in account currency."),
    currencyCode: z.string().optional().describe("Currency code for the buyer; cannot be altered here."),
    id: z.string().optional().describe("Unique id describing this item."),
    kind: z.string().optional().describe('Resource kind, i.e. "adexchangebuyer#budget".'),
  })
  .strict();

const imageAssetSchema = z
  .object({
    height: z.number().int().optional(),
    url: z.string().optional(),
    width: z.number().int().optional(),
  })
  .strict();

const nativeAdSchema = z
  .object({
    advertiser: z.string().optional(),
    appIcon: imageAssetSchema.optional(),
    body: z.string().optional(),
    callToAction: z.string().optional(),
    clickTrackingUrl: z.string().optional(),
    headline: z.string().optional(),
    image: imageAssetSchema.optional(),
    impressionTrackingUrl: z.array(z.string()).optional(),
    logo: imageAssetSchema.optional(),
    price: z.string().optional(),
    starRating: z.number().optional(),
  })
  .strict();

const creativeReasonSchema = z
  .object({ details: z.array(z.string()).optional(), reason: z.string().optional() })
  .strict();

const creativeSchema = z
  .object({
    HTMLSnippet: z.string().optional().describe("HTML snippet displaying the ad."),
    accountId: z.number().int().optional().describe("Account id."),
    adTechnologyProviders: z
      .object({
        detectedProviderIds: z.array(z.string()).optional(),
        hasUnidentifiedProvider: z.boolean().optional(),
      })
      .strict()
      .optional(),
    advertiserId: z.array(z.string()).optional().describe("Detected advertiser ids (read-only)."),
    advertiserName: z.string().optional().describe("Company advertised in the creative."),
    agencyId: z.string().optional().describe("Agency id for this creative."),
    apiUploadTimestamp: z.string().optional().describe("Last API upload timestamp (read-only)."),
    attribute: z.array(z.number().int()).optional().describe("Attributes of ads shown from this snippet."),
    buyerCreativeId: z.string().optional().describe("Buyer-specific creative id."),
    clickThroughUrl: z.array(z.string()).optional().describe("Destination URLs of the snippet."),
    corrections: z.array(creativeReasonSchema).optional().describe("Corrections applied (read-only)."),
    disapprovalReasons: z.array(creativeReasonSchema).optional().describe("Disapproval reasons (read-only)."),
    filteringReasons: z
      .object({
        date: z.string().optional(),
        reasons: z
          .array(
            z
              .object({
                filteringCount: z.string().optional(),
                filteringStatus: z.number().int().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
    height: z.number().int().optional().describe("Ad height."),
    impressionTrackingUrl: z.array(z.string()).optional().describe("URLs called to record impressions."),
    kind: z.string().optional().describe("Resource type."),
    nativeAd: nativeAdSchema.optional().describe("Native ad payload."),
    productCategories: z.array(z.number().int()).optional().describe("Detected product categories (read-only)."),
    restrictedCategories: z.array(z.number().int()).optional().describe("Restricted categories."),
    sensitiveCategories: z.array(z.number().int()).optional().describe("Detected sensitive categories (read-only)."),
    status: z.string().optional().describe("Creative serving status (read-only)."),
    vendorType: z.array(z.number().int()).optional().describe("Vendor types."),
    version: z.number().int().optional().describe("Creative version (read-only)."),
    videoURL: z.string().optional().describe("URL to fetch a video ad."),
    width: z.number().int().optional().describe("Ad width."),
  })
  .strict();

const placementSchema = z
  .object({ token: z.string().optional(), type: z.string().optional() })
  .strict();

const pretargetingConfigSchema = z
  .object({
    billingId: z.string().optional().describe("Billing id, blank for insert requests."),
    configId: z.string().optional().describe("Config id, generated automatically."),
    configName: z.string().optional().describe("Unique config name; required for all requests."),
    creativeType: z.array(z.string()).optional().describe("Exactly one of HTML or VIDEO creative type."),
    dimensions: z
      .array(z.object({ height: z.string().optional(), width: z.string().optional() }).strict())
      .optional()
      .describe("Supported ad dimensions."),
    excludedContentLabels: z.array(z.string()).optional(),
    excludedGeoCriteriaIds: z.array(z.string()).optional(),
    excludedPlacements: z.array(placementSchema).optional(),
    excludedUserLists: z.array(z.string()).optional(),
    excludedVerticals: z.array(z.string()).optional(),
    geoCriteriaIds: z.array(z.string()).optional(),
    isActive: z.boolean().optional().describe("Whether this config is active; required for all requests."),
    kind: z.string().optional(),
    languages: z.array(z.string()).optional(),
    maximumQps: z.string().optional(),
    mobileCarriers: z.array(z.string()).optional(),
    mobileDevices: z.array(z.string()).optional(),
    mobileOperatingSystemVersions: z.array(z.string()).optional(),
    placements: z.array(placementSchema).optional(),
    platforms: z.array(z.string()).optional(),
    supportedCreativeAttributes: z.array(z.string()).optional(),
    userLists: z.array(z.string()).optional(),
    vendorTypes: z.array(z.string()).optional(),
    verticals: z.array(z.string()).optional(),
  })
  .strict();

const idPath = { id: z.number().int().describe("The account id.") } as const;
const accountIdPath = { accountId: z.string().min(1).describe("The account id.") } as const;
const budgetPath = {
  accountId: z.string().min(1).describe("The account id associated with the budget."),
  billingId: z.string().min(1).describe("The billing id associated with the budget."),
} as const;
const configPath = {
  accountId: z.string().min(1).describe("The account id owning the configuration."),
  configId: z.string().min(1).describe("The specific id of the configuration."),
} as const;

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "accounts_list",
      description: "Retrieves the authenticated user's list of accounts (GET /accounts).",
      method: "GET",
      path: "/accounts",
      operationId: "adexchangebuyer.accounts.list",
      inputSchema: z.object({ ...commonQuery }).strict(),
      handler: (input) =>
        run(z.object({ ...commonQuery }).strict(), input, async (parsed): Promise<AccountsList> =>
          client.listAccounts(parsed)
        ),
    },
    {
      name: "accounts_get",
      description: "Gets one account by ID (GET /accounts/{id}).",
      method: "GET",
      path: "/accounts/{id}",
      operationId: "adexchangebuyer.accounts.get",
      inputSchema: z.object({ ...idPath, ...commonQuery }).strict(),
      handler: (input) =>
        run(z.object({ ...idPath, ...commonQuery }).strict(), input, async (parsed): Promise<Account> =>
          client.getAccount(parsed.id, parsed)
        ),
    },
    {
      name: "accounts_patch",
      description: "Updates an existing account with patch semantics (PATCH /accounts/{id}).",
      method: "PATCH",
      path: "/accounts/{id}",
      operationId: "adexchangebuyer.accounts.patch",
      inputSchema: z.object({ ...idPath, account: accountSchema, ...commonQuery }).strict(),
      handler: (input) =>
        run(
          z.object({ ...idPath, account: accountSchema, ...commonQuery }).strict(),
          input,
          async (parsed): Promise<Account> => client.patchAccount(parsed.id, parsed.account, parsed)
        ),
    },
    {
      name: "accounts_update",
      description: "Updates an existing account (PUT /accounts/{id}).",
      method: "PUT",
      path: "/accounts/{id}",
      operationId: "adexchangebuyer.accounts.update",
      inputSchema: z.object({ ...idPath, account: accountSchema, ...commonQuery }).strict(),
      handler: (input) =>
        run(
          z.object({ ...idPath, account: accountSchema, ...commonQuery }).strict(),
          input,
          async (parsed): Promise<Account> => client.updateAccount(parsed.id, parsed.account, parsed)
        ),
    },
    {
      name: "billing_info_list",
      description: "Retrieves billing information for all accounts of the authenticated user (GET /billinginfo).",
      method: "GET",
      path: "/billinginfo",
      operationId: "adexchangebuyer.billingInfo.list",
      inputSchema: z.object({ ...commonQuery }).strict(),
      handler: (input) =>
        run(z.object({ ...commonQuery }).strict(), input, async (parsed): Promise<BillingInfoList> =>
          client.listBillingInfo(parsed)
        ),
    },
    {
      name: "billing_info_get",
      description: "Returns the billing information for one account (GET /billinginfo/{accountId}).",
      method: "GET",
      path: "/billinginfo/{accountId}",
      operationId: "adexchangebuyer.billingInfo.get",
      inputSchema: z
        .object({ accountId: z.number().int().describe("The account id."), ...commonQuery })
        .strict(),
      handler: (input) =>
        run(
          z.object({ accountId: z.number().int().describe("The account id."), ...commonQuery }).strict(),
          input,
          async (parsed): Promise<BillingInfo> => client.getBillingInfo(parsed.accountId, parsed)
        ),
    },
    {
      name: "budget_get",
      description: "Returns budget information for an adgroup (GET /billinginfo/{accountId}/{billingId}).",
      method: "GET",
      path: "/billinginfo/{accountId}/{billingId}",
      operationId: "adexchangebuyer.budget.get",
      inputSchema: z.object({ ...budgetPath, ...commonQuery }).strict(),
      handler: (input) =>
        run(z.object({ ...budgetPath, ...commonQuery }).strict(), input, async (parsed): Promise<Budget> =>
          client.getBudget(parsed.accountId, parsed.billingId, parsed)
        ),
    },
    {
      name: "budget_patch",
      description: "Updates the budget amount of an adgroup with patch semantics (PATCH /billinginfo/{accountId}/{billingId}).",
      method: "PATCH",
      path: "/billinginfo/{accountId}/{billingId}",
      operationId: "adexchangebuyer.budget.patch",
      inputSchema: z.object({ ...budgetPath, budget: budgetSchema, ...commonQuery }).strict(),
      handler: (input) =>
        run(
          z.object({ ...budgetPath, budget: budgetSchema, ...commonQuery }).strict(),
          input,
          async (parsed): Promise<Budget> =>
            client.patchBudget(parsed.accountId, parsed.billingId, parsed.budget, parsed)
        ),
    },
    {
      name: "budget_update",
      description: "Updates the budget amount of an adgroup (PUT /billinginfo/{accountId}/{billingId}).",
      method: "PUT",
      path: "/billinginfo/{accountId}/{billingId}",
      operationId: "adexchangebuyer.budget.update",
      inputSchema: z.object({ ...budgetPath, budget: budgetSchema, ...commonQuery }).strict(),
      handler: (input) =>
        run(
          z.object({ ...budgetPath, budget: budgetSchema, ...commonQuery }).strict(),
          input,
          async (parsed): Promise<Budget> =>
            client.updateBudget(parsed.accountId, parsed.billingId, parsed.budget, parsed)
        ),
    },
    {
      name: "creatives_list",
      description: "Retrieves a list of the authenticated user's active creatives (GET /creatives).",
      method: "GET",
      path: "/creatives",
      operationId: "adexchangebuyer.creatives.list",
      inputSchema: z
        .object({
          accountId: z.array(z.number().int()).optional().describe("Only creatives for these account ids."),
          buyerCreativeId: z.array(z.string()).optional().describe("Only creatives for these buyer ids."),
          maxResults: z.number().int().min(1).max(1000).optional().describe("Entries per result page."),
          pageToken: z.string().optional().describe("Continuation token from nextPageToken."),
          statusFilter: z
            .enum(["approved", "disapproved", "not_checked"])
            .optional()
            .describe("Only creatives with this status."),
          ...commonQuery,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              accountId: z.array(z.number().int()).optional(),
              buyerCreativeId: z.array(z.string()).optional(),
              maxResults: z.number().int().min(1).max(1000).optional(),
              pageToken: z.string().optional(),
              statusFilter: z.enum(["approved", "disapproved", "not_checked"]).optional(),
              ...commonQuery,
            })
            .strict(),
          input,
          async (parsed): Promise<CreativesList> => client.listCreatives(parsed)
        ),
    },
    {
      name: "creatives_insert",
      description: "Submits a new creative for validation (POST /creatives).",
      method: "POST",
      path: "/creatives",
      operationId: "adexchangebuyer.creatives.insert",
      inputSchema: z.object({ creative: creativeSchema, ...commonQuery }).strict(),
      handler: (input) =>
        run(
          z.object({ creative: creativeSchema, ...commonQuery }).strict(),
          input,
          async (parsed): Promise<Creative> => client.insertCreative(parsed.creative, parsed)
        ),
    },
    {
      name: "creatives_get",
      description:
        "Gets the status of a single creative (GET /creatives/{accountId}/{buyerCreativeId}).",
      method: "GET",
      path: "/creatives/{accountId}/{buyerCreativeId}",
      operationId: "adexchangebuyer.creatives.get",
      inputSchema: z
        .object({
          accountId: z.number().int().describe("Account id serving the creative."),
          buyerCreativeId: z.string().min(1).describe("Buyer-specific creative id."),
          ...commonQuery,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              accountId: z.number().int(),
              buyerCreativeId: z.string().min(1),
              ...commonQuery,
            })
            .strict(),
          input,
          async (parsed): Promise<Creative> => client.getCreative(parsed.accountId, parsed.buyerCreativeId, parsed)
        ),
    },
    {
      name: "direct_deals_list",
      description: "Retrieves the authenticated user's list of direct deals (GET /directdeals).",
      method: "GET",
      path: "/directdeals",
      operationId: "adexchangebuyer.directDeals.list",
      inputSchema: z.object({ ...commonQuery }).strict(),
      handler: (input) =>
        run(z.object({ ...commonQuery }).strict(), input, async (parsed): Promise<DirectDealsList> =>
          client.listDirectDeals(parsed)
        ),
    },
    {
      name: "direct_deals_get",
      description: "Gets one direct deal by ID (GET /directdeals/{id}).",
      method: "GET",
      path: "/directdeals/{id}",
      operationId: "adexchangebuyer.directDeals.get",
      inputSchema: z.object({ id: z.string().min(1).describe("The direct deal id."), ...commonQuery }).strict(),
      handler: (input) =>
        run(
          z.object({ id: z.string().min(1).describe("The direct deal id."), ...commonQuery }).strict(),
          input,
          async (parsed): Promise<DirectDeal> => client.getDirectDeal(parsed.id, parsed)
        ),
    },
    {
      name: "performance_report_list",
      description: "Retrieves the authenticated user's list of performance metrics (GET /performancereport).",
      method: "GET",
      path: "/performancereport",
      operationId: "adexchangebuyer.performanceReport.list",
      inputSchema: z
        .object({
          accountId: z.string().min(1).describe("The account id to get the reports for."),
          endDateTime: z.string().min(1).describe("Report end time (ISO 8601, UTC)."),
          startDateTime: z.string().min(1).describe("Report start time (ISO 8601, UTC)."),
          maxResults: z.number().int().min(1).max(1000).optional().describe("Entries per result page."),
          pageToken: z.string().optional().describe("Continuation token from nextPageToken."),
          ...commonQuery,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              accountId: z.string().min(1),
              endDateTime: z.string().min(1),
              startDateTime: z.string().min(1),
              maxResults: z.number().int().min(1).max(1000).optional(),
              pageToken: z.string().optional(),
              ...commonQuery,
            })
            .strict(),
          input,
          async (parsed): Promise<PerformanceReportList> => client.listPerformanceReports(parsed)
        ),
    },
    {
      name: "pretargeting_config_list",
      description: "Retrieves the authenticated user's pretargeting configurations (GET /pretargetingconfigs/{accountId}).",
      method: "GET",
      path: "/pretargetingconfigs/{accountId}",
      operationId: "adexchangebuyer.pretargetingConfig.list",
      inputSchema: z.object({ ...accountIdPath, ...commonQuery }).strict(),
      handler: (input) =>
        run(
          z.object({ ...accountIdPath, ...commonQuery }).strict(),
          input,
          async (parsed): Promise<PretargetingConfigList> => client.listPretargetingConfigs(parsed.accountId, parsed)
        ),
    },
    {
      name: "pretargeting_config_insert",
      description: "Inserts a new pretargeting configuration (POST /pretargetingconfigs/{accountId}).",
      method: "POST",
      path: "/pretargetingconfigs/{accountId}",
      operationId: "adexchangebuyer.pretargetingConfig.insert",
      inputSchema: z
        .object({ ...accountIdPath, config: pretargetingConfigSchema, ...commonQuery })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...accountIdPath, config: pretargetingConfigSchema, ...commonQuery }).strict(),
          input,
          async (parsed): Promise<PretargetingConfig> =>
            client.insertPretargetingConfig(parsed.accountId, parsed.config, parsed)
        ),
    },
    {
      name: "pretargeting_config_delete",
      description: "Deletes an existing pretargeting config (DELETE /pretargetingconfigs/{accountId}/{configId}).",
      method: "DELETE",
      path: "/pretargetingconfigs/{accountId}/{configId}",
      operationId: "adexchangebuyer.pretargetingConfig.delete",
      inputSchema: z.object({ ...configPath, ...commonQuery }).strict(),
      handler: (input) =>
        run(
          z.object({ ...configPath, ...commonQuery }).strict(),
          input,
          async (parsed): Promise<undefined> =>
            client.deletePretargetingConfig(parsed.accountId, parsed.configId, parsed)
        ),
    },
    {
      name: "pretargeting_config_get",
      description: "Gets a specific pretargeting configuration (GET /pretargetingconfigs/{accountId}/{configId}).",
      method: "GET",
      path: "/pretargetingconfigs/{accountId}/{configId}",
      operationId: "adexchangebuyer.pretargetingConfig.get",
      inputSchema: z.object({ ...configPath, ...commonQuery }).strict(),
      handler: (input) =>
        run(
          z.object({ ...configPath, ...commonQuery }).strict(),
          input,
          async (parsed): Promise<PretargetingConfig> =>
            client.getPretargetingConfig(parsed.accountId, parsed.configId, parsed)
        ),
    },
    {
      name: "pretargeting_config_patch",
      description:
        "Updates an existing pretargeting config with patch semantics (PATCH /pretargetingconfigs/{accountId}/{configId}).",
      method: "PATCH",
      path: "/pretargetingconfigs/{accountId}/{configId}",
      operationId: "adexchangebuyer.pretargetingConfig.patch",
      inputSchema: z
        .object({ ...configPath, config: pretargetingConfigSchema, ...commonQuery })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...configPath, config: pretargetingConfigSchema, ...commonQuery }).strict(),
          input,
          async (parsed): Promise<PretargetingConfig> =>
            client.patchPretargetingConfig(parsed.accountId, parsed.configId, parsed.config, parsed)
        ),
    },
    {
      name: "pretargeting_config_update",
      description: "Updates an existing pretargeting config (PUT /pretargetingconfigs/{accountId}/{configId}).",
      method: "PUT",
      path: "/pretargetingconfigs/{accountId}/{configId}",
      operationId: "adexchangebuyer.pretargetingConfig.update",
      inputSchema: z
        .object({ ...configPath, config: pretargetingConfigSchema, ...commonQuery })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...configPath, config: pretargetingConfigSchema, ...commonQuery }).strict(),
          input,
          async (parsed): Promise<PretargetingConfig> =>
            client.updatePretargetingConfig(parsed.accountId, parsed.configId, parsed.config, parsed)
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

export type { ClientOptions };
