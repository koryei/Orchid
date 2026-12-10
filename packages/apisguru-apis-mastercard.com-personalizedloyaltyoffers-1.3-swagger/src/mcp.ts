import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Personalized Offers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-personalizedloyaltyoffers-1.3-swagger";
const SERVER_VERSION = "0.0.1";

const fId = z.string().min(1).describe("Financial Institution Identifier provided by Mastercard");
const userToken = z.string().min(1).describe("Session identifier returned by the UserToken resource");
const offerId = z.string().min(1).describe("System-wide identifier for the campaign");
const lang = z
  .string()
  .min(1)
  .optional()
  .describe("Language as ISO 639-1 tongue, underscore, ISO 3166-1 alpha-2 country (e.g. en_US)");
const pageNumber = z.number().int().min(0).optional().describe("Segment of offers to return");
const itemsPerPage = z.number().int().min(1).optional().describe("Segment size of offers to return (default 25)");

const activateStatementCreditOfferSchema = z
  .object({
    FId: fId,
    UserToken: userToken,
    OfferId: offerId,
  })
  .strict();

const matchedOffersSchema = z
  .object({
    FId: fId,
    UserToken: userToken,
    Lang: lang,
    MerchantName: z.string().min(1).optional().describe("Fuzzy term to search retailers with offers"),
    Category: z.string().min(1).optional().describe("Offer category, e.g. DEPARTMENTSTORE"),
    OfferType: z.string().min(1).optional().describe("Kind of deal, e.g. POSTPAIDCREDIT"),
    PageNumber: pageNumber,
    ItemsPerPage: itemsPerPage,
  })
  .strict();

const offerDetailsSchema = z
  .object({
    FId: fId,
    UserToken: userToken,
    OfferId: offerId,
  })
  .strict();

const redeemedOffersSchema = z
  .object({
    FId: fId,
    UserToken: userToken,
    Lang: lang,
    PageNumber: pageNumber,
    ItemsPerPage: itemsPerPage,
  })
  .strict();

const statementCreditActivationDetailSchema = z
  .object({
    FId: fId,
    UserToken: userToken,
    ActivationId: z
      .string()
      .min(1)
      .describe("Distinct identifier for the offer available for redemption by the user"),
  })
  .strict();

const userFeedbackSchema = z
  .object({
    FId: fId,
    UserToken: userToken,
    OfferId: offerId,
    Feedback: z.number().int().min(0).max(1).describe("User response to the offer: 0 dislike, 1 like"),
  })
  .strict();

const userSavingsSchema = z
  .object({
    FId: fId,
    UserToken: userToken,
  })
  .strict();

const userTokenSchema = z
  .object({
    FId: fId,
    AuthInfo: z
      .string()
      .min(1)
      .describe("AES 128-bit encrypted concatenation of user ID, FI ID and current Unix time"),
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
      name: "activate_statement_credit_offer",
      description:
        "Make a statement credit offer available for redemption (POST /activatestatementcreditoffer).",
      method: "POST",
      path: "/activatestatementcreditoffer",
      operationId: "post_activatestatementcreditoffer",
      inputSchema: activateStatementCreditOfferSchema,
      handler: (input) =>
        run(activateStatementCreditOfferSchema, input, async (p): Promise<JsonValue> =>
          client.activateStatementCreditOffer(p)
        ),
    },
    {
      name: "get_matched_offers",
      description:
        "Return offers available to the user, optionally filtered by merchant, category, type and paging (GET /matchedoffers).",
      method: "GET",
      path: "/matchedoffers",
      operationId: "get_matchedoffers",
      inputSchema: matchedOffersSchema,
      handler: (input) =>
        run(matchedOffersSchema, input, async (p): Promise<JsonValue> => client.getMatchedOffers(p)),
    },
    {
      name: "get_offer_details",
      description: "Return extended information for a single offer (GET /offerdetails).",
      method: "GET",
      path: "/offerdetails",
      operationId: "get_offerdetails",
      inputSchema: offerDetailsSchema,
      handler: (input) =>
        run(offerDetailsSchema, input, async (p): Promise<JsonValue> => client.getOfferDetails(p)),
    },
    {
      name: "get_redeemed_offers",
      description: "Return offers already fulfilled by the user (GET /redeemedoffers).",
      method: "GET",
      path: "/redeemedoffers",
      operationId: "get_redeemedoffers",
      inputSchema: redeemedOffersSchema,
      handler: (input) =>
        run(redeemedOffersSchema, input, async (p): Promise<JsonValue> => client.getRedeemedOffers(p)),
    },
    {
      name: "get_statement_credit_activation_detail",
      description:
        "Return extended information about an activated postpaid credit offer (GET /statementcreditactivationdetail).",
      method: "GET",
      path: "/statementcreditactivationdetail",
      operationId: "get_statementcreditactivationdetail",
      inputSchema: statementCreditActivationDetailSchema,
      handler: (input) =>
        run(statementCreditActivationDetailSchema, input, async (p): Promise<JsonValue> =>
          client.getStatementCreditActivationDetail(p)
        ),
    },
    {
      name: "submit_user_feedback",
      description:
        "Record a thumbs-up or thumbs-down rating for an offer; disliked offers are suppressed later (POST /userfeedback).",
      method: "POST",
      path: "/userfeedback",
      operationId: "post_userfeedback",
      inputSchema: userFeedbackSchema,
      handler: (input) =>
        run(userFeedbackSchema, input, async (p): Promise<JsonValue> => client.submitUserFeedback(p)),
    },
    {
      name: "get_user_savings",
      description: "Return accumulated and potential savings for the user (GET /usersavings).",
      method: "GET",
      path: "/usersavings",
      operationId: "get_usersavings",
      inputSchema: userSavingsSchema,
      handler: (input) =>
        run(userSavingsSchema, input, async (p): Promise<JsonValue> => client.getUserSavings(p)),
    },
    {
      name: "get_user_token",
      description:
        "Create the user session token required by every other resource (GET /usertoken).",
      method: "GET",
      path: "/usertoken",
      operationId: "get_usertoken",
      inputSchema: userTokenSchema,
      handler: (input) =>
        run(userTokenSchema, input, async (p): Promise<JsonValue> => client.getUserToken(p)),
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
