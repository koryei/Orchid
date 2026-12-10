import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the IoT Hub resource provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-iothub-2017-01-19-swagger";
const SERVER_VERSION = "0.0.1";

const HUBS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs";
const NAME_AVAILABILITY_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability";
const GROUP_HUBS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs";
const HUB_PATH = `${GROUP_HUBS_PATH}/{resourceName}`;
const HUB_KEY_PATH = `${HUB_PATH}/IotHubKeys/{keyName}/listkeys`;
const HUB_STATS_PATH = `${HUB_PATH}/IotHubStats`;
const CONSUMER_GROUPS_PATH = `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;
const CONSUMER_GROUP_PATH = `${CONSUMER_GROUPS_PATH}/{name}`;
const EXPORT_DEVICES_PATH = `${HUB_PATH}/exportDevices`;
const IMPORT_DEVICES_PATH = `${HUB_PATH}/importDevices`;
const JOBS_PATH = `${HUB_PATH}/jobs`;
const JOB_PATH = `${JOBS_PATH}/{jobId}`;
const LIST_KEYS_PATH = `${HUB_PATH}/listkeys`;
const QUOTA_METRICS_PATH = `${HUB_PATH}/quotaMetrics`;
const SKUS_PATH = `${HUB_PATH}/skus`;

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("The version of the API, defaults to 2017-01-19");

const subscriptionField = z
  .string()
  .min(1)
  .describe("The subscription identifier that uniquely identifies the Azure subscription");

const resourceGroupField = z.string().min(1).describe("The name of the resource group that contains the IoT hub");

const resourceNameField = z.string().min(1).describe("The name of the IoT hub");

const eventHubEndpointNameField = z
  .string()
  .min(1)
  .describe("The name of the Event Hub-compatible endpoint in the IoT hub");

const consumerGroupNameField = z.string().min(1).describe("The name of the consumer group");

const subscriptionShape = {
  subscriptionId: subscriptionField,
  apiVersion: apiVersionField,
};

const hubShape = {
  ...subscriptionShape,
  resourceGroupName: resourceGroupField,
  resourceName: resourceNameField,
};

const subscriptionSchema = z.object(subscriptionShape).strict();

const groupSchema = z.object({ ...subscriptionShape, resourceGroupName: resourceGroupField }).strict();

const hubSchema = z.object(hubShape).strict();

const consumerGroupsSchema = z
  .object({ ...hubShape, eventHubEndpointName: eventHubEndpointNameField })
  .strict();

const consumerGroupSchema = z
  .object({
    ...hubShape,
    eventHubEndpointName: eventHubEndpointNameField,
    name: consumerGroupNameField,
  })
  .strict();

const nameAvailabilitySchema = z
  .object({
    ...subscriptionShape,
    body: z
      .object({ Name: z.string().min(1).describe("The name of the IoT hub to check") })
      .strict()
      .describe("Set the name parameter in the OperationInputs structure to the name of the IoT hub to check"),
  })
  .strict();

const skuInfoSchema = z
  .object({
    name: z.enum(["F1", "S1", "S2", "S3"]).describe("The name of the SKU"),
    capacity: z.number().int().nonnegative().describe("The number of provisioned IoT Hub units"),
    tier: z.enum(["Free", "Standard"]).optional().describe("The billing tier for the IoT hub"),
  })
  .strict();

const iotHubDescriptionSchema = z
  .object({
    id: z.string().optional().describe("The resource identifier (read-only)"),
    name: z.string().optional().describe("The resource name (read-only)"),
    type: z.string().optional().describe("The resource type (read-only)"),
    location: z.string().min(1).describe("The resource location"),
    subscriptionid: z.string().min(1).describe("The subscription identifier"),
    resourcegroup: z.string().min(1).describe("The name of the resource group that contains the IoT hub"),
    sku: skuInfoSchema,
    etag: z.string().optional().describe("The ETag of the IoT hub"),
    tags: z.record(z.string()).optional().describe("The resource tags"),
    properties: z.record(z.unknown()).optional().describe("The properties of the IoT hub"),
  })
  .strict();

const hubWithBodySchema = z.object({ ...hubShape, body: iotHubDescriptionSchema }).strict();

const exportDevicesSchema = z
  .object({
    ...hubShape,
    body: z
      .object({
        ExportBlobContainerUri: z.string().min(1).describe("The export blob container URI"),
        ExcludeKeys: z.boolean().describe("Whether keys should be excluded during export"),
      })
      .strict()
      .describe("The parameters that specify the export devices operation"),
  })
  .strict();

const importDevicesSchema = z
  .object({
    ...hubShape,
    body: z
      .object({
        InputBlobContainerUri: z.string().min(1).describe("The input blob container URI"),
        OutputBlobContainerUri: z.string().min(1).describe("The output blob container URI"),
      })
      .strict()
      .describe("The parameters that specify the import devices operation"),
  })
  .strict();

const hubKeySchema = z
  .object({ ...hubShape, keyName: z.string().min(1).describe("The name of the shared access policy") })
  .strict();

const jobSchema = z
  .object({ ...hubShape, jobId: z.string().min(1).describe("The job identifier") })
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "iot_hub_resource_list_by_subscription",
      description: `Get all the IoT hubs in a subscription from GET ${HUBS_PATH}.`,
      method: "GET",
      path: HUBS_PATH,
      operationId: "IotHubResource_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<IotHubDescriptionListResult> =>
            client.iotHubResourceListBySubscription({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_check_name_availability",
      description: `Check if an IoT hub name is available from POST ${NAME_AVAILABILITY_PATH}.`,
      method: "POST",
      path: NAME_AVAILABILITY_PATH,
      operationId: "IotHubResource_CheckNameAvailability",
      inputSchema: nameAvailabilitySchema,
      handler: (input) =>
        run(
          nameAvailabilitySchema,
          input,
          async (parsed): Promise<IotHubNameAvailabilityInfo> =>
            client.iotHubResourceCheckNameAvailability({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "iot_hub_resource_list_by_resource_group",
      description: `Get all the IoT hubs in a resource group from GET ${GROUP_HUBS_PATH}.`,
      method: "GET",
      path: GROUP_HUBS_PATH,
      operationId: "IotHubResource_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(
          groupSchema,
          input,
          async (parsed): Promise<IotHubDescriptionListResult> =>
            client.iotHubResourceListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_delete",
      description: `Delete an IoT hub from DELETE ${HUB_PATH}.`,
      method: "DELETE",
      path: HUB_PATH,
      operationId: "IotHubResource_Delete",
      inputSchema: hubSchema,
      handler: (input) =>
        run(
          hubSchema,
          input,
          async (parsed): Promise<IotHubDescription | undefined> =>
            client.iotHubResourceDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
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
        run(
          hubSchema,
          input,
          async (parsed): Promise<IotHubDescription> =>
            client.iotHubResourceGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_create_or_update",
      description: `Create or update the metadata of an IoT hub from PUT ${HUB_PATH}.`,
      method: "PUT",
      path: HUB_PATH,
      operationId: "IotHubResource_CreateOrUpdate",
      inputSchema: hubWithBodySchema,
      handler: (input) =>
        run(
          hubWithBodySchema,
          input,
          async (parsed): Promise<IotHubDescription> =>
            client.iotHubResourceCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "iot_hub_resource_get_keys_for_key_name",
      description: `Get a shared access policy by name from an IoT hub from POST ${HUB_KEY_PATH}.`,
      method: "POST",
      path: HUB_KEY_PATH,
      operationId: "IotHubResource_GetKeysForKeyName",
      inputSchema: hubKeySchema,
      handler: (input) =>
        run(
          hubKeySchema,
          input,
          async (parsed): Promise<SharedAccessSignatureAuthorizationRule> =>
            client.iotHubResourceGetKeysForKeyName({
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
      description: `Get the statistics from an IoT hub from GET ${HUB_STATS_PATH}.`,
      method: "GET",
      path: HUB_STATS_PATH,
      operationId: "IotHubResource_GetStats",
      inputSchema: hubSchema,
      handler: (input) =>
        run(
          hubSchema,
          input,
          async (parsed): Promise<RegistryStatistics> =>
            client.iotHubResourceGetStats({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_list_event_hub_consumer_groups",
      description: `Get a list of the consumer groups in the Event Hub-compatible endpoint from GET ${CONSUMER_GROUPS_PATH}.`,
      method: "GET",
      path: CONSUMER_GROUPS_PATH,
      operationId: "IotHubResource_ListEventHubConsumerGroups",
      inputSchema: consumerGroupsSchema,
      handler: (input) =>
        run(
          consumerGroupsSchema,
          input,
          async (parsed): Promise<EventHubConsumerGroupsListResult> =>
            client.iotHubResourceListEventHubConsumerGroups({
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
      description: `Delete a consumer group from an Event Hub-compatible endpoint from DELETE ${CONSUMER_GROUP_PATH}.`,
      method: "DELETE",
      path: CONSUMER_GROUP_PATH,
      operationId: "IotHubResource_DeleteEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(
          consumerGroupSchema,
          input,
          async (parsed): Promise<undefined> =>
            client.iotHubResourceDeleteEventHubConsumerGroup({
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
      description: `Get a consumer group from the Event Hub-compatible endpoint from GET ${CONSUMER_GROUP_PATH}.`,
      method: "GET",
      path: CONSUMER_GROUP_PATH,
      operationId: "IotHubResource_GetEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(
          consumerGroupSchema,
          input,
          async (parsed): Promise<EventHubConsumerGroupInfo> =>
            client.iotHubResourceGetEventHubConsumerGroup({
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
      description: `Add a consumer group to an Event Hub-compatible endpoint from PUT ${CONSUMER_GROUP_PATH}.`,
      method: "PUT",
      path: CONSUMER_GROUP_PATH,
      operationId: "IotHubResource_CreateEventHubConsumerGroup",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(
          consumerGroupSchema,
          input,
          async (parsed): Promise<EventHubConsumerGroupInfo> =>
            client.iotHubResourceCreateEventHubConsumerGroup({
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
      description: `Export all the device identities in the identity registry to a blob container from POST ${EXPORT_DEVICES_PATH}.`,
      method: "POST",
      path: EXPORT_DEVICES_PATH,
      operationId: "IotHubResource_ExportDevices",
      inputSchema: exportDevicesSchema,
      handler: (input) =>
        run(
          exportDevicesSchema,
          input,
          async (parsed): Promise<JobResponse> =>
            client.iotHubResourceExportDevices({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "iot_hub_resource_import_devices",
      description: `Import, update, or delete device identities in the identity registry from a blob from POST ${IMPORT_DEVICES_PATH}.`,
      method: "POST",
      path: IMPORT_DEVICES_PATH,
      operationId: "IotHubResource_ImportDevices",
      inputSchema: importDevicesSchema,
      handler: (input) =>
        run(
          importDevicesSchema,
          input,
          async (parsed): Promise<JobResponse> =>
            client.iotHubResourceImportDevices({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "iot_hub_resource_list_jobs",
      description: `Get a list of all the jobs in an IoT hub from GET ${JOBS_PATH}.`,
      method: "GET",
      path: JOBS_PATH,
      operationId: "IotHubResource_ListJobs",
      inputSchema: hubSchema,
      handler: (input) =>
        run(
          hubSchema,
          input,
          async (parsed): Promise<JobResponseListResult> =>
            client.iotHubResourceListJobs({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_get_job",
      description: `Get the details of a job from an IoT hub from GET ${JOB_PATH}.`,
      method: "GET",
      path: JOB_PATH,
      operationId: "IotHubResource_GetJob",
      inputSchema: jobSchema,
      handler: (input) =>
        run(
          jobSchema,
          input,
          async (parsed): Promise<JobResponse> =>
            client.iotHubResourceGetJob({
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
      description: `Get the security metadata for an IoT hub from POST ${LIST_KEYS_PATH}.`,
      method: "POST",
      path: LIST_KEYS_PATH,
      operationId: "IotHubResource_ListKeys",
      inputSchema: hubSchema,
      handler: (input) =>
        run(
          hubSchema,
          input,
          async (parsed): Promise<SharedAccessSignatureAuthorizationRuleListResult> =>
            client.iotHubResourceListKeys({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_get_quota_metrics",
      description: `Get the quota metrics for an IoT hub from GET ${QUOTA_METRICS_PATH}.`,
      method: "GET",
      path: QUOTA_METRICS_PATH,
      operationId: "IotHubResource_GetQuotaMetrics",
      inputSchema: hubSchema,
      handler: (input) =>
        run(
          hubSchema,
          input,
          async (parsed): Promise<IotHubQuotaMetricInfoListResult> =>
            client.iotHubResourceGetQuotaMetrics({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "iot_hub_resource_get_valid_skus",
      description: `Get the list of valid SKUs for an IoT hub from GET ${SKUS_PATH}.`,
      method: "GET",
      path: SKUS_PATH,
      operationId: "IotHubResource_GetValidSkus",
      inputSchema: hubSchema,
      handler: (input) =>
        run(
          hubSchema,
          input,
          async (parsed): Promise<IotHubSkuDescriptionListResult> =>
            client.iotHubResourceGetValidSkus({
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
