import { z } from "zod";
import {
  ApiError,
  IotHubClient,
  type CertificateBodyDescription,
  type CertificateDescription,
  type CertificateListDescription,
  type CertificateVerificationDescription,
  type CertificateWithNonceDescription,
  type ClientOptions,
  type EventHubConsumerGroupInfo,
  type EventHubConsumerGroupsListResult,
  type ExportDevicesRequest,
  type ImportDevicesRequest,
  type IotHubDescription,
  type IotHubDescriptionListResult,
  type IotHubNameAvailabilityInfo,
  type IotHubQuotaMetricInfoListResult,
  type IotHubSkuDescriptionListResult,
  type JobResponse,
  type JobResponseListResult,
  type OperationInputs,
  type OperationListResult,
  type RegistryStatistics,
  type SharedAccessSignatureAuthorizationRule,
  type SharedAccessSignatureAuthorizationRuleListResult,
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

/** Semantic MCP server exposing every operation of the Azure IoT Hub RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-iothub-2017-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Devices/operations";
const SUBSCRIPTION_HUBS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs";
const NAME_AVAILABILITY_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability";
const RESOURCE_GROUP_HUBS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs";
const HUB_PATH = `${RESOURCE_GROUP_HUBS_PATH}/{resourceName}`;
const CERT_PATH = `${HUB_PATH}/certificates/{certificateName}`;
const CONSUMER_GROUPS_PATH = `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;
const CONSUMER_GROUP_PATH = `${CONSUMER_GROUPS_PATH}/{name}`;

/** Maximum accepted identifier length (defence against oversized payloads). */
const MAX_IDENTIFIER = 256;
/** Maximum accepted api-version length. */
const MAX_API_VERSION = 32;
/** Maximum accepted certificate or blob payload length. */
const MAX_PAYLOAD = 1_048_576;
/** Maximum accepted blob container URI length. */
const MAX_URI = 2_048;
/** Linear-time identifier alphabet: no separators, dots runs or regex backtracking. */
const IDENTIFIER = /^[A-Za-z0-9_-]+$/;
/** Azure resource names additionally allow dots. */
const RESOURCE_NAME = /^[A-Za-z0-9._-]+$/;

const apiVersionSchema = z
  .string()
  .min(1)
  .max(MAX_API_VERSION)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/)
  .optional()
  .describe("api-version query parameter; defaults to 2017-07-01");
const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .regex(RESOURCE_NAME)
  .describe("The subscription identifier.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .regex(RESOURCE_NAME)
  .describe("The resource group containing the IoT hub.");
const resourceNameSchema = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .regex(RESOURCE_NAME)
  .describe("The name of the IoT hub.");
const certificateNameSchema = z
  .string()
  .max(64)
  .regex(/^[A-Za-z0-9-._]{1,64}$/)
  .describe("The name of the certificate.");
const eventHubEndpointNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(RESOURCE_NAME)
  .describe("The Event Hub-compatible endpoint name (events or operationsMonitoringEvents).");
const consumerGroupNameSchema = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .regex(RESOURCE_NAME)
  .describe("The consumer group name.");
const keyNameSchema = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .regex(IDENTIFIER)
  .describe("The shared access policy name.");
const jobIdSchema = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .regex(RESOURCE_NAME)
  .describe("The job identifier.");
const ifMatchSchema = z
  .string()
  .min(1)
  .max(MAX_IDENTIFIER)
  .regex(/^[A-Za-z0-9=._"-]+$/)
  .optional()
  .describe("ETag sent as the If-Match header.");

const hubScope = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  resourceName: resourceNameSchema,
  apiVersion: apiVersionSchema,
};

const hubSchema = z.object(hubScope).strict();
const hubWithETagSchema = z.object({ ...hubScope, ifMatch: ifMatchSchema }).strict();
const certificateScope = { ...hubScope, certificateName: certificateNameSchema };
const certificateSchema = z.object(certificateScope).strict();
const certificateWithETagSchema = z.object({ ...certificateScope, ifMatch: ifMatchSchema }).strict();
const consumerGroupScope = { ...hubScope, eventHubEndpointName: eventHubEndpointNameSchema, name: consumerGroupNameSchema };
const consumerGroupSchema = z.object(consumerGroupScope).strict();

const skuSchema = z
  .object({
    name: z.enum(["F1", "S1", "S2", "S3"]).describe("The SKU name."),
    capacity: z.number().int().min(0).max(1_000).describe("The number of provisioned units."),
    tier: z.string().max(64).optional(),
  })
  .strict();

const hubDescriptionBodySchema = z
  .object({
    location: z.string().min(1).max(MAX_IDENTIFIER),
    sku: skuSchema,
    tags: z.record(z.string().max(MAX_IDENTIFIER)).optional(),
    etag: z.string().max(MAX_IDENTIFIER).optional(),
    resourcegroup: z.string().max(MAX_IDENTIFIER).optional(),
    subscriptionid: z.string().max(MAX_IDENTIFIER).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict()
  .describe("IoT hub metadata and security metadata.");

const certificateBodySchema = z
  .object({ certificate: z.string().max(MAX_PAYLOAD).optional() })
  .strict()
  .describe("The JSON-serialized X509 certificate.");

const verificationBodySchema = z
  .object({ certificate: z.string().max(MAX_PAYLOAD).optional() })
  .strict()
  .describe("The JSON-serialized leaf certificate.");

const exportDevicesBodySchema = z
  .object({
    ExportBlobContainerUri: z.string().min(1).max(MAX_URI),
    ExcludeKeys: z.boolean(),
  })
  .strict();

const importDevicesBodySchema = z
  .object({
    InputBlobContainerUri: z.string().min(1).max(MAX_URI),
    OutputBlobContainerUri: z.string().min(1).max(MAX_URI),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IotHubClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available IoT Hub REST API operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(z.object({ apiVersion: apiVersionSchema }).strict(), input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_list_by_subscription",
      description: "Get all the IoT hubs in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_HUBS_PATH,
      operationId: "IotHubResource_ListBySubscription",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict(),
          input,
          async (parsed): Promise<IotHubDescriptionListResult> =>
            client.listBySubscription({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "iot_hub_resource_check_name_availability",
      description: "Check if an IoT hub name is available.",
      method: "POST",
      path: NAME_AVAILABILITY_PATH,
      operationId: "IotHubResource_CheckNameAvailability",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          apiVersion: apiVersionSchema,
          body: z.object({ Name: z.string().min(1).max(MAX_IDENTIFIER).regex(RESOURCE_NAME) }).strict(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              apiVersion: apiVersionSchema,
              body: z.object({ Name: z.string().min(1).max(MAX_IDENTIFIER).regex(RESOURCE_NAME) }).strict(),
            })
            .strict(),
          input,
          async (parsed): Promise<IotHubNameAvailabilityInfo> =>
            client.checkNameAvailability({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              body: parsed.body as OperationInputs,
            })
        ),
    },
    {
      name: "iot_hub_resource_list_by_resource_group",
      description: "Get all the IoT hubs in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_HUBS_PATH,
      operationId: "IotHubResource_ListByResourceGroup",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<IotHubDescriptionListResult> =>
            client.listByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_delete",
      description: "Delete an IoT hub (long running operation).",
      method: "DELETE",
      path: HUB_PATH,
      operationId: "IotHubResource_Delete",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<IotHubDescription | undefined> =>
          client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_get",
      description: "Get the non-security related metadata of an IoT hub.",
      method: "GET",
      path: HUB_PATH,
      operationId: "IotHubResource_Get",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<IotHubDescription> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_create_or_update",
      description: "Create or update the metadata of an IoT hub (long running operation).",
      method: "PUT",
      path: HUB_PATH,
      operationId: "IotHubResource_CreateOrUpdate",
      inputSchema: z.object({ ...hubScope, ifMatch: ifMatchSchema, body: hubDescriptionBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...hubScope, ifMatch: ifMatchSchema, body: hubDescriptionBodySchema }).strict(),
          input,
          async (parsed): Promise<IotHubDescription> =>
            client.createOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
              body: parsed.body as IotHubDescription,
            })
        ),
    },
    {
      name: "iot_hub_resource_get_keys_for_key_name",
      description: "Get a shared access policy by name from an IoT hub.",
      method: "POST",
      path: `${HUB_PATH}/IotHubKeys/{keyName}/listkeys`,
      operationId: "IotHubResource_GetKeysForKeyName",
      inputSchema: z.object({ ...hubScope, keyName: keyNameSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...hubScope, keyName: keyNameSchema }).strict(),
          input,
          async (parsed): Promise<SharedAccessSignatureAuthorizationRule> =>
            client.getKeysForKeyName({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              keyName: parsed.keyName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_get_stats",
      description: "Get the statistics from an IoT hub identity registry.",
      method: "GET",
      path: `${HUB_PATH}/IotHubStats`,
      operationId: "IotHubResource_GetStats",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<RegistryStatistics> =>
          client.getStats({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificates_list_by_iot_hub",
      description: "Returns the list of certificates of an IoT hub.",
      method: "GET",
      path: `${HUB_PATH}/certificates`,
      operationId: "Certificates_ListByIotHub",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<CertificateListDescription> =>
          client.listCertificates({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificates_delete",
      description: "Deletes an existing X509 certificate or does nothing if it does not exist.",
      method: "DELETE",
      path: CERT_PATH,
      operationId: "Certificates_Delete",
      inputSchema: certificateWithETagSchema,
      handler: (input) =>
        run(certificateWithETagSchema, input, async (parsed): Promise<void> =>
          client.deleteCertificate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            certificateName: parsed.certificateName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "certificates_get",
      description: "Returns the certificate.",
      method: "GET",
      path: CERT_PATH,
      operationId: "Certificates_Get",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(certificateSchema, input, async (parsed): Promise<CertificateDescription> =>
          client.getCertificate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            certificateName: parsed.certificateName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificates_create_or_update",
      description: "Adds new or replaces existing certificate.",
      method: "PUT",
      path: CERT_PATH,
      operationId: "Certificates_CreateOrUpdate",
      inputSchema: z
        .object({ ...certificateScope, ifMatch: ifMatchSchema, body: certificateBodySchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...certificateScope, ifMatch: ifMatchSchema, body: certificateBodySchema }).strict(),
          input,
          async (parsed): Promise<CertificateDescription> =>
            client.createOrUpdateCertificate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              certificateName: parsed.certificateName,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
              body: parsed.body as CertificateBodyDescription,
            })
        ),
    },
    {
      name: "certificates_generate_verification_code",
      description: "Generates verification code for proof of possession flow.",
      method: "POST",
      path: `${CERT_PATH}/generateVerificationCode`,
      operationId: "Certificates_GenerateVerificationCode",
      inputSchema: certificateWithETagSchema,
      handler: (input) =>
        run(certificateWithETagSchema, input, async (parsed): Promise<CertificateWithNonceDescription> =>
          client.generateVerificationCode({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            certificateName: parsed.certificateName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "certificates_verify",
      description: "Verifies the certificate's private key possession.",
      method: "POST",
      path: `${CERT_PATH}/verify`,
      operationId: "Certificates_Verify",
      inputSchema: z
        .object({ ...certificateScope, ifMatch: ifMatchSchema, body: verificationBodySchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...certificateScope, ifMatch: ifMatchSchema, body: verificationBodySchema }).strict(),
          input,
          async (parsed): Promise<CertificateDescription> =>
            client.verifyCertificate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              certificateName: parsed.certificateName,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
              body: parsed.body as CertificateVerificationDescription,
            })
        ),
    },
    {
      name: "iot_hub_resource_list_event_hub_consumer_groups",
      description: "Get a list of the consumer groups in the Event Hub-compatible endpoint in an IoT hub.",
      method: "GET",
      path: CONSUMER_GROUPS_PATH,
      operationId: "IotHubResource_ListEventHubConsumerGroups",
      inputSchema: z
        .object({ ...hubScope, eventHubEndpointName: eventHubEndpointNameSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...hubScope, eventHubEndpointName: eventHubEndpointNameSchema }).strict(),
          input,
          async (parsed): Promise<EventHubConsumerGroupsListResult> =>
            client.listEventHubConsumerGroups({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              eventHubEndpointName: parsed.eventHubEndpointName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_delete_event_hub_consumer_group",
      description: "Delete a consumer group from an Event Hub-compatible endpoint in an IoT hub.",
      method: "DELETE",
      path: CONSUMER_GROUP_PATH,
      operationId: "IotHubResource_DeleteEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed): Promise<void> =>
          client.deleteEventHubConsumerGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            eventHubEndpointName: parsed.eventHubEndpointName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_get_event_hub_consumer_group",
      description: "Get a consumer group from the Event Hub-compatible endpoint for an IoT hub.",
      method: "GET",
      path: CONSUMER_GROUP_PATH,
      operationId: "IotHubResource_GetEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed): Promise<EventHubConsumerGroupInfo> =>
          client.getEventHubConsumerGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            eventHubEndpointName: parsed.eventHubEndpointName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_create_event_hub_consumer_group",
      description: "Add a consumer group to an Event Hub-compatible endpoint in an IoT hub.",
      method: "PUT",
      path: CONSUMER_GROUP_PATH,
      operationId: "IotHubResource_CreateEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed): Promise<EventHubConsumerGroupInfo> =>
          client.createEventHubConsumerGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            eventHubEndpointName: parsed.eventHubEndpointName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_export_devices",
      description: "Exports all the device identities in the IoT hub identity registry to a blob container.",
      method: "POST",
      path: `${HUB_PATH}/exportDevices`,
      operationId: "IotHubResource_ExportDevices",
      inputSchema: z.object({ ...hubScope, body: exportDevicesBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...hubScope, body: exportDevicesBodySchema }).strict(),
          input,
          async (parsed): Promise<JobResponse> =>
            client.exportDevices({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as ExportDevicesRequest,
            })
        ),
    },
    {
      name: "iot_hub_resource_import_devices",
      description: "Import, update, or delete device identities in the IoT hub identity registry from a blob.",
      method: "POST",
      path: `${HUB_PATH}/importDevices`,
      operationId: "IotHubResource_ImportDevices",
      inputSchema: z.object({ ...hubScope, body: importDevicesBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...hubScope, body: importDevicesBodySchema }).strict(),
          input,
          async (parsed): Promise<JobResponse> =>
            client.importDevices({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as ImportDevicesRequest,
            })
        ),
    },
    {
      name: "iot_hub_resource_list_jobs",
      description: "Get a list of all the jobs in an IoT hub.",
      method: "GET",
      path: `${HUB_PATH}/jobs`,
      operationId: "IotHubResource_ListJobs",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<JobResponseListResult> =>
          client.listJobs({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_get_job",
      description: "Get the details of a job from an IoT hub.",
      method: "GET",
      path: `${HUB_PATH}/jobs/{jobId}`,
      operationId: "IotHubResource_GetJob",
      inputSchema: z.object({ ...hubScope, jobId: jobIdSchema }).strict(),
      handler: (input) =>
        run(z.object({ ...hubScope, jobId: jobIdSchema }).strict(), input, async (parsed): Promise<JobResponse> =>
          client.getJob({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            jobId: parsed.jobId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_list_keys",
      description: "Get the security metadata for an IoT hub.",
      method: "POST",
      path: `${HUB_PATH}/listkeys`,
      operationId: "IotHubResource_ListKeys",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<SharedAccessSignatureAuthorizationRuleListResult> =>
          client.listKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_get_quota_metrics",
      description: "Get the quota metrics for an IoT hub.",
      method: "GET",
      path: `${HUB_PATH}/quotaMetrics`,
      operationId: "IotHubResource_GetQuotaMetrics",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<IotHubQuotaMetricInfoListResult> =>
          client.getQuotaMetrics({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "iot_hub_resource_get_valid_skus",
      description: "Get the list of valid SKUs for an IoT hub.",
      method: "GET",
      path: `${HUB_PATH}/skus`,
      operationId: "IotHubResource_GetValidSkus",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<IotHubSkuDescriptionListResult> =>
          client.getValidSkus({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IotHubClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IotHubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IotHubClient());

export type { ClientOptions };
