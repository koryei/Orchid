import { z } from "zod";
import { BillingClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("Azure Subscription ID.");

export const OperationsListInput = z.object({}).strict();

export const BillingPeriodsListInput = z
  .object({
    subscriptionId,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "May be used to filter billing periods by billingPeriodEndDate. The filter supports 'eq', 'lt', 'gt', 'le', 'ge', and 'and'. It does not currently support 'ne', 'or', or 'not'."
      ),
    skipToken: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Skiptoken is only used if a previous operation returned a partial result. If a previous response contains a nextLink element, the value of the nextLink element will include a skiptoken parameter that specifies a starting point to use for subsequent calls."
      ),
    top: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("May be used to limit the number of results to the most recent N billing periods."),
  })
  .strict();

export const BillingPeriodsGetInput = z
  .object({
    subscriptionId,
    billingPeriodName: z.string().min(1).describe("The name of a BillingPeriod resource."),
  })
  .strict();

export const InvoicesListInput = z
  .object({
    subscriptionId,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe(
        "May be used to expand the downloadUrl property within a list of invoices. This enables download links to be generated for multiple invoices at once. By default, downloadURLs are not included when listing invoices."
      ),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "May be used to filter invoices by invoicePeriodEndDate. The filter supports 'eq', 'lt', 'gt', 'le', 'ge', and 'and'. It does not currently support 'ne', 'or', or 'not'."
      ),
    skipToken: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Skiptoken is only used if a previous operation returned a partial result. If a previous response contains a nextLink element, the value of the nextLink element will include a skiptoken parameter that specifies a starting point to use for subsequent calls."
      ),
    top: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("May be used to limit the number of results to the most recent N invoices."),
  })
  .strict();

export const InvoicesGetLatestInput = z.object({ subscriptionId }).strict();

export const InvoicesGetInput = z
  .object({
    subscriptionId,
    invoiceName: z.string().min(1).describe("The name of an invoice resource."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new BillingClient(options);
  return [
    {
      name: "billing_operations_list",
      description: "Lists all of the available billing REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Billing/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "billing_billing_periods_list",
      description: "Lists the available billing periods for a subscription in reverse chronological order.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods",
      operationId: "BillingPeriods_List",
      inputSchema: BillingPeriodsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = BillingPeriodsListInput.parse(input);
        return client.listBillingPeriods(parsed);
      },
    },
    {
      name: "billing_billing_periods_get",
      description: "Gets a named billing period.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}",
      operationId: "BillingPeriods_Get",
      inputSchema: BillingPeriodsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = BillingPeriodsGetInput.parse(input);
        return client.getBillingPeriod(parsed);
      },
    },
    {
      name: "billing_invoices_list",
      description: "Lists the available invoices for a subscription in reverse chronological order.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices",
      operationId: "Invoices_List",
      inputSchema: InvoicesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = InvoicesListInput.parse(input);
        return client.listInvoices(parsed);
      },
    },
    {
      name: "billing_invoices_get_latest",
      description:
        "Gets the most recent invoice. When getting a single invoice, the downloadUrl property is expanded automatically.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/latest",
      operationId: "Invoices_GetLatest",
      inputSchema: InvoicesGetLatestInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = InvoicesGetLatestInput.parse(input);
        return client.getLatestInvoice(parsed);
      },
    },
    {
      name: "billing_invoices_get",
      description:
        "Gets a named invoice resource. When getting a single invoice, the downloadUrl property is expanded automatically.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/invoices/{invoiceName}",
      operationId: "Invoices_Get",
      inputSchema: InvoicesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = InvoicesGetInput.parse(input);
        return client.getInvoice(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
