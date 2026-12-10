import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AppServiceCertificateCollection,
  type AppServiceCertificateOrder,
  type AppServiceCertificateOrderCollection,
  type AppServiceCertificateResource,
  type CertificateEmail,
  type CertificateOrderAction,
  type SiteSeal,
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

/** Listing entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the certificate orders RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-appservicecertificateorders-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const ORDERS_SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/certificateOrders";
const VALIDATE_PURCHASE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation";
const ORDERS_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders";
const ORDER = `${ORDERS_RESOURCE_GROUP}/{certificateOrderName}`;
const ORDER_CERTIFICATES = `${ORDER}/certificates`;
const ORDER_CERTIFICATE = `${ORDER_CERTIFICATES}/{name}`;
const ORDER_BY_NAME =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{name}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version query parameter, defaults to 2018-02-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID (GUID-formatted string)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs");

const certificateOrderNameSchema = z.string().min(1).describe("Name of the certificate order");

const certificateNameSchema = z.string().min(1).describe("Name of the certificate");

const orderNameSchema = z.string().min(1).describe("Name of the certificate order");

const keyVaultSecretStatusSchema = z.enum([
  "Initialized",
  "WaitingOnCertificateOrder",
  "Succeeded",
  "CertificateOrderFailed",
  "OperationNotPermittedOnKeyVault",
  "AzureServiceUnauthorizedToAccessKeyVault",
  "KeyVaultDoesNotExist",
  "KeyVaultSecretDoesNotExist",
  "UnknownError",
  "ExternalPrivateKey",
  "Unknown",
]);

const notRenewableReasonSchema = z.enum([
  "RegistrationStatusNotSupportedForRenewal",
  "ExpirationNotInRenewalTimeRange",
  "SubscriptionNotActive",
]);

const provisioningStateSchema = z.enum(["Succeeded", "Failed", "Canceled", "InProgress", "Deleting"]);

const orderStatusSchema = z.enum([
  "Pendingissuance",
  "Issued",
  "Revoked",
  "Canceled",
  "Denied",
  "Pendingrevocation",
  "PendingRekey",
  "Unused",
  "Expired",
  "NotSubmitted",
]);

const productTypeSchema = z.enum(["StandardDomainValidatedSsl", "StandardDomainValidatedWildCardSsl"]);

const appServiceCertificateSchema = z
  .object({
    keyVaultId: z.string().optional().describe("Key Vault resource Id"),
    keyVaultSecretName: z.string().optional().describe("Key Vault secret name"),
    provisioningState: keyVaultSecretStatusSchema.optional().describe("Status of the Key Vault secret"),
  })
  .strict();

const certificateDetailsSchema = z
  .object({
    issuer: z.string().optional(),
    notAfter: z.string().optional(),
    notBefore: z.string().optional(),
    rawData: z.string().optional(),
    serialNumber: z.string().optional(),
    signatureAlgorithm: z.string().optional(),
    subject: z.string().optional(),
    thumbprint: z.string().optional(),
    version: z.number().int().optional(),
  })
  .strict();

const certificateOrderPropertiesSchema = z
  .object({
    appServiceCertificateNotRenewableReasons: z.array(notRenewableReasonSchema).optional(),
    autoRenew: z.boolean().optional().describe("Automatically renew the certificate when it expires"),
    certificates: z.record(appServiceCertificateSchema).optional().describe("State of the Key Vault secret"),
    csr: z.string().optional().describe("Last CSR that was created for this order"),
    distinguishedName: z.string().optional().describe("Certificate distinguished name"),
    domainVerificationToken: z.string().optional(),
    expirationTime: z.string().optional().describe("Certificate expiration time (date-time)"),
    intermediate: certificateDetailsSchema.optional(),
    isPrivateKeyExternal: z.boolean().optional(),
    keySize: z.number().int().optional().describe("Certificate key size, defaults to 2048"),
    lastCertificateIssuanceTime: z.string().optional(),
    nextAutoRenewalTimeStamp: z.string().optional(),
    productType: productTypeSchema.describe("Certificate product type"),
    provisioningState: provisioningStateSchema.optional(),
    root: certificateDetailsSchema.optional(),
    serialNumber: z.string().optional(),
    signedCertificate: certificateDetailsSchema.optional(),
    status: orderStatusSchema.optional(),
    validityInYears: z.number().int().min(1).max(3).optional().describe("Duration in years (1 to 3)"),
  })
  .strict();

const certificateOrderSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    location: z.string().min(1).describe("Resource location"),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: certificateOrderPropertiesSchema.optional(),
  })
  .strict();

const certificateOrderPatchSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: certificateOrderPropertiesSchema.optional(),
  })
  .strict();

const certificateResourceSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    location: z.string().min(1).describe("Resource location"),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: appServiceCertificateSchema.optional(),
  })
  .strict();

const certificatePatchSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: appServiceCertificateSchema.optional(),
  })
  .strict();

const reissueRequestSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        csr: z.string().optional().describe("CSR to be used for re-key operation"),
        delayExistingRevokeInHours: z.number().int().optional(),
        isPrivateKeyExternal: z.boolean().optional(),
        keySize: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const renewRequestSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        csr: z.string().optional(),
        isPrivateKeyExternal: z.boolean().optional(),
        keySize: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const nameIdentifierSchema = z
  .object({
    name: z.string().optional().describe("Name of the object, e.g. an email address"),
  })
  .strict();

const siteSealRequestSchema = z
  .object({
    lightTheme: z.boolean().optional().describe("Use the light color theme for the site seal"),
    locale: z.string().optional().describe("Locale of the site seal"),
  })
  .strict();

const subscriptionInputSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const orderInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    certificateOrderName: certificateOrderNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const certificateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    certificateOrderName: certificateOrderNameSchema,
    name: certificateNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const orderNameInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: orderNameSchema,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function defineTool<Schema extends z.ZodTypeAny, Out>(
  meta: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
    inputSchema: Schema;
  },
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    ...meta,
    handler: (input: unknown) => run(meta.inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "app_service_certificate_orders_list",
        description: `List all certificate orders in a subscription (GET ${ORDERS_SUBSCRIPTION}).`,
        method: "GET",
        path: ORDERS_SUBSCRIPTION,
        operationId: "AppServiceCertificateOrders_List",
        inputSchema: subscriptionInputSchema,
      },
      async (parsed): Promise<AppServiceCertificateOrderCollection> =>
        client.appServiceCertificateOrdersList({
          subscriptionId: parsed.subscriptionId,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_validate_purchase_information",
        description: `Validate information for a certificate order (POST ${VALIDATE_PURCHASE}).`,
        method: "POST",
        path: VALIDATE_PURCHASE,
        operationId: "AppServiceCertificateOrders_ValidatePurchaseInformation",
        inputSchema: z
          .object({
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
            body: certificateOrderSchema.describe("Information for a certificate order"),
          })
          .strict(),
      },
      async (parsed): Promise<void> =>
        client.appServiceCertificateOrdersValidatePurchaseInformation({
          subscriptionId: parsed.subscriptionId,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_list_by_resource_group",
        description: `Get certificate orders in a resource group (GET ${ORDERS_RESOURCE_GROUP}).`,
        method: "GET",
        path: ORDERS_RESOURCE_GROUP,
        operationId: "AppServiceCertificateOrders_ListByResourceGroup",
        inputSchema: resourceGroupInputSchema,
      },
      async (parsed): Promise<AppServiceCertificateOrderCollection> =>
        client.appServiceCertificateOrdersListByResourceGroup({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_delete",
        description: `Delete an existing certificate order (DELETE ${ORDER}).`,
        method: "DELETE",
        path: ORDER,
        operationId: "AppServiceCertificateOrders_Delete",
        inputSchema: orderInputSchema,
      },
      async (parsed): Promise<void> =>
        client.appServiceCertificateOrdersDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_get",
        description: `Get a certificate order (GET ${ORDER}).`,
        method: "GET",
        path: ORDER,
        operationId: "AppServiceCertificateOrders_Get",
        inputSchema: orderInputSchema,
      },
      async (parsed): Promise<AppServiceCertificateOrder> =>
        client.appServiceCertificateOrdersGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_update",
        description: `Create or update a certificate purchase order via PATCH (${ORDER}).`,
        method: "PATCH",
        path: ORDER,
        operationId: "AppServiceCertificateOrders_Update",
        inputSchema: orderInputSchema
          .extend({ body: certificateOrderPatchSchema.describe("Distinguished name to use for the order") })
          .strict(),
      },
      async (parsed): Promise<AppServiceCertificateOrder> =>
        client.appServiceCertificateOrdersUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_create_or_update",
        description: `Create or update a certificate purchase order via PUT (${ORDER}).`,
        method: "PUT",
        path: ORDER,
        operationId: "AppServiceCertificateOrders_CreateOrUpdate",
        inputSchema: orderInputSchema
          .extend({ body: certificateOrderSchema.describe("Distinguished name to use for the order") })
          .strict(),
      },
      async (parsed): Promise<AppServiceCertificateOrder> =>
        client.appServiceCertificateOrdersCreateOrUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_list_certificates",
        description: `List all certificates associated with a certificate order (GET ${ORDER_CERTIFICATES}).`,
        method: "GET",
        path: ORDER_CERTIFICATES,
        operationId: "AppServiceCertificateOrders_ListCertificates",
        inputSchema: orderInputSchema,
      },
      async (parsed): Promise<AppServiceCertificateCollection> =>
        client.appServiceCertificateOrdersListCertificates({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_delete_certificate",
        description: `Delete the certificate associated with a certificate order (DELETE ${ORDER_CERTIFICATE}).`,
        method: "DELETE",
        path: ORDER_CERTIFICATE,
        operationId: "AppServiceCertificateOrders_DeleteCertificate",
        inputSchema: certificateInputSchema,
      },
      async (parsed): Promise<void> =>
        client.appServiceCertificateOrdersDeleteCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_get_certificate",
        description: `Get the certificate associated with a certificate order (GET ${ORDER_CERTIFICATE}).`,
        method: "GET",
        path: ORDER_CERTIFICATE,
        operationId: "AppServiceCertificateOrders_GetCertificate",
        inputSchema: certificateInputSchema,
      },
      async (parsed): Promise<AppServiceCertificateResource> =>
        client.appServiceCertificateOrdersGetCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_update_certificate",
        description: `Create or update a certificate and associate it with a Key Vault secret via PATCH (${ORDER_CERTIFICATE}).`,
        method: "PATCH",
        path: ORDER_CERTIFICATE,
        operationId: "AppServiceCertificateOrders_UpdateCertificate",
        inputSchema: certificateInputSchema
          .extend({ body: certificatePatchSchema.describe("Key vault certificate resource Id") })
          .strict(),
      },
      async (parsed): Promise<AppServiceCertificateResource> =>
        client.appServiceCertificateOrdersUpdateCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_create_or_update_certificate",
        description: `Create or update a certificate and associate it with a Key Vault secret via PUT (${ORDER_CERTIFICATE}).`,
        method: "PUT",
        path: ORDER_CERTIFICATE,
        operationId: "AppServiceCertificateOrders_CreateOrUpdateCertificate",
        inputSchema: certificateInputSchema
          .extend({ body: certificateResourceSchema.describe("Key vault certificate resource Id") })
          .strict(),
      },
      async (parsed): Promise<AppServiceCertificateResource> =>
        client.appServiceCertificateOrdersCreateOrUpdateCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_reissue",
        description: `Reissue an existing certificate order (POST ${ORDER}/reissue).`,
        method: "POST",
        path: `${ORDER}/reissue`,
        operationId: "AppServiceCertificateOrders_Reissue",
        inputSchema: orderInputSchema
          .extend({ body: reissueRequestSchema.describe("Parameters for the reissue") })
          .strict(),
      },
      async (parsed): Promise<void> =>
        client.appServiceCertificateOrdersReissue({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_renew",
        description: `Renew an existing certificate order (POST ${ORDER}/renew).`,
        method: "POST",
        path: `${ORDER}/renew`,
        operationId: "AppServiceCertificateOrders_Renew",
        inputSchema: orderInputSchema
          .extend({ body: renewRequestSchema.describe("Renew parameters") })
          .strict(),
      },
      async (parsed): Promise<void> =>
        client.appServiceCertificateOrdersRenew({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_resend_email",
        description: `Resend certificate email (POST ${ORDER}/resendEmail).`,
        method: "POST",
        path: `${ORDER}/resendEmail`,
        operationId: "AppServiceCertificateOrders_ResendEmail",
        inputSchema: orderInputSchema,
      },
      async (parsed): Promise<void> =>
        client.appServiceCertificateOrdersResendEmail({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_resend_request_emails",
        description: `Verify domain ownership for this certificate order (POST ${ORDER}/resendRequestEmails).`,
        method: "POST",
        path: `${ORDER}/resendRequestEmails`,
        operationId: "AppServiceCertificateOrders_ResendRequestEmails",
        inputSchema: orderInputSchema
          .extend({ body: nameIdentifierSchema.describe("Email address") })
          .strict(),
      },
      async (parsed): Promise<void> =>
        client.appServiceCertificateOrdersResendRequestEmails({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_retrieve_site_seal",
        description: `Retrieve the site seal for a certificate order (POST ${ORDER}/retrieveSiteSeal).`,
        method: "POST",
        path: `${ORDER}/retrieveSiteSeal`,
        operationId: "AppServiceCertificateOrders_RetrieveSiteSeal",
        inputSchema: orderInputSchema
          .extend({ body: siteSealRequestSchema.describe("Site seal request") })
          .strict(),
      },
      async (parsed): Promise<SiteSeal> =>
        client.appServiceCertificateOrdersRetrieveSiteSeal({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_verify_domain_ownership",
        description: `Verify domain ownership for this certificate order (POST ${ORDER}/verifyDomainOwnership).`,
        method: "POST",
        path: `${ORDER}/verifyDomainOwnership`,
        operationId: "AppServiceCertificateOrders_VerifyDomainOwnership",
        inputSchema: orderInputSchema,
      },
      async (parsed): Promise<void> =>
        client.appServiceCertificateOrdersVerifyDomainOwnership({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_retrieve_certificate_actions",
        description: `Retrieve the list of certificate actions (POST ${ORDER_BY_NAME}/retrieveCertificateActions).`,
        method: "POST",
        path: `${ORDER_BY_NAME}/retrieveCertificateActions`,
        operationId: "AppServiceCertificateOrders_RetrieveCertificateActions",
        inputSchema: orderNameInputSchema,
      },
      async (parsed): Promise<CertificateOrderAction[]> =>
        client.appServiceCertificateOrdersRetrieveCertificateActions({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "app_service_certificate_orders_retrieve_email_history",
        description: `Retrieve email history (POST ${ORDER_BY_NAME}/retrieveEmailHistory).`,
        method: "POST",
        path: `${ORDER_BY_NAME}/retrieveEmailHistory`,
        operationId: "AppServiceCertificateOrders_RetrieveCertificateEmailHistory",
        inputSchema: orderNameInputSchema,
      },
      async (parsed): Promise<CertificateEmail[]> =>
        client.appServiceCertificateOrdersRetrieveCertificateEmailHistory({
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
