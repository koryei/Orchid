/**
 * Semantic MCP (Model Context Protocol) server surface for the Betfair
 * Exchange Streaming API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link BetfairStreamClient}.
 */
import { z } from "zod";
import { BetfairStreamClient } from "./client";

/** A single MCP tool exposing one streaming operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: BetfairStreamClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: BetfairStreamClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: BetfairStreamClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const int64 = z.number().int().safe().describe("64-bit signed integer");
const int32 = z.number().int().min(-2147483648).max(2147483647).describe("32-bit signed integer");
const priceVol = z.array(z.number()).describe("PriceVol tuple delta (0 volume removes)");
const priceVolList = z.array(priceVol).describe("List of PriceVol tuple deltas");
const levelPriceVolList = z.array(priceVol).describe("LevelPriceVol triple deltas keyed by level");

const requestBase = {
  id: int32.optional().describe("Client generated unique id to link request with response"),
  op: z.string().optional().describe("The operation type"),
};

const authenticationSchema = z
  .object({
    ...requestBase,
    appKey: z.string().min(1).describe("Betfair application key"),
    session: z.string().min(1).describe("Betfair session token"),
  })
  .strict();

const heartbeatSchema = z.object({ ...requestBase }).strict();

const bettingType = z.enum(["ODDS", "LINE", "RANGE", "ASIAN_HANDICAP_DOUBLE_LINE", "ASIAN_HANDICAP_SINGLE_LINE"]);

const marketFilterSchema = z
  .object({
    bettingTypes: z.array(bettingType).optional(),
    bspMarket: z.boolean().optional(),
    countryCodes: z.array(z.string()).optional(),
    eventIds: z.array(z.string()).optional(),
    eventTypeIds: z.array(z.string()).optional(),
    marketIds: z.array(z.string()).optional(),
    marketTypes: z.array(z.string()).optional(),
    raceTypes: z.array(z.string()).optional(),
    turnInPlayEnabled: z.boolean().optional(),
    venues: z.array(z.string()).optional(),
  })
  .strict();

const marketDataFilterSchema = z
  .object({
    fields: z
      .array(
        z.enum([
          "EX_BEST_OFFERS_DISP",
          "EX_BEST_OFFERS",
          "EX_ALL_OFFERS",
          "EX_TRADED",
          "EX_TRADED_VOL",
          "EX_LTP",
          "EX_MARKET_DEF",
          "SP_TRADED",
          "SP_PROJECTED",
        ])
      )
      .optional(),
    ladderLevels: int32.optional(),
  })
  .strict();

const marketSubscriptionSchema = z
  .object({
    ...requestBase,
    clk: z.string().optional().describe("Token value delta used to resume a subscription"),
    conflateMs: int64.optional().describe("Conflation rate in milliseconds (0-120000)"),
    heartbeatMs: int64.optional().describe("Heartbeat rate in milliseconds (500-5000)"),
    initialClk: z.string().optional().describe("Token value used to resume a subscription"),
    marketDataFilter: marketDataFilterSchema.optional(),
    marketFilter: marketFilterSchema.optional(),
    segmentationEnabled: z.boolean().optional(),
  })
  .strict();

const orderFilterSchema = z
  .object({
    accountIds: z.array(int64).optional().describe("Internal use only; subscription is already locked to your account"),
    customerStrategyRefs: z.array(z.string()).optional(),
    includeOverallPosition: z.boolean().optional().describe("Returns overall / net position (default true)"),
    partitionMatchedByStrategyRef: z.boolean().optional().describe("Returns strategy positions (default false)"),
  })
  .strict();

const orderSubscriptionSchema = z
  .object({
    ...requestBase,
    clk: z.string().optional(),
    conflateMs: int64.optional(),
    heartbeatMs: int64.optional(),
    initialClk: z.string().optional(),
    orderFilter: orderFilterSchema.optional(),
    segmentationEnabled: z.boolean().optional(),
  })
  .strict();

const requestEnvelopeSchema = z
  .object({
    authentication: authenticationSchema.optional(),
    heartbeat: heartbeatSchema.optional(),
    marketSubscription: marketSubscriptionSchema.optional(),
    opTypes: z.enum(["heartbeat", "authentication", "marketSubscription", "orderSubscription"]).optional(),
    orderSubscriptionMessage: orderSubscriptionSchema.optional(),
  })
  .strict()
  .describe("CRLF-delimited JSON request message sent over the stream socket");

const responseType = z.enum(["connection", "status", "mcm", "ocm"]).describe("Response message discriminator");

const runnerChangeSchema = z
  .object({
    atb: priceVolList.optional(),
    atl: priceVolList.optional(),
    batb: levelPriceVolList.optional(),
    batl: levelPriceVolList.optional(),
    bdatb: levelPriceVolList.optional(),
    bdatl: levelPriceVolList.optional(),
    hc: z.number().optional(),
    id: int64.optional(),
    ltp: z.number().optional(),
    spb: priceVolList.optional(),
    spf: z.number().optional(),
    spl: priceVolList.optional(),
    spn: z.number().optional(),
    trd: priceVolList.optional(),
    tv: z.number().optional(),
  })
  .strict();

const runnerDefinitionSchema = z
  .object({
    adjustmentFactor: z.number().optional(),
    bsp: z.number().optional(),
    hc: z.number().optional(),
    id: int64.optional(),
    removalDate: z.string().optional(),
    sortPriority: int32.optional(),
    status: z.enum(["ACTIVE", "WINNER", "LOSER", "REMOVED", "REMOVED_VACANT", "HIDDEN", "PLACED"]).optional(),
  })
  .strict();

const marketDefinitionSchema = z
  .object({
    betDelay: int32.optional(),
    bettingType: bettingType.optional(),
    bspMarket: z.boolean().optional(),
    bspReconciled: z.boolean().optional(),
    complete: z.boolean().optional(),
    countryCode: z.string().optional(),
    crossMatching: z.boolean().optional(),
    discountAllowed: z.boolean().optional(),
    eachWayDivisor: z.number().optional(),
    eventId: z.string().optional(),
    eventTypeId: z.string().optional(),
    inPlay: z.boolean().optional(),
    keyLineDefinition: z
      .object({
        kl: z.array(z.object({ hc: z.number().optional(), id: int64.optional() }).strict()).optional(),
      })
      .strict()
      .optional(),
    lineInterval: z.number().optional(),
    lineMaxUnit: z.number().optional(),
    lineMinUnit: z.number().optional(),
    marketBaseRate: z.number().optional(),
    marketTime: z.string().optional(),
    marketType: z.string().optional(),
    numberOfActiveRunners: int32.optional(),
    numberOfWinners: int32.optional(),
    openDate: z.string().optional(),
    persistenceEnabled: z.boolean().optional(),
    priceLadderDefinition: z.object({ type: z.enum(["CLASSIC", "FINEST", "LINE_RANGE"]).optional() }).strict().optional(),
    raceType: z.string().optional(),
    regulators: z.array(z.string()).optional(),
    runners: z.array(runnerDefinitionSchema).optional(),
    runnersVoidable: z.boolean().optional(),
    settledTime: z.string().optional(),
    status: z.enum(["INACTIVE", "OPEN", "SUSPENDED", "CLOSED"]).optional(),
    suspendTime: z.string().optional(),
    timezone: z.string().optional(),
    turnInPlayEnabled: z.boolean().optional(),
    venue: z.string().optional(),
    version: int64.optional(),
  })
  .strict();

const marketChangeSchema = z
  .object({
    con: z.boolean().optional(),
    id: z.string().optional(),
    img: z.boolean().optional(),
    marketDefinition: marketDefinitionSchema.optional(),
    rc: z.array(runnerChangeSchema).optional(),
    tv: z.number().optional(),
  })
  .strict();

const changeType = z.enum(["SUB_IMAGE", "RESUB_DELTA", "HEARTBEAT"]);
const segmentType = z.enum(["SEG_START", "SEG", "SEG_END"]);

const marketChangeMessageSchema = z
  .object({
    clk: z.string().optional(),
    conflateMs: int64.optional(),
    ct: changeType.optional(),
    heartbeatMs: int64.optional(),
    id: int32.optional(),
    initialClk: z.string().optional(),
    mc: z.array(marketChangeSchema).optional(),
    op: z.string().optional(),
    pt: int64.optional(),
    segmentType: segmentType.optional(),
    status: int32.optional(),
  })
  .strict();

const orderSchema = z
  .object({
    avp: z.number().optional(),
    bsp: z.number().optional(),
    cd: int64.optional(),
    id: z.string().optional(),
    ld: int64.optional(),
    lsrc: z.string().optional(),
    md: int64.optional(),
    ot: z.enum(["L", "LOC", "MOC"]).optional(),
    p: z.number().optional(),
    pd: int64.optional(),
    pt: z.enum(["L", "P", "MOC"]).optional(),
    rac: z.string().optional(),
    rc: z.string().optional(),
    rfo: z.string().optional(),
    rfs: z.string().optional(),
    s: z.number().optional(),
    sc: z.number().optional(),
    side: z.enum(["B", "L"]).optional(),
    sl: z.number().optional(),
    sm: z.number().optional(),
    sr: z.number().optional(),
    status: z.enum(["E", "EC"]).optional(),
    sv: z.number().optional(),
  })
  .strict();

const strategyMatchChangeSchema = z
  .object({
    mb: priceVolList.optional(),
    ml: priceVolList.optional(),
  })
  .strict();

const orderRunnerChangeSchema = z
  .object({
    fullImage: z.boolean().optional(),
    hc: z.number().optional(),
    id: int64.optional(),
    mb: priceVolList.optional(),
    ml: priceVolList.optional(),
    smc: z.record(z.string(), strategyMatchChangeSchema).optional(),
    uo: z.array(orderSchema).optional(),
  })
  .strict();

const orderMarketChangeSchema = z
  .object({
    accountId: int64.optional(),
    closed: z.boolean().optional(),
    fullImage: z.boolean().optional(),
    id: z.string().optional(),
    orc: z.array(orderRunnerChangeSchema).optional(),
  })
  .strict();

const orderChangeMessageSchema = z
  .object({
    clk: z.string().optional(),
    conflateMs: int64.optional(),
    ct: changeType.optional(),
    heartbeatMs: int64.optional(),
    id: int32.optional(),
    initialClk: z.string().optional(),
    oc: z.array(orderMarketChangeSchema).optional(),
    op: z.string().optional(),
    pt: int64.optional(),
    segmentType: segmentType.optional(),
    status: int32.optional(),
  })
  .strict();

const responseEnvelopeSchema = z
  .object({
    connection: z.object({ connectionId: z.string().optional(), id: int32.optional(), op: z.string().optional() }).strict().optional(),
    marketChangeMessage: marketChangeMessageSchema.optional(),
    opTypes: responseType.optional(),
    orderChangeMessage: orderChangeMessageSchema.optional(),
    status: z
      .object({
        connectionClosed: z.boolean().optional(),
        connectionId: z.string().optional(),
        connectionsAvailable: int32.optional(),
        errorCode: z
          .enum([
            "NO_APP_KEY",
            "INVALID_APP_KEY",
            "NO_SESSION",
            "INVALID_SESSION_INFORMATION",
            "NOT_AUTHORIZED",
            "INVALID_INPUT",
            "INVALID_CLOCK",
            "UNEXPECTED_ERROR",
            "TIMEOUT",
            "SUBSCRIPTION_LIMIT_EXCEEDED",
            "INVALID_REQUEST",
            "CONNECTION_FAILED",
            "MAX_CONNECTION_LIMIT_EXCEEDED",
            "TOO_MANY_REQUESTS",
          ])
          .optional(),
        errorMessage: z.string().optional(),
        id: int32.optional(),
        op: z.string().optional(),
        statusCode: z.enum(["SUCCESS", "FAILURE"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "send_request",
    description:
      "Sends a CRLF-delimited JSON request (authentication, heartbeat, market or order subscription) to the Betfair stream socket and returns the first response message.",
    method: "POST",
    path: "/request",
    inputSchema: z.object({ body: requestEnvelopeSchema }).strict(),
    handler: (input, client) => client.sendMessage(input.body),
  }),
  defineTool({
    name: "stream_responses",
    description:
      "Opens the Betfair stream socket for a request and collects the CRLF-delimited JSON response messages until the stream closes.",
    method: "POST",
    path: "/request",
    inputSchema: z.object({ body: requestEnvelopeSchema, maxMessages: int32.min(1).max(10000).optional() }).strict(),
    handler: async (input, client) => {
      const collected: unknown[] = [];
      const limit = input.maxMessages ?? 100;
      for await (const message of client.streamMessages(input.body)) {
        collected.push(message);
        if (collected.length >= limit) {
          break;
        }
      }
      return collected;
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: BetfairStreamClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}

/** Validates an untrusted response message against the strict response schema. */
export function parseResponseMessage(value: unknown): z.infer<typeof responseEnvelopeSchema> {
  return responseEnvelopeSchema.parse(value);
}
