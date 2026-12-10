import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BillingPeriod,
  type BillingPeriodsListResult,
  type ClientOptions,
  type EnrollmentAccount,
  type EnrollmentAccountListResult,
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

/** Semantic MCP server exposing every operation of the Azure Billing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-billing-2018-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ENROLLMENT_ACCOUNTS_PATH = "/providers/Microsoft.Billing/enrollmentAccounts";
const ENROLLMENT_ACCOUNT_PATH = "/providers/Microsoft.Billing/enrollmentAccounts/{name}";
const OPERATIONS_PATH = "/providers/Microsoft.Billing/operations";
const BILLING_PERIODS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods";
const BILLING_PERIOD_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}";
const INVOICES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices";
const LATEST_INVOICE_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/latest";
const INVOICE_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/{invoiceName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-03-01-preview");

const subscriptionIdSchema = z.string().min(1).describe("Azure Subscription ID");

const pagingSchema = {
  skiptoken: z
    .string()
    .optional()
    .describe("Starting point to use for subsequent calls when a previous response contained a nextLink"),
  top: z.number().int().min(1).max(100).optional().describe("Limit the results to the most recent N entries"),
};

const enrollmentAccountsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const enrollmentAccountsGetSchema = z
  .object({
    name: z.string().min(1).describe("Enrollment Account name"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const billingPeriodsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: z
      .string()
      .optional()
      .describe("Filter billing periods by billingPeriodEndDate supporting eq, lt, gt, le, ge and and"),
    ...pagingSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const billingPeriodsGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    billingPeriodName: z.string().min(1).describe("The name of a BillingPeriod resource"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const invoicesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    expand: z.string().optional().describe("Expand the downloadUrl property within a list of invoices"),
    filter: z
      .string()
      .optional()
      .describe("Filter invoices by invoicePeriodEndDate supporting eq, lt, gt, le, ge and and"),
    ...pagingSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const invoicesGetLatestSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const invoicesGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    invoiceName: z.string().min(1).describe("The name of an invoice resource"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "enrollment_accounts_list",
      description: `Lists the enrollment accounts the caller has access to from GET ${ENROLLMENT_ACCOUNTS_PATH}.`,
      method: "GET",
      path: ENROLLMENT_ACCOUNTS_PATH,
      operationId: "EnrollmentAccounts_List",
      inputSchema: enrollmentAccountsListSchema,
      handler: (input) =>
        run(
          enrollmentAccountsListSchema,
          input,
          async (parsed): Promise<EnrollmentAccountListResult> =>
            client.enrollmentAccountsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "enrollment_accounts_get",
      description: `Gets an enrollment account by name from GET ${ENROLLMENT_ACCOUNT_PATH}.`,
      method: "GET",
      path: ENROLLMENT_ACCOUNT_PATH,
      operationId: "EnrollmentAccounts_Get",
      inputSchema: enrollmentAccountsGetSchema,
      handler: (input) =>
        run(
          enrollmentAccountsGetSchema,
          input,
          async (parsed): Promise<EnrollmentAccount> =>
            client.enrollmentAccountsGet({ name: parsed.name, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operations_list",
      description: `Lists all of the available billing REST API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "billing_periods_list",
      description:
        "Lists the available billing periods for a subscription in reverse chronological order from GET " +
        `${BILLING_PERIODS_PATH}.`,
      method: "GET",
      path: BILLING_PERIODS_PATH,
      operationId: "BillingPeriods_List",
      inputSchema: billingPeriodsListSchema,
      handler: (input) =>
        run(
          billingPeriodsListSchema,
          input,
          async (parsed): Promise<BillingPeriodsListResult> =>
            client.billingPeriodsList({
              subscriptionId: parsed.subscriptionId,
              filter: parsed.filter,
              skiptoken: parsed.skiptoken,
              top: parsed.top,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "billing_periods_get",
      description: `Gets a named billing period from GET ${BILLING_PERIOD_PATH}.`,
      method: "GET",
      path: BILLING_PERIOD_PATH,
      operationId: "BillingPeriods_Get",
      inputSchema: billingPeriodsGetSchema,
      handler: (input) =>
        run(
          billingPeriodsGetSchema,
          input,
          async (parsed): Promise<BillingPeriod> =>
            client.billingPeriodsGet({
              subscriptionId: parsed.subscriptionId,
              billingPeriodName: parsed.billingPeriodName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "invoices_list",
      description:
        `Lists the available invoices for a subscription in reverse chronological order from GET ${INVOICES_PATH}.`,
      method: "GET",
      path: INVOICES_PATH,
      operationId: "Invoices_List",
      inputSchema: invoicesListSchema,
      handler: (input) =>
        run(
          invoicesListSchema,
          input,
          async (parsed): Promise<InvoicesListResult> =>
            client.invoicesList({
              subscriptionId: parsed.subscriptionId,
              expand: parsed.expand,
              filter: parsed.filter,
              skiptoken: parsed.skiptoken,
              top: parsed.top,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "invoices_get_latest",
      description:
        `Gets the most recent invoice, expanding the downloadUrl property automatically, from GET ${LATEST_INVOICE_PATH}.`,
      method: "GET",
      path: LATEST_INVOICE_PATH,
      operationId: "Invoices_GetLatest",
      inputSchema: invoicesGetLatestSchema,
      handler: (input) =>
        run(
          invoicesGetLatestSchema,
          input,
          async (parsed): Promise<Invoice> =>
            client.invoicesGetLatest({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "invoices_get",
      description: `Gets a named invoice resource from GET ${INVOICE_PATH}.`,
      method: "GET",
      path: INVOICE_PATH,
      operationId: "Invoices_Get",
      inputSchema: invoicesGetSchema,
      handler: (input) =>
        run(
          invoicesGetSchema,
          input,
          async (parsed): Promise<Invoice> =>
            client.invoicesGet({
              subscriptionId: parsed.subscriptionId,
              invoiceName: parsed.invoiceName,
              apiVersion: parsed.apiVersion,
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
