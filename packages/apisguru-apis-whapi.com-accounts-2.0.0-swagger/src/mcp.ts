import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountDetails,
  type AccountFlag,
  type AccountFlagsSet,
  type AccountBalance,
  type ClientOptions,
  type PaymentsResponse,
  type PlusCardDetails,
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

/** Semantic MCP server exposing every operation of the Accounts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-whapi.com-accounts-2.0.0-swagger";
const SERVER_VERSION = "2.0.0";

const fieldSelectionShape = {
  fields: z.array(z.string().min(1)).optional().describe("Absolute field list to return"),
  include: z.array(z.string().min(1)).optional().describe("Fields to add to the default response"),
  exclude: z.array(z.string().min(1)).optional().describe("Fields to remove from the default response"),
};

const territoryShape = {
  territory: z.enum(["COM", "ES", "IT"]).optional().describe("Territory from which the request originates"),
  languageAsPerTerritory: z
    .boolean()
    .optional()
    .describe("true (default) returns field names in the territory language, false in English"),
};

const detailsSchema = z
  .object({
    ...fieldSelectionShape,
    ...territoryShape,
  })
  .strict();

const balanceSchema = z
  .object({
    ...fieldSelectionShape,
    ...territoryShape,
  })
  .strict();

const flagsSchema = z
  .object({
    flags: z
      .array(
        z
          .object({
            flagName: z.string().min(1).describe("Name of the flag to set"),
            flagValue: z.string().min(1).describe("Value to set the flag to"),
            flagReason: z.string().optional().describe("Reason the flag is being set"),
          })
          .strict()
      )
      .min(1)
      .describe("Array of key/value pairs for setting flags"),
    apiCountryCode: z.enum(["GB", "ES", "IT"]).optional().describe("Country API to use"),
    ...territoryShape,
  })
  .strict();

const paymentsSchema = z
  .object({
    page: z.number().int().positive().optional().describe("Page number to return"),
    pageSize: z.number().int().positive().optional().describe("Results per page"),
    dateFrom: z.string().optional().describe("FROM datetime, yyyy-MM-ddTHH:mm:ss"),
    dateTo: z.string().optional().describe("TO datetime, yyyy-MM-ddTHH:mm:ss"),
    sort: z.string().optional().describe("Sort order, e.g. date,desc"),
    transactionType: z.enum(["W", "D"]).optional().describe("Withdrawals (W) or deposits (D)"),
    ...fieldSelectionShape,
    ...territoryShape,
  })
  .strict();

const plusCardSchema = z
  .object({
    ...fieldSelectionShape,
  })
  .strict();

const emptySchema = z.object({}).strict();

const phoneSchema = z
  .object({
    oldPhoneNumber: z.string().min(1).describe("Phone number being replaced"),
    phoneNumber: z.string().min(1).optional().describe("Replacement phone number"),
  })
  .strict();

const pinSchema = z
  .object({
    pin: z.number().int().min(0).max(9999).describe("Four digit plus card PIN"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_account_details",
      description: "Retrieve a limited set of customer account details from GET /account.",
      method: "GET",
      path: "/account",
      operationId: "getDetails",
      inputSchema: detailsSchema,
      handler: (input) =>
        run(detailsSchema, input, async (parsed): Promise<AccountDetails> => client.getDetails(parsed)),
    },
    {
      name: "get_account_balance",
      description: "Retrieve the customer account balance from GET /account/balance.",
      method: "GET",
      path: "/account/balance",
      operationId: "getBalance",
      inputSchema: balanceSchema,
      handler: (input) =>
        run(balanceSchema, input, async (parsed): Promise<AccountBalance> => client.getBalance(parsed)),
    },
    {
      name: "set_account_flags",
      description: "Set a flag name to a value for the customer via POST /account/flags.",
      method: "POST",
      path: "/account/flags",
      operationId: "setAccountFlags",
      inputSchema: flagsSchema,
      handler: (input) =>
        run(flagsSchema, input, async (parsed): Promise<AccountFlagsSet> =>
          client.setAccountFlags({
            flags: parsed.flags as readonly AccountFlag[],
            apiCountryCode: parsed.apiCountryCode,
            territory: parsed.territory,
            languageAsPerTerritory: parsed.languageAsPerTerritory,
          })
        ),
    },
    {
      name: "get_account_payments",
      description: "Retrieve paginated account payments from GET /account/payments.",
      method: "GET",
      path: "/account/payments",
      operationId: "getPayments",
      inputSchema: paymentsSchema,
      handler: (input) =>
        run(paymentsSchema, input, async (parsed): Promise<PaymentsResponse> => client.getPayments(parsed)),
    },
    {
      name: "get_plus_card_details",
      description: "Retrieve plus card details when they exist from GET /account/plusCard.",
      method: "GET",
      path: "/account/plusCard",
      operationId: "getPlusCardDetails",
      inputSchema: plusCardSchema,
      handler: (input) =>
        run(plusCardSchema, input, async (parsed): Promise<PlusCardDetails> => client.getPlusCardDetails(parsed)),
    },
    {
      name: "set_plus_card_lost_stolen",
      description: "Report the customer plus card as lost or stolen via POST /account/plusCard/lostStolen.",
      method: "POST",
      path: "/account/plusCard/lostStolen",
      operationId: "setLostStolen",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<void> => client.setLostStolen()),
    },
    {
      name: "set_plus_card_phone_number",
      description: "Replace the plus card phone number via POST /account/plusCard/phone/{oldPhoneNumber}.",
      method: "POST",
      path: "/account/plusCard/phone/{oldPhoneNumber}",
      operationId: "setPhoneNumber",
      inputSchema: phoneSchema,
      handler: (input) =>
        run(phoneSchema, input, async (parsed): Promise<void> =>
          client.setPhoneNumber(parsed.oldPhoneNumber, { phoneNumber: parsed.phoneNumber })
        ),
    },
    {
      name: "set_plus_card_pin",
      description: "Create the plus card PIN via POST /account/plusCard/pin.",
      method: "POST",
      path: "/account/plusCard/pin",
      operationId: "setPin",
      inputSchema: pinSchema,
      handler: (input) => run(pinSchema, input, async (parsed): Promise<void> => client.setPin({ pin: parsed.pin })),
    },
    {
      name: "update_plus_card_pin",
      description: "Update the plus card PIN via PUT /account/plusCard/pin.",
      method: "PUT",
      path: "/account/plusCard/pin",
      operationId: "updatePin",
      inputSchema: pinSchema,
      handler: (input) => run(pinSchema, input, async (parsed): Promise<void> => client.updatePin({ pin: parsed.pin })),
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
