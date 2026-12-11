import { z } from "zod";
import { IotDpsClient, type ClientOptions } from "./client.js";
import {
  MAX_PATH_TEXT,
  MAX_QUERY_TEXT,
  MAX_TEXT,
  assertSafeObject,
  isForbiddenKey,
  redactSecrets,
} from "./security.js";

const CRLF_OR_NUL = /[\r\n\u0000]/;
const UNSAFE_PATH = /\.\.|\\|[\r\n\u0000]|%2e|%2f|%5c/i;

/** Path parameter that cannot escape its segment or smuggle a header. */
function pathParam(label: string, max: number = MAX_PATH_TEXT): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !UNSAFE_PATH.test(value), {
      message: `${label} contains an unsafe path segment`,
    });
}

/** Bounded text that can never carry a CRLF header split. */
function text(label: string, max: number = MAX_QUERY_TEXT): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !CRLF_OR_NUL.test(value), {
      message: `${label} must not contain CR, LF or NUL characters`,
    });
}

/**
 * Wraps a schema with a bounded, prototype-pollution aware traversal so a
 * hostile payload (deep nesting, huge strings, __proto__ keys) is refused
 * before it can reach a handler.
 */
function bounded<S extends z.ZodTypeAny>(schema: S): z.ZodType<z.output<S>> {
  const refined = schema.superRefine((value: unknown, ctx) => {
    try {
      assertSafeObject(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "unsafe input",
      });
    }
  });
  return refined as unknown as z.ZodType<z.output<S>>;
}

/** Object schema that rejects prototype-polluting keys and unknown fields. */
function strictObject<T extends z.ZodRawShape>(shape: T): z.ZodType<z.output<z.ZodObject<T>>> {
  const base = z
    .object(shape)
    .strict()
    .refine((value) => !Object.keys(value).some(isForbiddenKey), {
      message: "payload contains a forbidden key",
    });
  return bounded(base);
}

const subscriptionId = pathParam("subscriptionId").describe("The subscription identifier.");
const resourceGroupName = pathParam("resourceGroupName").describe("Resource group identifier.");
const provisioningServiceName = pathParam("provisioningServiceName").describe(
  "Name of the provisioning service."
);
const certificateName = pathParam("certificateName", 256).describe("The logical name of the certificate.");
const ifMatch = text("ifMatch").describe("ETag of the certificate.");
const asyncinfo = text("asyncinfo").describe(
  "Async header used to poll on the status of the operation, obtained while creating it."
);

const certificateQueryShape = {
  certificateCommonName: text("certificateCommonName").optional().describe("Common Name of the certificate."),
  certificateRawBytes: text("certificateRawBytes", MAX_TEXT).optional().describe("Raw data within the certificate."),
  certificateIsVerified: z
    .boolean()
    .optional()
    .describe("Indicates if the certificate has been verified by the owner of the private key."),
  certificatePurpose: z
    .enum(["clientAuthentication", "serverAuthentication"])
    .optional()
    .describe("A description that mentions the purpose of the certificate."),
  certificateCreated: text("certificateCreated").optional().describe("Time the certificate is created."),
  certificateLastUpdated: text("certificateLastUpdated").optional().describe("Time the certificate was last updated."),
  certificateHasPrivateKey: z
    .boolean()
    .optional()
    .describe("Indicates if the certificate contains a private key."),
  certificateNonce: text("certificateNonce").optional().describe(
    "Random number generated to indicate Proof of Possession."
  ),
};

const sharedAccessRuleSchema = strictObject({
  keyName: z.string().max(MAX_QUERY_TEXT).describe("Name of the key."),
  primaryKey: z.string().max(MAX_TEXT).optional().describe("Primary SAS key value."),
  rights: z
    .enum([
      "ServiceConfig",
      "EnrollmentRead",
      "EnrollmentWrite",
      "DeviceConnect",
      "RegistrationStatusRead",
      "RegistrationStatusWrite",
    ])
    .describe("Rights that this key has."),
  secondaryKey: z.string().max(MAX_TEXT).optional().describe("Secondary SAS key value."),
});

const iotHubDefinitionSchema = strictObject({
  allocationWeight: z.number().int().optional().describe("Allocation weight of the IoT hub."),
  applyAllocationPolicy: z.boolean().optional().describe("Whether to apply the allocation policy."),
  connectionString: z.string().max(MAX_TEXT).describe("Connection string of the IoT hub."),
  location: z.string().max(MAX_QUERY_TEXT).describe("ARM region of the IoT hub."),
  name: z.string().max(MAX_QUERY_TEXT).optional().describe("Host name of the IoT hub."),
});

const safeTags = z
  .record(z.string().max(MAX_QUERY_TEXT))
  .refine((tags) => !Object.keys(tags).some(isForbiddenKey), {
    message: "tags contain a forbidden key",
  })
  .refine((tags) => Object.keys(tags).length <= 256, { message: "too many tags" });

const provisioningServiceDescriptionSchema = strictObject({
  location: z.string().max(MAX_QUERY_TEXT).describe("The resource location."),
  tags: safeTags.optional().describe("The resource tags."),
  etag: z.string().max(MAX_QUERY_TEXT).optional().describe("The Etag of the provisioning service."),
  properties: strictObject({
    allocationPolicy: z
      .enum(["Hashed", "GeoLatency", "Static"])
      .optional()
      .describe("Allocation policy used by this provisioning service."),
    authorizationPolicies: z.array(sharedAccessRuleSchema).max(64).optional().describe("Shared access policies."),
    iotHubs: z.array(iotHubDefinitionSchema).max(64).optional().describe("IoT hubs linked to this service."),
    provisioningState: z.string().max(MAX_QUERY_TEXT).optional().describe("The ARM provisioning state."),
    state: z
      .enum([
        "Activating",
        "Active",
        "Deleting",
        "Deleted",
        "ActivationFailed",
        "DeletionFailed",
        "Transitioning",
        "Suspending",
        "Suspended",
        "Resuming",
        "FailingOver",
        "FailoverFailed",
      ])
      .optional()
      .describe("Current state of the provisioning service."),
  }).describe("Properties of the provisioning service."),
  sku: strictObject({
    capacity: z.number().int().optional().describe("Number of services allowed in the subscription."),
    name: z.enum(["S1"]).optional().describe("SKU name."),
    tier: z.string().max(MAX_QUERY_TEXT).optional().describe("Pricing tier of the provisioning service."),
  }).describe("SKU information for the provisioning service."),
});

const certificateBodySchema = strictObject({
  certificate: z
    .string()
    .max(MAX_TEXT)
    .optional()
    .describe("Base-64 representation of the X509 leaf certificate .cer file or .pem file content."),
});

const verificationCodeRequestSchema = strictObject({
  certificate: z.string().max(MAX_TEXT).optional().describe("Certificate to generate a verification code for."),
});

const serviceScope = { subscriptionId, resourceGroupName, provisioningServiceName };
const certificateScope = { ...serviceScope, certificateName };

export const OperationsListInput = bounded(z.object({}).strict());
export const CheckNameAvailabilityInput = strictObject({
  subscriptionId,
  body: strictObject({ name: z.string().max(MAX_QUERY_TEXT).describe("The name of the provisioning service to check.") })
    .describe("Name to check for availability."),
});
export const ListBySubscriptionInput = strictObject({ subscriptionId });
export const ListByResourceGroupInput = strictObject({ subscriptionId, resourceGroupName });
export const DeleteProvisioningServiceInput = strictObject(serviceScope);
export const GetProvisioningServiceInput = strictObject(serviceScope);
export const CreateOrUpdateProvisioningServiceInput = strictObject({
  ...serviceScope,
  body: provisioningServiceDescriptionSchema,
});
export const ListCertificatesInput = strictObject(serviceScope);
export const DeleteCertificateInput = strictObject({ ...certificateScope, ifMatch, ...certificateQueryShape });
export const GetCertificateInput = strictObject({ ...certificateScope, ifMatch: ifMatch.optional() });
export const CreateOrUpdateCertificateInput = strictObject({
  ...certificateScope,
  ifMatch: ifMatch.optional(),
  body: certificateBodySchema,
});
export const GenerateVerificationCodeInput = strictObject({ ...certificateScope, ifMatch, ...certificateQueryShape });
export const VerifyCertificateInput = strictObject({
  ...certificateScope,
  ifMatch,
  ...certificateQueryShape,
  body: verificationCodeRequestSchema,
});
export const GetKeysForKeyNameInput = strictObject({ ...serviceScope, keyName: pathParam("keyName") });
export const ListKeysInput = strictObject(serviceScope);
export const GetOperationResultInput = strictObject({
  ...serviceScope,
  operationId: pathParam("operationId"),
  asyncinfo,
});
export const ListValidSkusInput = strictObject(serviceScope);
export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}";
const CERTIFICATE_PATH = `${SERVICE_PATH}/certificates/{certificateName}`;

/** Rejects hostile input before it reaches the SDK, without echoing values. */
async function guard<T>(schema: z.ZodType<T>, input: unknown, run: (value: T) => Promise<unknown>) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const keys = parsed.error.issues.map((issue) => issue.path.join(".") || "input");
    throw new Error(`Invalid MCP tool input: ${redactSecrets([...new Set(keys)].slice(0, 8).join(", "))}`);
  }
  try {
    return await run(parsed.data);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(redactSecrets(message));
  }
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new IotDpsClient(options);
  return [
    {
      name: "iotdps_operations_list",
      description: "Lists all of the available Microsoft.Devices REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Devices/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(OperationsListInput, input, () => client.listOperations()),
    },
    {
      name: "iotdps_check_name_availability",
      description: "Checks if a provisioning service name is available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability",
      operationId: "IotDpsResource_CheckNameAvailability",
      inputSchema: CheckNameAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(CheckNameAvailabilityInput, input, (value) => client.checkNameAvailability(value)),
    },
    {
      name: "iotdps_list_by_subscription",
      description: "Gets all the provisioning services in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices",
      operationId: "IotDpsResource_ListBySubscription",
      inputSchema: ListBySubscriptionInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(ListBySubscriptionInput, input, (value) => client.listBySubscription(value)),
    },
    {
      name: "iotdps_list_by_resource_group",
      description: "Gets a list of all provisioning services in the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices",
      operationId: "IotDpsResource_ListByResourceGroup",
      inputSchema: ListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(ListByResourceGroupInput, input, (value) => client.listByResourceGroup(value)),
    },
    {
      name: "iotdps_delete_provisioning_service",
      description: "Deletes a provisioning service.",
      method: "DELETE",
      path: SERVICE_PATH,
      operationId: "IotDpsResource_Delete",
      inputSchema: DeleteProvisioningServiceInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(DeleteProvisioningServiceInput, input, async (value) => {
          await client.deleteProvisioningService(value);
          return { deleted: true };
        }),
    },
    {
      name: "iotdps_get_provisioning_service",
      description: "Gets the non-security related metadata of the provisioning service.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "IotDpsResource_Get",
      inputSchema: GetProvisioningServiceInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(GetProvisioningServiceInput, input, (value) => client.getProvisioningService(value)),
    },
    {
      name: "iotdps_create_or_update_provisioning_service",
      description: "Creates or updates the metadata of the provisioning service.",
      method: "PUT",
      path: SERVICE_PATH,
      operationId: "IotDpsResource_CreateOrUpdate",
      inputSchema: CreateOrUpdateProvisioningServiceInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(CreateOrUpdateProvisioningServiceInput, input, (value) =>
          client.createOrUpdateProvisioningService(value)
        ),
    },
    {
      name: "iotdps_certificates_list",
      description: "Gets all the certificates tied to the provisioning service.",
      method: "GET",
      path: `${SERVICE_PATH}/certificates`,
      operationId: "DpsCertificates_List",
      inputSchema: ListCertificatesInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(ListCertificatesInput, input, (value) => client.listCertificates(value)),
    },
    {
      name: "iotdps_certificate_delete",
      description: "Deletes a certificate from the provisioning service.",
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "DpsCertificate_Delete",
      inputSchema: DeleteCertificateInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(DeleteCertificateInput, input, async (value) => {
          await client.deleteCertificate(value);
          return { deleted: true };
        }),
    },
    {
      name: "iotdps_certificate_get",
      description: "Gets the certificate from the provisioning service.",
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "DpsCertificate_Get",
      inputSchema: GetCertificateInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(GetCertificateInput, input, (value) => client.getCertificate(value)),
    },
    {
      name: "iotdps_certificate_create_or_update",
      description: "Adds a new certificate or updates an existing certificate.",
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "DpsCertificate_CreateOrUpdate",
      inputSchema: CreateOrUpdateCertificateInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(CreateOrUpdateCertificateInput, input, (value) => client.createOrUpdateCertificate(value)),
    },
    {
      name: "iotdps_certificate_generate_verification_code",
      description: "Generates a verification code for Proof of Possession.",
      method: "POST",
      path: `${CERTIFICATE_PATH}/generateVerificationCode`,
      operationId: "DpsCertificate_GenerateVerificationCode",
      inputSchema: GenerateVerificationCodeInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(GenerateVerificationCodeInput, input, (value) => client.generateVerificationCode(value)),
    },
    {
      name: "iotdps_certificate_verify",
      description: "Verifies the certificate for the provisioning service.",
      method: "POST",
      path: `${CERTIFICATE_PATH}/verify`,
      operationId: "DpsCertificate_VerifyCertificate",
      inputSchema: VerifyCertificateInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(VerifyCertificateInput, input, (value) => client.verifyCertificate(value)),
    },
    {
      name: "iotdps_get_keys_for_key_name",
      description: "Gets a shared access policy by name from a provisioning service.",
      method: "POST",
      path: `${SERVICE_PATH}/keys/{keyName}/listkeys`,
      operationId: "IotDpsResource_GetKeysForKeyName",
      inputSchema: GetKeysForKeyNameInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(GetKeysForKeyNameInput, input, (value) => client.getKeysForKeyName(value)),
    },
    {
      name: "iotdps_list_keys",
      description: "Gets the security metadata for a provisioning service.",
      method: "POST",
      path: `${SERVICE_PATH}/listkeys`,
      operationId: "IotDpsResource_ListKeys",
      inputSchema: ListKeysInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(ListKeysInput, input, (value) => client.listKeys(value)),
    },
    {
      name: "iotdps_get_operation_result",
      description: "Gets the status of a long running operation such as create, update or delete.",
      method: "GET",
      path: `${SERVICE_PATH}/operationresults/{operationId}`,
      operationId: "IotDpsResource_GetOperationResult",
      inputSchema: GetOperationResultInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(GetOperationResultInput, input, (value) => client.getOperationResult(value)),
    },
    {
      name: "iotdps_list_valid_skus",
      description: "Gets the list of valid SKUs for a provisioning service.",
      method: "GET",
      path: `${SERVICE_PATH}/skus`,
      operationId: "IotDpsResource_listValidSkus",
      inputSchema: ListValidSkusInput,
      handler: async (input: unknown): Promise<unknown> =>
        guard(ListValidSkusInput, input, (value) => client.listValidSkus(value)),
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
