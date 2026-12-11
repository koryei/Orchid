import { z } from "zod";
import { ApiError, CloudChannelClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Channel API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudchannel-v1-openapi";
const SERVER_VERSION = "0.0.1";
const MAX_MESSAGE_LENGTH = 500;
const POLLUTION_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Bounded string schema that rejects control characters (linear-time checks only). */
function safeString(max: number, description?: string): z.ZodType<string> {
  const schema = z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" });
  return description === undefined ? schema : schema.describe(description);
}

const guardedKey = z
  .string()
  .min(1)
  .max(128)
  .refine((key) => !POLLUTION_KEYS.has(key), { message: "property name is not allowed" });

const jsonScalar = z.union([z.string().max(4096), z.number().finite(), z.boolean(), z.null()]);

const jsonBody = z
  .record(guardedKey, z.union([jsonScalar, z.array(jsonScalar).max(64), z.record(guardedKey, jsonScalar)]))
  .refine((value) => Object.keys(value).length <= 64, { message: "too many properties" })
  .describe("JSON request body forwarded to the API");

const pageSize = z.number().int().min(1).max(1000).describe("Requested page size");
const pageToken = safeString(1024, "Token for a page of results");

const commonShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: safeString(4096, "OAuth access token query parameter").optional(),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: safeString(128, "JSONP callback name").optional(),
  fields: safeString(1024, "Partial response field selector").optional(),
  key: safeString(128, "API key for the request").optional(),
  oauthToken: safeString(4096, "OAuth 2.0 token for the current user").optional(),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: safeString(40, "Quota identifier for server-side use").optional(),
  uploadType: safeString(64, "Legacy upload protocol (media, multipart)").optional(),
  uploadProtocol: safeString(64, "Upload protocol (raw, multipart)").optional(),
} as const;

function pathSchema(field: string, description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(1024)
    .describe(description)
    .refine((value) => !CONTROL_CHARS.test(value), { message: `${field} must not contain control characters` })
    .refine((value) => !value.includes("..") && !value.includes("\\") && !value.includes("?") && !value.includes("#"), {
      message: `${field} must not contain path traversal sequences`,
    })
    .refine((value) => !/%2e|%2f|%5c/i.test(value), { message: `${field} must not contain encoded path separators` });
}

const parent = pathSchema("parent", "Resource name of the parent, for example accounts/A1 or accounts/A1/customers/C1");
const name = pathSchema("name", "Resource name of the target resource, for example accounts/A1/customers/C1/entitlements/E1");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function redactSecrets(text: string): string {
  const capped = text.length > MAX_MESSAGE_LENGTH ? text.slice(0, MAX_MESSAGE_LENGTH) : text;
  return capped.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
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
    const detail = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
    return errorResult(new Error(detail));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface OperationDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParam?: string;
  readonly queryFields: Record<string, z.ZodTypeAny>;
  readonly hasBody: boolean;
}

const OPERATIONS: readonly OperationDef[] = [
  { name: "list_products", description: "GET /v1/products - lists the Products the reseller is authorized to sell.", method: "GET", path: "/v1/products", operationId: "listProducts", queryFields: { account: safeString(1024, "Reseller account resource name").optional(), languageCode: safeString(35, "BCP-47 language code").optional(), pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "list_skus", description: "GET /v1/{parent}/skus - lists the SKUs for a product.", method: "GET", path: "/v1/{parent}/skus", operationId: "listSkus", pathParam: "parent", queryFields: { account: safeString(1024, "Reseller account resource name").optional(), languageCode: safeString(35, "BCP-47 language code").optional(), pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "list_subscribers", description: "GET /v1/{account}:listSubscribers - lists service accounts with subscriber privileges.", method: "GET", path: "/v1/{account}:listSubscribers", operationId: "listSubscribers", pathParam: "account", queryFields: { pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "register_subscriber", description: "POST /v1/{account}:register - registers a service account as subscriber on the Pub/Sub topic.", method: "POST", path: "/v1/{account}:register", operationId: "registerSubscriber", pathParam: "account", queryFields: {}, hasBody: true },
  { name: "unregister_subscriber", description: "POST /v1/{account}:unregister - unregisters a service account subscriber.", method: "POST", path: "/v1/{account}:unregister", operationId: "unregisterSubscriber", pathParam: "account", queryFields: {}, hasBody: true },
  { name: "list_purchasable_offers", description: "GET /v1/{customer}:listPurchasableOffers - lists Offers purchasable for a customer.", method: "GET", path: "/v1/{customer}:listPurchasableOffers", operationId: "listPurchasableOffers", pathParam: "customer", queryFields: { languageCode: safeString(35).optional(), pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "list_purchasable_skus", description: "GET /v1/{customer}:listPurchasableSkus - lists SKUs purchasable for a customer.", method: "GET", path: "/v1/{customer}:listPurchasableSkus", operationId: "listPurchasableSkus", pathParam: "customer", queryFields: { languageCode: safeString(35).optional(), pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "provision_cloud_identity", description: "POST /v1/{customer}:provisionCloudIdentity - creates a Cloud Identity for a customer.", method: "POST", path: "/v1/{customer}:provisionCloudIdentity", operationId: "provisionCloudIdentity", pathParam: "customer", queryFields: {}, hasBody: true },
  { name: "query_eligible_billing_accounts", description: "GET /v1/{customer}:queryEligibleBillingAccounts - lists billing accounts eligible for SKUs.", method: "GET", path: "/v1/{customer}:queryEligibleBillingAccounts", operationId: "queryEligibleBillingAccounts", pathParam: "customer", queryFields: { skus: z.array(safeString(1024)).min(1).max(64).optional().describe("SKUs to check eligibility for") }, hasBody: false },
  { name: "lookup_offer", description: "GET /v1/{entitlement}:lookupOffer - returns the Offer of an entitlement.", method: "GET", path: "/v1/{entitlement}:lookupOffer", operationId: "lookupOffer", pathParam: "entitlement", queryFields: {}, hasBody: false },
  { name: "delete_operation", description: "DELETE /v1/{name} - deletes a long-running operation.", method: "DELETE", path: "/v1/{name}", operationId: "deleteOperation", pathParam: "name", queryFields: {}, hasBody: false },
  { name: "list_operations", description: "GET /v1/{name} - lists operations matching a filter.", method: "GET", path: "/v1/{name}", operationId: "listOperations", pathParam: "name", queryFields: { filter: safeString(1024).optional(), pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "patch_customer_repricing_config", description: "PATCH /v1/{name} - updates a CustomerRepricingConfig.", method: "PATCH", path: "/v1/{name}", operationId: "patchCustomerRepricingConfig", pathParam: "name", queryFields: { updateMask: safeString(1024).optional() }, hasBody: true },
  { name: "activate_entitlement", description: "POST /v1/{name}:activate - activates a suspended entitlement.", method: "POST", path: "/v1/{name}:activate", operationId: "activateEntitlement", pathParam: "name", queryFields: {}, hasBody: true },
  { name: "cancel_operation", description: "POST /v1/{name}:cancel - starts asynchronous cancellation of an operation.", method: "POST", path: "/v1/{name}:cancel", operationId: "cancelOperation", pathParam: "name", queryFields: {}, hasBody: true },
  { name: "change_offer", description: "POST /v1/{name}:changeOffer - updates the Offer for an existing entitlement.", method: "POST", path: "/v1/{name}:changeOffer", operationId: "changeOffer", pathParam: "name", queryFields: {}, hasBody: true },
  { name: "change_parameters", description: "POST /v1/{name}:changeParameters - changes parameters of an entitlement.", method: "POST", path: "/v1/{name}:changeParameters", operationId: "changeParameters", pathParam: "name", queryFields: {}, hasBody: true },
  { name: "change_renewal_settings", description: "POST /v1/{name}:changeRenewalSettings - updates renewal settings of an entitlement.", method: "POST", path: "/v1/{name}:changeRenewalSettings", operationId: "changeRenewalSettings", pathParam: "name", queryFields: {}, hasBody: true },
  { name: "run_report_job", description: "POST /v1/{name}:run - begins generation of data for a report.", method: "POST", path: "/v1/{name}:run", operationId: "runReportJob", pathParam: "name", queryFields: {}, hasBody: true },
  { name: "start_paid_service", description: "POST /v1/{name}:startPaidService - starts paid service for a trial entitlement.", method: "POST", path: "/v1/{name}:startPaidService", operationId: "startPaidService", pathParam: "name", queryFields: {}, hasBody: true },
  { name: "suspend_entitlement", description: "POST /v1/{name}:suspend - suspends a previously fulfilled entitlement.", method: "POST", path: "/v1/{name}:suspend", operationId: "suspendEntitlement", pathParam: "name", queryFields: {}, hasBody: true },
  { name: "list_billable_skus", description: "GET /v1/{parent}/billableSkus - lists the Billable SKUs in a SKU group.", method: "GET", path: "/v1/{parent}/billableSkus", operationId: "listBillableSkus", pathParam: "parent", queryFields: { pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "list_channel_partner_links", description: "GET /v1/{parent}/channelPartnerLinks - lists ChannelPartnerLinks of a distributor.", method: "GET", path: "/v1/{parent}/channelPartnerLinks", operationId: "listChannelPartnerLinks", pathParam: "parent", queryFields: { pageSize: pageSize.optional(), pageToken: pageToken.optional(), view: z.enum(["UNSPECIFIED", "BASIC", "FULL"]).optional() }, hasBody: false },
  { name: "create_channel_partner_link", description: "POST /v1/{parent}/channelPartnerLinks - initiates a channel partner link.", method: "POST", path: "/v1/{parent}/channelPartnerLinks", operationId: "createChannelPartnerLink", pathParam: "parent", queryFields: {}, hasBody: true },
  { name: "list_channel_partner_repricing_configs", description: "GET /v1/{parent}/channelPartnerRepricingConfigs - lists channel partner repricing configs.", method: "GET", path: "/v1/{parent}/channelPartnerRepricingConfigs", operationId: "listChannelPartnerRepricingConfigs", pathParam: "parent", queryFields: { filter: safeString(1024).optional(), pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "create_channel_partner_repricing_config", description: "POST /v1/{parent}/channelPartnerRepricingConfigs - creates a channel partner repricing config.", method: "POST", path: "/v1/{parent}/channelPartnerRepricingConfigs", operationId: "createChannelPartnerRepricingConfig", pathParam: "parent", queryFields: {}, hasBody: true },
  { name: "list_customer_repricing_configs", description: "GET /v1/{parent}/customerRepricingConfigs - lists customer repricing configs.", method: "GET", path: "/v1/{parent}/customerRepricingConfigs", operationId: "listCustomerRepricingConfigs", pathParam: "parent", queryFields: { filter: safeString(1024).optional(), pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "create_customer_repricing_config", description: "POST /v1/{parent}/customerRepricingConfigs - creates a customer repricing config.", method: "POST", path: "/v1/{parent}/customerRepricingConfigs", operationId: "createCustomerRepricingConfig", pathParam: "parent", queryFields: {}, hasBody: true },
  { name: "list_customers", description: "GET /v1/{parent}/customers - lists customers of a reseller.", method: "GET", path: "/v1/{parent}/customers", operationId: "listCustomers", pathParam: "parent", queryFields: { filter: safeString(1024).optional(), pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "create_customer", description: "POST /v1/{parent}/customers - creates a new Customer resource.", method: "POST", path: "/v1/{parent}/customers", operationId: "createCustomer", pathParam: "parent", queryFields: {}, hasBody: true },
  { name: "import_customer", description: "POST /v1/{parent}/customers:import - imports a Customer from Cloud Identity.", method: "POST", path: "/v1/{parent}/customers:import", operationId: "importCustomer", pathParam: "parent", queryFields: {}, hasBody: true },
  { name: "list_entitlements", description: "GET /v1/{parent}/entitlements - lists Entitlements belonging to a customer.", method: "GET", path: "/v1/{parent}/entitlements", operationId: "listEntitlements", pathParam: "parent", queryFields: { pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "create_entitlement", description: "POST /v1/{parent}/entitlements - creates an entitlement for a customer.", method: "POST", path: "/v1/{parent}/entitlements", operationId: "createEntitlement", pathParam: "parent", queryFields: {}, hasBody: true },
  { name: "list_offers", description: "GET /v1/{parent}/offers - lists the Offers the reseller can sell.", method: "GET", path: "/v1/{parent}/offers", operationId: "listOffers", pathParam: "parent", queryFields: { filter: safeString(1024).optional(), languageCode: safeString(35).optional(), pageSize: pageSize.optional(), pageToken: pageToken.optional(), showFutureOffers: z.boolean().optional() }, hasBody: false },
  { name: "list_reports", description: "GET /v1/{parent}/reports - lists the reports that RunReportJob can run.", method: "GET", path: "/v1/{parent}/reports", operationId: "listReports", pathParam: "parent", queryFields: { languageCode: safeString(35).optional(), pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "list_sku_groups", description: "GET /v1/{parent}/skuGroups - lists the rebilling supported SKU groups.", method: "GET", path: "/v1/{parent}/skuGroups", operationId: "listSkuGroups", pathParam: "parent", queryFields: { pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "check_cloud_identity_accounts_exist", description: "POST /v1/{parent}:checkCloudIdentityAccountsExist - confirms Cloud Identity accounts exist.", method: "POST", path: "/v1/{parent}:checkCloudIdentityAccountsExist", operationId: "checkCloudIdentityAccountsExist", pathParam: "parent", queryFields: {}, hasBody: true },
  { name: "list_entitlement_changes", description: "GET /v1/{parent}:listEntitlementChanges - lists entitlement history.", method: "GET", path: "/v1/{parent}:listEntitlementChanges", operationId: "listEntitlementChanges", pathParam: "parent", queryFields: { filter: safeString(1024).optional(), pageSize: pageSize.optional(), pageToken: pageToken.optional() }, hasBody: false },
  { name: "list_transferable_offers", description: "POST /v1/{parent}:listTransferableOffers - lists TransferableOffers of a customer.", method: "POST", path: "/v1/{parent}:listTransferableOffers", operationId: "listTransferableOffers", pathParam: "parent", queryFields: {}, hasBody: true },
  { name: "list_transferable_skus", description: "POST /v1/{parent}:listTransferableSkus - lists TransferableSkus of a customer.", method: "POST", path: "/v1/{parent}:listTransferableSkus", operationId: "listTransferableSkus", pathParam: "parent", queryFields: {}, hasBody: true },
  { name: "transfer_entitlements", description: "POST /v1/{parent}:transferEntitlements - transfers customer entitlements to a new reseller.", method: "POST", path: "/v1/{parent}:transferEntitlements", operationId: "transferEntitlements", pathParam: "parent", queryFields: {}, hasBody: true },
  { name: "transfer_entitlements_to_google", description: "POST /v1/{parent}:transferEntitlementsToGoogle - transfers entitlements to Google.", method: "POST", path: "/v1/{parent}:transferEntitlementsToGoogle", operationId: "transferEntitlementsToGoogle", pathParam: "parent", queryFields: {}, hasBody: true },
  { name: "fetch_report_results", description: "POST /v1/{reportJob}:fetchReportResults - retrieves data generated by RunReportJob.", method: "POST", path: "/v1/{reportJob}:fetchReportResults", operationId: "fetchReportResults", pathParam: "reportJob", queryFields: {}, hasBody: true },
];

function buildSchema(op: OperationDef): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = { ...commonShape, ...op.queryFields };
  if (op.pathParam === "parent") {
    shape["parent"] = parent;
  } else if (op.pathParam === "name") {
    shape["name"] = name;
  } else if (op.pathParam !== undefined) {
    shape[op.pathParam] = pathSchema(op.pathParam, `Resource name for the {${op.pathParam}} path segment`);
  }
  if (op.hasBody) {
    shape["body"] = jsonBody.optional();
  }
  return z.object(shape).strict();
}

function invoke(client: CloudChannelClient, op: OperationDef, parsed: Record<string, unknown>): Promise<unknown> {
  const pathParams: Record<string, string | number | boolean> = {};
  if (op.pathParam !== undefined) {
    const value = parsed[op.pathParam];
    if (typeof value !== "string") {
      throw new Error(`Missing required path parameter: ${op.pathParam}`);
    }
    pathParams[op.pathParam] = value;
  }
  const query: Record<string, unknown> = {};
  for (const field of [...Object.keys(op.queryFields), ...Object.keys(commonShape)]) {
    const value = parsed[field];
    if (value !== undefined) {
      query[field] = value;
    }
  }
  const args: Record<string, unknown> = { ...query, pathParams };
  const body = parsed["body"];
  if (body !== undefined) {
    args["body"] = body;
  }
  return client.call(op.method, op.path, args);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudChannelClient): readonly McpTool[] {
  return OPERATIONS.map((op) => {
    const schema = buildSchema(op);
    return {
      name: op.name,
      description: op.description,
      method: op.method,
      path: op.path,
      operationId: op.operationId,
      inputSchema: schema,
      handler: (input: unknown) =>
        run(schema, input, async (parsed): Promise<unknown> => invoke(client, op, parsed as Record<string, unknown>)),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudChannelClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudChannelClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudChannelClient());

export type { ClientOptions };
