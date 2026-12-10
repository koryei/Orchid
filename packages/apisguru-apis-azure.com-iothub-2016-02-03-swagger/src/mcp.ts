import { z } from "zod";
import {
  ApiError,
  IotHubClient,
  type EventHubConsumerGroupInfo,
  type EventHubConsumerGroupsListResult,
  type IotHubDescription,
  type IotHubDescriptionListResult,
  type IotHubNameAvailabilityInfo,
  type IotHubQuotaMetricInfoListResult,
  type IotHubSkuDescriptionListResult,
  type JobResponse,
  type JobResponseListResult,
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

/** Semantic MCP server exposing every operation of the Azure IoT Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-iothub-2016-02-03-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_HUBS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability";
const RG_HUBS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs";
const HUB_PATH = `${RG_HUBS_PATH}/{resourceName}`;
const CONSUMER_GROUPS_PATH = `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;
const CONSUMER_GROUP_PATH = `${CONSUMER_GROUPS_PATH}/{name}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The subscription identifier (defaults to the client subscription)");

const apiVersionSchema = z.string().min(1).optional().describe("The version of the API, e.g. 2016-02-03");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the IoT hub");

const resourceNameSchema = z.string().min(1).describe("The name of the IoT hub");

const eventHubEndpointNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Event Hub-compatible endpoint");

const consumerGroupNameSchema = z.string().min(1).describe("The name of the consumer group");

const jobIdSchema = z.string().min(1).describe("The job identifier");

const keyNameSchema = z.string().min(1).describe("The name of the shared access policy");

const subscriptionShape = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const hubShape = {
  ...subscriptionShape,
  resourceGroupName: resourceGroupNameSchema,
  resourceName: resourceNameSchema,
};

const consumerGroupShape = {
  ...hubShape,
  eventHubEndpointName: eventHubEndpointNameSchema,
  name: consumerGroupNameSchema,
};

const subscriptionSchema = z.object(subscriptionShape).strict();

const resourceGroupSchema = z
  .object({ ...subscriptionShape, resourceGroupName: resourceGroupNameSchema })
  .strict();

const hubSchema = z.object(hubShape).strict();

const consumerGroupSchema = z.object(consumerGroupShape).strict();

const consumerGroupsSchema = z
  .object({ ...hubShape, eventHubEndpointName: eventHubEndpointNameSchema })
  .strict();

const jobSchema = z.object({ ...hubShape, jobId: jobIdSchema }).strict();

const keySchema = z.object({ ...hubShape, keyName: keyNameSchema }).strict();

const operationInputsSchema = z
  .object({ Name: z.string().min(1).describe("The name of the IoT hub to check") })
  .strict();

const checkNameAvailabilitySchema = z
  .object({ ...subscriptionShape, body: operationInputsSchema })
  .strict();

const sharedAccessRuleSchema = z
  .object({
    keyName: z.string().min(1),
    primaryKey: z.string().optional(),
    rights: z.string().min(1),
    secondaryKey: z.string().optional(),
  })
  .strict();

const feedbackPropertiesSchema = z
  .object({
    lockDurationAsIso8601: z.string().optional(),
    maxDeliveryCount: z.number().int().min(1).max(100).optional(),
    ttlAsIso8601: z.string().optional(),
  })
  .strict();

const cloudToDevicePropertiesSchema = z
  .object({
    defaultTtlAsIso8601: z.string().optional(),
    feedback: feedbackPropertiesSchema.optional(),
    maxDeliveryCount: z.number().int().min(1).max(100).optional(),
  })
  .strict();

const eventHubPropertiesSchema = z
  .object({
    endpoint: z.string().optional(),
    partitionCount: z.number().int().optional(),
    partitionIds: z.array(z.string()).optional(),
    path: z.string().optional(),
    retentionTimeInDays: z.number().int().optional(),
  })
  .strict();

const messagingEndpointPropertiesSchema = z
  .object({
    lockDurationAsIso8601: z.string().optional(),
    maxDeliveryCount: z.number().int().min(1).max(100).optional(),
    ttlAsIso8601: z.string().optional(),
  })
  .strict();

const storageEndpointPropertiesSchema = z
  .object({
    connectionString: z.string().min(1),
    containerName: z.string().min(1),
    sasTtlAsIso8601: z.string().optional(),
  })
  .strict();

const ipFilterRuleSchema = z
  .object({
    action: z.enum(["Accept", "Reject"]),
    filterName: z.string().min(1),
    ipMask: z.string().min(1),
  })
  .strict();

const operationsMonitoringPropertiesSchema = z
  .object({ events: z.record(z.string()).optional() })
  .strict();

const iotHubPropertiesSchema = z
  .object({
    authorizationPolicies: z.array(sharedAccessRuleSchema).optional(),
    cloudToDevice: cloudToDevicePropertiesSchema.optional(),
    comments: z.string().optional(),
    enableFileUploadNotifications: z.boolean().optional(),
    eventHubEndpoints: z.record(eventHubPropertiesSchema).optional(),
    features: z.enum(["None", "DeviceManagement"]).optional(),
    hostName: z.string().optional(),
    ipFilterRules: z.array(ipFilterRuleSchema).optional(),
    messagingEndpoints: z.record(messagingEndpointPropertiesSchema).optional(),
    operationsMonitoringProperties: operationsMonitoringPropertiesSchema.optional(),
    provisioningState: z.string().optional(),
    storageEndpoints: z.record(storageEndpointPropertiesSchema).optional(),
  })
  .strict();

const iotHubSkuInfoSchema = z
  .object({
    capacity: z.number().int().min(0),
    name: z.enum(["F1", "S1", "S2", "S3"]),
    tier: z.enum(["Free", "Standard"]).optional(),
  })
  .strict();

const iotHubDescriptionSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().min(1),
    name: z.string().optional(),
    properties: iotHubPropertiesSchema.optional(),
    resourcegroup: z.string().min(1),
    sku: iotHubSkuInfoSchema,
    subscriptionid: z.string().min(1),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const createOrUpdateSchema = z.object({ ...hubShape, body: iotHubDescriptionSchema }).strict();

const exportDevicesSchema = z
  .object({
    ...hubShape,
    body: z
      .object({
        ExcludeKeys: z.boolean(),
        ExportBlobContainerUri: z.string().min(1),
      })
      .strict(),
  })
  .strict();

const importDevicesSchema = z
  .object({
    ...hubShape,
    body: z
      .object({
        InputBlobContainerUri: z.string().min(1),
        OutputBlobContainerUri: z.string().min(1),
      })
      .strict(),
  })
  .strict();

type SubscriptionInput = z.infer<typeof subscriptionSchema>;
type ResourceGroupInput = z.infer<typeof resourceGroupSchema>;
type HubInput = z.infer<typeof hubSchema>;
type ConsumerGroupInput = z.infer<typeof consumerGroupSchema>;
type ConsumerGroupsInput = z.infer<typeof consumerGroupsSchema>;
type JobInput = z.infer<typeof jobSchema>;
type KeyInput = z.infer<typeof keySchema>;
type CheckNameAvailabilityInput = z.infer<typeof checkNameAvailabilitySchema>;
type CreateOrUpdateInput = z.infer<typeof createOrUpdateSchema>;
type ExportDevicesInput = z.infer<typeof exportDevicesSchema>;
type ImportDevicesInput = z.infer<typeof importDevicesSchema>;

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
      name: "iot_hub_resource_list_by_subscription",
      description: `Get all the IoT hubs in a subscription from GET ${SUB_HUBS_PATH}.`,
      method: "GET",
      path: SUB_HUBS_PATH,
      operationId: "IotHubResource_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed: SubscriptionInput): Promise<IotHubDescriptionListResult> =>
            client.listBySubscription({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_check_name_availability",
      description: `Check if an IoT hub name is available with POST ${CHECK_NAME_PATH}.`,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "IotHubResource_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed: CheckNameAvailabilityInput): Promise<IotHubNameAvailabilityInfo> =>
            client.checkNameAvailability(parsed.body, {
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_list_by_resource_group",
      description: `Get all the IoT hubs in a resource group from GET ${RG_HUBS_PATH}.`,
      method: "GET",
      path: RG_HUBS_PATH,
      operationId: "IotHubResource_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed: ResourceGroupInput): Promise<IotHubDescriptionListResult> =>
            client.listByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              resourceGroupName: parsed.resourceGroupName,
            })
        ),
    },
    {
      name: "iot_hub_resource_delete",
      description: `Delete an IoT hub with DELETE ${HUB_PATH}.`,
      method: "DELETE",
      path: HUB_PATH,
      operationId: "IotHubResource_Delete",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed: HubInput): Promise<IotHubDescription | undefined> =>
          client.delete({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
          })
        ),
    },
    {
      name: "iot_hub_resource_get",
      description: `Get the non-security related metadata of an IoT hub from GET ${HUB_PATH}.`,
      method: "GET",
      path: HUB_PATH,
      operationId: "IotHubResource_Get",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed: HubInput): Promise<IotHubDescription> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
          })
        ),
    },
    {
      name: "iot_hub_resource_create_or_update",
      description: `Create or update the metadata of an IoT hub with PUT ${HUB_PATH}.`,
      method: "PUT",
      path: HUB_PATH,
      operationId: "IotHubResource_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed: CreateOrUpdateInput): Promise<IotHubDescription> =>
            client.createOrUpdate(parsed.body, {
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
            })
        ),
    },
    {
      name: "iot_hub_resource_get_keys_for_key_name",
      description: `Get a shared access policy by name from an IoT hub with POST ${HUB_PATH}/IotHubKeys/{keyName}/listkeys.`,
      method: "POST",
      path: `${HUB_PATH}/IotHubKeys/{keyName}/listkeys`,
      operationId: "IotHubResource_GetKeysForKeyName",
      inputSchema: keySchema,
      handler: (input) =>
        run(
          keySchema,
          input,
          async (parsed: KeyInput): Promise<SharedAccessSignatureAuthorizationRule> =>
            client.getKeysForKeyName({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              keyName: parsed.keyName,
            })
        ),
    },
    {
      name: "iot_hub_resource_get_stats",
      description: `Get the statistics from an IoT hub from GET ${HUB_PATH}/IotHubStats.`,
      method: "GET",
      path: `${HUB_PATH}/IotHubStats`,
      operationId: "IotHubResource_GetStats",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed: HubInput): Promise<RegistryStatistics> =>
          client.getStats({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
          })
        ),
    },
    {
      name: "iot_hub_resource_list_event_hub_consumer_groups",
      description: `Get a list of the consumer groups in the Event Hub-compatible device-to-cloud endpoint from GET ${CONSUMER_GROUPS_PATH}.`,
      method: "GET",
      path: CONSUMER_GROUPS_PATH,
      operationId: "IotHubResource_ListEventHubConsumerGroups",
      inputSchema: consumerGroupsSchema,
      handler: (input) =>
        run(
          consumerGroupsSchema,
          input,
          async (parsed: ConsumerGroupsInput): Promise<EventHubConsumerGroupsListResult> =>
            client.listEventHubConsumerGroups({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              eventHubEndpointName: parsed.eventHubEndpointName,
            })
        ),
    },
    {
      name: "iot_hub_resource_delete_event_hub_consumer_group",
      description: `Delete a consumer group from an Event Hub-compatible endpoint in an IoT hub with DELETE ${CONSUMER_GROUP_PATH}.`,
      method: "DELETE",
      path: CONSUMER_GROUP_PATH,
      operationId: "IotHubResource_DeleteEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed: ConsumerGroupInput): Promise<void> =>
          client.deleteEventHubConsumerGroup({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            eventHubEndpointName: parsed.eventHubEndpointName,
            name: parsed.name,
          })
        ),
    },
    {
      name: "iot_hub_resource_get_event_hub_consumer_group",
      description: `Get a consumer group from the Event Hub-compatible device-to-cloud endpoint for an IoT hub from GET ${CONSUMER_GROUP_PATH}.`,
      method: "GET",
      path: CONSUMER_GROUP_PATH,
      operationId: "IotHubResource_GetEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(
          consumerGroupSchema,
          input,
          async (parsed: ConsumerGroupInput): Promise<EventHubConsumerGroupInfo> =>
            client.getEventHubConsumerGroup({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              eventHubEndpointName: parsed.eventHubEndpointName,
              name: parsed.name,
            })
        ),
    },
    {
      name: "iot_hub_resource_create_event_hub_consumer_group",
      description: `Add a consumer group to an Event Hub-compatible endpoint in an IoT hub with PUT ${CONSUMER_GROUP_PATH}.`,
      method: "PUT",
      path: CONSUMER_GROUP_PATH,
      operationId: "IotHubResource_CreateEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(
          consumerGroupSchema,
          input,
          async (parsed: ConsumerGroupInput): Promise<EventHubConsumerGroupInfo> =>
            client.createEventHubConsumerGroup({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              eventHubEndpointName: parsed.eventHubEndpointName,
              name: parsed.name,
            })
        ),
    },
    {
      name: "iot_hub_resource_export_devices",
      description: `Exports all the device identities in the IoT hub identity registry to a blob container with POST ${HUB_PATH}/exportDevices.`,
      method: "POST",
      path: `${HUB_PATH}/exportDevices`,
      operationId: "IotHubResource_ExportDevices",
      inputSchema: exportDevicesSchema,
      handler: (input) =>
        run(
          exportDevicesSchema,
          input,
          async (parsed: ExportDevicesInput): Promise<JobResponse> =>
            client.exportDevices(parsed.body, {
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
            })
        ),
    },
    {
      name: "iot_hub_resource_import_devices",
      description: `Import, update, or delete device identities in the IoT hub identity registry from a blob with POST ${HUB_PATH}/importDevices.`,
      method: "POST",
      path: `${HUB_PATH}/importDevices`,
      operationId: "IotHubResource_ImportDevices",
      inputSchema: importDevicesSchema,
      handler: (input) =>
        run(
          importDevicesSchema,
          input,
          async (parsed: ImportDevicesInput): Promise<JobResponse> =>
            client.importDevices(parsed.body, {
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
            })
        ),
    },
    {
      name: "iot_hub_resource_list_jobs",
      description: `Get a list of all the jobs in an IoT hub from GET ${HUB_PATH}/jobs.`,
      method: "GET",
      path: `${HUB_PATH}/jobs`,
      operationId: "IotHubResource_ListJobs",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed: HubInput): Promise<JobResponseListResult> =>
          client.listJobs({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
          })
        ),
    },
    {
      name: "iot_hub_resource_get_job",
      description: `Get the details of a job from an IoT hub from GET ${HUB_PATH}/jobs/{jobId}.`,
      method: "GET",
      path: `${HUB_PATH}/jobs/{jobId}`,
      operationId: "IotHubResource_GetJob",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed: JobInput): Promise<JobResponse> =>
          client.getJob({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            jobId: parsed.jobId,
          })
        ),
    },
    {
      name: "iot_hub_resource_list_keys",
      description: `Get the security metadata for an IoT hub with POST ${HUB_PATH}/listkeys.`,
      method: "POST",
      path: `${HUB_PATH}/listkeys`,
      operationId: "IotHubResource_ListKeys",
      inputSchema: hubSchema,
      handler: (input) =>
        run(
          hubSchema,
          input,
          async (parsed: HubInput): Promise<SharedAccessSignatureAuthorizationRuleListResult> =>
            client.listKeys({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
            })
        ),
    },
    {
      name: "iot_hub_resource_get_quota_metrics",
      description: `Get the quota metrics for an IoT hub from GET ${HUB_PATH}/quotaMetrics.`,
      method: "GET",
      path: `${HUB_PATH}/quotaMetrics`,
      operationId: "IotHubResource_GetQuotaMetrics",
      inputSchema: hubSchema,
      handler: (input) =>
        run(
          hubSchema,
          input,
          async (parsed: HubInput): Promise<IotHubQuotaMetricInfoListResult> =>
            client.getQuotaMetrics({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
            })
        ),
    },
    {
      name: "iot_hub_resource_get_valid_skus",
      description: `Get the list of valid SKUs for an IoT hub from GET ${HUB_PATH}/skus.`,
      method: "GET",
      path: `${HUB_PATH}/skus`,
      operationId: "IotHubResource_GetValidSkus",
      inputSchema: hubSchema,
      handler: (input) =>
        run(
          hubSchema,
          input,
          async (parsed: HubInput): Promise<IotHubSkuDescriptionListResult> =>
            client.getValidSkus({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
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
