import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountParam,
  type ClientOptions,
  type JsonObject,
  type MatchMultipleParams,
  type MatchParams,
  type SuggestionParams,
  type SuggestionVersionIdParams,
  type SuggestionVersionParams,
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
export interface McpTool<Schema extends z.ZodType = z.ZodType> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the VTEX Marketplace APIs. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-marketplace-apis--1.0-openapi";
const SERVER_VERSION = "0.0.1";

const accountName = z
  .string()
  .min(1)
  .describe("Name of the VTEX account used as part of the request URL.");

const sellerId = z.string().min(1).describe("Identifier of the seller in the marketplace.");

const sellerSkuId = z
  .string()
  .min(1)
  .describe("Identifier the marketplace uses for this SKU in future references.");

const jsonBody = z.record(z.unknown()).describe("JSON request body forwarded verbatim to the API.");

const getSuggestionsSchema = z
  .object({
    accountName,
    q: z.string().optional().describe("Custom search expression over the received SKU filters."),
    type: z.string().optional().describe("Filter by suggestion type, e.g. `new` or `update`."),
    seller: z.string().optional().describe("Filter by seller identifier."),
    status: z
      .string()
      .optional()
      .describe("Filter by status. Allowed values: `accepted`, `pending`, `denied`."),
    hasmapping: z
      .string()
      .optional()
      .describe("`true` to keep only mapped SKUs, `false` to keep unmapped ones."),
    matcherid: z.string().optional().describe("Identifier of the matching entity."),
    _from: z.number().int().min(1).optional().describe("Pagination start, 1-based."),
    _to: z.number().int().min(1).optional().describe("Pagination end, max 50 records per page."),
  })
  .strict();

const accountSchema = z.object({ accountName }).strict();

const sellerAccountSchema = z.object({ accountName, sellerId }).strict();

const autoApproveSchema = z
  .object({
    accountName,
    Enabled: z.boolean().describe("Whether auto-approve is enabled (`true`) or not (`false`)."),
  })
  .strict();

const sellerAutoApproveSchema = z
  .object({
    accountName,
    sellerId,
    Enabled: z.boolean().describe("Whether auto-approve is enabled for this seller."),
  })
  .strict();

const saveAccountConfigSchema = z
  .object({
    accountName,
    MatchFlux: z
      .string()
      .describe("Approval configuration: `default`, `manual` or `autoApprove`."),
    Matchers: z.array(z.record(z.unknown())).describe("Configured matchers and their details."),
    Score: z
      .object({
        Approve: z.number().int().describe("Minimum score to approve a received SKU."),
        Reject: z.number().int().describe("Maximum score to reject a received SKU."),
      })
      .strict(),
    SpecificationsMapping: z
      .array(z.record(z.unknown()))
      .describe("Mapping of product and SKU specifications per seller."),
  })
  .strict();

const putSellerAccountConfigSchema = z
  .object({
    accountName,
    sellerId,
    mapping: z
      .record(z.unknown())
      .nullable()
      .describe("Mapping of SKU and product specifications, `{specificationName: specificationValue}`."),
    matchFlux: z
      .string()
      .describe("Approval configuration for this seller: `default`, `manual` or `autoApprove`."),
  })
  .strict();

const matchMultipleSchema = z
  .object({
    accountName,
    actionName: z
      .string()
      .min(1)
      .describe("Bulk operation: `newproduct`, `skuassociation`, `productassociation` or `deny`."),
    items: z
      .array(z.record(z.unknown()))
      .min(1)
      .max(25)
      .describe("Received SKUs to match in one request (up to 25)."),
  })
  .strict();

const suggestionSchema = z.object({ sellerId, sellerSkuId }).strict();

const saveSuggestionSchema = z.object({ sellerId, sellerSkuId, body: jsonBody }).strict();

const versionsSchema = z
  .object({
    sellerId,
    sellerskuid: z.string().min(1).describe("Identifier of the SKU in the seller."),
  })
  .strict();

const versionSchema = z
  .object({
    sellerId,
    sellerskuid: z.string().min(1).describe("Identifier of the SKU in the seller."),
    version: z.string().min(1).describe("Version identifier of the suggestion."),
  })
  .strict();

const matchSchema = z
  .object({
    sellerId,
    sellerskuid: z.string().min(1).describe("Identifier of the SKU in the seller."),
    version: z.string().min(1).describe("Version identifier of the suggestion."),
    matchid: z.string().min(1).describe("Identifier of the match to filter by."),
    body: jsonBody,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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

async function run<Schema extends z.ZodType, Out>(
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

function accountParams(parsed: { accountName: string }): AccountParam {
  return { accountName: parsed.accountName };
}

function sellerParams(parsed: { sellerId: string }): { sellerId: string } {
  return { sellerId: parsed.sellerId };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_suggestions",
      description:
        "Search and filter every SKU suggestion received by the marketplace from GET /suggestions.",
      method: "GET",
      path: "/suggestions",
      operationId: "Getsuggestions",
      inputSchema: getSuggestionsSchema,
      handler: (input) =>
        run(getSuggestionsSchema, input, async (parsed) =>
          client.getSuggestions({
            accountName: parsed.accountName,
            q: parsed.q,
            type: parsed.type,
            seller: parsed.seller,
            status: parsed.status,
            hasmapping: parsed.hasmapping,
            matcherid: parsed.matcherid,
            _from: parsed._from,
            _to: parsed._to,
          })
        ),
    },
    {
      name: "get_account_config",
      description:
        "Read the marketplace approval settings (score, matchers, specifications mapping, match flux) from GET /suggestions/configuration.",
      method: "GET",
      path: "/suggestions/configuration",
      operationId: "Getaccountconfig",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed) => client.getAccountConfig(accountParams(parsed))),
    },
    {
      name: "save_account_config",
      description:
        "Create or update the marketplace approval settings from PUT /suggestions/configuration.",
      method: "PUT",
      path: "/suggestions/configuration",
      operationId: "Saveaccountconfig",
      inputSchema: saveAccountConfigSchema,
      handler: (input) =>
        run(saveAccountConfigSchema, input, async (parsed) =>
          client.saveAccountConfig(accountParams(parsed), {
            MatchFlux: parsed.MatchFlux,
            Matchers: parsed.Matchers,
            Score: parsed.Score,
            SpecificationsMapping: parsed.SpecificationsMapping,
          })
        ),
    },
    {
      name: "get_auto_approve_status",
      description:
        "Check whether the auto-approve setting is active for a seller in the account from GET /suggestions/configuration/autoapproval/toggle.",
      method: "GET",
      path: "/suggestions/configuration/autoapproval/toggle",
      operationId: "GetautoApprovevaluefromconfig",
      inputSchema: sellerAccountSchema,
      handler: (input) =>
        run(sellerAccountSchema, input, async (parsed) =>
          client.getAutoApproveStatus({ ...accountParams(parsed), ...sellerParams(parsed) })
        ),
    },
    {
      name: "save_auto_approve_for_account",
      description:
        "Enable or disable auto-approve for the whole received SKUs module from PUT /suggestions/configuration/autoapproval/toggle.",
      method: "PUT",
      path: "/suggestions/configuration/autoapproval/toggle",
      operationId: "Saveautoapproveforaccount",
      inputSchema: autoApproveSchema,
      handler: (input) =>
        run(autoApproveSchema, input, async (parsed) =>
          client.saveAutoApproveForAccount(accountParams(parsed), { Enabled: parsed.Enabled })
        ),
    },
    {
      name: "save_auto_approve_for_account_seller",
      description:
        "Enable or disable auto-approve for one seller from PUT /suggestions/configuration/autoapproval/toggle/seller/{sellerId}.",
      method: "PUT",
      path: "/suggestions/configuration/autoapproval/toggle/seller/{sellerId}",
      operationId: "Saveautoapproveforaccountseller",
      inputSchema: sellerAutoApproveSchema,
      handler: (input) =>
        run(sellerAutoApproveSchema, input, async (parsed) =>
          client.saveAutoApproveForAccountSeller(
            { ...accountParams(parsed), ...sellerParams(parsed) },
            { Enabled: parsed.Enabled }
          )
        ),
    },
    {
      name: "get_seller_account_config",
      description:
        "Read the approval settings applied to one seller from GET /suggestions/configuration/seller/{sellerId}.",
      method: "GET",
      path: "/suggestions/configuration/seller/{sellerId}",
      operationId: "Getselleraccountconfig",
      inputSchema: sellerAccountSchema,
      handler: (input) =>
        run(sellerAccountSchema, input, async (parsed) =>
          client.getSellerAccountConfig({ ...accountParams(parsed), ...sellerParams(parsed) })
        ),
    },
    {
      name: "put_seller_account_config",
      description:
        "Create or update the approval settings of one seller from PUT /suggestions/configuration/seller/{sellerId}.",
      method: "PUT",
      path: "/suggestions/configuration/seller/{sellerId}",
      operationId: "Putselleraccountconfig",
      inputSchema: putSellerAccountConfigSchema,
      handler: (input) =>
        run(putSellerAccountConfigSchema, input, async (parsed) =>
          client.putSellerAccountConfig({ ...accountParams(parsed), ...sellerParams(parsed) }, {
            sellerId: parsed.sellerId,
            mapping: parsed.mapping,
            matchFlux: parsed.matchFlux,
          })
        ),
    },
    {
      name: "match_multiple",
      description:
        "Bulk approve, deny or associate up to 25 received SKUs from PUT /suggestions/matches/action/{actionName}.",
      method: "PUT",
      path: "/suggestions/matches/action/{actionName}",
      operationId: "MatchMultiple",
      inputSchema: matchMultipleSchema,
      handler: (input) =>
        run(matchMultipleSchema, input, async (parsed) => {
          const params: MatchMultipleParams = {
            accountName: parsed.accountName,
            actionName: parsed.actionName,
          };
          const body: JsonObject[] = parsed.items.map((item) => ({ ...item }));
          return client.matchMultiple(params, body);
        }),
    },
    {
      name: "delete_suggestion",
      description:
        "Delete one SKU suggestion from DELETE /suggestions/{sellerId}/{sellerSkuId}. This cannot be undone.",
      method: "DELETE",
      path: "/suggestions/{sellerId}/{sellerSkuId}",
      operationId: "DeleteSuggestion",
      inputSchema: suggestionSchema,
      handler: (input) =>
        run(suggestionSchema, input, async (parsed) => {
          const params: SuggestionParams = {
            sellerId: parsed.sellerId,
            sellerSkuId: parsed.sellerSkuId,
          };
          return client.deleteSuggestion(params);
        }),
    },
    {
      name: "get_suggestion",
      description: "Read one SKU suggestion sent by a seller from GET /suggestions/{sellerId}/{sellerSkuId}.",
      method: "GET",
      path: "/suggestions/{sellerId}/{sellerSkuId}",
      operationId: "GetSuggestion",
      inputSchema: suggestionSchema,
      handler: (input) =>
        run(suggestionSchema, input, async (parsed) => {
          const params: SuggestionParams = {
            sellerId: parsed.sellerId,
            sellerSkuId: parsed.sellerSkuId,
          };
          return client.getSuggestion(params);
        }),
    },
    {
      name: "save_suggestion",
      description:
        "Send a SKU suggestion from the seller to the marketplace from PUT /suggestions/{sellerId}/{sellerSkuId}.",
      method: "PUT",
      path: "/suggestions/{sellerId}/{sellerSkuId}",
      operationId: "SaveSuggestion",
      inputSchema: saveSuggestionSchema,
      handler: (input) =>
        run(saveSuggestionSchema, input, async (parsed) => {
          const params: SuggestionParams = {
            sellerId: parsed.sellerId,
            sellerSkuId: parsed.sellerSkuId,
          };
          return client.saveSuggestion(params, parsed.body);
        }),
    },
    {
      name: "get_versions",
      description:
        "List every logged version of one SKU suggestion from GET /suggestions/{sellerId}/{sellerskuid}/versions.",
      method: "GET",
      path: "/suggestions/{sellerId}/{sellerskuid}/versions",
      operationId: "GetVersions",
      inputSchema: versionsSchema,
      handler: (input) =>
        run(versionsSchema, input, async (parsed) => {
          const params: SuggestionVersionParams = {
            sellerId: parsed.sellerId,
            sellerskuid: parsed.sellerskuid,
          };
          return client.getVersions(params);
        }),
    },
    {
      name: "get_suggestion_by_version",
      description:
        "Read one specific version of a SKU suggestion from GET /suggestions/{sellerId}/{sellerskuid}/versions/{version}.",
      method: "GET",
      path: "/suggestions/{sellerId}/{sellerskuid}/versions/{version}",
      operationId: "GetSuggestionbyversion",
      inputSchema: versionSchema,
      handler: (input) =>
        run(versionSchema, input, async (parsed) => {
          const params: SuggestionVersionIdParams = {
            sellerId: parsed.sellerId,
            sellerskuid: parsed.sellerskuid,
            version: parsed.version,
          };
          return client.getSuggestionByVersion(params);
        }),
    },
    {
      name: "match",
      description:
        "Match one received SKU individually from PUT /suggestions/{sellerId}/{sellerskuid}/versions/{version}/matches/{matchid}.",
      method: "PUT",
      path: "/suggestions/{sellerId}/{sellerskuid}/versions/{version}/matches/{matchid}",
      operationId: "Match",
      inputSchema: matchSchema,
      handler: (input) =>
        run(matchSchema, input, async (parsed) => {
          const params: MatchParams = {
            sellerId: parsed.sellerId,
            sellerskuid: parsed.sellerskuid,
            version: parsed.version,
            matchid: parsed.matchid,
          };
          return client.match(params, parsed.body);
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
