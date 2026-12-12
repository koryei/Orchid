import { z } from "zod";
import {
  ApiError,
  BillingClient,
  type CallOptions,
  type PathParams,
  type QueryValue,
  type RawResponse,
} from "./client";
import {
  ENDPOINT_HAS_BODY,
  ENDPOINT_QUERY,
  ENDPOINT_REQUIRED_QUERY,
  SDK_ENDPOINTS,
  pathParamsOf,
  type EndpointSpec,
} from "./endpoints";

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

/** Declared MCP tool descriptor (name, description and schema only). */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Azure Billing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-billing-2018-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Human-readable summary of every operation, keyed by `operationId`. */
const OPERATION_SUMMARY: Readonly<Record<string, string>> = {
  BillingAccounts_List: "Lists all billing accounts the caller has access to.",
  BillingAccounts_Get: "Gets a billing account by name.",
  BillingAccounts_Update: "Updates the properties of a billing account.",
  Agreements_ListByBillingAccountName: "Lists the agreements of a billing account.",
  Agreements_Get: "Gets one agreement of a billing account by name.",
  BillingProfiles_ListByBillingAccountName: "Lists the billing profiles of a billing account.",
  BillingProfiles_Create: "Creates a billing profile under a billing account.",
  BillingProfiles_Get: "Gets a billing profile by name.",
  BillingProfiles_Update: "Updates a billing profile.",
  AvailableBalances_GetByBillingProfile: "Gets the latest available balance of a billing profile.",
  BillingSubscriptions_ListByBillingProfileName: "Lists billing subscriptions of a billing profile.",
  InvoiceSections_ListByBillingProfileName: "Lists invoice sections of a billing profile.",
  Invoices_ListByBillingProfile: "Lists invoices of a billing profile for a period.",
  Invoices_Get: "Gets one invoice of a billing profile by name.",
  PaymentMethods_ListByBillingProfileName: "Lists payment methods of a billing profile.",
  Policies_GetByBillingProfileName: "Gets the policy of a billing profile.",
  Policies_Update: "Updates the policy of a billing profile.",
  BillingPermissions_ListByBillingProfile: "Lists the caller's permissions on a billing profile.",
  BillingRoleAssignments_ListByBillingProfileName: "Lists role assignments of a billing profile.",
  BillingRoleAssignments_DeleteByBillingProfileName: "Deletes a role assignment of a billing profile.",
  BillingRoleAssignments_GetByBillingProfileName: "Gets a role assignment of a billing profile.",
  BillingRoleDefinitions_ListByBillingProfileName: "Lists role definitions of a billing profile.",
  BillingRoleDefinitions_GetByBillingProfileName: "Gets a role definition of a billing profile.",
  BillingRoleAssignments_AddByBillingProfileName: "Adds a role assignment to a billing profile.",
  Transactions_ListByBillingProfileName: "Lists transactions of a billing profile for a period.",
  BillingSubscriptions_ListByBillingAccountName: "Lists billing subscriptions of a billing account.",
  Customers_ListByBillingAccountName: "Lists the customers visible to the caller on a billing account.",
  Customers_Get: "Gets one customer of a billing account.",
  BillingSubscriptions_ListByCustomerName: "Lists billing subscriptions of a customer.",
  BillingSubscriptions_GetByCustomerName: "Gets one billing subscription of a customer.",
  BillingPermissions_ListByCustomers: "Lists the caller's permissions on a customer.",
  Transactions_ListByCustomerName: "Lists transactions of a customer for a period.",
  Departments_ListByBillingAccountName: "Lists the departments of a billing account.",
  Departments_Get: "Gets one department of a billing account.",
  EnrollmentAccounts_ListByBillingAccountName: "Lists the enrollment accounts of a billing account.",
  EnrollmentAccounts_GetByEnrollmentAccountId: "Gets one enrollment account of a billing account.",
  InvoiceSections_ListByBillingAccountName: "Lists invoice sections of a billing account.",
  InvoiceSections_Create: "Creates an invoice section under a billing account.",
  InvoiceSections_Get: "Gets an invoice section by name.",
  InvoiceSections_Update: "Updates an invoice section.",
  BillingSubscriptions_ListByInvoiceSectionName: "Lists billing subscriptions of an invoice section.",
  BillingSubscriptions_Get: "Gets one billing subscription of an invoice section.",
  BillingSubscriptions_Transfer: "Transfers a billing subscription to another invoice section.",
  BillingSubscriptions_ValidateTransfer: "Validates a billing subscription transfer.",
  InvoiceSections_ElevateToBillingProfile: "Elevates the caller's access on an invoice section.",
  Transfers_Initiate: "Initiates a transfer of legacy subscriptions or reservations.",
  Products_ListByInvoiceSectionName: "Lists products of an invoice section.",
  Products_Get: "Gets one product of an invoice section.",
  Products_Transfer: "Transfers a product to another invoice section.",
  Products_UpdateAutoRenewByInvoiceSectionName: "Cancels auto-renew of a product of an invoice section.",
  Products_ValidateTransfer: "Validates a product transfer between invoice sections.",
  BillingPermissions_ListByInvoiceSections: "Lists the caller's permissions on an invoice section.",
  BillingRoleAssignments_ListByInvoiceSectionName: "Lists role assignments of an invoice section.",
  BillingRoleAssignments_DeleteByInvoiceSectionName: "Deletes a role assignment of an invoice section.",
  BillingRoleAssignments_GetByInvoiceSectionName: "Gets a role assignment of an invoice section.",
  BillingRoleDefinitions_ListByInvoiceSectionName: "Lists role definitions of an invoice section.",
  BillingRoleDefinitions_GetByInvoiceSectionName: "Gets a role definition of an invoice section.",
  BillingRoleAssignments_AddByInvoiceSectionName: "Adds a role assignment to an invoice section.",
  Transactions_ListByInvoiceSectionName: "Lists transactions of an invoice section for a period.",
  Transfers_List: "Lists the transfers initiated from an invoice section.",
  Transfers_Cancel: "Cancels a transfer by name.",
  Transfers_Get: "Gets the details of a transfer by name.",
  Invoices_ListByBillingAccountName: "Lists invoices of a billing account for a period.",
  PriceSheet_Download: "Requests the price sheet download URL of an invoice.",
  InvoiceSections_ListByCreateSubscriptionPermission:
    "Lists invoice sections where the caller may create subscriptions.",
  PaymentMethods_ListByBillingAccountName: "Lists payment methods of a billing account.",
  Products_ListByBillingAccountName: "Lists products of a billing account.",
  Products_UpdateAutoRenewByBillingAccountName: "Cancels auto-renew of a product of a billing account.",
  BillingPermissions_ListByBillingAccount: "Lists the caller's permissions on a billing account.",
  BillingRoleAssignments_ListByBillingAccountName: "Lists role assignments of a billing account.",
  BillingRoleAssignments_DeleteByBillingAccountName: "Deletes a role assignment of a billing account.",
  BillingRoleAssignments_GetByBillingAccount: "Gets a role assignment of a billing account.",
  BillingRoleDefinitions_ListByBillingAccountName: "Lists role definitions of a billing account.",
  BillingRoleDefinitions_GetByBillingAccountName: "Gets a role definition of a billing account.",
  BillingRoleAssignments_AddByBillingAccountName: "Adds a role assignment to a billing account.",
  Transactions_ListByBillingAccountName: "Lists transactions of a billing account for a period.",
  Operations_List: "Lists all available billing REST API operations.",
  RecipientTransfers_List: "Lists the transfers received by the caller.",
  RecipientTransfers_Get: "Gets one received transfer by name.",
  RecipientTransfers_Accept: "Accepts a received transfer.",
  RecipientTransfers_Decline: "Declines a received transfer.",
  Addresses_Validate: "Validates a postal address.",
  LineOfCredits_Get: "Gets the current line of credit of a subscription.",
  LineOfCredits_Update: "Increases the current line of credit of a subscription.",
  BillingProperty_Get: "Gets the billing property of a subscription.",
};

const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  billingAccountName: "Billing account id.",
  billingProfileName: "Billing profile id.",
  invoiceSectionName: "Invoice section id.",
  customerName: "Customer id.",
  billingSubscriptionName: "Billing subscription id.",
  productName: "Product id.",
  invoiceName: "Invoice id.",
  agreementName: "Agreement id.",
  departmentName: "Department id.",
  enrollmentAccountName: "Enrollment account id.",
  billingRoleAssignmentName: "Role assignment id.",
  billingRoleDefinitionName: "Role definition id.",
  transferName: "Transfer name.",
  subscriptionId: "Azure subscription id.",
  "$expand": "Expands related resources in the response.",
  "$filter": "OData filter expression.",
  "$skiptoken": "Continuation token of a previous page.",
  periodStartDate: "Invoice period start date.",
  periodEndDate: "Invoice period end date.",
  startDate: "Transaction period start date.",
  endDate: "Transaction period end date.",
};

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function describeParam(name: string): string {
  return PARAM_DESCRIPTIONS[name] ?? `The ${name} parameter.`;
}

function buildSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamsOf(endpoint.path)) {
    shape[name] = z.string().min(1).describe(describeParam(name));
  }
  const requiredQuery = ENDPOINT_REQUIRED_QUERY[endpoint.operationId] ?? [];
  for (const name of ENDPOINT_QUERY[endpoint.operationId] ?? []) {
    const field = z.string().min(1).describe(describeParam(name));
    shape[name] = requiredQuery.includes(name) ? field : field.optional();
  }
  if (ENDPOINT_HAS_BODY.has(endpoint.operationId)) {
    shape.body = z
      .record(z.unknown())
      .describe("JSON request body accepted by the operation.");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown, status: number): McpToolResult {
  const text =
    data === undefined ? `HTTP ${status}` : typeof data === "string" ? data : JSON.stringify(data);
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

function splitInput(
  endpoint: EndpointSpec,
  parsed: Readonly<Record<string, unknown>>
): { pathParams: PathParams; options: CallOptions } {
  const pathNames = pathParamsOf(endpoint.path);
  const pathParams: Record<string, string> = {};
  for (const name of pathNames) {
    pathParams[name] = String(parsed[name] ?? "");
  }
  const queryNames = ENDPOINT_QUERY[endpoint.operationId] ?? [];
  const query: Record<string, QueryValue> = {};
  for (const name of queryNames) {
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[name] = value;
    }
  }
  const body = ENDPOINT_HAS_BODY.has(endpoint.operationId) ? parsed["body"] : undefined;
  return { pathParams, options: { pathParams, query, body } };
}

function createTool(client: BillingClient, endpoint: EndpointSpec): McpTool {
  const schema = buildSchema(endpoint);
  const summary = OPERATION_SUMMARY[endpoint.operationId] ?? endpoint.operationId;
  return {
    name: toolName(endpoint.operationId),
    description: `${summary} (${endpoint.method} ${endpoint.path})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const { options } = splitInput(endpoint, parsed.data);
      try {
        const response: RawResponse = await client.requestRaw(endpoint.operationId, options);
        return textResult(response.data, response.status);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BillingClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => createTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BillingClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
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
