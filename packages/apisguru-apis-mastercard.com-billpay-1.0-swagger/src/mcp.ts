import { z } from "zod";
import {
  ApiError,
  BillPayClient,
  type BillPayError,
  type BillPayRequest,
  type BillPayResponse,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Bill Payment Validator API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-billpay-1.0-swagger";
const SERVER_VERSION = "1.0";

const accountValidationSchema = z
  .object({
    AccountNumber: z
      .string()
      .min(8)
      .max(22)
      .optional()
      .describe("Consumer account number populated in the message (8-22 characters)."),
    BillerId: z
      .string()
      .min(1)
      .max(10)
      .optional()
      .describe("Biller ID populated in the message (maximum 10 characters)."),
    CustomerIdentifier1: z
      .string()
      .optional()
      .describe("Consumer identifier populated in the message."),
    CustomerIdentifier2: z
      .string()
      .optional()
      .describe("Consumer identifier populated in the message."),
    CustomerIdentifier3: z
      .string()
      .optional()
      .describe("Consumer identifier populated in the message."),
    CustomerIdentifier4: z
      .string()
      .optional()
      .describe("Consumer identifier populated in the message."),
    ResponseString: z
      .string()
      .max(120)
      .optional()
      .describe(
        "Processing status text indicating whether all RPPS edits passed for the biller ID (0-120 characters)."
      ),
    RppsId: z
      .string()
      .min(1)
      .max(8)
      .optional()
      .describe("Originator RPPS ID populated in the message (maximum 8 characters)."),
    TransactionAmount: z
      .string()
      .regex(/^\d+(?:\.\d{1,2})?$/)
      .optional()
      .describe("Amount populated in the message, e.g. 250.00."),
  })
  .strict();

const routingSchema = z
  .object({
    BillPayAccountValidation: accountValidationSchema
      .optional()
      .describe("Account validation details of the potential RPPS transaction."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function describeErrors(errors: readonly BillPayError[] | undefined): string {
  if (!errors || errors.length === 0) {
    return "";
  }
  return errors
    .map((entry) => `${entry.ReasonCode ?? "Error"}: ${entry.Source ?? "System"}`)
    .join("; ");
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  if (error instanceof ApiError) {
    const body = error.body as { Errors?: { Error?: BillPayError[] } } | undefined;
    const details = describeErrors(body?.Errors?.Error);
    const text = details.length > 0 ? `${error.status}: ${message} (${details})` : `${error.status}: ${message}`;
    return { content: [{ type: "text", text }], isError: true };
  }
  return { content: [{ type: "text", text: message }], isError: true };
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
export function createMcpTools(client: BillPayClient): readonly McpTool[] {
  return [
    {
      name: "validate_routing",
      description:
        "Bill Payment Validator: returns the processing status for a potential RPPS transaction by validating the Biller ID's account masks, account check digits and registered RPPS processing parameters (POST /isRoutingValid).",
      method: "POST",
      path: "/isRoutingValid",
      operationId: "validateRouting",
      inputSchema: routingSchema,
      handler: (input) =>
        run(routingSchema, input, async (parsed): Promise<BillPayResponse> =>
          client.validateRouting(parsed as BillPayRequest)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BillPayClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BillPayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BillPayClient());

export type { ClientOptions };
