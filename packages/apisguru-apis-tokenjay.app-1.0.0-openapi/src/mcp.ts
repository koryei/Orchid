import { z } from "zod";
import { ApiError, TokenJayClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the TokenJay API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-tokenjay.app-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const emptySchema = z.object({}).strict();

const jsonObjectSchema = z
  .record(z.string(), z.unknown())
  .describe("Free-form JSON object payload forwarded to the Mosaik action endpoint");

const identifier = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

const address = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain address`)
    .describe(`${label} (example: ${example})`);

const boxIdSchema = z.object({ boxId: identifier("boxId", "abc123") }).strict();

const createBabelSchema = z
  .object({
    address: address("address", "9f..."),
    tokenId: identifier("tokenId", "0000000000000000000000000000000000000000000000000000000000000000"),
    ergAmount: z.number().int().describe("ERG amount in nanoERG"),
    tokenAmount: z.number().int().describe("Token amount in the token's smallest unit"),
  })
  .strict();

const p2pkSchema = z.object({ p2pkaddress: address("p2pkaddress", "9f...") }).strict();

const uuidSchema = z.object({ uuid: identifier("uuid", "1b2c3d4e-...") }).strict();

const requestIdSchema = z.object({ requestId: identifier("requestId", "abc123") }).strict();

const tokenIdSchema = z.object({ tokenId: identifier("tokenId", "abc123") }).strict();

const checkTokenSchema = z
  .object({
    tokenId: identifier("tokenId", "abc123"),
    tokenName: identifier("tokenName", "SigUSD"),
  })
  .strict();

const peersListSchema = z
  .object({
    unreachable: z.boolean().optional().describe("Set to true to show unreachable peers in the list"),
    closedApi: z.boolean().optional().describe("Set to true to show peers not open to be connected"),
    limit: z.number().int().min(1).max(1000).optional().describe("Maximum number of peers (default 50)"),
  })
  .strict();

const exchangeSchema = z
  .object({
    amount: z.number().int().describe("Amount to exchange"),
    address: address("address", "9f..."),
    checkRate: z.number().int().optional().describe("Rate check reference (default 0)"),
    executionFee: z.number().int().optional().describe("Execution fee in nanoERG (default 0)"),
  })
  .strict();

const amountSchema = z.object({ amount: z.number().int().describe("Amount to exchange") }).strict();

const paymentRequestSchema = z
  .object({
    nanoErg: z.number().int().min(0).describe("Amount in nanoERG"),
    receiverAddress: address("receiverAddress", "9f..."),
    senderAddress: address("senderAddress", "9f...").optional(),
    message: z.string().max(2000).optional(),
    tokenId: identifier("tokenId", "abc123").optional(),
    tokenRawAmount: z.number().int().optional(),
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
export function createMcpTools(client: TokenJayClient): readonly McpTool[] {
  return [
    {
      name: "get_age_usd_info",
      description: "Returns the state of AgeUSD (reserve ratio, SigRSV and SigUSD prices) from GET /ageusd/info.",
      method: "GET",
      path: "/ageusd/info",
      operationId: "getAgeUsdInfo",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getAgeUsdInfo()),
    },
    {
      name: "cancel_babel_box",
      description: "Builds an ErgoPay response to cancel a Babel fee box from GET /cancelbabel/{boxId}.",
      method: "GET",
      path: "/cancelbabel/{boxId}",
      operationId: "ergoPayCreateBabelBox_1",
      inputSchema: boxIdSchema,
      handler: (input) =>
        run(boxIdSchema, input, async (parsed) => client.ergoPayCreateBabelBoxCancel(parsed.boxId)),
    },
    {
      name: "create_babel_box",
      description:
        "Builds an ErgoPay response offering to create a Babel fee box from GET /createbabel/{address}.",
      method: "GET",
      path: "/createbabel/{address}",
      operationId: "ergoPayCreateBabelBox",
      inputSchema: createBabelSchema,
      handler: (input) =>
        run(createBabelSchema, input, async (parsed) =>
          client.ergoPayCreateBabelBox(parsed.address, {
            tokenId: parsed.tokenId,
            ergAmount: parsed.ergAmount,
            tokenAmount: parsed.tokenAmount,
          })
        ),
    },
    {
      name: "get_babel_fee_overview",
      description: "Mosaik app describing the Babel fee overview from GET /mosaik/babelfee/.",
      method: "GET",
      path: "/mosaik/babelfee/",
      operationId: "getBabelFeeOverview",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getBabelFeeOverview()),
    },
    {
      name: "get_babel_fee_new_offer",
      description: "Mosaik app for creating a new Babel fee offer from GET /mosaik/babelfee/newoffer.",
      method: "GET",
      path: "/mosaik/babelfee/newoffer",
      operationId: "getBabelFeeNewOffer",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getBabelFeeNewOffer()),
    },
    {
      name: "do_create_babel_box",
      description: "Performs the Babel box creation from POST /mosaik/babelfee/newoffer/doit.",
      method: "POST",
      path: "/mosaik/babelfee/newoffer/doit",
      operationId: "doCreateBabelBox",
      inputSchema: jsonObjectSchema,
      handler: (input) => run(jsonObjectSchema, input, async (parsed) => client.doCreateBabelBox(parsed)),
    },
    {
      name: "replace_token_amount_inputs",
      description:
        "Replaces the token amount input fields of the new offer view from POST /mosaik/babelfee/newoffer/new-input.",
      method: "POST",
      path: "/mosaik/babelfee/newoffer/new-input",
      operationId: "replaceTokenAmountInputFields",
      inputSchema: jsonObjectSchema,
      handler: (input) =>
        run(jsonObjectSchema, input, async (parsed) => client.replaceTokenAmountInputFields(parsed)),
    },
    {
      name: "check_for_notifications",
      description: "Polls pending notifications from GET /mosaik/babelfee/notificationcheck.",
      method: "GET",
      path: "/mosaik/babelfee/notificationcheck",
      operationId: "checkForNotifications",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.checkForNotifications()),
    },
    {
      name: "get_box_consolidation_app",
      description: "Mosaik box consolidation app descriptor from GET /mosaik/boxconsolidation/.",
      method: "GET",
      path: "/mosaik/boxconsolidation/",
      operationId: "mainApp_1",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.mainBoxConsolidationApp()),
    },
    {
      name: "consolidate_boxes",
      description:
        "Builds an ErgoPay response consolidating boxes for a p2pk address from GET /mosaik/boxconsolidation/consolidate/{p2pkaddress}.",
      method: "GET",
      path: "/mosaik/boxconsolidation/consolidate/{p2pkaddress}",
      operationId: "epConsolidate",
      inputSchema: p2pkSchema,
      handler: (input) =>
        run(p2pkSchema, input, async (parsed) => client.epConsolidate(parsed.p2pkaddress)),
    },
    {
      name: "get_token_burn_app",
      description: "Mosaik token burn app descriptor from GET /mosaik/tokenburn.",
      method: "GET",
      path: "/mosaik/tokenburn",
      operationId: "mainApp",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.mainTokenBurnApp()),
    },
    {
      name: "get_burning_transaction",
      description:
        "Returns the burning transaction for a burn session from GET /mosaik/tokenburn/get/{uuid}.",
      method: "GET",
      path: "/mosaik/tokenburn/get/{uuid}",
      operationId: "getBurningTransaction",
      inputSchema: uuidSchema,
      handler: (input) =>
        run(uuidSchema, input, async (parsed) => client.getBurningTransaction(parsed.uuid)),
    },
    {
      name: "prepare_burn_transaction",
      description: "Prepares a token burn transaction from POST /mosaik/tokenburn/prepare.",
      method: "POST",
      path: "/mosaik/tokenburn/prepare",
      operationId: "prepareTransaction",
      inputSchema: jsonObjectSchema,
      handler: (input) =>
        run(jsonObjectSchema, input, async (parsed) => client.prepareTransaction(parsed)),
    },
    {
      name: "add_payment_request",
      description:
        "Creates a new payment request, returning the request id and ErgoPay URL from POST /payment/addrequest.",
      method: "POST",
      path: "/payment/addrequest",
      operationId: "addPaymentRequest",
      inputSchema: paymentRequestSchema,
      handler: (input) =>
        run(paymentRequestSchema, input, async (parsed) => client.addPaymentRequest(parsed)),
    },
    {
      name: "get_payment_state",
      description:
        "Returns the state of a payment request from GET /payment/state/{requestId}.",
      method: "GET",
      path: "/payment/state/{requestId}",
      operationId: "getPaymentState",
      inputSchema: requestIdSchema,
      handler: (input) =>
        run(requestIdSchema, input, async (parsed) => client.getPaymentState(parsed.requestId)),
    },
    {
      name: "get_peers_list",
      description: "Lists known peers sorted by block height from GET /peers/list.",
      method: "GET",
      path: "/peers/list",
      operationId: "getPeersList",
      inputSchema: peersListSchema,
      handler: (input) =>
        run(peersListSchema, input, async (parsed) => client.getPeersList(parsed)),
    },
    {
      name: "exchange_sigrsv",
      description: "Builds an ErgoPay request for a SigRSV exchange from GET /sigrsv/exchange/.",
      method: "GET",
      path: "/sigrsv/exchange/",
      operationId: "doSigmaRsvExchange",
      inputSchema: exchangeSchema,
      handler: (input) =>
        run(exchangeSchema, input, async (parsed) => client.doSigmaRsvExchange(parsed)),
    },
    {
      name: "calc_sigrsv_exchange",
      description: "Calculates a SigRSV exchange from GET /sigrsv/exchange/{amount}/info.",
      method: "GET",
      path: "/sigrsv/exchange/{amount}/info",
      operationId: "calcSigmaRsvExchange",
      inputSchema: amountSchema,
      handler: (input) =>
        run(amountSchema, input, async (parsed) => client.calcSigmaRsvExchange(parsed.amount)),
    },
    {
      name: "get_sigrsv_price",
      description: "Lists price and available volume for SigmaRSV from GET /sigrsv/price.",
      method: "GET",
      path: "/sigrsv/price",
      operationId: "getSigmaRsvPrice",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getSigmaRsvPrice()),
    },
    {
      name: "exchange_sigusd",
      description: "Builds an ErgoPay request for a SigUSD exchange from GET /sigusd/exchange/.",
      method: "GET",
      path: "/sigusd/exchange/",
      operationId: "doSigmaUsdExchange",
      inputSchema: exchangeSchema,
      handler: (input) =>
        run(exchangeSchema, input, async (parsed) => client.doSigmaUsdExchange(parsed)),
    },
    {
      name: "calc_sigusd_exchange",
      description: "Calculates a SigUSD exchange from GET /sigusd/exchange/{amount}/info.",
      method: "GET",
      path: "/sigusd/exchange/{amount}/info",
      operationId: "calcSigmaUsdExchange",
      inputSchema: amountSchema,
      handler: (input) =>
        run(amountSchema, input, async (parsed) => client.calcSigmaUsdExchange(parsed.amount)),
    },
    {
      name: "get_sigusd_price",
      description: "Lists price and available volume for SigmaUSD from GET /sigusd/price.",
      method: "GET",
      path: "/sigusd/price",
      operationId: "getSigmaUsdPrice",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getSigmaUsdPrice()),
    },
    {
      name: "check_token",
      description:
        "Checks a token verification against the EIP-21 registry from GET /tokens/check/{tokenId}/{tokenName}.",
      method: "GET",
      path: "/tokens/check/{tokenId}/{tokenName}",
      operationId: "checkToken",
      inputSchema: checkTokenSchema,
      handler: (input) =>
        run(checkTokenSchema, input, async (parsed) =>
          client.checkToken(parsed.tokenId, parsed.tokenName)
        ),
    },
    {
      name: "list_blocked_tokens",
      description: "Lists all blocked tokens from GET /tokens/listBlocked.",
      method: "GET",
      path: "/tokens/listBlocked",
      operationId: "listBlocked",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listBlocked()),
    },
    {
      name: "list_genuine_tokens",
      description: "Lists all genuine tokens known from GET /tokens/listGenuine.",
      method: "GET",
      path: "/tokens/listGenuine",
      operationId: "listGenuine",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listGenuine()),
    },
    {
      name: "get_all_token_prices",
      description: "Lists all token prices and available volume from GET /tokens/prices/all.",
      method: "GET",
      path: "/tokens/prices/all",
      operationId: "getTokenPrices",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getTokenPrices()),
    },
    {
      name: "get_token_price",
      description: "Lists price and available volume for a certain token from GET /tokens/prices/{tokenId}.",
      method: "GET",
      path: "/tokens/prices/{tokenId}",
      operationId: "getTokenPrice",
      inputSchema: tokenIdSchema,
      handler: (input) =>
        run(tokenIdSchema, input, async (parsed) => client.getTokenPrice(parsed.tokenId)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TokenJayClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TokenJayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TokenJayClient());

export type { ClientOptions };
