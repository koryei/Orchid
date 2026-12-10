import { z } from "zod";
import { IotHubClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription identifier.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group that contains the IoT hub.");
const resourceName = z.string().min(1).describe("The name of the IoT hub.");
const certificateName = z
  .string()
  .regex(/^[A-Za-z0-9-._]{1,64}$/)
  .describe("The name of the certificate.");
const eventHubEndpointName = z
  .string()
  .min(1)
  .describe("The name of the Event Hub-compatible endpoint (for example events).");
const consumerGroupName = z.string().min(1).describe("The name of the consumer group.");
const ifMatchRequired = z
  .string()
  .min(1)
  .describe("ETag of the resource. Required to update an existing resource.");

const hubScope = { subscriptionId, resourceGroupName, resourceName };

const iotHubSkuInfoSchema = z
  .object({
    name: z.enum(["F1", "S1", "S2", "S3"]).describe("The name of the SKU."),
    capacity: z.number().int().nonnegative().optional().describe("The number of provisioned IoT Hub units."),
    tier: z.enum(["Free", "Standard"]).optional().describe("The billing tier for the IoT hub."),
  })
  .strict();

const iotHubDescriptionSchema = z
  .object({
    location: z.string().min(1).describe("The resource location."),
    tags: z.record(z.string()).optional().describe("The resource tags."),
    etag: z.string().optional().describe("The ETag of the IoT hub."),
    sku: iotHubSkuInfoSchema.describe("Information about the SKU of the IoT hub."),
    properties: z.record(z.unknown()).optional().describe("The properties of an IoT hub."),
  })
  .strict();

const operationInputsSchema = z
  .object({ name: z.string().min(1).describe("The name of the IoT hub to check.") })
  .strict();

const tagsResourceSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const certificateBodySchema = z
  .object({
    certificate: z
      .string()
      .optional()
      .describe("base-64 representation of the X509 leaf certificate .cer file or .pem file content."),
  })
  .strict();

const certificateVerificationSchema = z
  .object({
    certificate: z
      .string()
      .optional()
      .describe("base-64 representation of the X509 certificate .cer file or .pem file content."),
  })
  .strict();

const exportDevicesSchema = z
  .object({
    excludeKeys: z.boolean().describe("Whether keys should be excluded during export."),
    exportBlobContainerUri: z.string().min(1).describe("The export blob container URI."),
  })
  .strict();

const importDevicesSchema = z
  .object({
    inputBlobContainerUri: z.string().min(1).describe("The input blob container URI."),
    outputBlobContainerUri: z.string().min(1).describe("The output blob container URI."),
  })
  .strict();

export const OperationsListInput = z.object({}).strict();
export const IotHubListBySubscriptionInput = z.object({ subscriptionId }).strict();
export const IotHubCheckNameAvailabilityInput = z.object({ subscriptionId, body: operationInputsSchema }).strict();
export const IotHubListByResourceGroupInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    top: z.number().int().positive().optional().describe("The maximum number of hubs to return."),
  })
  .strict();
export const IotHubDeleteInput = z.object({ ...hubScope }).strict();
export const IotHubGetInput = z.object({ ...hubScope }).strict();
export const IotHubUpdateInput = z.object({ ...hubScope, body: tagsResourceSchema }).strict();
export const IotHubCreateOrUpdateInput = z
  .object({ ...hubScope, body: iotHubDescriptionSchema, ifMatch: z.string().optional() })
  .strict();
export const IotHubGetKeysForKeyNameInput = z
  .object({ ...hubScope, keyName: z.string().min(1).describe("The name of the shared access policy.") })
  .strict();
export const IotHubGetStatsInput = z.object({ ...hubScope }).strict();
export const CertificatesListByIotHubInput = z.object({ ...hubScope }).strict();
export const CertificatesDeleteInput = z
  .object({ ...hubScope, certificateName, ifMatch: ifMatchRequired })
  .strict();
export const CertificatesGetInput = z.object({ ...hubScope, certificateName }).strict();
export const CertificatesCreateOrUpdateInput = z
  .object({ ...hubScope, certificateName, body: certificateBodySchema, ifMatch: z.string().optional() })
  .strict();
export const CertificatesGenerateVerificationCodeInput = z
  .object({ ...hubScope, certificateName, ifMatch: ifMatchRequired })
  .strict();
export const CertificatesVerifyInput = z
  .object({ ...hubScope, certificateName, body: certificateVerificationSchema, ifMatch: ifMatchRequired })
  .strict();
export const IotHubListEventHubConsumerGroupsInput = z
  .object({ ...hubScope, eventHubEndpointName })
  .strict();
export const IotHubDeleteEventHubConsumerGroupInput = z
  .object({ ...hubScope, eventHubEndpointName, name: consumerGroupName })
  .strict();
export const IotHubGetEventHubConsumerGroupInput = z
  .object({ ...hubScope, eventHubEndpointName, name: consumerGroupName })
  .strict();
export const IotHubCreateEventHubConsumerGroupInput = z
  .object({ ...hubScope, eventHubEndpointName, name: consumerGroupName })
  .strict();
export const IotHubExportDevicesInput = z.object({ ...hubScope, body: exportDevicesSchema }).strict();
export const IotHubImportDevicesInput = z.object({ ...hubScope, body: importDevicesSchema }).strict();
export const IotHubListJobsInput = z.object({ ...hubScope }).strict();
export const IotHubGetJobInput = z
  .object({ ...hubScope, jobId: z.string().min(1).describe("The job identifier.") })
  .strict();
export const IotHubListKeysInput = z.object({ ...hubScope }).strict();
export const IotHubGetQuotaMetricsInput = z.object({ ...hubScope }).strict();
export const IotHubGetValidSkusInput = z.object({ ...hubScope }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new IotHubClient(options);
  return [
    {
      name: "iot_hub_operations_list",
      description: "Lists all of the available IoT Hub REST API operations.",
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
      name: "iot_hub_list_by_subscription",
      description: "Get all the IoT hubs in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs",
      operationId: "IotHubResource_ListBySubscription",
      inputSchema: IotHubListBySubscriptionInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubListBySubscriptionInput.parse(input);
        return client.listBySubscription(parsed);
      },
    },
    {
      name: "iot_hub_check_name_availability",
      description: "Check if an IoT hub name is available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability",
      operationId: "IotHubResource_CheckNameAvailability",
      inputSchema: IotHubCheckNameAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubCheckNameAvailabilityInput.parse(input);
        return client.checkNameAvailability(parsed);
      },
    },
    {
      name: "iot_hub_list_by_resource_group",
      description: "Get all the IoT hubs in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs",
      operationId: "IotHubResource_ListByResourceGroup",
      inputSchema: IotHubListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubListByResourceGroupInput.parse(input);
        return client.listByResourceGroup(parsed);
      },
    },
    {
      name: "iot_hub_delete",
      description: "Delete an IoT hub.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      operationId: "IotHubResource_Delete",
      inputSchema: IotHubDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubDeleteInput.parse(input);
        return client.deleteHub(parsed);
      },
    },
    {
      name: "iot_hub_get",
      description: "Get the non-security related metadata of an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      operationId: "IotHubResource_Get",
      inputSchema: IotHubGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubGetInput.parse(input);
        return client.getHub(parsed);
      },
    },
    {
      name: "iot_hub_update",
      description: "Update an existing IoT Hub tags. To update other fields use the create or update method.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      operationId: "IotHubResource_Update",
      inputSchema: IotHubUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubUpdateInput.parse(input);
        return client.updateHub(parsed);
      },
    },
    {
      name: "iot_hub_create_or_update",
      description: "Create or update the metadata of an IoT hub.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      operationId: "IotHubResource_CreateOrUpdate",
      inputSchema: IotHubCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubCreateOrUpdateInput.parse(input);
        return client.createOrUpdateHub(parsed);
      },
    },
    {
      name: "iot_hub_get_keys_for_key_name",
      description: "Get a shared access policy by name from an IoT hub.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys",
      operationId: "IotHubResource_GetKeysForKeyName",
      inputSchema: IotHubGetKeysForKeyNameInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubGetKeysForKeyNameInput.parse(input);
        return client.getKeysForKeyName(parsed);
      },
    },
    {
      name: "iot_hub_get_stats",
      description: "Get the statistics from an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubStats",
      operationId: "IotHubResource_GetStats",
      inputSchema: IotHubGetStatsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubGetStatsInput.parse(input);
        return client.getStats(parsed);
      },
    },
    {
      name: "certificates_list_by_iot_hub",
      description: "Returns the list of certificates.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates",
      operationId: "Certificates_ListByIotHub",
      inputSchema: CertificatesListByIotHubInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificatesListByIotHubInput.parse(input);
        return client.listCertificates(parsed);
      },
    },
    {
      name: "certificates_delete",
      description: "Deletes an existing X509 certificate or does nothing if it does not exist.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      operationId: "Certificates_Delete",
      inputSchema: CertificatesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificatesDeleteInput.parse(input);
        await client.deleteCertificate(parsed);
        return { deleted: true };
      },
    },
    {
      name: "certificates_get",
      description: "Returns the certificate.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      operationId: "Certificates_Get",
      inputSchema: CertificatesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificatesGetInput.parse(input);
        return client.getCertificate(parsed);
      },
    },
    {
      name: "certificates_create_or_update",
      description: "Adds new or replaces existing certificate.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      operationId: "Certificates_CreateOrUpdate",
      inputSchema: CertificatesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificatesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateCertificate(parsed);
      },
    },
    {
      name: "certificates_generate_verification_code",
      description:
        "Generates a verification code for the proof of possession flow. The verification code will be used to generate a leaf certificate.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/generateVerificationCode",
      operationId: "Certificates_GenerateVerificationCode",
      inputSchema: CertificatesGenerateVerificationCodeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificatesGenerateVerificationCodeInput.parse(input);
        return client.generateVerificationCode(parsed);
      },
    },
    {
      name: "certificates_verify",
      description: "Verifies the certificate's private key possession.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/verify",
      operationId: "Certificates_Verify",
      inputSchema: CertificatesVerifyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CertificatesVerifyInput.parse(input);
        return client.verifyCertificate(parsed);
      },
    },
    {
      name: "iot_hub_list_event_hub_consumer_groups",
      description: "Get a list of the consumer groups in the Event Hub-compatible endpoint in an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups",
      operationId: "IotHubResource_ListEventHubConsumerGroups",
      inputSchema: IotHubListEventHubConsumerGroupsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubListEventHubConsumerGroupsInput.parse(input);
        return client.listEventHubConsumerGroups(parsed);
      },
    },
    {
      name: "iot_hub_delete_event_hub_consumer_group",
      description: "Delete a consumer group from an Event Hub-compatible endpoint in an IoT hub.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      operationId: "IotHubResource_DeleteEventHubConsumerGroup",
      inputSchema: IotHubDeleteEventHubConsumerGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubDeleteEventHubConsumerGroupInput.parse(input);
        await client.deleteEventHubConsumerGroup(parsed);
        return { deleted: true };
      },
    },
    {
      name: "iot_hub_get_event_hub_consumer_group",
      description: "Get a consumer group from the Event Hub-compatible endpoint for an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      operationId: "IotHubResource_GetEventHubConsumerGroup",
      inputSchema: IotHubGetEventHubConsumerGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubGetEventHubConsumerGroupInput.parse(input);
        return client.getEventHubConsumerGroup(parsed);
      },
    },
    {
      name: "iot_hub_create_event_hub_consumer_group",
      description: "Add a consumer group to an Event Hub-compatible endpoint in an IoT hub.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      operationId: "IotHubResource_CreateEventHubConsumerGroup",
      inputSchema: IotHubCreateEventHubConsumerGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubCreateEventHubConsumerGroupInput.parse(input);
        return client.createEventHubConsumerGroup(parsed);
      },
    },
    {
      name: "iot_hub_export_devices",
      description:
        "Exports all the device identities in the IoT hub identity registry to an Azure Storage blob container.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/exportDevices",
      operationId: "IotHubResource_ExportDevices",
      inputSchema: IotHubExportDevicesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubExportDevicesInput.parse(input);
        return client.exportDevices(parsed);
      },
    },
    {
      name: "iot_hub_import_devices",
      description:
        "Import, update, or delete device identities in the IoT hub identity registry from a blob.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/importDevices",
      operationId: "IotHubResource_ImportDevices",
      inputSchema: IotHubImportDevicesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubImportDevicesInput.parse(input);
        return client.importDevices(parsed);
      },
    },
    {
      name: "iot_hub_list_jobs",
      description: "Get a list of all the jobs in an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs",
      operationId: "IotHubResource_ListJobs",
      inputSchema: IotHubListJobsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubListJobsInput.parse(input);
        return client.listJobs(parsed);
      },
    },
    {
      name: "iot_hub_get_job",
      description: "Get the details of a job from an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs/{jobId}",
      operationId: "IotHubResource_GetJob",
      inputSchema: IotHubGetJobInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubGetJobInput.parse(input);
        return client.getJob(parsed);
      },
    },
    {
      name: "iot_hub_list_keys",
      description: "Get the security metadata for an IoT hub.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/listkeys",
      operationId: "IotHubResource_ListKeys",
      inputSchema: IotHubListKeysInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubListKeysInput.parse(input);
        return client.listKeys(parsed);
      },
    },
    {
      name: "iot_hub_get_quota_metrics",
      description: "Get the quota metrics for an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/quotaMetrics",
      operationId: "IotHubResource_GetQuotaMetrics",
      inputSchema: IotHubGetQuotaMetricsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubGetQuotaMetricsInput.parse(input);
        return client.getQuotaMetrics(parsed);
      },
    },
    {
      name: "iot_hub_get_valid_skus",
      description: "Get the list of valid SKUs for an IoT hub.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus",
      operationId: "IotHubResource_GetValidSkus",
      inputSchema: IotHubGetValidSkusInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = IotHubGetValidSkusInput.parse(input);
        return client.getValidSkus(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
