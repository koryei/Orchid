import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Account,
  type ClientOptions,
  type Creative,
  type GoogleQueryParams,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-adexchangebuyer-v1.2-openapi";
const SERVER_VERSION = "0.0.1";

const commonFields = {
  alt: z.literal("json").optional().describe("Data format for the response"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key for the request"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations"),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque string representing a user for quota purposes"),
  userIp: z.string().min(1).optional().describe("Deprecated; use quotaUser instead"),
};

const commonSchema = z.object(commonFields).strict();

const bidderLocationSchema = z
  .object({
    maximumQps: z.number().int().optional(),
    region: z.string().optional(),
    url: z.string().optional(),
  })
  .strict();

const accountSchema = z
  .object({
    bidderLocation: z.array(bidderLocationSchema).optional(),
    cookieMatchingNid: z.string().optional(),
    cookieMatchingUrl: z.string().optional(),
    id: z.number().int().optional(),
    kind: z.string().optional(),
    maximumActiveCreatives: z.number().int().optional(),
    maximumTotalQps: z.number().int().optional(),
    numberActiveCreatives: z.number().int().optional(),
  })
  .strict();

const creativeSchema = z
  .object({
    HTMLSnippet: z.string().optional(),
    accountId: z.number().int().optional(),
    advertiserId: z.array(z.string()).optional(),
    advertiserName: z.string().optional(),
    agencyId: z.string().optional(),
    apiUploadTimestamp: z.string().optional(),
    attribute: z.array(z.number().int()).optional(),
    buyerCreativeId: z.string().optional(),
    clickThroughUrl: z.array(z.string()).optional(),
    corrections: z
      .array(z.object({ details: z.array(z.string()).optional(), reason: z.string().optional() }).strict())
      .optional(),
    disapprovalReasons: z
      .array(z.object({ details: z.array(z.string()).optional(), reason: z.string().optional() }).strict())
      .optional(),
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
    height: z.number().int().optional(),
    impressionTrackingUrl: z.array(z.string()).optional(),
    kind: z.string().optional(),
    productCategories: z.array(z.number().int()).optional(),
    restrictedCategories: z.array(z.number().int()).optional(),
    sensitiveCategories: z.array(z.number().int()).optional(),
    status: z.string().optional(),
    vendorType: z.array(z.number().int()).optional(),
    version: z.number().int().optional(),
    videoURL: z.string().optional(),
    width: z.number().int().optional(),
  })
  .strict();

const listAccountsSchema = commonSchema.describe("No required input; lists buyer accounts");

const accountIdSchema = z
  .object({
    id: z.number().int().describe("The account id"),
    ...commonFields,
  })
  .strict();

const updateAccountSchema = z
  .object({
    id: z.number().int().describe("The account id"),
    account: accountSchema.describe("Account resource to write"),
    ...commonFields,
  })
  .strict();

const listCreativesSchema = z
  .object({
    maxResults: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("Maximum number of entries returned on one result page"),
    pageToken: z.string().min(1).optional().describe("Continuation token for paging"),
    statusFilter: z
      .enum(["approved", "disapproved", "not_checked"])
      .optional()
      .describe("Only return creatives having the given status"),
    ...commonFields,
  })
  .strict();

const insertCreativeSchema = z
  .object({
    creative: creativeSchema.describe("Creative resource to submit"),
    ...commonFields,
  })
  .strict();

const getCreativeSchema = z
  .object({
    accountId: z.number().int().describe("The id for the account that will serve this creative"),
    buyerCreativeId: z.string().min(1).describe("The buyer-specific id for this creative"),
    ...commonFields,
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

function commonParams(parsed: z.infer<typeof commonSchema>): GoogleQueryParams {
  return {
    alt: parsed.alt,
    fields: parsed.fields,
    key: parsed.key,
    oauth_token: parsed.oauth_token,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    userIp: parsed.userIp,
  };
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
      inputSchema: listAccountsSchema,
      handler: (input) =>
        run(listAccountsSchema, input, async (parsed) => client.listAccounts(commonParams(parsed))),
    },
    {
      name: "accounts_get",
      description: "Gets one account by ID (GET /accounts/{id}).",
      method: "GET",
      path: "/accounts/{id}",
      operationId: "adexchangebuyer.accounts.get",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed) =>
          client.getAccount(parsed.id, commonParams(parsed))
        ),
    },
    {
      name: "accounts_patch",
      description:
        "Updates an existing account with patch semantics (PATCH /accounts/{id}).",
      method: "PATCH",
      path: "/accounts/{id}",
      operationId: "adexchangebuyer.accounts.patch",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(updateAccountSchema, input, async (parsed) =>
          client.patchAccount(parsed.id, parsed.account as Account, commonParams(parsed))
        ),
    },
    {
      name: "accounts_update",
      description: "Updates an existing account (PUT /accounts/{id}).",
      method: "PUT",
      path: "/accounts/{id}",
      operationId: "adexchangebuyer.accounts.update",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(updateAccountSchema, input, async (parsed) =>
          client.updateAccount(parsed.id, parsed.account as Account, commonParams(parsed))
        ),
    },
    {
      name: "creatives_list",
      description:
        "Retrieves a list of the authenticated user's active creatives (GET /creatives).",
      method: "GET",
      path: "/creatives",
      operationId: "adexchangebuyer.creatives.list",
      inputSchema: listCreativesSchema,
      handler: (input) =>
        run(listCreativesSchema, input, async (parsed) =>
          client.listCreatives({
            ...commonParams(parsed),
            maxResults: parsed.maxResults,
            pageToken: parsed.pageToken,
            statusFilter: parsed.statusFilter,
          })
        ),
    },
    {
      name: "creatives_insert",
      description: "Submits a new creative for validation (POST /creatives).",
      method: "POST",
      path: "/creatives",
      operationId: "adexchangebuyer.creatives.insert",
      inputSchema: insertCreativeSchema,
      handler: (input) =>
        run(insertCreativeSchema, input, async (parsed) =>
          client.insertCreative(parsed.creative as Creative, commonParams(parsed))
        ),
    },
    {
      name: "creatives_get",
      description:
        "Gets the status for a single creative (GET /creatives/{accountId}/{buyerCreativeId}).",
      method: "GET",
      path: "/creatives/{accountId}/{buyerCreativeId}",
      operationId: "adexchangebuyer.creatives.get",
      inputSchema: getCreativeSchema,
      handler: (input) =>
        run(getCreativeSchema, input, async (parsed) =>
          client.getCreative(parsed.accountId, parsed.buyerCreativeId, commonParams(parsed))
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
