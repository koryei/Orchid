import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ARM API version query parameter, e.g. 2019-08-01");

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

const appServiceCertificateSchema = z
  .object({
    keyVaultId: z.string().optional().describe("Key Vault resource Id"),
    keyVaultSecretName: z.string().optional().describe("Key Vault secret name"),
    provisioningState: z
      .enum([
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
      ])
      .optional()
      .describe("Status of the Key Vault secret"),
  })
  .strict();

const orderPropertiesSchema = z
  .object({
    appServiceCertificateNotRenewableReasons: z
      .array(
        z.enum([
          "RegistrationStatusNotSupportedForRenewal",
          "ExpirationNotInRenewalTimeRange",
          "SubscriptionNotActive",
        ])
      )
      .optional(),
    autoRenew: z.boolean().optional(),
    certificates: z.record(appServiceCertificateSchema).optional(),
    csr: z.string().optional(),
    distinguishedName: z.string().optional(),
    domainVerificationToken: z.string().optional(),
    expirationTime: z.string().optional(),
    intermediate: certificateDetailsSchema.optional(),
    isPrivateKeyExternal: z.boolean().optional(),
    keySize: z.number().int().optional(),
    lastCertificateIssuanceTime: z.string().optional(),
    nextAutoRenewalTimeStamp: z.string().optional(),
    productType: z.enum(["StandardDomainValidatedSsl", "StandardDomainValidatedWildCardSsl"]).optional(),
    provisioningState: z.enum(["Succeeded", "Failed", "Canceled", "InProgress", "Deleting"]).optional(),
    root: certificateDetailsSchema.optional(),
    serialNumber: z.string().optional(),
    signedCertificate: certificateDetailsSchema.optional(),
    status: z
      .enum([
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
      ])
      .optional(),
    validityInYears: z.number().int().min(1).max(3).optional(),
  })
  .strict();

const resourceFields = {
  id: z.string().optional(),
  kind: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
};

const orderSchema = z
  .object({
    ...resourceFields,
    location: z.string().describe("Resource location"),
    tags: z.record(z.string()).optional(),
    properties: orderPropertiesSchema.optional(),
  })
  .strict();

const orderPatchSchema = z
  .object({
    ...resourceFields,
    properties: orderPropertiesSchema.optional(),
  })
  .strict();

const certificateResourceSchema = z
  .object({
    ...resourceFields,
    location: z.string().describe("Resource location"),
    tags: z.record(z.string()).optional(),
    properties: appServiceCertificateSchema.optional(),
  })
  .strict();

const certificatePatchSchema = z
  .object({
    ...resourceFields,
    properties: appServiceCertificateSchema.optional(),
  })
  .strict();

const reissueSchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        csr: z.string().optional(),
        delayExistingRevokeInHours: z.number().int().optional(),
        isPrivateKeyExternal: z.boolean().optional(),
        keySize: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const renewSchema = z
  .object({
    ...resourceFields,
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

const siteSealRequestSchema = z
  .object({
    lightTheme: z.boolean().optional().describe("Use the light color theme for the site seal"),
    locale: z.string().optional().describe("Locale of the site seal"),
  })
  .strict();

const emailRequestSchema = z
  .object({ name: z.string().optional().describe("Email address") })
  .strict();

const subscriptionInput = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const orderInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    certificateOrderName: certificateOrderNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const orderNameInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: orderNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const certificateInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    certificateOrderName: certificateOrderNameSchema,
    name: certificateNameSchema,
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

const bodyInput = <Body extends z.ZodTypeAny, Extra extends z.ZodRawShape>(
  extra: Extra,
  body: Body
): z.ZodObject<Extra & { body: Body }> => z.object({ ...extra, body }).strict();

const orderBodyInput = (body: z.ZodTypeAny): z.ZodTypeAny =>
  bodyInput(
    {
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      certificateOrderName: certificateOrderNameSchema,
      apiVersion: apiVersionSchema,
    },
    body
  );

const certificateBodyInput = (body: z.ZodTypeAny): z.ZodTypeAny =>
  bodyInput(
    {
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      certificateOrderName: certificateOrderNameSchema,
      name: certificateNameSchema,
      apiVersion: apiVersionSchema,
    },
    body
  );

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const validateInput = orderBodyInput(orderSchema);
  const createOrderInput = orderBodyInput(orderSchema);
  const updateOrderInput = orderBodyInput(orderPatchSchema);
  const createCertificateInput = certificateBodyInput(certificateResourceSchema);
  const updateCertificateInput = certificateBodyInput(certificatePatchSchema);
  const reissueInput = orderBodyInput(reissueSchema);
  const renewInput = orderBodyInput(renewSchema);
  const resendEmailsInput = orderBodyInput(emailRequestSchema);
  const siteSealInput = orderBodyInput(siteSealRequestSchema);

  return [
    opTool({
      name: "certificate_orders_list",
      description: `List all certificate orders in a subscription from GET ${SUB_PATH}/certificateOrders.`,
      method: "GET",
      path: `${SUB_PATH}/certificateOrders`,
      operationId: "AppServiceCertificateOrders_List",
      schema: subscriptionInput,
      execute: (parsed) => client.listOrders({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion }),
    }),
    opTool({
      name: "certificate_orders_validate_purchase_information",
      description: `Validate information for a certificate order from POST ${SUB_PATH}/validateCertificateRegistrationInformation.`,
      method: "POST",
      path: `${SUB_PATH}/validateCertificateRegistrationInformation`,
      operationId: "AppServiceCertificateOrders_ValidatePurchaseInformation",
      schema: validateInput,
      execute: (parsed) =>
        client.validatePurchaseInformation({
          subscriptionId: parsed.subscriptionId,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    opTool({
      name: "certificate_orders_list_by_resource_group",
      description: `Get certificate orders in a resource group from GET ${RG_PATH}/certificateOrders.`,
      method: "GET",
      path: `${RG_PATH}/certificateOrders`,
      operationId: "AppServiceCertificateOrders_ListByResourceGroup",
      schema: resourceGroupInput,
      execute: (parsed) =>
        client.listOrdersByResourceGroup({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    opTool({
      name: "certificate_orders_get",
      description: `Get a certificate order from GET ${ORDER_PATH}.`,
      method: "GET",
      path: ORDER_PATH,
      operationId: "AppServiceCertificateOrders_Get",
      schema: orderInput,
      execute: (parsed) =>
        client.getOrder({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    opTool({
      name: "certificate_orders_create_or_update",
      description: `Create or update a certificate purchase order from PUT ${ORDER_PATH}.`,
      method: "PUT",
      path: ORDER_PATH,
      operationId: "AppServiceCertificateOrders_CreateOrUpdate",
      schema: createOrderInput,
      execute: (parsed) =>
        client.createOrUpdateOrder({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    opTool({
      name: "certificate_orders_update",
      description: `Create or update a certificate purchase order from PATCH ${ORDER_PATH}.`,
      method: "PATCH",
      path: ORDER_PATH,
      operationId: "AppServiceCertificateOrders_Update",
      schema: updateOrderInput,
      execute: (parsed) =>
        client.updateOrder({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    opTool({
      name: "certificate_orders_delete",
      description: `Delete an existing certificate order from DELETE ${ORDER_PATH}.`,
      method: "DELETE",
      path: ORDER_PATH,
      operationId: "AppServiceCertificateOrders_Delete",
      schema: orderInput,
      execute: (parsed) =>
        client.deleteOrder({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    opTool({
      name: "certificate_orders_list_certificates",
      description: `List all certificates associated with a certificate order from GET ${ORDER_PATH}/certificates.`,
      method: "GET",
      path: `${ORDER_PATH}/certificates`,
      operationId: "AppServiceCertificateOrders_ListCertificates",
      schema: orderInput,
      execute: (parsed) =>
        client.listCertificates({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    opTool({
      name: "certificate_orders_get_certificate",
      description: `Get the certificate associated with a certificate order from GET ${CERT_PATH}.`,
      method: "GET",
      path: CERT_PATH,
      operationId: "AppServiceCertificateOrders_GetCertificate",
      schema: certificateInput,
      execute: (parsed) =>
        client.getCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
        }),
    }),
    opTool({
      name: "certificate_orders_create_or_update_certificate",
      description: `Create or update a certificate and associate it with a key vault secret from PUT ${CERT_PATH}.`,
      method: "PUT",
      path: CERT_PATH,
      operationId: "AppServiceCertificateOrders_CreateOrUpdateCertificate",
      schema: createCertificateInput,
      execute: (parsed) =>
        client.createOrUpdateCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    opTool({
      name: "certificate_orders_update_certificate",
      description: `Create or update a certificate and associate it with a key vault secret from PATCH ${CERT_PATH}.`,
      method: "PATCH",
      path: CERT_PATH,
      operationId: "AppServiceCertificateOrders_UpdateCertificate",
      schema: updateCertificateInput,
      execute: (parsed) =>
        client.updateCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    opTool({
      name: "certificate_orders_delete_certificate",
      description: `Delete the certificate associated with a certificate order from DELETE ${CERT_PATH}.`,
      method: "DELETE",
      path: CERT_PATH,
      operationId: "AppServiceCertificateOrders_DeleteCertificate",
      schema: certificateInput,
      execute: (parsed) =>
        client.deleteCertificate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
        }),
    }),
    opTool({
      name: "certificate_orders_reissue",
      description: `Reissue an existing certificate order from POST ${ORDER_PATH}/reissue.`,
      method: "POST",
      path: `${ORDER_PATH}/reissue`,
      operationId: "AppServiceCertificateOrders_Reissue",
      schema: reissueInput,
      execute: (parsed) =>
        client.reissue({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    opTool({
      name: "certificate_orders_renew",
      description: `Renew an existing certificate order from POST ${ORDER_PATH}/renew.`,
      method: "POST",
      path: `${ORDER_PATH}/renew`,
      operationId: "AppServiceCertificateOrders_Renew",
      schema: renewInput,
      execute: (parsed) =>
        client.renew({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    opTool({
      name: "certificate_orders_resend_email",
      description: `Resend certificate email from POST ${ORDER_PATH}/resendEmail.`,
      method: "POST",
      path: `${ORDER_PATH}/resendEmail`,
      operationId: "AppServiceCertificateOrders_ResendEmail",
      schema: orderInput,
      execute: (parsed) =>
        client.resendEmail({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    opTool({
      name: "certificate_orders_resend_request_emails",
      description: `Verify domain ownership for this certificate order from POST ${ORDER_PATH}/resendRequestEmails.`,
      method: "POST",
      path: `${ORDER_PATH}/resendRequestEmails`,
      operationId: "AppServiceCertificateOrders_ResendRequestEmails",
      schema: resendEmailsInput,
      execute: (parsed) =>
        client.resendRequestEmails({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    opTool({
      name: "certificate_orders_retrieve_site_seal",
      description: `Verify domain ownership and build the site seal from POST ${ORDER_PATH}/retrieveSiteSeal.`,
      method: "POST",
      path: `${ORDER_PATH}/retrieveSiteSeal`,
      operationId: "AppServiceCertificateOrders_RetrieveSiteSeal",
      schema: siteSealInput,
      execute: (parsed) =>
        client.retrieveSiteSeal({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
          body: parsed.body,
        }),
    }),
    opTool({
      name: "certificate_orders_verify_domain_ownership",
      description: `Verify domain ownership for this certificate order from POST ${ORDER_PATH}/verifyDomainOwnership.`,
      method: "POST",
      path: `${ORDER_PATH}/verifyDomainOwnership`,
      operationId: "AppServiceCertificateOrders_VerifyDomainOwnership",
      schema: orderInput,
      execute: (parsed) =>
        client.verifyDomainOwnership({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          certificateOrderName: parsed.certificateOrderName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    opTool({
      name: "certificate_orders_retrieve_certificate_actions",
      description: `Retrieve the list of certificate actions from POST ${NAME_PATH}/retrieveCertificateActions.`,
      method: "POST",
      path: `${NAME_PATH}/retrieveCertificateActions`,
      operationId: "AppServiceCertificateOrders_RetrieveCertificateActions",
      schema: orderNameInput,
      execute: (parsed) =>
        client.retrieveCertificateActions({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
        }),
    }),
    opTool({
      name: "certificate_orders_retrieve_email_history",
      description: `Retrieve email history from POST ${NAME_PATH}/retrieveEmailHistory.`,
      method: "POST",
      path: `${NAME_PATH}/retrieveEmailHistory`,
      operationId: "AppServiceCertificateOrders_RetrieveCertificateEmailHistory",
      schema: orderNameInput,
      execute: (parsed) =>
        client.retrieveEmailHistory({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
        }),
    }),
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
