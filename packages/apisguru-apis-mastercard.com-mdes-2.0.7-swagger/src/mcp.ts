import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountHolderMessagingRequest,
  type AuditInfo,
  type ClientOptions,
  type SearchRequest,
  type TokenActivateRequest,
  type TokenActivationMethodsRequest,
  type TokenCommentsRequest,
  type TokenDeleteRequest,
  type TokenResendActivationCodeRequest,
  type TokenResetMobilePinRequest,
  type TokenStatusHistoryRequest,
  type TokenSuspendRequest,
  type TokenUnsuspendRequest,
  type TokenUpdateRequest,
  type TransactionsRequest,
  type UpdateTokenAssuranceRequest,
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

/** Semantic MCP server exposing every operation of the MDES Customer Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-mdes-2.0.7-swagger";
const SERVER_VERSION = "2.0.7";

const tokenUniqueReferenceSchema = z
  .string()
  .min(9)
  .max(48)
  .describe("Unique reference of the token, e.g. DWSPMC00000000010906a349d9ca4eb1a4d53e3c90a11d9c");

const auditInfoSchema = z
  .object({
    UserId: z.string().min(1).max(50).describe("User ID of the customer service representative"),
    UserName: z.string().min(1).max(200).describe("Name of the customer service representative"),
    Organization: z.string().min(1).max(200).describe("Issuer or processor the representative belongs to"),
    Phone: z.string().max(20).optional().describe("Phone number of the representative"),
  })
  .strict();

const accountHolderMessagingSchema = z
  .object({
    TokenUniqueReference: tokenUniqueReferenceSchema,
    MessageIdentifier: z.string().min(1).max(64).describe("Identifier used for issuer application deep linking"),
    IssuerApplicationMessageDisplay: z
      .string()
      .min(4)
      .max(5)
      .describe("TRUE when the message can be viewed in the issuer application, otherwise FALSE"),
    MessageText: z.string().min(1).max(128).describe("Message displayed to the cardholder"),
    MessageExpiration: z.string().min(1).describe("ISO 8601 date-time after which the message is invalid"),
    MessageLanguageCode: z.string().min(1).max(3).describe("ISO 639-1 language code of the message"),
    AuditInfo: auditInfoSchema,
  })
  .strict();

const searchSchema = z
  .object({
    AccountPan: z.string().min(9).max(19).optional().describe("Primary Account Number to search for"),
    AlternateAccountIdentifier: z
      .string()
      .min(9)
      .max(64)
      .optional()
      .describe("Cardholder friendly alternate account identifier"),
    AuditInfo: auditInfoSchema,
    CommentId: z.string().min(1).optional().describe("Comment identifier linked to a token"),
    ExcludeDeletedIndicator: z
      .enum(["true", "false"])
      .optional()
      .describe("true excludes deleted tokens, false includes them"),
    PaymentAppInstanceId: z.string().max(48).optional().describe("Payment app instance identifier"),
    Token: z.string().min(9).max(19).optional().describe("Token (digitized PAN) to search for"),
    TokenUniqueReference: tokenUniqueReferenceSchema.optional(),
  })
  .strict();

const systemStatusSchema = z.object({}).strict();

const tokenActivateSchema = z
  .object({
    AccountPan: z.string().min(9).max(19).optional().describe("Account PAN, required with PaymentAppInstanceId"),
    AuditInfo: auditInfoSchema,
    CommentText: z.string().max(500).optional().describe("Comment recorded with the activation"),
    PaymentAppInstanceId: z.string().max(48).optional().describe("Payment app instance identifier"),
    ReasonCode: z.string().min(1).max(1).describe("A for app authentication, C for agent assisted authentication"),
    TokenUniqueReference: tokenUniqueReferenceSchema.optional(),
  })
  .strict();

const tokenActivationMethodsSchema = z
  .object({
    AuditInfo: auditInfoSchema.optional(),
    TokenUniqueReference: tokenUniqueReferenceSchema,
  })
  .strict();

const tokenCommentsSchema = z
  .object({
    AuditInfo: auditInfoSchema.optional(),
    TokenUniqueReference: tokenUniqueReferenceSchema,
  })
  .strict();

const tokenDeleteSchema = z
  .object({
    AuditInfo: auditInfoSchema,
    CommentText: z.string().max(500).optional().describe("Comment recorded with the deletion"),
    ReasonCode: z.string().min(1).max(1).describe("L lost, S stolen, T fraud, C account closed, Z other"),
    TokenUniqueReference: tokenUniqueReferenceSchema,
  })
  .strict();

const tokenResendActivationCodeSchema = z
  .object({
    ActivationMethodId: z.string().min(1).describe("Identifier of the activation method"),
    AuditInfo: auditInfoSchema,
    TokenUniqueReference: tokenUniqueReferenceSchema,
  })
  .strict();

const tokenResetMobilePinSchema = z
  .object({
    AuditInfo: auditInfoSchema,
    CommentText: z.string().optional().describe("Comment recorded with the mobile PIN reset"),
    ReasonCode: z.string().min(1).max(1).describe("N cardholder requested new PIN, R try counter violation"),
    TokenUniqueReference: tokenUniqueReferenceSchema,
  })
  .strict();

const tokenStatusHistorySchema = z
  .object({
    AuditInfo: auditInfoSchema.optional(),
    TokenUniqueReference: tokenUniqueReferenceSchema,
  })
  .strict();

const tokenSuspendSchema = z
  .object({
    AuditInfo: auditInfoSchema,
    CommentText: z.string().max(500).optional().describe("Comment recorded with the suspension"),
    ReasonCode: z.string().min(1).max(1).describe("L lost, S stolen, T fraud, Z other"),
    TokenUniqueReference: tokenUniqueReferenceSchema,
  })
  .strict();

const tokenUnsuspendSchema = z
  .object({
    AuditInfo: auditInfoSchema,
    CommentText: z.string().max(500).optional().describe("Comment recorded with the unsuspension"),
    ReasonCode: z.string().min(1).max(1).describe("F found, T no fraud confirmed, Z other"),
    TokenUniqueReference: tokenUniqueReferenceSchema,
  })
  .strict();

const tokenUpdateSchema = z
  .object({
    AccountPanSequenceNumber: z.string().max(2).optional().describe("New PAN sequence number"),
    AuditInfo: auditInfoSchema,
    CommentText: z.string().max(500).optional().describe("Comment recorded with the update"),
    CurrentAccountPan: z.string().min(9).max(19).optional().describe("Current account PAN of the tokens"),
    ExpirationDate: z.string().max(4).optional().describe("New expiration date in MMYY format"),
    IssuerProductConfigurationId: z.string().max(10).optional().describe("New product configuration identifier"),
    NewAccountPan: z.string().min(9).max(19).optional().describe("New account PAN"),
    TokenUniqueReference: tokenUniqueReferenceSchema.optional(),
    UpdateWalletProviderIndicator: z
      .string()
      .max(1)
      .optional()
      .describe("0 forwards the update to the wallet provider, 1 does not"),
  })
  .strict();

const transactionsSchema = z
  .object({
    AuditInfo: auditInfoSchema,
    TokenUniqueReference: tokenUniqueReferenceSchema,
  })
  .strict();

const updateTokenAssuranceSchema = z
  .object({
    AuditInfo: auditInfoSchema,
    CommentText: z.string().optional().describe("Comment recorded with the assurance update"),
    TokenUniqueReference: tokenUniqueReferenceSchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "account_holder_messaging",
      description:
        "Display a customised issuer message per token in the Apple Pay wallet from POST /accountholdermessaging.",
      method: "POST",
      path: "/accountholdermessaging",
      operationId: "accountHolderMessaging",
      inputSchema: accountHolderMessagingSchema,
      handler: (input) =>
        run(accountHolderMessagingSchema, input, async (parsed) =>
          client.accountHolderMessaging({
            AccountHolderMessagingRequest: parsed as AccountHolderMessagingRequest,
          })
        ),
    },
    {
      name: "search_tokens",
      description:
        "Search tokens by Account PAN, alternate account identifier, token, token unique reference, payment app instance or comment id from POST /search.",
      method: "POST",
      path: "/search",
      operationId: "search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed) =>
          client.search({ SearchRequest: parsed as SearchRequest })
        ),
    },
    {
      name: "system_status",
      description: "Return the overall system status of the MDES platform from GET /systemstatus.",
      method: "GET",
      path: "/systemstatus",
      operationId: "systemStatus",
      inputSchema: systemStatusSchema,
      handler: (input) => run(systemStatusSchema, input, async () => client.systemStatus()),
    },
    {
      name: "token_activate",
      description:
        "Activate an approved and provisioned token that awaits cardholder authentication from POST /token/activate.",
      method: "POST",
      path: "/token/activate",
      operationId: "tokenActivate",
      inputSchema: tokenActivateSchema,
      handler: (input) =>
        run(tokenActivateSchema, input, async (parsed) =>
          client.tokenActivate({ TokenActivateRequest: parsed as TokenActivateRequest })
        ),
    },
    {
      name: "token_activation_methods",
      description:
        "List the activation methods available for a token awaiting activation from POST /token/activationmethods.",
      method: "POST",
      path: "/token/activationmethods",
      operationId: "tokenActivationMethods",
      inputSchema: tokenActivationMethodsSchema,
      handler: (input) =>
        run(tokenActivationMethodsSchema, input, async (parsed) =>
          client.tokenActivationMethods({
            TokenActivationMethodsRequest: parsed as TokenActivationMethodsRequest,
          })
        ),
    },
    {
      name: "token_comments",
      description:
        "Retrieve every comment associated with a token from POST /token/comments.",
      method: "POST",
      path: "/token/comments",
      operationId: "tokenComments",
      inputSchema: tokenCommentsSchema,
      handler: (input) =>
        run(tokenCommentsSchema, input, async (parsed) =>
          client.tokenComments({ TokenCommentsRequest: parsed as TokenCommentsRequest })
        ),
    },
    {
      name: "token_delete",
      description:
        "Permanently delete a token so it can no longer initiate transactions from POST /token/delete.",
      method: "POST",
      path: "/token/delete",
      operationId: "tokenDelete",
      inputSchema: tokenDeleteSchema,
      handler: (input) =>
        run(tokenDeleteSchema, input, async (parsed) =>
          client.tokenDelete({ TokenDeleteRequest: parsed as TokenDeleteRequest })
        ),
    },
    {
      name: "token_resend_activation_code",
      description:
        "Resend an activation code to the cardholder using an activation method from POST /token/resendactivationcode.",
      method: "POST",
      path: "/token/resendactivationcode",
      operationId: "tokenResendActivationCode",
      inputSchema: tokenResendActivationCodeSchema,
      handler: (input) =>
        run(tokenResendActivationCodeSchema, input, async (parsed) =>
          client.tokenResendActivationCode({
            TokenResendActivationCodeRequest: parsed as TokenResendActivationCodeRequest,
          })
        ),
    },
    {
      name: "token_reset_mobile_pin",
      description: "Request a reset of the Mobile PIN of a cloud-based payment token from POST /token/resetmobilepin.",
      method: "POST",
      path: "/token/resetmobilepin",
      operationId: "tokenResetMobilePin",
      inputSchema: tokenResetMobilePinSchema,
      handler: (input) =>
        run(tokenResetMobilePinSchema, input, async (parsed) =>
          client.tokenResetMobilePin({ TokenResetMobilePinRequest: parsed as TokenResetMobilePinRequest })
        ),
    },
    {
      name: "token_status_history",
      description:
        "Retrieve the historical statuses and lifecycle events of a token from POST /token/statushistory.",
      method: "POST",
      path: "/token/statushistory",
      operationId: "tokenStatusHistory",
      inputSchema: tokenStatusHistorySchema,
      handler: (input) =>
        run(tokenStatusHistorySchema, input, async (parsed) =>
          client.tokenStatusHistory({ TokenStatusHistoryRequest: parsed as TokenStatusHistoryRequest })
        ),
    },
    {
      name: "token_suspend",
      description: "Suspend an active token so it cannot initiate new transactions from POST /token/suspend.",
      method: "POST",
      path: "/token/suspend",
      operationId: "tokenSuspend",
      inputSchema: tokenSuspendSchema,
      handler: (input) =>
        run(tokenSuspendSchema, input, async (parsed) =>
          client.tokenSuspend({ TokenSuspendRequest: parsed as TokenSuspendRequest })
        ),
    },
    {
      name: "token_unsuspend",
      description: "Resume a suspended token back to the active state from POST /token/unsuspend.",
      method: "POST",
      path: "/token/unsuspend",
      operationId: "tokenUnsuspend",
      inputSchema: tokenUnsuspendSchema,
      handler: (input) =>
        run(tokenUnsuspendSchema, input, async (parsed) =>
          client.tokenUnsuspend({ TokenUnsuspendRequest: parsed as TokenUnsuspendRequest })
        ),
    },
    {
      name: "token_update",
      description:
        "Update PAN mapping information or issuer product configuration of provisioned tokens from POST /token/update.",
      method: "POST",
      path: "/token/update",
      operationId: "tokenUpdate",
      inputSchema: tokenUpdateSchema,
      handler: (input) =>
        run(tokenUpdateSchema, input, async (parsed) =>
          client.tokenUpdate({ TokenUpdateRequest: parsed as TokenUpdateRequest })
        ),
    },
    {
      name: "transactions",
      description: "Retrieve the transactions performed by a token in the last 30 days from POST /transactions.",
      method: "POST",
      path: "/transactions",
      operationId: "transactions",
      inputSchema: transactionsSchema,
      handler: (input) =>
        run(transactionsSchema, input, async (parsed) =>
          client.transactions({ TransactionsRequest: parsed as TransactionsRequest })
        ),
    },
    {
      name: "update_token_assurance",
      description:
        "Raise the assurance level of a token after additional cardholder authentication from POST /updatetokenassurance.",
      method: "POST",
      path: "/updatetokenassurance",
      operationId: "updateTokenAssurance",
      inputSchema: updateTokenAssuranceSchema,
      handler: (input) =>
        run(updateTokenAssuranceSchema, input, async (parsed) =>
          client.updateTokenAssurance({
            UpdateTokenAssuranceRequest: parsed as UpdateTokenAssuranceRequest,
          })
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

export type { AuditInfo, ClientOptions };
