import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { inspectUntrustedInput } from "./security";
import {
  certificateBodyInput,
  certificateInput,
  certificatePatchSchema,
  certificateResourceSchema,
  emailRequestSchema,
  orderBodyInput,
  orderInput,
  orderNameInput,
  orderPatchSchema,
  orderSchema,
  renewSchema,
  reissueSchema,
  resourceGroupInput,
  siteSealRequestSchema,
  subscriptionInput,
} from "./schemas";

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

/** Semantic MCP server exposing every operation of the certificate orders RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-appservicecertificateorders-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration";
const RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration";
const ORDER_PATH = `${RG_PATH}/certificateOrders/{certificateOrderName}`;
const CERT_PATH = `${ORDER_PATH}/certificates/{name}`;
const NAME_PATH = `${RG_PATH}/certificateOrders/{name}`;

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  // Bound the untrusted payload before Zod touches it: deep nesting, huge
  // strings/collections, cycles and prototype-pollution keys are refused here.
  const issue = inspectUntrustedInput(input);
  if (issue !== null) {
    return { content: [{ type: "text", text: `Invalid input: ${issue}` }], isError: true };
  }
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

interface OpToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function opTool<Schema extends z.ZodTypeAny>(config: OpToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: (input) => run(config.schema, input, config.execute),
  };
}

/** Bind one OpenAPI operation to a semantic MCP tool. */
function withBody<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  schema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool {
  return opTool({ name, description, method, path, operationId, schema, execute });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    withBody(
      "certificate_orders_list",
      `List all certificate orders in a subscription from GET ${SUB_PATH}/certificateOrders.`,
      "GET",
      `${SUB_PATH}/certificateOrders`,
      "AppServiceCertificateOrders_List",
      subscriptionInput,
      (parsed) => client.listOrders({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
    ),
    withBody(
      "certificate_orders_validate_purchase_information",
      `Validate information for a certificate order from POST ${SUB_PATH}/validateCertificateRegistrationInformation.`,
      "POST",
      `${SUB_PATH}/validateCertificateRegistrationInformation`,
      "AppServiceCertificateOrders_ValidatePurchaseInformation",
      orderBodyInput(orderSchema),
      (parsed) =>
        client.validatePurchaseInformation({
          subscriptionId: parsed.subscriptionId,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    withBody(
      "certificate_orders_list_by_resource_group",
      `Get certificate orders in a resource group from GET ${RG_PATH}/certificateOrders.`,
      "GET",
      `${RG_PATH}/certificateOrders`,
      "AppServiceCertificateOrders_ListByResourceGroup",
      resourceGroupInput,
      (parsed) =>
        client.listOrdersByResourceGroup({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          apiVersion: parsed.apiVersion,
        })
    ),
    withBody(
      "certificate_orders_get",
      `Get a certificate order from GET ${ORDER_PATH}.`,
      "GET",
      ORDER_PATH,
      "AppServiceCertificateOrders_Get",
      orderInput,
      (parsed) =>
        client.getOrder({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        })
    ),
    withBody(
      "certificate_orders_create_or_update",
      `Create or update a certificate purchase order from PUT ${ORDER_PATH}.`,
      "PUT",
      ORDER_PATH,
      "AppServiceCertificateOrders_CreateOrUpdate",
      orderBodyInput(orderSchema),
      (parsed) =>
        client.createOrUpdateOrder({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    withBody(
      "certificate_orders_update",
      `Create or update a certificate purchase order from PATCH ${ORDER_PATH}.`,
      "PATCH",
      ORDER_PATH,
      "AppServiceCertificateOrders_Update",
      orderBodyInput(orderPatchSchema),
      (parsed) =>
        client.updateOrder({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    withBody(
      "certificate_orders_delete",
      `Delete an existing certificate order from DELETE ${ORDER_PATH}.`,
      "DELETE",
      ORDER_PATH,
      "AppServiceCertificateOrders_Delete",
      orderInput,
      (parsed) =>
        client.deleteOrder({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        })
    ),
    withBody(
      "certificate_orders_list_certificates",
      `List all certificates associated with a certificate order from GET ${ORDER_PATH}/certificates.`,
      "GET",
      `${ORDER_PATH}/certificates`,
      "AppServiceCertificateOrders_ListCertificates",
      orderInput,
      (parsed) =>
        client.listCertificates({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        })
    ),
    withBody(
      "certificate_orders_get_certificate",
      `Get the certificate associated with a certificate order from GET ${CERT_PATH}.`,
      "GET",
      CERT_PATH,
      "AppServiceCertificateOrders_GetCertificate",
      certificateInput,
      (parsed) =>
        client.getCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
        })
    ),
    withBody(
      "certificate_orders_create_or_update_certificate",
      `Create or update a certificate and associate it with a key vault secret from PUT ${CERT_PATH}.`,
      "PUT",
      CERT_PATH,
      "AppServiceCertificateOrders_CreateOrUpdateCertificate",
      certificateBodyInput(certificateResourceSchema),
      (parsed) =>
        client.createOrUpdateCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    withBody(
      "certificate_orders_update_certificate",
      `Create or update a certificate and associate it with a key vault secret from PATCH ${CERT_PATH}.`,
      "PATCH",
      CERT_PATH,
      "AppServiceCertificateOrders_UpdateCertificate",
      certificateBodyInput(certificatePatchSchema),
      (parsed) =>
        client.updateCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    withBody(
      "certificate_orders_delete_certificate",
      `Delete the certificate associated with a certificate order from DELETE ${CERT_PATH}.`,
      "DELETE",
      CERT_PATH,
      "AppServiceCertificateOrders_DeleteCertificate",
      certificateInput,
      (parsed) =>
        client.deleteCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
        })
    ),
    withBody(
      "certificate_orders_reissue",
      `Reissue an existing certificate order from POST ${ORDER_PATH}/reissue.`,
      "POST",
      `${ORDER_PATH}/reissue`,
      "AppServiceCertificateOrders_Reissue",
      orderBodyInput(reissueSchema),
      (parsed) =>
        client.reissue({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    withBody(
      "certificate_orders_renew",
      `Renew an existing certificate order from POST ${ORDER_PATH}/renew.`,
      "POST",
      `${ORDER_PATH}/renew`,
      "AppServiceCertificateOrders_Renew",
      orderBodyInput(renewSchema),
      (parsed) =>
        client.renew({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    withBody(
      "certificate_orders_resend_email",
      `Resend certificate email from POST ${ORDER_PATH}/resendEmail.`,
      "POST",
      `${ORDER_PATH}/resendEmail`,
      "AppServiceCertificateOrders_ResendEmail",
      orderInput,
      (parsed) =>
        client.resendEmail({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        })
    ),
    withBody(
      "certificate_orders_resend_request_emails",
      `Resend certificate request emails from POST ${ORDER_PATH}/resendRequestEmails.`,
      "POST",
      `${ORDER_PATH}/resendRequestEmails`,
      "AppServiceCertificateOrders_ResendRequestEmails",
      orderBodyInput(emailRequestSchema),
      (parsed) =>
        client.resendRequestEmails({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    withBody(
      "certificate_orders_retrieve_site_seal",
      `Build the site seal from POST ${ORDER_PATH}/retrieveSiteSeal.`,
      "POST",
      `${ORDER_PATH}/retrieveSiteSeal`,
      "AppServiceCertificateOrders_RetrieveSiteSeal",
      orderBodyInput(siteSealRequestSchema),
      (parsed) =>
        client.retrieveSiteSeal({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    withBody(
      "certificate_orders_verify_domain_ownership",
      `Verify domain ownership for this certificate order from POST ${ORDER_PATH}/verifyDomainOwnership.`,
      "POST",
      `${ORDER_PATH}/verifyDomainOwnership`,
      "AppServiceCertificateOrders_VerifyDomainOwnership",
      orderInput,
      (parsed) =>
        client.verifyDomainOwnership({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        })
    ),
    withBody(
      "certificate_orders_retrieve_certificate_actions",
      `Retrieve the list of certificate actions from POST ${NAME_PATH}/retrieveCertificateActions.`,
      "POST",
      `${NAME_PATH}/retrieveCertificateActions`,
      "AppServiceCertificateOrders_RetrieveCertificateActions",
      orderNameInput,
      (parsed) =>
        client.retrieveCertificateActions({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
        })
    ),
    withBody(
      "certificate_orders_retrieve_email_history",
      `Retrieve email history from POST ${NAME_PATH}/retrieveEmailHistory.`,
      "POST",
      `${NAME_PATH}/retrieveEmailHistory`,
      "AppServiceCertificateOrders_RetrieveCertificateEmailHistory",
      orderNameInput,
      (parsed) =>
        client.retrieveEmailHistory({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
        })
    ),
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
