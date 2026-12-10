import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PaymentResponse,
  type PaymentProfile,
  type ProfileGetCards,
  type ProfileResponse,
  type SearchResult,
  type TokenResponse,
  type Transaction,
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

/** Semantic MCP server exposing every operation of the Beanstream Payments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-beanstream.com-1.0.1-swagger";
const SERVER_VERSION = "0.0.1";

const addressSchema = z
  .object({
    name: z.string().max(64).optional(),
    address_line1: z.string().max(64).optional(),
    address_line2: z.string().max(64).optional(),
    city: z.string().max(32).optional(),
    province: z.string().length(2).optional(),
    country: z.string().length(2).optional(),
    postal_code: z.string().max(16).optional(),
    phone_number: z.string().max(32).optional(),
    email_address: z.string().max(32).optional(),
  })
  .strict();

const customSchema = z
  .object({
    ref1: z.string().max(256).optional(),
    ref2: z.string().max(256).optional(),
    ref3: z.string().max(256).optional(),
    ref4: z.string().max(256).optional(),
    ref5: z.string().max(256).optional(),
  })
  .strict();

const cardSchema = z
  .object({
    name: z.string().min(1).max(64),
    number: z.string().min(12).max(20),
    expiry_month: z.string().regex(/^\d{2}$/),
    expiry_year: z.string().regex(/^\d{2}$/),
    cvd: z.string().regex(/^\d{3,4}$/).optional(),
    complete: z.boolean().optional(),
  })
  .strict();

const tokenPurchaseSchema = z
  .object({
    code: z.string().min(1).max(36),
    name: z.string().min(1).max(64),
    complete: z.boolean().optional(),
  })
  .strict();

const profilePurchaseSchema = z
  .object({
    customer_code: z.string().min(1).max(32),
    card_id: z.number().int().min(1),
    complete: z.boolean().optional(),
  })
  .strict();

const paymentRequestSchema = z
  .object({
    amount: z.number().positive().describe("Decimal amount in the merchant currency"),
    payment_method: z
      .string()
      .min(1)
      .max(20)
      .describe("One of card, token, payment_profile, cash, cheque, interac"),
    order_number: z.string().max(30).optional(),
    comments: z.string().max(256).optional(),
    language: z.string().max(3).optional(),
    customer_ip: z.string().max(30).optional(),
    term_url: z.string().max(256).optional(),
    card: cardSchema.optional(),
    token: tokenPurchaseSchema.optional(),
    payment_profile: profilePurchaseSchema.optional(),
    billing: addressSchema.optional(),
    shipping: addressSchema.optional(),
    custom: customSchema.optional(),
  })
  .strict();

const transIdSchema = z
  .object({
    transId: z.number().positive().describe("The transaction id"),
  })
  .strict();

const completePreAuthSchema = z
  .object({
    transId: z.number().positive().describe("The pre-authorized transaction id"),
    payment: paymentRequestSchema.describe("Completion amount and payment data"),
  })
  .strict();

const returnPaymentSchema = z
  .object({
    transId: z.number().positive(),
    amount: z.number().positive(),
    order_number: z.string().max(30).optional(),
  })
  .strict();

const voidSchema = z
  .object({
    transId: z.number().positive(),
    amount: z.number().positive().optional(),
  })
  .strict();

const profileFromCardSchema = z
  .object({
    name: z.string().min(1).max(64),
    number: z.string().min(12).max(20),
    expiry_month: z.string().regex(/^\d{2}$/),
    expiry_year: z.string().regex(/^\d{2}$/),
    cvd: z.string().regex(/^\d{3,4}$/).optional(),
  })
  .strict();

const profileFromTokenSchema = z
  .object({
    name: z.string().min(1).max(64),
    code: z.string().min(1).max(64),
  })
  .strict();

const createProfileSchema = z
  .object({
    card: profileFromCardSchema.optional(),
    token: profileFromTokenSchema.optional(),
    billing: addressSchema.optional(),
    custom: customSchema.optional(),
    comment: z.string().max(256).optional(),
    language: z.string().max(2).optional(),
  })
  .strict();

const updateProfileSchema = z
  .object({
    profileId: z.string().min(1).max(32).describe("The profile id (aka CustomerCode)"),
    card: z
      .object({
        name: z.string().min(1).max(64).optional(),
        code: z.string().min(1).max(36).optional(),
      })
      .strict()
      .optional(),
    billing: addressSchema.optional(),
    custom: customSchema.optional(),
    comment: z.string().max(256).optional(),
    language: z.string().max(2).optional(),
  })
  .strict();

const profileIdSchema = z
  .object({
    profileId: z.string().min(1).max(32).describe("The profile id (aka CustomerCode)"),
  })
  .strict();

const profileCardSchema = z
  .object({
    name: z.string().min(1).max(64).optional(),
    number: z.string().min(12).max(20).optional(),
    expiry_month: z.string().regex(/^\d{2}$/).optional(),
    expiry_year: z.string().regex(/^\d{2}$/).optional(),
  })
  .strict();

const addCardSchema = z
  .object({
    profileId: z.string().min(1).max(32),
    card: profileCardSchema,
  })
  .strict();

const cardIdSchema = z
  .object({
    profileId: z.string().min(1).max(32),
    cardId: z.number().int().min(1).describe("1-indexed card id"),
  })
  .strict();

const updateCardSchema = z
  .object({
    profileId: z.string().min(1).max(32),
    cardId: z.number().int().min(1),
    card: profileCardSchema,
  })
  .strict();

const searchQuerySchema = z
  .object({
    name: z.enum(["Search", "TransHistoryMinimal"]).describe("Search returns all fields, TransHistoryMinimal a subset"),
    start_date: z.string().min(1).describe("Inclusive start date, e.g. 2015-04-22T10:03:19"),
    end_date: z.string().min(1).describe("Inclusive end date, e.g. 2015-04-22T10:03:19"),
    start_row: z.number().int().min(1).describe("1-based first row"),
    end_row: z.number().int().min(2).describe("1-based last row, always start_row + 1"),
    criteria: z
      .array(
        z
          .object({
            field: z.number().int().describe("Searchable field id"),
            operator: z.string().min(1).describe("URL encoded comparator"),
            value: z.string().describe("Value to match"),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const tokenRequestSchema = z
  .object({
    number: z.string().min(12).max(20).describe("The credit card number"),
    expiry_month: z.string().regex(/^\d{2}$/),
    expiry_year: z.string().regex(/^\d{2}$/),
    cvd: z.string().regex(/^\d{3,4}$/),
  })
  .strict();

const emptySchema = z.object({}).strict();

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
      name: "create_payment",
      description:
        "Make a payment with a card, token, payment profile, cash or cheque (POST /payments). Only amount and payment_method are required; supply the matching payment data.",
      method: "POST",
      path: "/payments",
      operationId: "createPayment",
      inputSchema: paymentRequestSchema,
      handler: (input) =>
        run(paymentRequestSchema, input, async (parsed): Promise<PaymentResponse> => client.createPayment(parsed)),
    },
    {
      name: "get_payment",
      description: "Get a previous payment (transaction) by its transaction id (GET /payments/{transId}).",
      method: "GET",
      path: "/payments/{transId}",
      operationId: "getPayment",
      inputSchema: transIdSchema,
      handler: (input) =>
        run(transIdSchema, input, async (parsed): Promise<Transaction> => client.getPayment(parsed.transId)),
    },
    {
      name: "complete_pre_auth",
      description:
        "Complete a pre-authorized payment; the completion amount must not exceed the original pre-auth (POST /payments/{transId}/completions).",
      method: "POST",
      path: "/payments/{transId}/completions",
      operationId: "completePreAuth",
      inputSchema: completePreAuthSchema,
      handler: (input) =>
        run(completePreAuthSchema, input, async (parsed): Promise<PaymentResponse> =>
          client.completePreAuth(parsed.transId, parsed.payment)
        ),
    },
    {
      name: "return_payment",
      description:
        "Return (refund) a payment; the amount must not exceed the original purchase (POST /payments/{transId}/returns).",
      method: "POST",
      path: "/payments/{transId}/returns",
      operationId: "returnPayment",
      inputSchema: returnPaymentSchema,
      handler: (input) =>
        run(returnPaymentSchema, input, async (parsed): Promise<PaymentResponse> =>
          client.returnPayment(parsed.transId, { amount: parsed.amount, order_number: parsed.order_number })
        ),
    },
    {
      name: "void_transaction",
      description:
        "Void a payment, return, pre-auth or completion so it is cancelled (POST /payments/{transId}/void).",
      method: "POST",
      path: "/payments/{transId}/void",
      operationId: "voidTransaction",
      inputSchema: voidSchema,
      handler: (input) =>
        run(voidSchema, input, async (parsed): Promise<PaymentResponse> =>
          client.voidTransaction(parsed.transId, { amount: parsed.amount })
        ),
    },
    {
      name: "create_profile",
      description:
        "Create a payment profile from either a credit card or a Legato token (POST /profiles). Supply exactly one of card or token.",
      method: "POST",
      path: "/profiles",
      operationId: "createProfile",
      inputSchema: createProfileSchema,
      handler: (input) =>
        run(createProfileSchema, input, async (parsed): Promise<ProfileResponse> => {
          if ((parsed.card ? 1 : 0) + (parsed.token ? 1 : 0) !== 1) {
            throw new Error("Exactly one of card or token must be supplied");
          }
          return client.createProfile(parsed);
        }),
    },
    {
      name: "delete_profile",
      description: "Delete a payment profile by its id, also known as the customer code (DELETE /profiles/{profileId}).",
      method: "DELETE",
      path: "/profiles/{profileId}",
      operationId: "deleteProfile",
      inputSchema: profileIdSchema,
      handler: (input) =>
        run(profileIdSchema, input, async (parsed): Promise<ProfileResponse> => client.deleteProfile(parsed.profileId)),
    },
    {
      name: "get_profile",
      description: "Get a payment profile by its id, also known as the customer code (GET /profiles/{profileId}).",
      method: "GET",
      path: "/profiles/{profileId}",
      operationId: "getProfile",
      inputSchema: profileIdSchema,
      handler: (input) =>
        run(profileIdSchema, input, async (parsed): Promise<PaymentProfile> => client.getProfile(parsed.profileId)),
    },
    {
      name: "update_profile",
      description: "Update a payment profile's card, billing address, custom fields or language (PUT /profiles/{profileId}).",
      method: "PUT",
      path: "/profiles/{profileId}",
      operationId: "updateProfile",
      inputSchema: updateProfileSchema,
      handler: (input) =>
        run(updateProfileSchema, input, async (parsed): Promise<ProfileResponse> => {
          const { profileId, ...body } = parsed;
          return client.updateProfile(profileId, body);
        }),
    },
    {
      name: "get_profile_cards",
      description: "List every card stored on a payment profile (GET /profiles/{profileId}/cards).",
      method: "GET",
      path: "/profiles/{profileId}/cards",
      operationId: "getProfileCards",
      inputSchema: profileIdSchema,
      handler: (input) =>
        run(profileIdSchema, input, async (parsed): Promise<ProfileGetCards> => client.getProfileCards(parsed.profileId)),
    },
    {
      name: "add_profile_card",
      description:
        "Add a card to a payment profile; one card per profile by default (POST /profiles/{profileId}/cards).",
      method: "POST",
      path: "/profiles/{profileId}/cards",
      operationId: "addProfileCard",
      inputSchema: addCardSchema,
      handler: (input) =>
        run(addCardSchema, input, async (parsed): Promise<ProfileResponse> =>
          client.addProfileCard(parsed.profileId, parsed.card)
        ),
    },
    {
      name: "delete_profile_card",
      description: "Delete a card from a payment profile (DELETE /profiles/{profileId}/cards/{cardId}).",
      method: "DELETE",
      path: "/profiles/{profileId}/cards/{cardId}",
      operationId: "deleteProfileCard",
      inputSchema: cardIdSchema,
      handler: (input) =>
        run(cardIdSchema, input, async (parsed): Promise<ProfileResponse> =>
          client.deleteProfileCard(parsed.profileId, parsed.cardId)
        ),
    },
    {
      name: "update_profile_card",
      description: "Update the details of a card stored on a payment profile (PUT /profiles/{profileId}/cards/{cardId}).",
      method: "PUT",
      path: "/profiles/{profileId}/cards/{cardId}",
      operationId: "updateProfileCard",
      inputSchema: updateCardSchema,
      handler: (input) =>
        run(updateCardSchema, input, async (parsed): Promise<ProfileResponse> =>
          client.updateProfileCard(parsed.profileId, parsed.cardId, parsed.card)
        ),
    },
    {
      name: "search_transactions",
      description:
        "Search transactions by date range with optional ANDed criteria, paged by start_row/end_row (POST /reports).",
      method: "POST",
      path: "/reports",
      operationId: "searchTransactions",
      inputSchema: searchQuerySchema,
      handler: (input) =>
        run(searchQuerySchema, input, async (parsed): Promise<SearchResult> => client.searchTransactions(parsed)),
    },
    {
      name: "tokenize_card",
      description:
        "Turn a credit card into a single-use token so raw card data never reaches your server (POST /scripts/tokenization/tokens).",
      method: "POST",
      path: "/scripts/tokenization/tokens",
      operationId: "tokenizeCard",
      inputSchema: tokenRequestSchema,
      handler: (input) =>
        run(tokenRequestSchema, input, async (parsed): Promise<TokenResponse> => client.tokenizeCard(parsed)),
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

export { emptySchema };

export type { ClientOptions };
