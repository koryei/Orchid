import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type RepowerReversalResponseBody,
  type RepowerResponseBody,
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

/** Semantic MCP server exposing every operation of the Mastercard rePower API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-repower-v2-swagger";
const SERVER_VERSION = "0.0.1";

const amountSchema = z
  .object({
    Value: z.string().min(1).describe("Amount with implied decimal point based on currency exponent"),
    Currency: z.string().min(3).describe("ISO 4217 numeric currency code, e.g. 840"),
  })
  .strict();

const cardAcceptorSchema = z
  .object({
    Name: z.string().min(1).describe("Point of sale merchant name"),
    City: z.string().min(1).describe("City of the merchant address"),
    State: z.string().min(1).describe("State of the merchant address"),
    Country: z.string().min(1).describe("ISO 3166-1 alpha-3 country code"),
    PostalCode: z.string().min(1).optional().describe("Postal code of the merchant address"),
  })
  .strict();

const repowerRequestSchema = z
  .object({
    ICA: z.string().min(4).describe("ICA of the acquiring institution"),
    ProcessorId: z.string().min(1).describe("Processor identifier"),
    RoutingAndTransitNumber: z.string().min(1).describe("Routing and transit number"),
    MerchantType: z.string().min(4).describe("Merchant type: 6532 bank initiated or 6533 merchant initiated"),
    Channel: z.enum(["P", "W"]).describe("Origination channel: P (attended POS) or W (web)"),
    LocalTime: z.string().min(6).describe("Local time at origination, HHMMSS"),
    LocalDate: z.string().min(4).describe("Local date at origination, MMDD"),
    TransactionReference: z.string().min(1).describe("Client supplied unique rePower transaction reference"),
    CardNumber: z.string().min(16).describe("Cardholder personal account number, must pass LUHN MOD10"),
    TransactionAmount: amountSchema.optional().describe("Amount to load onto the card"),
    TransactionFee: amountSchema.optional().describe("Fee charged by the acquirer"),
    CardAcceptor: cardAcceptorSchema.optional().describe("Merchant card acceptor details"),
    CardSequenceNumber: z.string().min(3).optional().describe("Card sequence number, 000-099"),
    ICCEMVData: z.string().min(1).optional().describe("ICC/EMV chip data, required for EMV transactions"),
    POSCardDataTerminalInputCapabilityIndicator: z
      .string()
      .min(1)
      .optional()
      .describe("POS card data terminal input capability indicator, 3 or 4"),
    PaymentInitiationChannel: z
      .string()
      .min(1)
      .optional()
      .describe("Device type identifying mobile or other non-card initiated payments"),
    PaymentPosEntryMode: z
      .string()
      .min(3)
      .optional()
      .describe("POS terminal PAN entry mode plus PIN entry mode"),
    ReceiverTrack2Data: z
      .string()
      .min(1)
      .optional()
      .describe("Track 2 equivalent data including EMV scripting sub-fields"),
    AdditionalSenderInformation: z
      .string()
      .min(32)
      .optional()
      .describe("Sender phone number, date of birth and Check/Cash load indicator"),
  })
  .strict();

const repowerToolSchema = z
  .object({
    request: z
      .object({ RepowerRequest: repowerRequestSchema })
      .strict()
      .describe("RepowerRequest envelope as defined by the OpenAPI request body"),
    signal: z.never().optional().describe("Reserved; transport signals are not accepted over MCP"),
  })
  .strict();

const repowerReversalRequestSchema = z
  .object({
    ICA: z.string().min(4).describe("ICA of the acquiring institution"),
    TransactionReference: z
      .string()
      .min(1)
      .describe("Reference of the original rePower transfer that must be reversed"),
    ReversalReason: z.string().min(1).max(50).describe("Brief description of the reversal reason"),
  })
  .strict();

const repowerReversalToolSchema = z
  .object({
    request: z
      .object({ RepowerReversalRequest: repowerReversalRequestSchema })
      .strict()
      .describe("RepowerReversalRequest envelope as defined by the OpenAPI request body"),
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
      name: "repower_transfer",
      description:
        "Load funds onto an eligible Mastercard prepaid card via POST /repower/v2/repower, returning the " +
        "request id, transaction history and account balance.",
      method: "POST",
      path: "/repower/v2/repower",
      operationId: "repowerPost2",
      inputSchema: repowerToolSchema,
      handler: (input) =>
        run(
          repowerToolSchema,
          input,
          async (parsed): Promise<RepowerResponseBody> => client.repower(parsed.request)
        ),
    },
    {
      name: "repower_reversal",
      description:
        "Reverse a previously submitted rePower transfer within 15 minutes of the original authorization " +
        "via POST /repower/v2/repowerreversal.",
      method: "POST",
      path: "/repower/v2/repowerreversal",
      operationId: "repowerReversalPost2",
      inputSchema: repowerReversalToolSchema,
      handler: (input) =>
        run(
          repowerReversalToolSchema,
          input,
          async (parsed): Promise<RepowerReversalResponseBody> =>
            client.repowerReversal(parsed.request)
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
