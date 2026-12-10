import { z } from "zod";
import { AdExchangeBuyerClient, ApiError, type ClientOptions, type JsonObject } from "./client";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-adexchangebuyer-v1.4-openapi";
const SERVER_VERSION = "1.4";

/** Identifier segment used for path parameters. */
const id = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

/** Integer path parameter. */
const intId = (label: string, example: string): z.ZodNumber =>
  z.number().int().describe(`${label} (example: ${example})`);

const updateActionValues = [
  "accept",
  "cancel",
  "propose",
  "proposeAndAccept",
  "unknownAction",
  "updateNonTerms",
] as const;

const jsonBody = (label: string): z.ZodRecord<z.ZodString, z.ZodUnknown> =>
  z.record(z.string(), z.unknown()).describe(`${label} request body as a JSON object`);

const querySchema = z
  .object({
    alt: z.enum(["json"]).optional().describe("Data format for the response."),
    fields: z.string().optional().describe("Selector specifying which fields to include."),
    key: z.string().optional().describe("API key."),
    oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Returns response with indentation."),
    quotaUser: z.string().max(40).optional().describe("Opaque string representing a user."),
    userIp: z.string().optional().describe("Deprecated; use quotaUser instead."),
  })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : typeof data === "string" ? data : JSON.stringify(data);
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

function tool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  handler: (input: unknown) => Promise<McpToolResult>
): McpTool<Schema> {
  return { name, description, method, path, operationId, inputSchema, handler };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AdExchangeBuyerClient): readonly McpTool[] {
  const common = querySchema;

  return [
    tool(
      "accounts_list",
      "Retrieves the authenticated user's list of accounts (GET /accounts).",
      "GET",
      "/accounts",
      "adexchangebuyer.accounts.list",
      common,
      (input) =>
        run(common, input, (parsed): Promise<JsonObject> => client.accountsList(parsed))
    ),
    tool(
      "accounts_get",
      "Gets one Ad Exchange buyer account by ID (GET /accounts/{id}).",
      "GET",
      "/accounts/{id}",
      "adexchangebuyer.accounts.get",
      common.extend({ id: intId("id", "1234567") }),
      (input) => {
        const schema = common.extend({ id: intId("id", "1234567") });
        return run(schema, input, (parsed) => client.accountsGet(parsed.id, parsed));
      }
    ),
    tool(
      "accounts_patch",
      "Updates an existing account with patch semantics (PATCH /accounts/{id}).",
      "PATCH",
      "/accounts/{id}",
      "adexchangebuyer.accounts.patch",
      common.extend({
        id: intId("id", "1234567"),
        confirmUnsafeAccountChange: z.boolean().optional(),
        body: jsonBody("Account"),
      }),
      (input) => {
        const schema = common.extend({
          id: intId("id", "1234567"),
          confirmUnsafeAccountChange: z.boolean().optional(),
          body: jsonBody("Account"),
        });
        return run(schema, input, (parsed) =>
          client.accountsPatch(parsed.id, parsed.body, parsed)
        );
      }
    ),
    tool(
      "accounts_update",
      "Updates an existing account (PUT /accounts/{id}).",
      "PUT",
      "/accounts/{id}",
      "adexchangebuyer.accounts.update",
      common.extend({
        id: intId("id", "1234567"),
        confirmUnsafeAccountChange: z.boolean().optional(),
        body: jsonBody("Account"),
      }),
      (input) => {
        const schema = common.extend({
          id: intId("id", "1234567"),
          confirmUnsafeAccountChange: z.boolean().optional(),
          body: jsonBody("Account"),
        });
        return run(schema, input, (parsed) =>
          client.accountsUpdate(parsed.id, parsed.body, parsed)
        );
      }
    ),
    tool(
      "billing_info_list",
      "Retrieves billing information for all accounts of the authenticated user (GET /billinginfo).",
      "GET",
      "/billinginfo",
      "adexchangebuyer.billingInfo.list",
      common,
      (input) => run(common, input, (parsed) => client.billingInfoList(parsed))
    ),
    tool(
      "billing_info_get",
      "Returns billing information for one account (GET /billinginfo/{accountId}).",
      "GET",
      "/billinginfo/{accountId}",
      "adexchangebuyer.billingInfo.get",
      common.extend({ accountId: intId("accountId", "1234567") }),
      (input) => {
        const schema = common.extend({ accountId: intId("accountId", "1234567") });
        return run(schema, input, (parsed) => client.billingInfoGet(parsed.accountId, parsed));
      }
    ),
    tool(
      "budget_get",
      "Returns budget information for an adgroup (GET /billinginfo/{accountId}/{billingId}).",
      "GET",
      "/billinginfo/{accountId}/{billingId}",
      "adexchangebuyer.budget.get",
      common.extend({
        accountId: id("accountId", "1234567"),
        billingId: id("billingId", "7654321"),
      }),
      (input) => {
        const schema = common.extend({
          accountId: id("accountId", "1234567"),
          billingId: id("billingId", "7654321"),
        });
        return run(schema, input, (parsed) =>
          client.budgetGet(parsed.accountId, parsed.billingId, parsed)
        );
      }
    ),
    tool(
      "budget_patch",
      "Updates a budget amount with patch semantics (PATCH /billinginfo/{accountId}/{billingId}).",
      "PATCH",
      "/billinginfo/{accountId}/{billingId}",
      "adexchangebuyer.budget.patch",
      common.extend({
        accountId: id("accountId", "1234567"),
        billingId: id("billingId", "7654321"),
        body: jsonBody("Budget"),
      }),
      (input) => {
        const schema = common.extend({
          accountId: id("accountId", "1234567"),
          billingId: id("billingId", "7654321"),
          body: jsonBody("Budget"),
        });
        return run(schema, input, (parsed) =>
          client.budgetPatch(parsed.accountId, parsed.billingId, parsed.body, parsed)
        );
      }
    ),
    tool(
      "budget_update",
      "Updates a budget amount (PUT /billinginfo/{accountId}/{billingId}).",
      "PUT",
      "/billinginfo/{accountId}/{billingId}",
      "adexchangebuyer.budget.update",
      common.extend({
        accountId: id("accountId", "1234567"),
        billingId: id("billingId", "7654321"),
        body: jsonBody("Budget"),
      }),
      (input) => {
        const schema = common.extend({
          accountId: id("accountId", "1234567"),
          billingId: id("billingId", "7654321"),
          body: jsonBody("Budget"),
        });
        return run(schema, input, (parsed) =>
          client.budgetUpdate(parsed.accountId, parsed.billingId, parsed.body, parsed)
        );
      }
    ),
    tool(
      "creatives_list",
      "Retrieves the authenticated user's active creatives (GET /creatives).",
      "GET",
      "/creatives",
      "adexchangebuyer.creatives.list",
      common.extend({
        accountId: z.array(z.number().int()).optional(),
        buyerCreativeId: z.array(z.string()).optional(),
        dealsStatusFilter: z
          .enum(["approved", "conditionally_approved", "disapproved", "not_checked"])
          .optional(),
        maxResults: z.number().int().min(1).max(1000).optional(),
        openAuctionStatusFilter: z
          .enum(["approved", "conditionally_approved", "disapproved", "not_checked"])
          .optional(),
        pageToken: z.string().optional(),
      }),
      (input) => {
        const schema = common.extend({
          accountId: z.array(z.number().int()).optional(),
          buyerCreativeId: z.array(z.string()).optional(),
          dealsStatusFilter: z
            .enum(["approved", "conditionally_approved", "disapproved", "not_checked"])
            .optional(),
          maxResults: z.number().int().min(1).max(1000).optional(),
          openAuctionStatusFilter: z
            .enum(["approved", "conditionally_approved", "disapproved", "not_checked"])
            .optional(),
          pageToken: z.string().optional(),
        });
        return run(schema, input, (parsed) => client.creativesList(parsed));
      }
    ),
    tool(
      "creatives_insert",
      "Submits a new creative (POST /creatives).",
      "POST",
      "/creatives",
      "adexchangebuyer.creatives.insert",
      common.extend({ body: jsonBody("Creative") }),
      (input) => {
        const schema = common.extend({ body: jsonBody("Creative") });
        return run(schema, input, (parsed) => client.creativesInsert(parsed.body, parsed));
      }
    ),
    tool(
      "creatives_get",
      "Gets the status for a single creative (GET /creatives/{accountId}/{buyerCreativeId}).",
      "GET",
      "/creatives/{accountId}/{buyerCreativeId}",
      "adexchangebuyer.creatives.get",
      common.extend({
        accountId: intId("accountId", "1234567"),
        buyerCreativeId: id("buyerCreativeId", "abc123"),
      }),
      (input) => {
        const schema = common.extend({
          accountId: intId("accountId", "1234567"),
          buyerCreativeId: id("buyerCreativeId", "abc123"),
        });
        return run(schema, input, (parsed) =>
          client.creativesGet(parsed.accountId, parsed.buyerCreativeId, parsed)
        );
      }
    ),
    tool(
      "creatives_add_deal",
      "Adds a deal id association for a creative (POST /creatives/{accountId}/{buyerCreativeId}/addDeal/{dealId}).",
      "POST",
      "/creatives/{accountId}/{buyerCreativeId}/addDeal/{dealId}",
      "adexchangebuyer.creatives.addDeal",
      common.extend({
        accountId: intId("accountId", "1234567"),
        buyerCreativeId: id("buyerCreativeId", "abc123"),
        dealId: id("dealId", "98765"),
      }),
      (input) => {
        const schema = common.extend({
          accountId: intId("accountId", "1234567"),
          buyerCreativeId: id("buyerCreativeId", "abc123"),
          dealId: id("dealId", "98765"),
        });
        return run(schema, input, (parsed) =>
          client.creativesAddDeal(parsed.accountId, parsed.buyerCreativeId, parsed.dealId, parsed)
        );
      }
    ),
    tool(
      "creatives_list_deals",
      "Lists the external deal ids associated with a creative (GET /creatives/{accountId}/{buyerCreativeId}/listDeals).",
      "GET",
      "/creatives/{accountId}/{buyerCreativeId}/listDeals",
      "adexchangebuyer.creatives.listDeals",
      common.extend({
        accountId: intId("accountId", "1234567"),
        buyerCreativeId: id("buyerCreativeId", "abc123"),
      }),
      (input) => {
        const schema = common.extend({
          accountId: intId("accountId", "1234567"),
          buyerCreativeId: id("buyerCreativeId", "abc123"),
        });
        return run(schema, input, (parsed) =>
          client.creativesListDeals(parsed.accountId, parsed.buyerCreativeId, parsed)
        );
      }
    ),
    tool(
      "creatives_remove_deal",
      "Removes a deal id association from a creative (POST /creatives/{accountId}/{buyerCreativeId}/removeDeal/{dealId}).",
      "POST",
      "/creatives/{accountId}/{buyerCreativeId}/removeDeal/{dealId}",
      "adexchangebuyer.creatives.removeDeal",
      common.extend({
        accountId: intId("accountId", "1234567"),
        buyerCreativeId: id("buyerCreativeId", "abc123"),
        dealId: id("dealId", "98765"),
      }),
      (input) => {
        const schema = common.extend({
          accountId: intId("accountId", "1234567"),
          buyerCreativeId: id("buyerCreativeId", "abc123"),
          dealId: id("dealId", "98765"),
        });
        return run(schema, input, (parsed) =>
          client.creativesRemoveDeal(parsed.accountId, parsed.buyerCreativeId, parsed.dealId, parsed)
        );
      }
    ),
    tool(
      "performance_report_list",
      "Retrieves the authenticated user's list of performance metrics (GET /performancereport).",
      "GET",
      "/performancereport",
      "adexchangebuyer.performanceReport.list",
      common.extend({
        accountId: id("accountId", "1234567"),
        endDateTime: z.string().min(1).describe("ISO 8601 UTC end time."),
        startDateTime: z.string().min(1).describe("ISO 8601 UTC start time."),
        maxResults: z.number().int().min(1).max(1000).optional(),
        pageToken: z.string().optional(),
      }),
      (input) => {
        const schema = common.extend({
          accountId: id("accountId", "1234567"),
          endDateTime: z.string().min(1).describe("ISO 8601 UTC end time."),
          startDateTime: z.string().min(1).describe("ISO 8601 UTC start time."),
          maxResults: z.number().int().min(1).max(1000).optional(),
          pageToken: z.string().optional(),
        });
        return run(schema, input, (parsed) => client.performanceReportList(parsed));
      }
    ),
    tool(
      "pretargeting_config_list",
      "Retrieves the authenticated user's pretargeting configurations (GET /pretargetingconfigs/{accountId}).",
      "GET",
      "/pretargetingconfigs/{accountId}",
      "adexchangebuyer.pretargetingConfig.list",
      common.extend({ accountId: id("accountId", "1234567") }),
      (input) => {
        const schema = common.extend({ accountId: id("accountId", "1234567") });
        return run(schema, input, (parsed) =>
          client.pretargetingConfigList(parsed.accountId, parsed)
        );
      }
    ),
    tool(
      "pretargeting_config_insert",
      "Inserts a new pretargeting configuration (POST /pretargetingconfigs/{accountId}).",
      "POST",
      "/pretargetingconfigs/{accountId}",
      "adexchangebuyer.pretargetingConfig.insert",
      common.extend({ accountId: id("accountId", "1234567"), body: jsonBody("PretargetingConfig") }),
      (input) => {
        const schema = common.extend({
          accountId: id("accountId", "1234567"),
          body: jsonBody("PretargetingConfig"),
        });
        return run(schema, input, (parsed) =>
          client.pretargetingConfigInsert(parsed.accountId, parsed.body, parsed)
        );
      }
    ),
    tool(
      "pretargeting_config_delete",
      "Deletes an existing pretargeting config (DELETE /pretargetingconfigs/{accountId}/{configId}).",
      "DELETE",
      "/pretargetingconfigs/{accountId}/{configId}",
      "adexchangebuyer.pretargetingConfig.delete",
      common.extend({
        accountId: id("accountId", "1234567"),
        configId: id("configId", "111222"),
      }),
      (input) => {
        const schema = common.extend({
          accountId: id("accountId", "1234567"),
          configId: id("configId", "111222"),
        });
        return run(schema, input, (parsed) =>
          client.pretargetingConfigDelete(parsed.accountId, parsed.configId, parsed)
        );
      }
    ),
    tool(
      "pretargeting_config_get",
      "Gets a specific pretargeting configuration (GET /pretargetingconfigs/{accountId}/{configId}).",
      "GET",
      "/pretargetingconfigs/{accountId}/{configId}",
      "adexchangebuyer.pretargetingConfig.get",
      common.extend({
        accountId: id("accountId", "1234567"),
        configId: id("configId", "111222"),
      }),
      (input) => {
        const schema = common.extend({
          accountId: id("accountId", "1234567"),
          configId: id("configId", "111222"),
        });
        return run(schema, input, (parsed) =>
          client.pretargetingConfigGet(parsed.accountId, parsed.configId, parsed)
        );
      }
    ),
    tool(
      "pretargeting_config_patch",
      "Updates a pretargeting config with patch semantics (PATCH /pretargetingconfigs/{accountId}/{configId}).",
      "PATCH",
      "/pretargetingconfigs/{accountId}/{configId}",
      "adexchangebuyer.pretargetingConfig.patch",
      common.extend({
        accountId: id("accountId", "1234567"),
        configId: id("configId", "111222"),
        body: jsonBody("PretargetingConfig"),
      }),
      (input) => {
        const schema = common.extend({
          accountId: id("accountId", "1234567"),
          configId: id("configId", "111222"),
          body: jsonBody("PretargetingConfig"),
        });
        return run(schema, input, (parsed) =>
          client.pretargetingConfigPatch(parsed.accountId, parsed.configId, parsed.body, parsed)
        );
      }
    ),
    tool(
      "pretargeting_config_update",
      "Updates a pretargeting config (PUT /pretargetingconfigs/{accountId}/{configId}).",
      "PUT",
      "/pretargetingconfigs/{accountId}/{configId}",
      "adexchangebuyer.pretargetingConfig.update",
      common.extend({
        accountId: id("accountId", "1234567"),
        configId: id("configId", "111222"),
        body: jsonBody("PretargetingConfig"),
      }),
      (input) => {
        const schema = common.extend({
          accountId: id("accountId", "1234567"),
          configId: id("configId", "111222"),
          body: jsonBody("PretargetingConfig"),
        });
        return run(schema, input, (parsed) =>
          client.pretargetingConfigUpdate(parsed.accountId, parsed.configId, parsed.body, parsed)
        );
      }
    ),
    tool(
      "marketplace_private_auction_update_proposal",
      "Updates a given private auction proposal (POST /privateauction/{privateAuctionId}/updateproposal).",
      "POST",
      "/privateauction/{privateAuctionId}/updateproposal",
      "adexchangebuyer.marketplaceprivateauction.updateproposal",
      common.extend({
        privateAuctionId: id("privateAuctionId", "1234567"),
        body: jsonBody("UpdatePrivateAuctionProposalRequest"),
      }),
      (input) => {
        const schema = common.extend({
          privateAuctionId: id("privateAuctionId", "1234567"),
          body: jsonBody("UpdatePrivateAuctionProposalRequest"),
        });
        return run(schema, input, (parsed) =>
          client.marketplacePrivateAuctionUpdateProposal(
            parsed.privateAuctionId,
            parsed.body,
            parsed
          )
        );
      }
    ),
    tool(
      "products_search",
      "Gets the requested product using a pql query (GET /products/search).",
      "GET",
      "/products/search",
      "adexchangebuyer.products.search",
      common.extend({ pqlQuery: z.string().optional() }),
      (input) => {
        const schema = common.extend({ pqlQuery: z.string().optional() });
        return run(schema, input, (parsed) => client.productsSearch(parsed));
      }
    ),
    tool(
      "products_get",
      "Gets the requested product by id (GET /products/{productId}).",
      "GET",
      "/products/{productId}",
      "adexchangebuyer.products.get",
      common.extend({ productId: id("productId", "prod-123") }),
      (input) => {
        const schema = common.extend({ productId: id("productId", "prod-123") });
        return run(schema, input, (parsed) => client.productsGet(parsed.productId, parsed));
      }
    ),
    tool(
      "proposals_insert",
      "Creates the given list of proposals (POST /proposals/insert).",
      "POST",
      "/proposals/insert",
      "adexchangebuyer.proposals.insert",
      common.extend({ body: jsonBody("CreateOrdersRequest") }),
      (input) => {
        const schema = common.extend({ body: jsonBody("CreateOrdersRequest") });
        return run(schema, input, (parsed) => client.proposalsInsert(parsed.body, parsed));
      }
    ),
    tool(
      "proposals_search",
      "Searches for proposals using a pql query (GET /proposals/search).",
      "GET",
      "/proposals/search",
      "adexchangebuyer.proposals.search",
      common.extend({ pqlQuery: z.string().optional() }),
      (input) => {
        const schema = common.extend({ pqlQuery: z.string().optional() });
        return run(schema, input, (parsed) => client.proposalsSearch(parsed));
      }
    ),
    tool(
      "proposals_get",
      "Gets a proposal by id (GET /proposals/{proposalId}).",
      "GET",
      "/proposals/{proposalId}",
      "adexchangebuyer.proposals.get",
      common.extend({ proposalId: id("proposalId", "1234567") }),
      (input) => {
        const schema = common.extend({ proposalId: id("proposalId", "1234567") });
        return run(schema, input, (parsed) => client.proposalsGet(parsed.proposalId, parsed));
      }
    ),
    tool(
      "marketplace_deals_list",
      "Lists all deals for a given proposal (GET /proposals/{proposalId}/deals).",
      "GET",
      "/proposals/{proposalId}/deals",
      "adexchangebuyer.marketplacedeals.list",
      common.extend({ proposalId: id("proposalId", "1234567"), pqlQuery: z.string().optional() }),
      (input) => {
        const schema = common.extend({
          proposalId: id("proposalId", "1234567"),
          pqlQuery: z.string().optional(),
        });
        return run(schema, input, (parsed) => client.marketplaceDealsList(parsed.proposalId, parsed));
      }
    ),
    tool(
      "marketplace_deals_delete",
      "Deletes the specified deals from a proposal (POST /proposals/{proposalId}/deals/delete).",
      "POST",
      "/proposals/{proposalId}/deals/delete",
      "adexchangebuyer.marketplacedeals.delete",
      common.extend({
        proposalId: id("proposalId", "1234567"),
        body: jsonBody("DeleteOrderDealsRequest"),
      }),
      (input) => {
        const schema = common.extend({
          proposalId: id("proposalId", "1234567"),
          body: jsonBody("DeleteOrderDealsRequest"),
        });
        return run(schema, input, (parsed) =>
          client.marketplaceDealsDelete(parsed.proposalId, parsed.body, parsed)
        );
      }
    ),
    tool(
      "marketplace_deals_insert",
      "Adds new deals for a proposal (POST /proposals/{proposalId}/deals/insert).",
      "POST",
      "/proposals/{proposalId}/deals/insert",
      "adexchangebuyer.marketplacedeals.insert",
      common.extend({
        proposalId: id("proposalId", "1234567"),
        body: jsonBody("AddOrderDealsRequest"),
      }),
      (input) => {
        const schema = common.extend({
          proposalId: id("proposalId", "1234567"),
          body: jsonBody("AddOrderDealsRequest"),
        });
        return run(schema, input, (parsed) =>
          client.marketplaceDealsInsert(parsed.proposalId, parsed.body, parsed)
        );
      }
    ),
    tool(
      "marketplace_deals_update",
      "Replaces all deals in a proposal (POST /proposals/{proposalId}/deals/update).",
      "POST",
      "/proposals/{proposalId}/deals/update",
      "adexchangebuyer.marketplacedeals.update",
      common.extend({
        proposalId: id("proposalId", "1234567"),
        body: jsonBody("EditAllOrderDealsRequest"),
      }),
      (input) => {
        const schema = common.extend({
          proposalId: id("proposalId", "1234567"),
          body: jsonBody("EditAllOrderDealsRequest"),
        });
        return run(schema, input, (parsed) =>
          client.marketplaceDealsUpdate(parsed.proposalId, parsed.body, parsed)
        );
      }
    ),
    tool(
      "marketplace_notes_list",
      "Gets all notes associated with a proposal (GET /proposals/{proposalId}/notes).",
      "GET",
      "/proposals/{proposalId}/notes",
      "adexchangebuyer.marketplacenotes.list",
      common.extend({ proposalId: id("proposalId", "1234567"), pqlQuery: z.string().optional() }),
      (input) => {
        const schema = common.extend({
          proposalId: id("proposalId", "1234567"),
          pqlQuery: z.string().optional(),
        });
        return run(schema, input, (parsed) =>
          client.marketplaceNotesList(parsed.proposalId, parsed)
        );
      }
    ),
    tool(
      "marketplace_notes_insert",
      "Adds notes to a proposal (POST /proposals/{proposalId}/notes/insert).",
      "POST",
      "/proposals/{proposalId}/notes/insert",
      "adexchangebuyer.marketplacenotes.insert",
      common.extend({
        proposalId: id("proposalId", "1234567"),
        body: jsonBody("AddOrderNotesRequest"),
      }),
      (input) => {
        const schema = common.extend({
          proposalId: id("proposalId", "1234567"),
          body: jsonBody("AddOrderNotesRequest"),
        });
        return run(schema, input, (parsed) =>
          client.marketplaceNotesInsert(parsed.proposalId, parsed.body, parsed)
        );
      }
    ),
    tool(
      "proposals_setup_complete",
      "Marks a proposal as having completed setup (POST /proposals/{proposalId}/setupcomplete).",
      "POST",
      "/proposals/{proposalId}/setupcomplete",
      "adexchangebuyer.proposals.setupcomplete",
      common.extend({ proposalId: id("proposalId", "1234567") }),
      (input) => {
        const schema = common.extend({ proposalId: id("proposalId", "1234567") });
        return run(schema, input, (parsed) =>
          client.proposalsSetupComplete(parsed.proposalId, parsed)
        );
      }
    ),
    tool(
      "proposals_patch",
      "Updates a proposal with patch semantics (PATCH /proposals/{proposalId}/{revisionNumber}/{updateAction}).",
      "PATCH",
      "/proposals/{proposalId}/{revisionNumber}/{updateAction}",
      "adexchangebuyer.proposals.patch",
      common.extend({
        proposalId: id("proposalId", "1234567"),
        revisionNumber: id("revisionNumber", "3"),
        updateAction: z.enum(updateActionValues),
        body: jsonBody("Proposal"),
      }),
      (input) => {
        const schema = common.extend({
          proposalId: id("proposalId", "1234567"),
          revisionNumber: id("revisionNumber", "3"),
          updateAction: z.enum(updateActionValues),
          body: jsonBody("Proposal"),
        });
        return run(schema, input, (parsed) =>
          client.proposalsPatch(
            parsed.proposalId,
            parsed.revisionNumber,
            parsed.updateAction,
            parsed.body,
            parsed
          )
        );
      }
    ),
    tool(
      "proposals_update",
      "Updates a proposal (PUT /proposals/{proposalId}/{revisionNumber}/{updateAction}).",
      "PUT",
      "/proposals/{proposalId}/{revisionNumber}/{updateAction}",
      "adexchangebuyer.proposals.update",
      common.extend({
        proposalId: id("proposalId", "1234567"),
        revisionNumber: id("revisionNumber", "3"),
        updateAction: z.enum(updateActionValues),
        body: jsonBody("Proposal"),
      }),
      (input) => {
        const schema = common.extend({
          proposalId: id("proposalId", "1234567"),
          revisionNumber: id("revisionNumber", "3"),
          updateAction: z.enum(updateActionValues),
          body: jsonBody("Proposal"),
        });
        return run(schema, input, (parsed) =>
          client.proposalsUpdate(
            parsed.proposalId,
            parsed.revisionNumber,
            parsed.updateAction,
            parsed.body,
            parsed
          )
        );
      }
    ),
    tool(
      "pub_profiles_list",
      "Gets publisher profile(s) by publisher accountId (GET /publisher/{accountId}/profiles).",
      "GET",
      "/publisher/{accountId}/profiles",
      "adexchangebuyer.pubprofiles.list",
      common.extend({ accountId: intId("accountId", "1234567") }),
      (input) => {
        const schema = common.extend({ accountId: intId("accountId", "1234567") });
        return run(schema, input, (parsed) => client.pubProfilesList(parsed.accountId, parsed));
      }
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AdExchangeBuyerClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AdExchangeBuyerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AdExchangeBuyerClient());

export type { ClientOptions };
