import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Categories,
  type CategorisedAccount,
  type CategorisedAccounts,
  type DataIntegrityDataType,
  type Details,
  type EnhancedCashFlowTransactions,
  type EnhancedInvoicesReport,
  type EnhancedReport,
  type ExcelStatus,
  type FinancialMetrics,
  type Report,
  type Status,
  type Summaries,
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

/** Semantic MCP server exposing every operation of the Codat Assess API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-codat.io-assess-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const companyId = z.string().min(1).describe("Unique identifier for your SMB in Codat (UUID)");
const connectionId = z.string().min(1).describe("Unique identifier for a company's data connection (UUID)");
const accountId = z.string().min(1).describe("Nominal account id");
const dataType = z
  .enum(["banking-accounts", "banking-transactions", "bankAccounts", "accountTransactions"])
  .describe("A key for a Codat data type");
const page = z.number().int().min(0).describe("Page number");
const pageSize = z.number().int().min(1).max(5000).optional().describe("Number of records per page");
const query = z.string().optional().describe("Codat query string");
const orderBy = z.string().optional().describe("Field to order results by");
const reportDate = z.string().min(1).describe("Date in which the report is created up to (e.g. 29-09-2020)");
const numberOfPeriods = z.number().int().min(1).describe("Number of periods to return");
const periodLength = z.number().int().min(1).describe("Number of months per period");
const periodUnit = z.enum(["Day", "Week", "Month", "Year"]).describe("The period unit of time returned");
const includeDisplayNames = z
  .boolean()
  .optional()
  .describe("Shows dimension and item display names in measures to make report data human-readable");
const reportType = z.enum(["audit", "enhancedFinancials"]).describe("The type of report to generate or download");

const pagingShape = { page, pageSize, query };
const orderedPagingShape = { page, pageSize, query, orderBy };
const dateRangeShape = { reportDate, numberOfPeriods };
const displayRangeShape = { reportDate, periodLength, numberOfPeriods, includeDisplayNames };
const periodShape = { reportDate, periodLength, numberOfPeriods, periodUnit, includeDisplayNames };

const accountCategorySchema = z
  .object({
    detailType: z.string().optional(),
    subtype: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const confirmCategoriesSchema = z
  .object({
    categories: z
      .array(
        z
          .object({
            accountRef: z.object({ id: z.string().min(1) }).strict().optional(),
            confirmed: accountCategorySchema.optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const confirmCategorySchema = z
  .object({
    confirmed: accountCategorySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text =
    typeof data === "string"
      ? data
      : data instanceof Uint8Array
        ? `binary:${data.byteLength}`
        : JSON.stringify(data);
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

const companyOnly = z.object({ companyId }).strict();
const companyPaged = z.object({ companyId, ...pagingShape }).strict();
const companyOrdered = z.object({ companyId, ...orderedPagingShape }).strict();
const companyDateRange = z.object({ companyId, ...dateRangeShape }).strict();
const companyExcel = z.object({ companyId, reportType }).strict();
const connectionOnly = z.object({ companyId, connectionId }).strict();
const connectionDisplay = z.object({ companyId, connectionId, ...displayRangeShape }).strict();
const connectionPeriod = z.object({ companyId, connectionId, ...periodShape }).strict();
const connectionPaged = z.object({ companyId, connectionId, ...orderedPagingShape }).strict();
const integrityType = z.object({ companyId, dataType }).strict();
const integrityDetails = z.object({ companyId, dataType, ...orderedPagingShape }).strict();
const integritySummaries = z.object({ companyId, dataType, query }).strict();
const accountCategory = z.object({ companyId, connectionId, accountId }).strict();
const accountCategoryPatch = z
  .object({ companyId, connectionId, accountId, confirmed: accountCategorySchema })
  .strict();
const categoriesPatch = z
  .object({ companyId, connectionId, categories: confirmCategoriesSchema.shape.categories })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_accounts_for_enhanced_balance_sheet",
      description:
        "List categorized accounts on a company's Balance Sheet with a balance per financial statement date (GET /companies/{companyId}/reports/enhancedBalanceSheet/accounts).",
      method: "GET",
      path: "/companies/{companyId}/reports/enhancedBalanceSheet/accounts",
      operationId: "get-accounts-for-enhanced-balance-sheet",
      inputSchema: companyDateRange,
      handler: (input) =>
        run(companyDateRange, input, (p): Promise<EnhancedReport> =>
          client.getAccountsForEnhancedBalanceSheet(p.companyId, {
            reportDate: p.reportDate,
            numberOfPeriods: p.numberOfPeriods,
          })
        ),
    },
    {
      name: "get_enhanced_cash_flow_transactions",
      description:
        "Fully categorized list of banking transactions for a company (GET /companies/{companyId}/reports/enhancedCashFlow/transactions).",
      method: "GET",
      path: "/companies/{companyId}/reports/enhancedCashFlow/transactions",
      operationId: "get-enhanced-cash-flow-transactions",
      inputSchema: companyPaged,
      handler: (input) =>
        run(companyPaged, input, (p): Promise<EnhancedCashFlowTransactions> =>
          client.getEnhancedCashFlowTransactions(p.companyId, {
            page: p.page,
            pageSize: p.pageSize,
            query: p.query,
          })
        ),
    },
    {
      name: "get_enhanced_invoices_report",
      description:
        "List invoices linked to the corresponding banking transaction (GET /companies/{companyId}/reports/enhancedInvoices).",
      method: "GET",
      path: "/companies/{companyId}/reports/enhancedInvoices",
      operationId: "get-enhanced-invoices-report",
      inputSchema: companyPaged,
      handler: (input) =>
        run(companyPaged, input, (p): Promise<EnhancedInvoicesReport> =>
          client.getEnhancedInvoicesReport(p.companyId, {
            page: p.page,
            pageSize: p.pageSize,
            query: p.query,
          })
        ),
    },
    {
      name: "get_accounts_for_enhanced_profit_and_loss",
      description:
        "List categorized accounts on a company's Profit and Loss with a balance per financial statement date (GET /companies/{companyId}/reports/enhancedProfitAndLoss/accounts).",
      method: "GET",
      path: "/companies/{companyId}/reports/enhancedProfitAndLoss/accounts",
      operationId: "get-accounts-for-enhanced-profit-and-loss",
      inputSchema: companyDateRange,
      handler: (input) =>
        run(companyDateRange, input, (p): Promise<EnhancedReport> =>
          client.getAccountsForEnhancedProfitAndLoss(p.companyId, {
            reportDate: p.reportDate,
            numberOfPeriods: p.numberOfPeriods,
          })
        ),
    },
    {
      name: "list_available_account_categories",
      description:
        "List available account categories the categorisation engine can provide (GET /data/assess/accounts/categories).",
      method: "GET",
      path: "/data/assess/accounts/categories",
      operationId: "list-available-account-categories",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, (): Promise<Categories> => client.listAvailableAccountCategories()),
    },
    {
      name: "get_data_integrity_details",
      description:
        "Record-by-record match results for a company and data type (GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/details).",
      method: "GET",
      path: "/data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/details",
      operationId: "get-data-integrity-details",
      inputSchema: integrityDetails,
      handler: (input) =>
        run(integrityDetails, input, (p): Promise<Details> =>
          client.getDataIntegrityDetails(p.companyId, p.dataType as DataIntegrityDataType, {
            page: p.page,
            pageSize: p.pageSize,
            query: p.query,
            orderBy: p.orderBy,
          })
        ),
    },
    {
      name: "get_data_integrity_status",
      description:
        "Match status for a company and data type (GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/status).",
      method: "GET",
      path: "/data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/status",
      operationId: "get-data-integrity-status",
      inputSchema: integrityType,
      handler: (input) =>
        run(integrityType, input, (p): Promise<Status> =>
          client.getDataIntegrityStatus(p.companyId, p.dataType as DataIntegrityDataType)
        ),
    },
    {
      name: "get_data_integrity_summaries",
      description:
        "Match summary for a company and data type (GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/summaries).",
      method: "GET",
      path: "/data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/summaries",
      operationId: "get-data-integrity-summaries",
      inputSchema: integritySummaries,
      handler: (input) =>
        run(integritySummaries, input, (p): Promise<Summaries> =>
          client.getDataIntegritySummaries(p.companyId, p.dataType as DataIntegrityDataType, {
            query: p.query,
          })
        ),
    },
    {
      name: "get_excel_report_generation_status",
      description:
        "Status of the latest Excel report requested (GET /data/companies/{companyId}/assess/excel).",
      method: "GET",
      path: "/data/companies/{companyId}/assess/excel",
      operationId: "get-excel-report-generation-status",
      inputSchema: companyExcel,
      handler: (input) =>
        run(companyExcel, input, (p): Promise<ExcelStatus> =>
          client.getExcelReportGenerationStatus(p.companyId, { reportType: p.reportType })
        ),
    },
    {
      name: "generate_excel_report",
      description: "Generate an Excel report which can subsequently be downloaded (POST /data/companies/{companyId}/assess/excel).",
      method: "POST",
      path: "/data/companies/{companyId}/assess/excel",
      operationId: "generate-excel-report",
      inputSchema: companyExcel,
      handler: (input) =>
        run(companyExcel, input, (p): Promise<ExcelStatus> =>
          client.generateExcelReport(p.companyId, { reportType: p.reportType })
        ),
    },
    {
      name: "get_excel_report",
      description: "Download the previously generated Excel report (GET /data/companies/{companyId}/assess/excel/download).",
      method: "GET",
      path: "/data/companies/{companyId}/assess/excel/download",
      operationId: "get-excel-report",
      inputSchema: companyExcel,
      handler: (input) =>
        run(companyExcel, input, (p): Promise<Uint8Array> =>
          client.getExcelReport(p.companyId, { reportType: p.reportType })
        ),
    },
    {
      name: "download_excel_report",
      description: "Download the previously generated Excel report (POST /data/companies/{companyId}/assess/excel/download).",
      method: "POST",
      path: "/data/companies/{companyId}/assess/excel/download",
      operationId: "download-excel-report",
      inputSchema: companyExcel,
      handler: (input) =>
        run(companyExcel, input, (p): Promise<Uint8Array> =>
          client.downloadExcelReport(p.companyId, { reportType: p.reportType })
        ),
    },
    {
      name: "get_accounting_marketing_metrics",
      description:
        "Marketing metrics from an accounting source for a company (GET .../assess/accountingMetrics/marketing).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/accountingMetrics/marketing",
      operationId: "get-accounting-marketing-metrics",
      inputSchema: connectionPeriod.extend({ showInputValues: z.boolean().optional() }).strict(),
      handler: (input) =>
        run(connectionPeriod.extend({ showInputValues: z.boolean().optional() }).strict(), input, (p): Promise<Report[]> =>
          client.getAccountingMarketingMetrics(p.companyId, p.connectionId, {
            reportDate: p.reportDate,
            periodLength: p.periodLength,
            numberOfPeriods: p.numberOfPeriods,
            periodUnit: p.periodUnit,
            includeDisplayNames: p.includeDisplayNames,
            showInputValues: p.showInputValues,
          })
        ),
    },
    {
      name: "list_accounts_categories",
      description:
        "Suggested and confirmed chart of account categories for a company connection (GET .../assess/accounts/categories).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories",
      operationId: "list-accounts-categories",
      inputSchema: connectionPaged,
      handler: (input) =>
        run(connectionPaged, input, (p): Promise<CategorisedAccounts> =>
          client.listAccountsCategories(p.companyId, p.connectionId, {
            page: p.page,
            pageSize: p.pageSize,
            query: p.query,
            orderBy: p.orderBy,
          })
        ),
    },
    {
      name: "update_accounts_categories",
      description:
        "Confirm categories for all or a batch of accounts of a connection (PATCH .../assess/accounts/categories).",
      method: "PATCH",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories",
      operationId: "update-accounts-categories",
      inputSchema: categoriesPatch,
      handler: (input) =>
        run(categoriesPatch, input, (p): Promise<CategorisedAccount[]> =>
          client.updateAccountsCategories(p.companyId, p.connectionId, {
            categories: p.categories,
          })
        ),
    },
    {
      name: "get_account_category",
      description:
        "Suggested and/or confirmed category for a specific nominal account (GET .../assess/accounts/{accountId}/categories).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories",
      operationId: "get-account-category",
      inputSchema: accountCategory,
      handler: (input) =>
        run(accountCategory, input, (p): Promise<CategorisedAccount> =>
          client.getAccountCategory(p.companyId, p.connectionId, p.accountId)
        ),
    },
    {
      name: "update_account_category",
      description:
        "Update the category of a specific nominal account (PATCH .../assess/accounts/{accountId}/categories).",
      method: "PATCH",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories",
      operationId: "update-account-category",
      inputSchema: accountCategoryPatch,
      handler: (input) =>
        run(accountCategoryPatch, input, (p): Promise<CategorisedAccount> =>
          client.updateAccountCategory(p.companyId, p.connectionId, p.accountId, {
            confirmed: p.confirmed,
          })
        ),
    },
    {
      name: "get_commerce_customer_retention_metrics",
      description:
        "Customer retention metrics for a company connection over one or more periods (GET .../commerceMetrics/customerRetention).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/customerRetention",
      operationId: "get-commerce-customer-retention-metrics",
      inputSchema: connectionPeriod,
      handler: (input) =>
        run(connectionPeriod, input, (p): Promise<Report[]> =>
          client.getCommerceCustomerRetentionMetrics(p.companyId, p.connectionId, {
            reportDate: p.reportDate,
            periodLength: p.periodLength,
            numberOfPeriods: p.numberOfPeriods,
            periodUnit: p.periodUnit,
            includeDisplayNames: p.includeDisplayNames,
          })
        ),
    },
    {
      name: "get_commerce_lifetime_value_metrics",
      description:
        "Lifetime value metric for a company connection over one or more periods (GET .../commerceMetrics/lifetimeValue).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/lifetimeValue",
      operationId: "get-commerce-lifetime-value-metrics",
      inputSchema: connectionPeriod,
      handler: (input) =>
        run(connectionPeriod, input, (p): Promise<Report[]> =>
          client.getCommerceLifetimeValueMetrics(p.companyId, p.connectionId, {
            reportDate: p.reportDate,
            periodLength: p.periodLength,
            numberOfPeriods: p.numberOfPeriods,
            periodUnit: p.periodUnit,
            includeDisplayNames: p.includeDisplayNames,
          })
        ),
    },
    {
      name: "get_commerce_orders_metrics",
      description:
        "Order information for a company connection over one or more periods (GET .../commerceMetrics/orders).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/orders",
      operationId: "get-commerce-orders-metrics",
      inputSchema: connectionPeriod,
      handler: (input) =>
        run(connectionPeriod, input, (p): Promise<Report[]> =>
          client.getCommerceOrdersMetrics(p.companyId, p.connectionId, {
            reportDate: p.reportDate,
            periodLength: p.periodLength,
            numberOfPeriods: p.numberOfPeriods,
            periodUnit: p.periodUnit,
            includeDisplayNames: p.includeDisplayNames,
          })
        ),
    },
    {
      name: "get_commerce_refunds_metrics",
      description:
        "Refunds information for a company connection over one or more periods (GET .../commerceMetrics/refunds).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/refunds",
      operationId: "get-commerce-refunds-metrics",
      inputSchema: connectionPeriod,
      handler: (input) =>
        run(connectionPeriod, input, (p): Promise<Report[]> =>
          client.getCommerceRefundsMetrics(p.companyId, p.connectionId, {
            reportDate: p.reportDate,
            periodLength: p.periodLength,
            numberOfPeriods: p.numberOfPeriods,
            periodUnit: p.periodUnit,
            includeDisplayNames: p.includeDisplayNames,
          })
        ),
    },
    {
      name: "get_commerce_revenue_metrics",
      description:
        "Revenue and revenue growth for a company connection over one or more periods (GET .../commerceMetrics/revenue).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/revenue",
      operationId: "get-commerce-revenue-metrics",
      inputSchema: connectionPeriod,
      handler: (input) =>
        run(connectionPeriod, input, (p): Promise<Report[]> =>
          client.getCommerceRevenueMetrics(p.companyId, p.connectionId, {
            reportDate: p.reportDate,
            periodLength: p.periodLength,
            numberOfPeriods: p.numberOfPeriods,
            periodUnit: p.periodUnit,
            includeDisplayNames: p.includeDisplayNames,
          })
        ),
    },
    {
      name: "get_enhanced_balance_sheet",
      description:
        "Fully categorized balance sheet statement for a company over one or more periods (GET .../assess/enhancedBalanceSheet).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/enhancedBalanceSheet",
      operationId: "get-enhanced-balance-sheet",
      inputSchema: connectionDisplay,
      handler: (input) =>
        run(connectionDisplay, input, (p): Promise<Report> =>
          client.getEnhancedBalanceSheet(p.companyId, p.connectionId, {
            reportDate: p.reportDate,
            periodLength: p.periodLength,
            numberOfPeriods: p.numberOfPeriods,
            includeDisplayNames: p.includeDisplayNames,
          })
        ),
    },
    {
      name: "get_enhanced_profit_and_loss",
      description:
        "Fully categorized profit and loss statement for a company over one or more periods (GET .../assess/enhancedProfitAndLoss).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/enhancedProfitAndLoss",
      operationId: "get-enhanced-profit-and-loss",
      inputSchema: connectionDisplay,
      handler: (input) =>
        run(connectionDisplay, input, (p): Promise<Report> =>
          client.getEnhancedProfitAndLoss(p.companyId, p.connectionId, {
            reportDate: p.reportDate,
            periodLength: p.periodLength,
            numberOfPeriods: p.numberOfPeriods,
            includeDisplayNames: p.includeDisplayNames,
          })
        ),
    },
    {
      name: "get_enhanced_financial_metrics",
      description:
        "All available financial metrics for a company over one or more periods (GET .../assess/financialMetrics).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/financialMetrics",
      operationId: "get-enhanced-financial-metrics",
      inputSchema: z
        .object({
          companyId,
          connectionId,
          reportDate,
          periodLength,
          numberOfPeriods,
          showMetricInputs: z.boolean().optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              companyId,
              connectionId,
              reportDate,
              periodLength,
              numberOfPeriods,
              showMetricInputs: z.boolean().optional(),
            })
            .strict(),
          input,
          (p): Promise<FinancialMetrics> =>
            client.getEnhancedFinancialMetrics(p.companyId, p.connectionId, {
              reportDate: p.reportDate,
              periodLength: p.periodLength,
              numberOfPeriods: p.numberOfPeriods,
              showMetricInputs: p.showMetricInputs,
            })
        ),
    },
    {
      name: "get_recurring_revenue_metrics",
      description: "Key metrics for subscription revenue (GET .../assess/subscriptions/mrr).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/subscriptions/mrr",
      operationId: "get-recurring-revenue-metrics",
      inputSchema: connectionOnly,
      handler: (input) =>
        run(connectionOnly, input, (p): Promise<Report> =>
          client.getRecurringRevenueMetrics(p.companyId, p.connectionId)
        ),
    },
    {
      name: "request_recurring_revenue_metrics",
      description:
        "Request production of key subscription revenue metrics (GET .../assess/subscriptions/process).",
      method: "GET",
      path: "/data/companies/{companyId}/connections/{connectionId}/assess/subscriptions/process",
      operationId: "request-recurring-revenue-metrics",
      inputSchema: connectionOnly,
      handler: (input) =>
        run(connectionOnly, input, (p): Promise<Report> =>
          client.requestRecurringRevenueMetrics(p.companyId, p.connectionId)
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

export type { CategorisedAccount };
