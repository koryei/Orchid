import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ChargesListByBillingAccount,
  type ChargesListByBillingProfile,
  type ChargesListByInvoiceSection,
  type CreditSummary,
  type Events,
  type Lots,
  type OperationListResult,
  type PricesheetDownloadResponse,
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

/** Semantic MCP server exposing every operation of Azure Consumption. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2018-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const BILLING_BASE = "/providers/Microsoft.Billing/billingAccounts";
const CONSUMPTION_BASE = "/providers/Microsoft.Consumption";

const PROFILE_PREFIX = `${BILLING_BASE}/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption`;

const CHARGES_BY_PROFILE_PATH = `${PROFILE_PREFIX}/charges`;
const CREDIT_SUMMARY_PATH = `${PROFILE_PREFIX}/credits/balanceSummary`;
const EVENTS_BY_PROFILE_PATH = `${PROFILE_PREFIX}/events`;
const LOTS_BY_PROFILE_PATH = `${PROFILE_PREFIX}/lots`;
const CHARGES_BY_SECTION_PATH = `${BILLING_BASE}/{billingAccountId}/invoiceSections/{invoiceSectionId}/providers/Microsoft.Consumption/charges`;
const CHARGES_BY_ACCOUNT_PATH = `${BILLING_BASE}/{billingAccountId}/providers/Microsoft.Consumption/charges`;
const PROFILE_PRICESHEET_PATH = `${CONSUMPTION_BASE}/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/pricesheet/default/download`;
const INVOICE_PRICESHEET_PATH = `${CONSUMPTION_BASE}/billingAccounts/{billingAccountId}/invoices/{invoiceName}/pricesheet/default/download`;
const OPERATIONS_PATH = `${CONSUMPTION_BASE}/operations`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-11-01-preview");

const billingAccountIdSchema = z.string().min(1).describe("Billing account id");

const billingProfileIdSchema = z.string().min(1).describe("Billing profile id");

const invoiceSectionIdSchema = z.string().min(1).describe("Invoice section id");

const invoiceNameSchema = z.string().min(1).describe("The name of an invoice resource");

const startDateSchema = z
  .string()
  .optional()
  .describe("Start date of the billing period, e.g. 2019-02-01");

const endDateSchema = z.string().optional().describe("End date of the billing period, e.g. 2019-02-28");

const applySchema = z
  .string()
  .optional()
  .describe("May be used to group charges by a resource property");

const profileShape = {
  billingAccountId: billingAccountIdSchema,
  billingProfileId: billingProfileIdSchema,
  startDate: startDateSchema,
  endDate: endDateSchema,
  apiVersion: apiVersionSchema,
};

const chargesByProfileSchema = z.object({ ...profileShape }).strict();
const creditSummarySchema = z
  .object({
    billingAccountId: billingAccountIdSchema,
    billingProfileId: billingProfileIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const eventsByProfileSchema = z.object({ ...profileShape }).strict();
const lotsByProfileSchema = z
  .object({
    billingAccountId: billingAccountIdSchema,
    billingProfileId: billingProfileIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const chargesBySectionSchema = z
  .object({
    billingAccountId: billingAccountIdSchema,
    invoiceSectionId: invoiceSectionIdSchema,
    startDate: startDateSchema,
    endDate: endDateSchema,
    apply: applySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const chargesByAccountSchema = z
  .object({
    billingAccountId: billingAccountIdSchema,
    startDate: startDateSchema,
    endDate: endDateSchema,
    apply: applySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const profilePricesheetSchema = z
  .object({
    billingAccountId: billingAccountIdSchema,
    billingProfileId: billingProfileIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const invoicePricesheetSchema = z
  .object({
    billingAccountId: billingAccountIdSchema,
    invoiceName: invoiceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const operationsSchema = z.object({ apiVersion: apiVersionSchema }).strict();

type ChargesByProfileInput = z.infer<typeof chargesByProfileSchema>;
type CreditSummaryInput = z.infer<typeof creditSummarySchema>;
type EventsByProfileInput = z.infer<typeof eventsByProfileSchema>;
type LotsByProfileInput = z.infer<typeof lotsByProfileSchema>;
type ChargesBySectionInput = z.infer<typeof chargesBySectionSchema>;
type ChargesByAccountInput = z.infer<typeof chargesByAccountSchema>;
type ProfilePricesheetInput = z.infer<typeof profilePricesheetSchema>;
type InvoicePricesheetInput = z.infer<typeof invoicePricesheetSchema>;
type OperationsInput = z.infer<typeof operationsSchema>;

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
      name: "charges_by_billing_profile",
      description: `Lists the charges by billing profile id for a start and end date from GET ${CHARGES_BY_PROFILE_PATH}.`,
      method: "GET",
      path: CHARGES_BY_PROFILE_PATH,
      operationId: "ChargesByBillingProfile_List",
      inputSchema: chargesByProfileSchema,
      handler: (input) =>
        run(
          chargesByProfileSchema,
          input,
          async (parsed: ChargesByProfileInput): Promise<ChargesListByBillingProfile> =>
            client.chargesByBillingProfile({ ...parsed })
        ),
    },
    {
      name: "credit_summary_by_billing_profile",
      description: `Gets the credit summary by billing account and billing profile from GET ${CREDIT_SUMMARY_PATH}.`,
      method: "GET",
      path: CREDIT_SUMMARY_PATH,
      operationId: "CreditSummaryByBillingProfile_Get",
      inputSchema: creditSummarySchema,
      handler: (input) =>
        run(
          creditSummarySchema,
          input,
          async (parsed: CreditSummaryInput): Promise<CreditSummary> =>
            client.creditSummaryByBillingProfile({ ...parsed })
        ),
    },
    {
      name: "events_by_billing_profile",
      description: `Lists the events by billing account and billing profile for a start and end date from GET ${EVENTS_BY_PROFILE_PATH}.`,
      method: "GET",
      path: EVENTS_BY_PROFILE_PATH,
      operationId: "EventsByBillingProfile_List",
      inputSchema: eventsByProfileSchema,
      handler: (input) =>
        run(
          eventsByProfileSchema,
          input,
          async (parsed: EventsByProfileInput): Promise<Events> =>
            client.eventsByBillingProfile({ ...parsed })
        ),
    },
    {
      name: "lots_by_billing_profile",
      description: `Lists the lots by billing account and billing profile from GET ${LOTS_BY_PROFILE_PATH}.`,
      method: "GET",
      path: LOTS_BY_PROFILE_PATH,
      operationId: "LotsByBillingProfile_List",
      inputSchema: lotsByProfileSchema,
      handler: (input) =>
        run(lotsByProfileSchema, input, async (parsed: LotsByProfileInput): Promise<Lots> =>
          client.lotsByBillingProfile({ ...parsed })
        ),
    },
    {
      name: "charges_by_invoice_section",
      description: `Lists the charges by invoice section id for a start and end date from GET ${CHARGES_BY_SECTION_PATH}.`,
      method: "GET",
      path: CHARGES_BY_SECTION_PATH,
      operationId: "ChargesByInvoiceSection_List",
      inputSchema: chargesBySectionSchema,
      handler: (input) =>
        run(
          chargesBySectionSchema,
          input,
          async (parsed: ChargesBySectionInput): Promise<ChargesListByInvoiceSection> =>
            client.chargesByInvoiceSection({ ...parsed })
        ),
    },
    {
      name: "charges_by_billing_account",
      description: `Lists the charges by billing account id for a start and end date from GET ${CHARGES_BY_ACCOUNT_PATH}.`,
      method: "GET",
      path: CHARGES_BY_ACCOUNT_PATH,
      operationId: "ChargesByBillingAccount_List",
      inputSchema: chargesByAccountSchema,
      handler: (input) =>
        run(
          chargesByAccountSchema,
          input,
          async (parsed: ChargesByAccountInput): Promise<ChargesListByBillingAccount> =>
            client.chargesByBillingAccount({ ...parsed })
        ),
    },
    {
      name: "billing_profile_pricesheet_download",
      description: `Downloads the pricesheet for a billing profile from POST ${PROFILE_PRICESHEET_PATH}.`,
      method: "POST",
      path: PROFILE_PRICESHEET_PATH,
      operationId: "BillingProfilePricesheet_Download",
      inputSchema: profilePricesheetSchema,
      handler: (input) =>
        run(
          profilePricesheetSchema,
          input,
          async (parsed: ProfilePricesheetInput): Promise<PricesheetDownloadResponse> =>
            client.billingProfilePricesheetDownload({ ...parsed })
        ),
    },
    {
      name: "invoice_pricesheet_download",
      description: `Downloads the pricesheet for an invoice from POST ${INVOICE_PRICESHEET_PATH}.`,
      method: "POST",
      path: INVOICE_PRICESHEET_PATH,
      operationId: "InvoicePricesheet_Download",
      inputSchema: invoicePricesheetSchema,
      handler: (input) =>
        run(
          invoicePricesheetSchema,
          input,
          async (parsed: InvoicePricesheetInput): Promise<PricesheetDownloadResponse> =>
            client.invoicePricesheetDownload({ ...parsed })
        ),
    },
    {
      name: "operations_list",
      description: `Lists all of the available consumption REST API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed: OperationsInput): Promise<OperationListResult> =>
          client.operationsList({ ...parsed })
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
