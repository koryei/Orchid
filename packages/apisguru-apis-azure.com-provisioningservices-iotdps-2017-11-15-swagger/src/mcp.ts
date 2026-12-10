import { z } from "zod";
import { IotDpsClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription identifier.");
const resourceGroupName = z.string().min(1).describe("Resource group identifier.");
const provisioningServiceName = z.string().min(1).describe("Name of the provisioning service.");
const certificateName = z.string().min(1).max(256).describe("The logical name of the certificate.");
const ifMatch = z.string().min(1).describe("ETag of the certificate.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the default api-version (2017-11-15) for this call.");

const serviceScopeShape = {
  subscriptionId,
  resourceGroupName,
  provisioningServiceName,
};

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const certificateQueryShape = {
  certificateName,
  ifMatch: ifMatch.optional(),
  certificate: z
    .object({
      name: z.string().optional().describe("Common Name of the certificate."),
      rawBytes: z.string().optional().describe("Raw data within the certificate."),
      isVerified: z.boolean().optional().describe("Indicates if the certificate has been verified."),
      purpose: z
        .enum(["clientAuthentication", "serverAuthentication"])
        .optional()
        .describe("A description that mentions the purpose of the certificate."),
      created: z.string().optional().describe("Time the certificate is created."),
      lastUpdated: z.string().optional().describe("Time the certificate is last updated."),
      hasPrivateKey: z.boolean().optional().describe("Indicates if the certificate contains a private key."),
      nonce: z.string().optional().describe("Random number generated to indicate Proof of Possession."),
    })
    .strict()
    .optional()
    .describe("Certificate metadata forwarded as query parameters."),
};

const accessRightsSchema = z
  .enum([
    "ServiceConfig",
    "EnrollmentRead",
    "EnrollmentWrite",
    "DeviceConnect",
    "RegistrationStatusRead",
    "RegistrationStatusWrite",
  ])
  .describe("Rights granted by this shared access policy.");

const authorizationRuleSchema = z
  .object({
    keyName: z.string().min(1).describe("Name of the key."),
    primaryKey: z.string().optional().describe("Primary SAS key value."),
    secondaryKey: z.string().optional().describe("Secondary SAS key value."),
    rights: accessRightsSchema,
  })
  .strict();

const iotHubDefinitionSchema = z
  .object({
    applyAllocationPolicy: z.boolean().optional().describe("Flag for applying allocationPolicy to this hub."),
    allocationWeight: z.number().int().optional().describe("Weight applied for this IoT hub."),
    name: z.string().optional().describe("Host name of the IoT hub."),
    connectionString: z.string().min(1).describe("Connection string of the IoT hub."),
    location: z.string().min(1).describe("ARM region of the IoT hub."),
  })
  .strict();

const provisioningStateSchema = z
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
  .describe("Current state of the provisioning service.");

const provisioningServiceBody = z
  .object({
    location: z.string().min(1).describe("The resource location."),
    tags: tagsSchema.optional(),
    etag: z.string().optional().describe("The ETag of the provisioning service."),
    sku: z
      .object({
        name: z.enum(["S1"]).optional().describe("SKU name."),
        tier: z.string().optional().describe("Pricing tier name."),
        capacity: z.number().int().min(0).optional().describe("The number of units to provision."),
      })
      .strict()
      .describe("The billing SKU of the provisioning service."),
    properties: z
      .object({
        state: provisioningStateSchema.optional(),
        allocationPolicy: z
          .enum(["Hashed", "GeoLatency", "Static"])
          .optional()
          .describe("Allocation policy used by this provisioning service."),
        iotHubs: z.array(iotHubDefinitionSchema).optional().describe("IoT hubs associated with this service."),
        authorizationPolicies: z
          .array(authorizationRuleSchema)
          .optional()
          .describe("Authorization keys for this provisioning service."),
        provisioningState: z.string().optional().describe("The ARM provisioning state."),
      })
      .strict()
      .describe("The service specific properties of a provisioning service."),
  })
  .strict();

export const OperationsListInput = z.object({ apiVersion }).strict();
export const CheckNameAvailabilityInput = z
  .object({
    subscriptionId,
    apiVersion,
    body: z.object({ name: z.string().min(1).describe("The name of the Provisioning Service to check.") }).strict(),
  })
  .strict();
export const ListBySubscriptionInput = z.object({ subscriptionId, apiVersion }).strict();
export const ListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
export const ServiceGetInput = z.object({ ...serviceScopeShape, apiVersion }).strict();
export const ServiceCreateOrUpdateInput = z
  .object({ ...serviceScopeShape, apiVersion, body: provisioningServiceBody })
  .strict();
export const ServiceUpdateInput = z
  .object({ ...serviceScopeShape, apiVersion, body: z.object({ tags: tagsSchema.optional() }).strict() })
  .strict();
export const ServiceDeleteInput = z.object({ ...serviceScopeShape, apiVersion }).strict();
export const CertificatesListInput = z.object({ ...serviceScopeShape, apiVersion }).strict();
export const CertificateGetInput = z.object({ ...serviceScopeShape, ...certificateQueryShape, apiVersion }).strict();
export const CertificateCreateOrUpdateInput = z
  .object({
    ...serviceScopeShape,
    ...certificateQueryShape,
    apiVersion,
    body: z
      .object({ certificate: z.string().optional().describe("Base-64 representation of the X509 certificate.") })
      .strict(),
  })
  .strict();
export const CertificateDeleteInput = z
  .object({ ...serviceScopeShape, ...certificateQueryShape, ifMatch, apiVersion })
  .strict();
export const CertificateGenerateVerificationCodeInput = z
  .object({ ...serviceScopeShape, ...certificateQueryShape, ifMatch, apiVersion })
  .strict();
export const CertificateVerifyInput = z
  .object({
    ...serviceScopeShape,
    ...certificateQueryShape,
    ifMatch,
    apiVersion,
    body: z.object({ certificate: z.string().optional() }).strict(),
  })
  .strict();
export const KeysListForKeyNameInput = z
  .object({ ...serviceScopeShape, keyName: z.string().min(1).describe("Logical key name."), apiVersion })
  .strict();
export const KeysListInput = z.object({ ...serviceScopeShape, apiVersion }).strict();
export const OperationResultInput = z
  .object({
    ...serviceScopeShape,
    operationId: z.string().min(1).describe("Operation id corresponding to the long running operation."),
    asyncinfo: z.string().min(1).describe("Async header used to poll on the status of the operation."),
    apiVersion,
  })
  .strict();
export const SkusListInput = z.object({ ...serviceScopeShape, apiVersion }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function clientFor(base: ClientOptions, override: string | undefined): IotDpsClient {
  return new IotDpsClient(override ? { ...base, apiVersion: override } : base);
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  return [
    {
      name: "iotdps_operations_list",
      description: "Lists all of the available Microsoft.Devices REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Devices/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = OperationsListInput.parse(input);
        return clientFor(options, parsed.apiVersion).listOperations();
      },
    },
    {
      name: "iotdps_check_name_availability",
      description: "Checks whether a provisioning service name is syntactically valid and available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability",
      operationId: "IotDpsResource_CheckProvisioningServiceNameAvailability",
      inputSchema: CheckNameAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CheckNameAvailabilityInput.parse(input);
        return clientFor(options, parsed.apiVersion).checkProvisioningServiceNameAvailability(parsed);
      },
    },
    {
      name: "iotdps_list_by_subscription",
      description: "Lists all provisioning services for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices",
      operationId: "IotDpsResource_ListBySubscription",
      inputSchema: ListBySubscriptionInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListBySubscriptionInput.parse(input);
        return clientFor(options, parsed.apiVersion).listBySubscription(parsed);
      },
    },
    {
      name: "iotdps_list_by_resource_group",
      description: "Lists all provisioning services in the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices",
      operationId: "IotDpsResource_ListByResourceGroup",
      inputSchema: ListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListByResourceGroupInput.parse(input);
        return clientFor(options, parsed.apiVersion).listByResourceGroup(parsed);
      },
    },
    {
      name: "iotdps_service_get",
      description: "Gets the non-security related metadata of a provisioning service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
      operationId: "IotDpsResource_Get",
      inputSchema: ServiceGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceGetInput.parse(input);
        return clientFor(options, parsed.apiVersion).get(parsed);
      },
    },
    {
      name: "iotdps_service_create_or_update",
      description: "Creates or updates the metadata of a provisioning service.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
      operationId: "IotDpsResource_CreateOrUpdate",
      inputSchema: ServiceCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceCreateOrUpdateInput.parse(input);
        return clientFor(options, parsed.apiVersion).createOrUpdate(parsed);
      },
    },
    {
      name: "iotdps_service_update",
      description: "Updates the tags of an existing provisioning service.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
      operationId: "IotDpsResource_Update",
      inputSchema: ServiceUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceUpdateInput.parse(input);
        return clientFor(options, parsed.apiVersion).update(parsed);
      },
    },
    {
      name: "iotdps_service_delete",
      description: "Deletes the provisioning service.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
      operationId: "IotDpsResource_Delete",
      inputSchema: ServiceDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceDeleteInput.parse(input);
        await clientFor(options, parsed.apiVersion).deleteService(parsed);
        return { deleted: true };
      },
    },
    {
      name: "iotdps_certificates_list",
      description: "Gets all the certificates tied to the provisioning service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates",
      operationId: "DpsCertificates_List",
      inputSchema: CertificatesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificatesListInput.parse(input);
        return clientFor(options, parsed.apiVersion).listCertificates(parsed);
      },
    },
    {
      name: "iotdps_certificate_get",
      description: "Gets the certificate from the provisioning service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}",
      operationId: "DpsCertificate_Get",
      inputSchema: CertificateGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateGetInput.parse(input);
        return clientFor(options, parsed.apiVersion).getCertificate(parsed);
      },
    },
    {
      name: "iotdps_certificate_create_or_update",
      description: "Adds a new certificate or updates an existing certificate.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}",
      operationId: "DpsCertificate_CreateOrUpdate",
      inputSchema: CertificateCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateCreateOrUpdateInput.parse(input);
        return clientFor(options, parsed.apiVersion).createOrUpdateCertificate(parsed);
      },
    },
    {
      name: "iotdps_certificate_delete",
      description: "Deletes the specified certificate associated with the provisioning service.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}",
      operationId: "DpsCertificate_Delete",
      inputSchema: CertificateDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateDeleteInput.parse(input);
        await clientFor(options, parsed.apiVersion).deleteCertificate(parsed);
        return { deleted: true };
      },
    },
    {
      name: "iotdps_certificate_generate_verification_code",
      description: "Generates a verification code for proof of possession.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}/generateVerificationCode",
      operationId: "DpsCertificate_GenerateVerificationCode",
      inputSchema: CertificateGenerateVerificationCodeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateGenerateVerificationCodeInput.parse(input);
        return clientFor(options, parsed.apiVersion).generateVerificationCode(parsed);
      },
    },
    {
      name: "iotdps_certificate_verify",
      description: "Verifies the certificate's private key possession.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}/verify",
      operationId: "DpsCertificate_VerifyCertificate",
      inputSchema: CertificateVerifyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificateVerifyInput.parse(input);
        return clientFor(options, parsed.apiVersion).verifyCertificate(parsed);
      },
    },
    {
      name: "iotdps_keys_list_for_key_name",
      description: "Gets a shared access policy by name from a provisioning service.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/keys/{keyName}/listkeys",
      operationId: "IotDpsResource_ListKeysForKeyName",
      inputSchema: KeysListForKeyNameInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = KeysListForKeyNameInput.parse(input);
        return clientFor(options, parsed.apiVersion).listKeysForKeyName(parsed);
      },
    },
    {
      name: "iotdps_keys_list",
      description: "Gets the security metadata for a provisioning service.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/listkeys",
      operationId: "IotDpsResource_ListKeys",
      inputSchema: KeysListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = KeysListInput.parse(input);
        return clientFor(options, parsed.apiVersion).listKeys(parsed);
      },
    },
    {
      name: "iotdps_operation_result_get",
      description: "Gets the status of a long running operation on a provisioning service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/operationresults/{operationId}",
      operationId: "IotDpsResource_GetOperationResult",
      inputSchema: OperationResultInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = OperationResultInput.parse(input);
        return clientFor(options, parsed.apiVersion).getOperationResult(parsed);
      },
    },
    {
      name: "iotdps_skus_list",
      description: "Gets the list of valid SKUs for a provisioning service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/skus",
      operationId: "IotDpsResource_listValidSkus",
      inputSchema: SkusListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SkusListInput.parse(input);
        return clientFor(options, parsed.apiVersion).listValidSkus(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
