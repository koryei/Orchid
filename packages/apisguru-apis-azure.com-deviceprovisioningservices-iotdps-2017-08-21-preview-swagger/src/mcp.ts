import { z } from "zod";
import { IotDpsClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription identifier.");
const resourceGroupName = z.string().min(1).describe("Resource group identifier.");
const provisioningServiceName = z.string().min(1).describe("Name of the provisioning service.");
const certificateName = z.string().min(1).max(256).describe("The logical name of the certificate.");
const ifMatch = z.string().min(1).describe("ETag of the certificate.");
const asyncinfo = z
  .string()
  .min(1)
  .describe("Async header used to poll on the status of the operation, obtained while creating it.");

const certificateQueryShape = {
  certificateCommonName: z.string().min(1).optional().describe("Common Name of the certificate."),
  certificateRawBytes: z.string().min(1).optional().describe("Raw data within the certificate."),
  certificateIsVerified: z
    .boolean()
    .optional()
    .describe("Indicates if the certificate has been verified by the owner of the private key."),
  certificatePurpose: z
    .enum(["clientAuthentication", "serverAuthentication"])
    .optional()
    .describe("A description that mentions the purpose of the certificate."),
  certificateCreated: z.string().min(1).optional().describe("Time the certificate is created."),
  certificateLastUpdated: z.string().min(1).optional().describe("Time the certificate was last updated."),
  certificateHasPrivateKey: z
    .boolean()
    .optional()
    .describe("Indicates if the certificate contains a private key."),
  certificateNonce: z.string().min(1).optional().describe("Random number generated to indicate Proof of Possession."),
};

const sharedAccessRuleSchema = z
  .object({
    keyName: z.string().describe("Name of the key."),
    primaryKey: z.string().optional().describe("Primary SAS key value."),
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
    secondaryKey: z.string().optional().describe("Secondary SAS key value."),
  })
  .strict();

const iotHubDefinitionSchema = z
  .object({
    allocationWeight: z.number().int().optional().describe("Allocation weight of the IoT hub."),
    applyAllocationPolicy: z.boolean().optional().describe("Whether to apply the allocation policy."),
    connectionString: z.string().describe("Connection string of the IoT hub."),
    location: z.string().describe("ARM region of the IoT hub."),
    name: z.string().optional().describe("Host name of the IoT hub."),
  })
  .strict();

const provisioningServiceDescriptionSchema = z
  .object({
    location: z.string().describe("The resource location."),
    tags: z.record(z.string()).optional().describe("The resource tags."),
    etag: z.string().optional().describe("The Etag of the provisioning service."),
    properties: z
      .object({
        allocationPolicy: z
          .enum(["Hashed", "GeoLatency", "Static"])
          .optional()
          .describe("Allocation policy used by this provisioning service."),
        authorizationPolicies: z.array(sharedAccessRuleSchema).optional().describe("Shared access policies."),
        iotHubs: z.array(iotHubDefinitionSchema).optional().describe("IoT hubs linked to this service."),
        provisioningState: z.string().optional().describe("The ARM provisioning state."),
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
      })
      .strict()
      .describe("Properties of the provisioning service."),
    sku: z
      .object({
        capacity: z.number().int().optional().describe("Number of services allowed in the subscription."),
        name: z.enum(["S1"]).optional().describe("SKU name."),
        tier: z.string().optional().describe("Pricing tier of the provisioning service."),
      })
      .strict()
      .describe("SKU information for the provisioning service."),
  })
  .strict();

const certificateBodySchema = z
  .object({
    certificate: z
      .string()
      .optional()
      .describe("Base-64 representation of the X509 leaf certificate .cer file or .pem file content."),
  })
  .strict();

const verificationCodeRequestSchema = z
  .object({
    certificate: z.string().optional().describe("Certificate to generate a verification code for."),
  })
  .strict();

const serviceScope = { subscriptionId, resourceGroupName, provisioningServiceName };
const certificateScope = { ...serviceScope, certificateName };

export const OperationsListInput = z.object({}).strict();
export const CheckNameAvailabilityInput = z
  .object({
    subscriptionId,
    body: z
      .object({ name: z.string().describe("The name of the provisioning service to check.") })
      .strict()
      .describe("Name to check for availability."),
  })
  .strict();
export const ListBySubscriptionInput = z.object({ subscriptionId }).strict();
export const ListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const DeleteProvisioningServiceInput = z.object(serviceScope).strict();
export const GetProvisioningServiceInput = z.object(serviceScope).strict();
export const CreateOrUpdateProvisioningServiceInput = z
  .object({ ...serviceScope, body: provisioningServiceDescriptionSchema })
  .strict();
export const ListCertificatesInput = z.object(serviceScope).strict();
export const DeleteCertificateInput = z
  .object({ ...certificateScope, ifMatch, ...certificateQueryShape })
  .strict();
export const GetCertificateInput = z.object({ ...certificateScope, ifMatch: ifMatch.optional() }).strict();
export const CreateOrUpdateCertificateInput = z
  .object({ ...certificateScope, ifMatch: ifMatch.optional(), body: certificateBodySchema })
  .strict();
export const GenerateVerificationCodeInput = z
  .object({ ...certificateScope, ifMatch, ...certificateQueryShape })
  .strict();
export const VerifyCertificateInput = z
  .object({
    ...certificateScope,
    ifMatch,
    ...certificateQueryShape,
    body: verificationCodeRequestSchema,
  })
  .strict();
export const GetKeysForKeyNameInput = z.object({ ...serviceScope, keyName: z.string().min(1) }).strict();
export const ListKeysInput = z.object(serviceScope).strict();
export const GetOperationResultInput = z
  .object({ ...serviceScope, operationId: z.string().min(1), asyncinfo })
  .strict();
export const ListValidSkusInput = z.object(serviceScope).strict();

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
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "iotdps_check_name_availability",
      description: "Checks if a provisioning service name is available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability",
      operationId: "IotDpsResource_CheckNameAvailability",
      inputSchema: CheckNameAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CheckNameAvailabilityInput.parse(input);
        return client.checkNameAvailability(parsed);
      },
    },
    {
      name: "iotdps_list_by_subscription",
      description: "Gets all the provisioning services in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices",
      operationId: "IotDpsResource_ListBySubscription",
      inputSchema: ListBySubscriptionInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListBySubscriptionInput.parse(input);
        return client.listBySubscription(parsed);
      },
    },
    {
      name: "iotdps_list_by_resource_group",
      description: "Gets a list of all provisioning services in the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices",
      operationId: "IotDpsResource_ListByResourceGroup",
      inputSchema: ListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListByResourceGroupInput.parse(input);
        return client.listByResourceGroup(parsed);
      },
    },
    {
      name: "iotdps_delete_provisioning_service",
      description: "Deletes a provisioning service.",
      method: "DELETE",
      path: SERVICE_PATH,
      operationId: "IotDpsResource_Delete",
      inputSchema: DeleteProvisioningServiceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DeleteProvisioningServiceInput.parse(input);
        await client.deleteProvisioningService(parsed);
        return { deleted: true };
      },
    },
    {
      name: "iotdps_get_provisioning_service",
      description: "Gets the non-security related metadata of the provisioning service.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "IotDpsResource_Get",
      inputSchema: GetProvisioningServiceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = GetProvisioningServiceInput.parse(input);
        return client.getProvisioningService(parsed);
      },
    },
    {
      name: "iotdps_create_or_update_provisioning_service",
      description: "Creates or updates the metadata of the provisioning service.",
      method: "PUT",
      path: SERVICE_PATH,
      operationId: "IotDpsResource_CreateOrUpdate",
      inputSchema: CreateOrUpdateProvisioningServiceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CreateOrUpdateProvisioningServiceInput.parse(input);
        return client.createOrUpdateProvisioningService(parsed);
      },
    },
    {
      name: "iotdps_certificates_list",
      description: "Gets all the certificates tied to the provisioning service.",
      method: "GET",
      path: `${SERVICE_PATH}/certificates`,
      operationId: "DpsCertificates_List",
      inputSchema: ListCertificatesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListCertificatesInput.parse(input);
        return client.listCertificates(parsed);
      },
    },
    {
      name: "iotdps_certificate_delete",
      description: "Deletes a certificate from the provisioning service.",
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "DpsCertificate_Delete",
      inputSchema: DeleteCertificateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DeleteCertificateInput.parse(input);
        await client.deleteCertificate(parsed);
        return { deleted: true };
      },
    },
    {
      name: "iotdps_certificate_get",
      description: "Gets the certificate from the provisioning service.",
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "DpsCertificate_Get",
      inputSchema: GetCertificateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = GetCertificateInput.parse(input);
        return client.getCertificate(parsed);
      },
    },
    {
      name: "iotdps_certificate_create_or_update",
      description: "Adds a new certificate or updates an existing certificate.",
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "DpsCertificate_CreateOrUpdate",
      inputSchema: CreateOrUpdateCertificateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CreateOrUpdateCertificateInput.parse(input);
        return client.createOrUpdateCertificate(parsed);
      },
    },
    {
      name: "iotdps_certificate_generate_verification_code",
      description: "Generates a verification code for Proof of Possession.",
      method: "POST",
      path: `${CERTIFICATE_PATH}/generateVerificationCode`,
      operationId: "DpsCertificate_GenerateVerificationCode",
      inputSchema: GenerateVerificationCodeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = GenerateVerificationCodeInput.parse(input);
        return client.generateVerificationCode(parsed);
      },
    },
    {
      name: "iotdps_certificate_verify",
      description: "Verifies the certificate for the provisioning service.",
      method: "POST",
      path: `${CERTIFICATE_PATH}/verify`,
      operationId: "DpsCertificate_VerifyCertificate",
      inputSchema: VerifyCertificateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VerifyCertificateInput.parse(input);
        return client.verifyCertificate(parsed);
      },
    },
    {
      name: "iotdps_get_keys_for_key_name",
      description: "Gets a shared access policy by name from a provisioning service.",
      method: "POST",
      path: `${SERVICE_PATH}/keys/{keyName}/listkeys`,
      operationId: "IotDpsResource_GetKeysForKeyName",
      inputSchema: GetKeysForKeyNameInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = GetKeysForKeyNameInput.parse(input);
        return client.getKeysForKeyName(parsed);
      },
    },
    {
      name: "iotdps_list_keys",
      description: "Gets the security metadata for a provisioning service.",
      method: "POST",
      path: `${SERVICE_PATH}/listkeys`,
      operationId: "IotDpsResource_ListKeys",
      inputSchema: ListKeysInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListKeysInput.parse(input);
        return client.listKeys(parsed);
      },
    },
    {
      name: "iotdps_get_operation_result",
      description: "Gets the status of a long running operation such as create, update or delete.",
      method: "GET",
      path: `${SERVICE_PATH}/operationresults/{operationId}`,
      operationId: "IotDpsResource_GetOperationResult",
      inputSchema: GetOperationResultInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = GetOperationResultInput.parse(input);
        return client.getOperationResult(parsed);
      },
    },
    {
      name: "iotdps_list_valid_skus",
      description: "Gets the list of valid SKUs for a provisioning service.",
      method: "GET",
      path: `${SERVICE_PATH}/skus`,
      operationId: "IotDpsResource_listValidSkus",
      inputSchema: ListValidSkusInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListValidSkusInput.parse(input);
        return client.listValidSkus(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
