import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BetHistoryResponse,
  type BetPlaced,
  type BetSlipResponse,
  type CashInResponse,
  type ClientOptions,
  type FreeBetDetail,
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

/** Semantic MCP server exposing every operation of the William Hill Bets API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-whapi.com-bets-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

const csvField = z
  .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
  .optional()
  .describe("Comma separated field list or array of field names");

const selectionShape = {
  fields: csvField,
  include: csvField,
  exclude: csvField,
};

const betPartSchema = z
  .object({
    selectionId: z.number().int().describe("Numeric selection identifier"),
    priceType: z.number().int().describe("Price type, for example 1 for fixed price"),
    priceNum: z.number().int().describe("Price numerator"),
    priceDen: z.number().int().describe("Price denominator"),
    includeInMultiple: z.boolean().describe("Whether the selection can be used in a multiple"),
  })
  .strict();

const betLegSchema = z
  .object({
    type: z.string().min(1).describe("Leg type: W for win, E for each-way"),
    parts: z.array(betPartSchema).min(1).describe("Selections making up the leg"),
    sort: z.string().optional().describe("Leg sort, required for complex bets"),
  })
  .strict();

const betSchema = z
  .object({
    number: z.number().int().describe("Bet number"),
    typeCode: z.string().min(1).describe("Bet type code, for example SGL or TBL"),
    stake: z.number().describe("Stake placed on the bet"),
    legs: z.array(betLegSchema).min(1).describe("Legs of the bet"),
    delayedBetId: z.string().optional().describe("Delayed bet identifier to resubmit"),
    freeBetId: z.string().optional().describe("Free bet token identifier"),
  })
  .strict();

const complexBetSchema = z
  .object({
    bets: z.array(betSchema).min(1).describe("Collection of bets to place"),
    ...selectionShape,
  })
  .strict();

const singleBetSchema = z
  .object({
    type: z.string().regex(/^(W|E)$/).describe("W for win, E for each-way"),
    stake: z.number().describe("Stake placed on the bet"),
    selectionId: z.string().min(1).describe("Selection identifier, for example OB_OU00000001"),
    priceType: z.string().regex(/^(L|S|G)$/).describe("L live fixed, S starting price, G guaranteed best"),
    priceNum: z.number().int().optional().describe("Price numerator"),
    priceDen: z.number().int().optional().describe("Price denominator"),
    delayedBetId: z.string().optional().describe("Delayed bet identifier to resubmit"),
    freeBetId: z.string().optional().describe("Free bet token identifier"),
    ...selectionShape,
  })
  .strict();

const betslipSchema = z
  .object({
    legs: z.array(betLegSchema).min(1).describe("Legs of the bet slip"),
    expanded: z.string().optional().describe("Return all bets for the given selections"),
  })
  .strict();

const freeBetsSchema = z.object({ ...selectionShape }).strict();

const historySchema = z
  .object({
    dateFrom: z.string().min(1).describe("UTC from datetime, yyyy-MM-ddTHH:mm:ss"),
    dateTo: z.string().min(1).describe("UTC to datetime, yyyy-MM-ddTHH:mm:ss"),
    page: z.number().describe("Index of the page to return").optional(),
    pageSize: z.number().describe("Number of results per page").optional(),
    sort: z.string().optional().describe("Sort order, for example transDateTime,desc"),
    settled: z.boolean().optional().describe("Filter by settled bets"),
    ...selectionShape,
  })
  .strict();

const cashinSchema = z
  .object({
    betId: z.string().min(1).describe("Identifier of the bet to cash in"),
    cashInValue: z.number().describe("Cash in value of the bet"),
    cashinBetDelayId: z.string().min(1).describe("Identifier of the cash in bet delay"),
  })
  .strict();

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
      name: "place_complex_bet",
      description: "Places a multiple or a complex bet through POST /bet/complex.",
      method: "POST",
      path: "/bet/complex",
      operationId: "placeComplexBet",
      inputSchema: complexBetSchema,
      handler: (input) =>
        run(complexBetSchema, input, async (parsed): Promise<BetPlaced[]> =>
          client.placeComplexBet(
            { bets: parsed.bets },
            { fields: parsed.fields, include: parsed.include, exclude: parsed.exclude }
          )
        ),
    },
    {
      name: "place_single_bet",
      description: "Places a single bet through POST /bet/single, returning a bet delay when in-play.",
      method: "POST",
      path: "/bet/single",
      operationId: "placeSingleBet",
      inputSchema: singleBetSchema,
      handler: (input) =>
        run(singleBetSchema, input, async (parsed): Promise<BetPlaced[]> =>
          client.placeSingleBet(
            {
              type: parsed.type,
              stake: parsed.stake,
              selectionId: parsed.selectionId,
              priceType: parsed.priceType,
              priceNum: parsed.priceNum,
              priceDen: parsed.priceDen,
              delayedBetId: parsed.delayedBetId,
              freeBetId: parsed.freeBetId,
            },
            { fields: parsed.fields, include: parsed.include, exclude: parsed.exclude }
          )
        ),
    },
    {
      name: "validate_betslip",
      description: "Organises a bet slip by betting opportunity through POST /betslips.",
      method: "POST",
      path: "/betslips",
      operationId: "validateBetslip",
      inputSchema: betslipSchema,
      handler: (input) =>
        run(betslipSchema, input, async (parsed): Promise<BetSlipResponse> =>
          client.validateBetslip({ legs: parsed.legs }, parsed.expanded)
        ),
    },
    {
      name: "get_free_bets",
      description: "Retrieves the free bets available for a customer through GET /freebets.",
      method: "GET",
      path: "/freebets",
      operationId: "getFreeBets",
      inputSchema: freeBetsSchema,
      handler: (input) =>
        run(freeBetsSchema, input, async (parsed): Promise<FreeBetDetail[]> =>
          client.getFreeBets({ fields: parsed.fields, include: parsed.include, exclude: parsed.exclude })
        ),
    },
    {
      name: "get_bet_history",
      description: "Retrieves the customer bet history through GET /history with paging and filtering.",
      method: "GET",
      path: "/history",
      operationId: "getBetHistory",
      inputSchema: historySchema,
      handler: (input) =>
        run(historySchema, input, async (parsed): Promise<BetHistoryResponse> =>
          client.getBetHistory({
            dateFrom: parsed.dateFrom,
            dateTo: parsed.dateTo,
            page: parsed.page,
            pageSize: parsed.pageSize,
            sort: parsed.sort,
            settled: parsed.settled,
            fields: parsed.fields,
            include: parsed.include,
            exclude: parsed.exclude,
          })
        ),
    },
    {
      name: "cash_in_bet",
      description: "Cashes in a bet on behalf of the customer through PUT /{betId}/cashin.",
      method: "PUT",
      path: "/{betId}/cashin",
      operationId: "cashin",
      inputSchema: cashinSchema,
      handler: (input) =>
        run(cashinSchema, input, async (parsed): Promise<CashInResponse> =>
          client.cashin({
            betId: parsed.betId,
            cashInValue: parsed.cashInValue,
            cashinBetDelayId: parsed.cashinBetDelayId,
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
