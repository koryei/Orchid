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
  type ClientOptions,
  type SiteSeal,
} from "./client";
import { assertSafeInput, redactSecret, sanitizeJsonValue } from "./guards";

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

/** Semantic MCP server exposing every operation of the certificate orders API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-appservicecertificateorders-2015-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const ORDERS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/certificateOrders";
const VALIDATE_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation";
const GROUP_ORDERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders";
const ORDER_PATH = `${GROUP_ORDERS_PATH}/{certificateOrderName}`;
const CERTIFICATES_PATH = `${ORDER_PATH}/certificates`;
const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/{name}`;
const NAMED_ORDER_PATH = `${GROUP_ORDERS_PATH}/{name}`;

/** Single path segment: no traversal, no separators, no control characters. */
const TRAVERSAL_PATTERN = /\.\.|\/|\\|%2e|%2f|%5c|[\u0000-\u001f\u007f]/i;

function safeSegment(schema: z.ZodString, label: string) {
  return schema.refine((value) => !TRAVERSAL_PATTERN.test(value), {
    message: `${label} must not contain path traversal or control characters`,
  });
}

const subscriptionIdSchema = safeSegment(z.string().min(1).max(64), "subscriptionId").describe(
  "Your Azure subscription ID. This is a GUID-formatted string."
);

const resourceGroupNameSchema = safeSegment(z.string().min(1).max(90), "resourceGroupName").describe(
  "Name of the resource group to which the resource belongs."
);

const certificateOrderNameSchema = safeSegment(
  z.string().min(1).max(256),
  "certificateOrderName"
).describe("Name of the certificate order.");

const certificateNameSchema = safeSegment(z.string().min(1).max(256), "name").describe(
  "Name of the certificate."
);

const apiVersionSchema = z
  .string()
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "api-version must look like 2015-08-01")
  .optional()
  .describe("API version override, defaults to 2015-08-01.");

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
    version: z.number().optional(),
  })
  .strict();

const appServiceCertificateSchema = z
  .object({
    keyVaultId: z.string().optional().describe("Key Vault resource Id."),
    keyVaultSecretName: z.string().optional().describe("Key Vault secret name."),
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
      .describe("Status of the Key Vault secret."),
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
    autoRenew: z.boolean().optional().describe("Whether the certificate is renewed automatically."),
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
    productType: z
      .enum(["StandardDomainValidatedSsl", "StandardDomainValidatedWildCardSsl"])
      .optional(),
    provisioningState: z
      .enum(["Succeeded", "Failed", "Canceled", "InProgress", "Deleting"])
      .optional(),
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

const orderSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: orderPropertiesSchema.optional(),
  })
  .strict();

const orderPatchSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: orderPropertiesSchema.optional(),
  })
  .strict();

const certificateResourceSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    location: z.string().min(1).describe("Resource location."),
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

const reissueSchema = z
  .object({
    id: z.string().optional(),
    kind: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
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

const emailAddressSchema = z
  .object({
    name: z.string().optional().describe("Email address."),
  })
  .strict();

const siteSealRequestSchema = z
  .object({
    lightTheme: z.boolean().optional(),
    locale: z.string().optional(),
  })
  .strict();

const subscriptionInput = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const orderInput = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    certificateOrderName: certificateOrderNameSchema,
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const certificateInput = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    certificateOrderName: certificateOrderNameSchema,
    name: certificateNameSchema,
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namedOrderInput = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    name: certificateOrderNameSchema,
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

type SubscriptionInput = z.infer<typeof subscriptionInput>;
type OrderInput = z.infer<typeof orderInput>;
type CertificateInput = z.infer<typeof certificateInput>;
type NamedOrderInput = z.infer<typeof namedOrderInput>;

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(sanitizeJsonValue(data));
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecret(raw, undefined);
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
    assertSafeInput(input);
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
  const validateInput = subscriptionInput
    .extend({ body: orderSchema.describe("Information for a certificate order.") })
    .strict();
  const createOrUpdateInput = orderInput
    .extend({ body: orderSchema.describe("Distinguished name to use for the certificate order.") })
    .strict();
  const updateInput = orderInput
    .extend({ body: orderPatchSchema.describe("Distinguished name to use for the certificate order.") })
    .strict();
  const createCertificateInput = certificateInput
    .extend({ body: certificateResourceSchema.describe("Key vault certificate resource Id.") })
    .strict();
  const updateCertificateInput = certificateInput
    .extend({ body: certificatePatchSchema.describe("Key vault certificate resource Id.") })
    .strict();
  const reissueInput = orderInput
    .extend({ body: reissueSchema.describe("Parameters for the reissue.") })
    .strict();
  const renewInput = orderInput
    .extend({ body: renewSchema.describe("Renew parameters.") })
    .strict();
  const resendRequestEmailsInput = orderInput
    .extend({ body: emailAddressSchema.describe("Email address.") })
    .strict();
  const siteSealInput = orderInput
    .extend({ body: siteSealRequestSchema.describe("Site seal request.") })
    .strict();

  function tool<Schema extends z.ZodTypeAny, Out>(
    name: string,
    description: string,
    method: string,
    path: string,
    operationId: string,
    schema: Schema,
    execute: (parsed: z.infer<Schema>) => Promise<Out>
  ): McpTool<Schema> {
    return {
      name,
      description,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: (input) => run(schema, input, execute),
    };
  }

  const orderOptions = (parsed: { apiVersion?: string }) => ({ apiVersion: parsed.apiVersion });

  return [
    tool(
      "app_service_certificate_orders_list",
      `List all certificate orders in a subscription (GET ${ORDERS_PATH}).`,
      "GET",
      ORDERS_PATH,
      "AppServiceCertificateOrders_List",
      subscriptionInput,
      (parsed: SubscriptionInput): Promise<AppServiceCertificateOrderCollection> =>
        client.list(parsed.subscriptionId, orderOptions(parsed))
    ),
    tool(
      "app_service_certificate_orders_validate_purchase_information",
      `Validate information for a certificate order (POST ${VALIDATE_PATH}).`,
      "POST",
      VALIDATE_PATH,
      "AppServiceCertificateOrders_ValidatePurchaseInformation",
      validateInput,
      (parsed) =>
        client.validatePurchaseInformation(parsed.subscriptionId, parsed.body, orderOptions(parsed))
    ),
    tool(
      "app_service_certificate_orders_list_by_resource_group",
      `Get certificate orders in a resource group (GET ${GROUP_ORDERS_PATH}).`,
      "GET",
      GROUP_ORDERS_PATH,
      "AppServiceCertificateOrders_ListByResourceGroup",
      z
        .object({
          resourceGroupName: resourceGroupNameSchema,
          subscriptionId: subscriptionIdSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      (parsed) =>
        client.listByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId, orderOptions(parsed))
    ),
    tool(
      "app_service_certificate_orders_get",
      `Get a certificate order (GET ${ORDER_PATH}).`,
      "GET",
      ORDER_PATH,
      "AppServiceCertificateOrders_Get",
      orderInput,
      (parsed: OrderInput): Promise<AppServiceCertificateOrder> =>
        client.get(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.subscriptionId,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_create_or_update",
      `Create or update a certificate purchase order (PUT ${ORDER_PATH}).`,
      "PUT",
      ORDER_PATH,
      "AppServiceCertificateOrders_CreateOrUpdate",
      createOrUpdateInput,
      (parsed): Promise<AppServiceCertificateOrder> =>
        client.createOrUpdate(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.subscriptionId,
          parsed.body,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_update",
      `Create or update a certificate purchase order (PATCH ${ORDER_PATH}).`,
      "PATCH",
      ORDER_PATH,
      "AppServiceCertificateOrders_Update",
      updateInput,
      (parsed): Promise<AppServiceCertificateOrder> =>
        client.update(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.subscriptionId,
          parsed.body,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_delete",
      `Delete an existing certificate order (DELETE ${ORDER_PATH}).`,
      "DELETE",
      ORDER_PATH,
      "AppServiceCertificateOrders_Delete",
      orderInput,
      (parsed: OrderInput) =>
        client.delete(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.subscriptionId,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_list_certificates",
      `List all certificates associated with a certificate order (GET ${CERTIFICATES_PATH}).`,
      "GET",
      CERTIFICATES_PATH,
      "AppServiceCertificateOrders_ListCertificates",
      orderInput,
      (parsed: OrderInput): Promise<AppServiceCertificateCollection> =>
        client.listCertificates(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.subscriptionId,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_get_certificate",
      `Get the certificate associated with a certificate order (GET ${CERTIFICATE_PATH}).`,
      "GET",
      CERTIFICATE_PATH,
      "AppServiceCertificateOrders_GetCertificate",
      certificateInput,
      (parsed: CertificateInput): Promise<AppServiceCertificateResource> =>
        client.getCertificate(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.name,
          parsed.subscriptionId,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_create_or_update_certificate",
      `Create or update a certificate and associate it with a key vault secret (PUT ${CERTIFICATE_PATH}).`,
      "PUT",
      CERTIFICATE_PATH,
      "AppServiceCertificateOrders_CreateOrUpdateCertificate",
      createCertificateInput,
      (parsed): Promise<AppServiceCertificateResource> =>
        client.createOrUpdateCertificate(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.name,
          parsed.subscriptionId,
          parsed.body,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_update_certificate",
      `Update a certificate and associate it with a key vault secret (PATCH ${CERTIFICATE_PATH}).`,
      "PATCH",
      CERTIFICATE_PATH,
      "AppServiceCertificateOrders_UpdateCertificate",
      updateCertificateInput,
      (parsed): Promise<AppServiceCertificateResource> =>
        client.updateCertificate(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.name,
          parsed.subscriptionId,
          parsed.body,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_delete_certificate",
      `Delete the certificate associated with a certificate order (DELETE ${CERTIFICATE_PATH}).`,
      "DELETE",
      CERTIFICATE_PATH,
      "AppServiceCertificateOrders_DeleteCertificate",
      certificateInput,
      (parsed: CertificateInput) =>
        client.deleteCertificate(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.name,
          parsed.subscriptionId,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_reissue",
      `Reissue an existing certificate order (POST ${ORDER_PATH}/reissue).`,
      "POST",
      `${ORDER_PATH}/reissue`,
      "AppServiceCertificateOrders_Reissue",
      reissueInput,
      (parsed) =>
        client.reissue(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.subscriptionId,
          parsed.body,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_renew",
      `Renew an existing certificate order (POST ${ORDER_PATH}/renew).`,
      "POST",
      `${ORDER_PATH}/renew`,
      "AppServiceCertificateOrders_Renew",
      renewInput,
      (parsed) =>
        client.renew(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.subscriptionId,
          parsed.body,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_resend_email",
      `Resend certificate email (POST ${ORDER_PATH}/resendEmail).`,
      "POST",
      `${ORDER_PATH}/resendEmail`,
      "AppServiceCertificateOrders_ResendEmail",
      orderInput,
      (parsed: OrderInput) =>
        client.resendEmail(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.subscriptionId,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_resend_request_emails",
      `Verify domain ownership for this certificate order (POST ${ORDER_PATH}/resendRequestEmails).`,
      "POST",
      `${ORDER_PATH}/resendRequestEmails`,
      "AppServiceCertificateOrders_ResendRequestEmails",
      resendRequestEmailsInput,
      (parsed) =>
        client.resendRequestEmails(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.subscriptionId,
          parsed.body,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_retrieve_site_seal",
      `Verify domain ownership for this certificate order (POST ${ORDER_PATH}/retrieveSiteSeal).`,
      "POST",
      `${ORDER_PATH}/retrieveSiteSeal`,
      "AppServiceCertificateOrders_RetrieveSiteSeal",
      siteSealInput,
      (parsed): Promise<SiteSeal> =>
        client.retrieveSiteSeal(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.subscriptionId,
          parsed.body,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_verify_domain_ownership",
      `Verify domain ownership for this certificate order (POST ${ORDER_PATH}/verifyDomainOwnership).`,
      "POST",
      `${ORDER_PATH}/verifyDomainOwnership`,
      "AppServiceCertificateOrders_VerifyDomainOwnership",
      orderInput,
      (parsed: OrderInput) =>
        client.verifyDomainOwnership(
          parsed.resourceGroupName,
          parsed.certificateOrderName,
          parsed.subscriptionId,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_retrieve_certificate_actions",
      `Retrieve the list of certificate actions (POST ${NAMED_ORDER_PATH}/retrieveCertificateActions).`,
      "POST",
      `${NAMED_ORDER_PATH}/retrieveCertificateActions`,
      "AppServiceCertificateOrders_RetrieveCertificateActions",
      namedOrderInput,
      (parsed: NamedOrderInput): Promise<CertificateOrderAction[]> =>
        client.retrieveCertificateActions(
          parsed.resourceGroupName,
          parsed.name,
          parsed.subscriptionId,
          orderOptions(parsed)
        )
    ),
    tool(
      "app_service_certificate_orders_retrieve_certificate_email_history",
      `Retrieve email history (POST ${NAMED_ORDER_PATH}/retrieveEmailHistory).`,
      "POST",
      `${NAMED_ORDER_PATH}/retrieveEmailHistory`,
      "AppServiceCertificateOrders_RetrieveCertificateEmailHistory",
      namedOrderInput,
      (parsed: NamedOrderInput): Promise<CertificateEmail[]> =>
        client.retrieveCertificateEmailHistory(
          parsed.resourceGroupName,
          parsed.name,
          parsed.subscriptionId,
          orderOptions(parsed)
        )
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
