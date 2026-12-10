import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type OrderInformation } from "./client";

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

/** Semantic MCP server exposing every operation of the SpectroCoin Merchant API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-spectrocoin.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const createOrderSchema = z
  .object({
    apiId: z
      .number()
      .int()
      .min(0)
      .describe("API ID of the specific API configured on your merchant account"),
    merchantId: z.number().int().min(0).describe("Merchant ID assigned to your account"),
    payCurrency: z.string().min(1).describe("Currency of the amount paid by the customer"),
    receiveCurrency: z.string().min(1).describe("Currency funded to your merchant account"),
    sign: z.string().min(1).describe("Signature required for signing the create order request"),
    callbackUrl: z.string().optional().describe("Merchant endpoint called about order status"),
    culture: z
      .enum(["en", "lt", "ru", "de"])
      .optional()
      .describe("Culture of the payment window presented to the customer"),
    description: z.string().optional().describe("Order description shown at the payment window"),
    failureUrl: z.string().optional().describe("Redirect url after an unsuccessful payment"),
    orderId: z.string().optional().describe("Custom order id, unique per API"),
    payAmount: z.number().optional().describe("Amount in pay currency to be paid"),
    payerEmail: z.string().optional().describe("Specified payer email"),
    payerName: z.string().optional().describe("Specified payer name"),
    payerSurname: z.string().optional().describe("Specified payer surname"),
    receiveAmount: z.number().optional().describe("Amount in receive currency to be funded"),
    successUrl: z.string().optional().describe("Redirect url after a successful payment"),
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
      name: "create_order",
      description:
        "Create a merchant order for a customer payment and receive the deposit address, amounts and payment window url from POST /api/createOrder.",
      method: "POST",
      path: "/api/createOrder",
      operationId: "createOrder",
      inputSchema: createOrderSchema,
      handler: (input) =>
        run(
          createOrderSchema,
          input,
          async (parsed): Promise<OrderInformation> =>
            client.createOrder({
              apiId: parsed.apiId,
              merchantId: parsed.merchantId,
              payCurrency: parsed.payCurrency,
              receiveCurrency: parsed.receiveCurrency,
              sign: parsed.sign,
              callbackUrl: parsed.callbackUrl,
              culture: parsed.culture,
              description: parsed.description,
              failureUrl: parsed.failureUrl,
              orderId: parsed.orderId,
              payAmount: parsed.payAmount,
              payerEmail: parsed.payerEmail,
              payerName: parsed.payerName,
              payerSurname: parsed.payerSurname,
              receiveAmount: parsed.receiveAmount,
              successUrl: parsed.successUrl,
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

export type { ClientOptions };
