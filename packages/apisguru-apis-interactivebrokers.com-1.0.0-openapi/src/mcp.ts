import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessTokenParams,
  type ClientOptions,
  type ContractSelector,
  type ExchangeComponent,
  type JsonObject,
  type LiveSessionTokenParams,
  type MarketSnapshot,
  type OrderActionResult,
  type OrderImpact,
  type OrderImpactRequest,
  type OrderRequest,
  type OrderState,
  type Position,
  type RequestTokenParams,
  type SecurityDefinition,
  type Trade,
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

/** Semantic MCP server exposing every operation of the IBKR Web API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-interactivebrokers.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const account = z.string().min(1).describe("Account number, e.g. DU1234567");
const customerOrderId = z.string().min(1).describe("Customer Order ID");

const sideSchema = z.union([z.literal(1), z.literal(2)]).describe("Buy = 1, Sell = 2");
const orderTypeSchema = z
  .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
  .describe("Market = 1, Limit = 2, Stop = 3, StopLimit = 4");
const timeInForceSchema = z
  .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(7)])
  .describe("Day = 0, GTC = 1, Open = 2, IOC = 3, Close = 7");

const orderFields = {
  "Aux Price": z.number().optional().describe("Required price to support Stop and Stop Limit orders"),
  ContractId: z.number().optional().describe("Internal IB identifier for the trading product"),
  Currency: z.string().optional().describe("Currency of the FX pair (only for InstrumentType=CASH)"),
  CustomerOrderId: z.string().optional().describe("Order ID assigned by the customer"),
  GermanHftAlgo: z.boolean().optional().describe("German HFT Act attestation flag"),
  InstrumentType: z.string().optional().describe("Instrument type of the contract"),
  ListingExchange: z.string().optional().describe("Exchange listing the product (only for InstrumentType=STK)"),
  Mifid2Algo: z.string().optional().describe("MiFID II short code for the responsible algo"),
  Mifid2DecisionMaker: z.string().optional().describe("MiFID II short code for the decision maker"),
  Mifid2ExecutionAlgo: z.string().optional().describe("MiFID II short code for the execution algo"),
  Mifid2ExecutionTrader: z.string().optional().describe("MiFID II short code for the executing trader"),
  "Order Type": orderTypeSchema.optional(),
  OrderRestrictions: z.number().optional().describe("Multi-value bitmask of order restrictions"),
  "Outside RTH": z.number().optional().describe("0 = no (default), 1 = active outside regular trading hours"),
  Price: z.number().optional().describe("The order price"),
  Quantity: z.number().optional().describe("Number of units in the order; contracts or shares"),
  Side: sideSchema.optional(),
  Ticker: z.string().optional().describe("Symbol identifying the trading product"),
  "Time in Force": timeInForceSchema.optional(),
} as const;

const orderBodySchema = z.object(orderFields).strict().describe("Order parameters");

const orderImpactBodySchema = z
  .object({ ...orderFields, CustomerOrderId: z.string().optional() })
  .strict()
  .describe("Order parameters for margin impact evaluation");

const contractSelectorSchema = z
  .object({
    conid: z.number().optional().describe("Internal IB identifier for the trading product"),
    currency: z.string().optional().describe("Currency in which the pair trades"),
    exchange: z.string().optional().describe("Exchange listing the product (required for type=STK)"),
    symbol: z.string().optional().describe("Symbol identifying the trading product"),
    type: z.string().optional().describe("Instrument type of the contract"),
  })
  .strict();

const oauthFields = {
  oauth_consumer_key: z.string().optional().describe("25-character hex consumer key"),
  oauth_nonce: z.string().optional().describe("Random string unique to each request"),
  oauth_signature: z.string().optional().describe("RSA-SHA256 request signature"),
  oauth_signature_method: z.string().optional().describe("Signature method, currently RSA-SHA256"),
  oauth_timestamp: z.string().optional().describe("Seconds since 1970-01-01T00:00:00 GMT"),
  oauth_token: z.string().optional().describe("Token obtained from a previous OAuth step"),
} as const;

const requestTokenSchema = z
  .object({ ...oauthFields, oauth_callback: z.string().optional().describe("Must be 'oob'") })
  .strict();

const accessTokenSchema = z
  .object({ ...oauthFields, oauth_verifier: z.string().optional().describe("Verification code from IB") })
  .strict();

const liveSessionTokenSchema = z
  .object({
    ...oauthFields,
    diffie_hellman_challenge: z.string().optional().describe("Diffie-Hellman challenge value"),
  })
  .strict();

const accountsSchema = z.object({ account }).strict();
const accountOnlySchema = z.object({ account }).strict();
const orderActionSchema = z.object({ account, CustomerOrderId: customerOrderId }).strict();
const orderImpactSchema = z.object({ account, body: orderImpactBodySchema }).strict();
const ordersSchema = z.object({ account }).strict();
const placeOrderSchema = z.object({ account, body: orderBodySchema }).strict();
const modifyOrderSchema = z.object({ account, CustomerOrderId: customerOrderId, body: orderBodySchema }).strict();
const summarySchema = z.object({ account }).strict();
const tradesSchema = z
  .object({
    account,
    since: z
      .string()
      .optional()
      .describe('UTC start time, "yyyy-MM-dd" or "yyyy-MM-dd\'T\'HH:mm:ss"'),
  })
  .strict();
const exchangeComponentsSchema = z.object({}).strict();
const snapshotSchema = z.object({ contracts: z.array(contractSelectorSchema).min(1) }).strict();
const secdefSchema = z.object({ selector: contractSelectorSchema }).strict();
const requestTokenToolSchema = z.object({ body: requestTokenSchema }).strict();
const accessTokenToolSchema = z.object({ body: accessTokenSchema }).strict();
const liveSessionTokenToolSchema = z.object({ body: liveSessionTokenSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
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
      name: "get_accounts",
      description: "List the brokerage accounts associated with the session (GET /accounts).",
      method: "GET",
      path: "/accounts",
      operationId: "get_accounts",
      inputSchema: accountsSchema,
      handler: (input) =>
        run(accountsSchema, input, async (parsed): Promise<{ accounts?: string[] }> =>
          client.getAccounts(parsed.account)
        ),
    },
    {
      name: "get_order_impact",
      description:
        "Check the margin, NLV and commission impact of a prospective order (POST /accounts/{account}/order_impact).",
      method: "POST",
      path: "/accounts/{account}/order_impact",
      operationId: "post_accounts_order_impact",
      inputSchema: orderImpactSchema,
      handler: (input) =>
        run(orderImpactSchema, input, async (parsed): Promise<OrderImpact> =>
          client.getOrderImpact(parsed.account, parsed.body as OrderImpactRequest)
        ),
    },
    {
      name: "get_orders",
      description: "List open orders for an account (GET /accounts/{account}/orders).",
      method: "GET",
      path: "/accounts/{account}/orders",
      operationId: "get_accounts_orders",
      inputSchema: ordersSchema,
      handler: (input) =>
        run(ordersSchema, input, async (parsed): Promise<OrderState[]> => client.getOrders(parsed.account)),
    },
    {
      name: "place_order",
      description: "Place a new order for an account (POST /accounts/{account}/orders).",
      method: "POST",
      path: "/accounts/{account}/orders",
      operationId: "post_accounts_orders",
      inputSchema: placeOrderSchema,
      handler: (input) =>
        run(placeOrderSchema, input, async (parsed): Promise<OrderState[]> =>
          client.placeOrder(parsed.account, parsed.body as OrderRequest)
        ),
    },
    {
      name: "cancel_order",
      description: "Cancel an order by Customer Order ID (DELETE /accounts/{account}/orders/{CustomerOrderId}).",
      method: "DELETE",
      path: "/accounts/{account}/orders/{CustomerOrderId}",
      operationId: "delete_accounts_orders",
      inputSchema: orderActionSchema,
      handler: (input) =>
        run(orderActionSchema, input, async (parsed): Promise<OrderActionResult[]> =>
          client.cancelOrder(parsed.account, parsed.CustomerOrderId)
        ),
    },
    {
      name: "get_order",
      description:
        "Return information for one order of an account (GET /accounts/{account}/orders/{CustomerOrderId}).",
      method: "GET",
      path: "/accounts/{account}/orders/{CustomerOrderId}",
      operationId: "get_accounts_orders_customer",
      inputSchema: orderActionSchema,
      handler: (input) =>
        run(orderActionSchema, input, async (parsed): Promise<OrderState[]> =>
          client.getOrder(parsed.account, parsed.CustomerOrderId)
        ),
    },
    {
      name: "modify_order",
      description:
        "Modify an existing order (PUT /accounts/{account}/orders/{CustomerOrderId}); the body carries the new CustomerOrderId.",
      method: "PUT",
      path: "/accounts/{account}/orders/{CustomerOrderId}",
      operationId: "put_accounts_orders_customer",
      inputSchema: modifyOrderSchema,
      handler: (input) =>
        run(modifyOrderSchema, input, async (parsed): Promise<OrderActionResult[]> =>
          client.modifyOrder(parsed.account, parsed.CustomerOrderId, parsed.body as OrderRequest)
        ),
    },
    {
      name: "get_positions",
      description: "List the positions held by an account (GET /accounts/{account}/positions).",
      method: "GET",
      path: "/accounts/{account}/positions",
      operationId: "get_accounts_positions",
      inputSchema: accountOnlySchema,
      handler: (input) =>
        run(accountOnlySchema, input, async (parsed): Promise<Position[]> => client.getPositions(parsed.account)),
    },
    {
      name: "get_account_summary",
      description: "Return account and margin balances for an account (GET /accounts/{account}/summary).",
      method: "GET",
      path: "/accounts/{account}/summary",
      operationId: "get_accounts_summary",
      inputSchema: summarySchema,
      handler: (input) =>
        run(summarySchema, input, async (parsed): Promise<JsonObject> => client.getSummary(parsed.account)),
    },
    {
      name: "get_trades",
      description:
        "Return trades for an account since an optional UTC start time (GET /accounts/{account}/trades).",
      method: "GET",
      path: "/accounts/{account}/trades",
      operationId: "get_accounts_trades",
      inputSchema: tradesSchema,
      handler: (input) =>
        run(tradesSchema, input, async (parsed): Promise<Trade[]> => client.getTrades(parsed.account, parsed.since)),
    },
    {
      name: "get_exchange_components",
      description:
        "Bit mapping for the bid/ask/last market values of snapshot responses (GET /marketdata/exchange_components).",
      method: "GET",
      path: "/marketdata/exchange_components",
      operationId: "get_marketdata_exchange_components",
      inputSchema: exchangeComponentsSchema,
      handler: (input) =>
        run(exchangeComponentsSchema, input, async (): Promise<ExchangeComponent[]> =>
          client.getExchangeComponents()
        ),
    },
    {
      name: "get_market_snapshot",
      description: "Request a market data snapshot for one or more contracts (GET /marketdata/snapshot).",
      method: "GET",
      path: "/marketdata/snapshot",
      operationId: "get_marketdata_snapshot",
      inputSchema: snapshotSchema,
      handler: (input) =>
        run(snapshotSchema, input, async (parsed): Promise<MarketSnapshot[]> =>
          client.getMarketSnapshot(parsed.contracts as readonly ContractSelector[])
        ),
    },
    {
      name: "access_token",
      description: "Exchange a verified request token for an OAuth access token (POST /oauth/access_token).",
      method: "POST",
      path: "/oauth/access_token",
      operationId: "post_oauth_access_token",
      inputSchema: accessTokenToolSchema,
      handler: (input) =>
        run(accessTokenToolSchema, input, async (parsed) => client.accessToken(parsed.body as AccessTokenParams)),
    },
    {
      name: "live_session_token",
      description:
        "Obtain the IB live session token using a Diffie-Hellman challenge (POST /oauth/live_session_token).",
      method: "POST",
      path: "/oauth/live_session_token",
      operationId: "post_oauth_live_session_token",
      inputSchema: liveSessionTokenToolSchema,
      handler: (input) =>
        run(liveSessionTokenToolSchema, input, async (parsed) =>
          client.liveSessionToken(parsed.body as LiveSessionTokenParams)
        ),
    },
    {
      name: "request_token",
      description: "Obtain an OAuth request token (POST /oauth/request_token).",
      method: "POST",
      path: "/oauth/request_token",
      operationId: "post_oauth_request_token",
      inputSchema: requestTokenToolSchema,
      handler: (input) =>
        run(requestTokenToolSchema, input, async (parsed) =>
          client.requestToken(parsed.body as RequestTokenParams)
        ),
    },
    {
      name: "get_security_definition",
      description: "Resolve a contract selector into a security definition (GET /secdef).",
      method: "GET",
      path: "/secdef",
      operationId: "get_secdef",
      inputSchema: secdefSchema,
      handler: (input) =>
        run(secdefSchema, input, async (parsed): Promise<SecurityDefinition[]> =>
          client.getSecurityDefinition(parsed.selector as ContractSelector)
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
