import { z } from "zod";
import {
  ApiError,
  BillingClient,
  type ClientOptions,
  type Invoice,
  type InvoicesListResult,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Azure Billing management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-billing-2017-02-27-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_BASE = "/providers/Microsoft.Billing/operations";
const INVOICES_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices";
const LATEST_INVOICE_BASE = `${INVOICES_BASE}/latest`;
const INVOICE_BASE = `${INVOICES_BASE}/{invoiceName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Microsoft Azure subscription ID");

const invoiceNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of an invoice resource, e.g. 2017-02-05-123456789");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-02-27-preview)");

const operationsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const invoicesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("Expands the downloadUrl property within a list of invoices, e.g. downloadUrl"),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("Filters invoices by invoicePeriodEndDate using eq, lt, gt, le, ge and and"),
    skiptoken: z
      .string()
      .min(1)
      .optional()
      .describe("Starting point taken from the nextLink of a previous partial result"),
    top: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Limits the number of results to the most recent N invoices"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const latestInvoiceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const invoiceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    invoiceName: invoiceNameSchema,
    apiVersion: apiVersionSchema,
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
export function createMcpTools(client: BillingClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available billing REST API operations.",
      method: "GET",
      path: OPERATIONS_BASE,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "invoices_list",
      description:
        "Lists the available invoices for a subscription in reverse chronological order beginning with the most recent invoice.",
      method: "GET",
      path: INVOICES_BASE,
      operationId: "Invoices_List",
      inputSchema: invoicesListSchema,
      handler: (input) =>
        run(invoicesListSchema, input, async (parsed): Promise<InvoicesListResult> =>
          client.listInvoices(
            { expand: parsed.expand, filter: parsed.filter, skiptoken: parsed.skiptoken, top: parsed.top },
            { apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "invoices_get_latest",
      description: "Gets the most recent invoice; the downloadUrl property is expanded automatically.",
      method: "GET",
      path: LATEST_INVOICE_BASE,
      operationId: "Invoices_GetLatest",
      inputSchema: latestInvoiceSchema,
      handler: (input) =>
        run(latestInvoiceSchema, input, async (parsed): Promise<Invoice> =>
          client.getLatestInvoice({ apiVersion: parsed.apiVersion, subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "invoices_get",
      description: "Gets a named invoice resource; the downloadUrl property is expanded automatically.",
      method: "GET",
      path: INVOICE_BASE,
      operationId: "Invoices_Get",
      inputSchema: invoiceSchema,
      handler: (input) =>
        run(invoiceSchema, input, async (parsed): Promise<Invoice> =>
          client.getInvoice(parsed.invoiceName, {
            apiVersion: parsed.apiVersion,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BillingClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BillingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BillingClient());

export type { ClientOptions };
