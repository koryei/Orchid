import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GiftCard,
  type GiftCardAuthorization,
  type GiftCardCancellation,
  type GiftCardSearchResult,
  type GiftCardTransaction,
  type GiftCardTransactionDetail,
  type HeaderOptions,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the VTEX GiftCard API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-giftcard-api-1.0-openapi";
const SERVER_VERSION = "1.0";

const jsonObjectSchema = z
  .record(z.string(), z.unknown())
  .describe("JSON request body documented by the OpenAPI operation");

const giftCardID = z
  .string()
  .min(1)
  .describe("Identifier of the gift card, e.g. 954");
const transactionID = z
  .string()
  .min(1)
  .describe("Identifier of the transaction, e.g. b47690");

const headerFields = {
  accept: z.string().min(1).optional().describe("Accept header, default application/json"),
  contentType: z
    .string()
    .min(1)
    .optional()
    .describe("Content-Type header, default application/json"),
};

const createGiftCardSchema = z
  .object({
    body: jsonObjectSchema,
    ...headerFields,
  })
  .strict();

const searchGiftCardsSchema = z
  .object({
    body: jsonObjectSchema,
    restRange: z
      .string()
      .min(1)
      .optional()
      .describe("REST-Range pagination header in the format _resources={from}-{to}_"),
    ...headerFields,
  })
  .strict();

const giftCardIdSchema = z
  .object({
    giftCardID,
    ...headerFields,
  })
  .strict();

const createTransactionSchema = z
  .object({
    giftCardID,
    body: jsonObjectSchema,
    ...headerFields,
  })
  .strict();

const transactionSchema = z
  .object({
    giftCardID,
    transactionID,
    ...headerFields,
  })
  .strict();

const cancelTransactionSchema = z
  .object({
    giftCardID,
    transactionID,
    body: jsonObjectSchema,
    ...headerFields,
  })
  .strict();

type HeaderInput = HeaderOptions;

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

function headerOptions(input: HeaderInput): HeaderOptions {
  const options: HeaderOptions = {};
  if (input.accept !== undefined) {
    options.accept = input.accept;
  }
  if (input.contentType !== undefined) {
    options.contentType = input.contentType;
  }
  if (input.restRange !== undefined) {
    options.restRange = input.restRange;
  }
  return options;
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
      name: "create_gift_card",
      description: "Create a GiftCard for a specific user (POST /giftcards).",
      method: "POST",
      path: "/giftcards",
      operationId: "CreateGiftCard",
      inputSchema: createGiftCardSchema,
      handler: (input) =>
        run(createGiftCardSchema, input, async (parsed): Promise<GiftCard> =>
          client.createGiftCard(parsed.body as JsonObject, headerOptions(parsed))
        ),
    },
    {
      name: "search_gift_cards",
      description:
        "Return the gift cards matching cart data, with optional REST-Range pagination (POST /giftcards/_search).",
      method: "POST",
      path: "/giftcards/_search",
      operationId: "GetGiftCardusingJSON",
      inputSchema: searchGiftCardsSchema,
      handler: (input) =>
        run(searchGiftCardsSchema, input, async (parsed): Promise<GiftCardSearchResult> =>
          client.searchGiftCards(parsed.body as JsonObject, headerOptions(parsed))
        ),
    },
    {
      name: "get_gift_card_by_id",
      description: "Return associated data for a gift card id (GET /giftcards/{giftCardID}).",
      method: "GET",
      path: "/giftcards/{giftCardID}",
      operationId: "GetGiftCardbyID",
      inputSchema: giftCardIdSchema,
      handler: (input) =>
        run(giftCardIdSchema, input, async (parsed): Promise<GiftCard> =>
          client.getGiftCardById(parsed.giftCardID, headerOptions(parsed))
        ),
    },
    {
      name: "get_gift_card_transactions",
      description:
        "Return every transaction of a gift card (GET /giftcards/{giftCardID}/transactions).",
      method: "GET",
      path: "/giftcards/{giftCardID}/transactions",
      operationId: "GetGiftCardTransactions",
      inputSchema: giftCardIdSchema,
      handler: (input) =>
        run(giftCardIdSchema, input, async (parsed): Promise<readonly GiftCardTransaction[]> =>
          client.getGiftCardTransactions(parsed.giftCardID, headerOptions(parsed))
        ),
    },
    {
      name: "create_gift_card_transaction",
      description:
        "Register a new gift card transaction and authorize the item reservation (POST /giftcards/{giftCardID}/transactions).",
      method: "POST",
      path: "/giftcards/{giftCardID}/transactions",
      operationId: "CreateGiftCardTransaction",
      inputSchema: createTransactionSchema,
      handler: (input) =>
        run(createTransactionSchema, input, async (parsed): Promise<GiftCardTransaction> =>
          client.createGiftCardTransaction(
            parsed.giftCardID,
            parsed.body as JsonObject,
            headerOptions(parsed)
          )
        ),
    },
    {
      name: "get_gift_card_transaction_by_id",
      description:
        "Return one transaction of a gift card (GET /giftcards/{giftCardID}/transactions/{transactionID}).",
      method: "GET",
      path: "/giftcards/{giftCardID}/transactions/{transactionID}",
      operationId: "GetGiftCardTransactionbyID",
      inputSchema: transactionSchema,
      handler: (input) =>
        run(transactionSchema, input, async (parsed): Promise<GiftCardTransactionDetail> =>
          client.getGiftCardTransactionById(
            parsed.giftCardID,
            parsed.transactionID,
            headerOptions(parsed)
          )
        ),
    },
    {
      name: "get_transaction_authorizations",
      description:
        "Return the gift card transaction authorizations (GET /giftcards/{giftCardID}/transactions/{transactionID}/authorization).",
      method: "GET",
      path: "/giftcards/{giftCardID}/transactions/{transactionID}/authorization",
      operationId: "GetTransactionAuthorizations",
      inputSchema: transactionSchema,
      handler: (input) =>
        run(transactionSchema, input, async (parsed): Promise<GiftCardAuthorization> =>
          client.getTransactionAuthorizations(
            parsed.giftCardID,
            parsed.transactionID,
            headerOptions(parsed)
          )
        ),
    },
    {
      name: "get_transaction_cancellations",
      description:
        "Return the gift card transaction cancellations (GET /giftcards/{giftCardID}/transactions/{transactionID}/cancellations).",
      method: "GET",
      path: "/giftcards/{giftCardID}/transactions/{transactionID}/cancellations",
      operationId: "GetTransactionCancellations",
      inputSchema: transactionSchema,
      handler: (input) =>
        run(transactionSchema, input, async (parsed): Promise<readonly GiftCardCancellation[]> =>
          client.getTransactionCancellations(
            parsed.giftCardID,
            parsed.transactionID,
            headerOptions(parsed)
          )
        ),
    },
    {
      name: "cancel_gift_card_transaction",
      description:
        "Create a cancellation in the transaction, cancelling a reservation or refunding (POST /giftcards/{giftCardID}/transactions/{transactionID}/cancellations).",
      method: "POST",
      path: "/giftcards/{giftCardID}/transactions/{transactionID}/cancellations",
      operationId: "CancelGiftCardTransaction",
      inputSchema: cancelTransactionSchema,
      handler: (input) =>
        run(cancelTransactionSchema, input, async (parsed): Promise<GiftCardAuthorization> =>
          client.cancelGiftCardTransaction(
            parsed.giftCardID,
            parsed.transactionID,
            parsed.body as JsonObject,
            headerOptions(parsed)
          )
        ),
    },
    {
      name: "get_transaction_settlements",
      description:
        "Return the gift card transaction settlements (GET /giftcards/{giftCardID}/transactions/{transactionID}/settlements).",
      method: "GET",
      path: "/giftcards/{giftCardID}/transactions/{transactionID}/settlements",
      operationId: "GetTransactionSettlements",
      inputSchema: transactionSchema,
      handler: (input) =>
        run(transactionSchema, input, async (parsed): Promise<readonly GiftCardAuthorization[]> =>
          client.getTransactionSettlements(
            parsed.giftCardID,
            parsed.transactionID,
            headerOptions(parsed)
          )
        ),
    },
    {
      name: "settle_gift_card_transaction",
      description:
        "Create a gift card transaction settlement (POST /giftcards/{giftCardID}/transactions/{transactionID}/settlements).",
      method: "POST",
      path: "/giftcards/{giftCardID}/transactions/{transactionID}/settlements",
      operationId: "SettleGiftCardTransaction",
      inputSchema: cancelTransactionSchema,
      handler: (input) =>
        run(cancelTransactionSchema, input, async (parsed): Promise<GiftCardAuthorization> =>
          client.settleGiftCardTransaction(
            parsed.giftCardID,
            parsed.transactionID,
            parsed.body as JsonObject,
            headerOptions(parsed)
          )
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
