import { z } from "zod";
import { ApiError, IotHubClient } from "./client";
import { HUB_PATH, SDK_ENDPOINTS } from "./endpoints";
import { LIMITS, assertSafeJson } from "./security";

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

const SUB_HUBS_PATH = SDK_ENDPOINTS[0]?.path ?? "";
const CHECK_NAME_PATH = SDK_ENDPOINTS[1]?.path ?? "";
const RG_HUBS_PATH = SDK_ENDPOINTS[2]?.path ?? "";
const CONSUMER_GROUPS_PATH = `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;
const CONSUMER_GROUP_PATH = `${CONSUMER_GROUPS_PATH}/{name}`;

/** A bounded identifier string: no control characters, capped length. */
const identifier = (max: number) => z.string().min(1).max(max).regex(/^[^\u0000-\u001f\u007f]+$/);

const subscriptionIdSchema = identifier(256).optional().describe("The subscription identifier (defaults to the client subscription)");
const apiVersionSchema = identifier(32).optional().describe("The version of the API, e.g. 2016-02-03");
const resourceGroupNameSchema = identifier(256).describe("The name of the resource group that contains the IoT hub");
const resourceNameSchema = identifier(256).describe("The name of the IoT hub");
const eventHubEndpointNameSchema = identifier(256).describe("The name of the Event Hub-compatible endpoint");
const consumerGroupNameSchema = identifier(256).describe("The name of the consumer group");
const jobIdSchema = identifier(256).describe("The job identifier");
const keyNameSchema = identifier(256).describe("The name of the shared access policy");
const boundedText = z.string().max(LIMITS.stringLength);

const subscriptionShape = { subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema };
const hubShape = { ...subscriptionShape, resourceGroupName: resourceGroupNameSchema, resourceName: resourceNameSchema };
const consumerGroupShape = { ...hubShape, eventHubEndpointName: eventHubEndpointNameSchema, name: consumerGroupNameSchema };

const subscriptionSchema = z.object(subscriptionShape).strict();
const resourceGroupSchema = z.object({ ...subscriptionShape, resourceGroupName: resourceGroupNameSchema }).strict();
const hubSchema = z.object(hubShape).strict();
const consumerGroupSchema = z.object(consumerGroupShape).strict();
const consumerGroupsSchema = z.object({ ...hubShape, eventHubEndpointName: eventHubEndpointNameSchema }).strict();
const jobSchema = z.object({ ...hubShape, jobId: jobIdSchema }).strict();
const keySchema = z.object({ ...hubShape, keyName: keyNameSchema }).strict();

/** A plain JSON map that refuses prototype-polluting keys. */
const safeRecord = z
  .record(boundedText)
  .refine((value) => Object.keys(value).every((key) => !["__proto__", "constructor", "prototype"].includes(key)), {
    message: "Unsafe object key",
  });

const operationInputsSchema = z.object({ Name: identifier(256).describe("The name of the IoT hub to check") }).strict();
const checkNameAvailabilitySchema = z.object({ ...subscriptionShape, body: operationInputsSchema }).strict();

const sharedAccessRuleSchema = z
  .object({ keyName: identifier(256), primaryKey: boundedText.optional(), rights: identifier(256), secondaryKey: boundedText.optional() })
  .strict();

const feedbackPropertiesSchema = z
  .object({ lockDurationAsIso8601: boundedText.optional(), maxDeliveryCount: z.number().int().min(1).max(100).optional(), ttlAsIso8601: boundedText.optional() })
  .strict();

const cloudToDevicePropertiesSchema = z
  .object({ defaultTtlAsIso8601: boundedText.optional(), feedback: feedbackPropertiesSchema.optional(), maxDeliveryCount: z.number().int().min(1).max(100).optional() })
  .strict();

const eventHubPropertiesSchema = z
  .object({
    endpoint: boundedText.optional(),
    partitionCount: z.number().int().optional(),
    partitionIds: z.array(boundedText).max(LIMITS.arrayLength).optional(),
    path: boundedText.optional(),
    retentionTimeInDays: z.number().int().optional(),
  })
  .strict();

const messagingEndpointPropertiesSchema = z
  .object({ lockDurationAsIso8601: boundedText.optional(), maxDeliveryCount: z.number().int().min(1).max(100).optional(), ttlAsIso8601: boundedText.optional() })
  .strict();

const storageEndpointPropertiesSchema = z
  .object({ connectionString: identifier(LIMITS.stringLength), containerName: identifier(256), sasTtlAsIso8601: boundedText.optional() })
  .strict();

const ipFilterRuleSchema = z
  .object({ action: z.enum(["Accept", "Reject"]), filterName: identifier(256), ipMask: identifier(64) })
  .strict();

const operationsMonitoringPropertiesSchema = z.object({ events: safeRecord.optional() }).strict();

const iotHubPropertiesSchema = z
  .object({
    authorizationPolicies: z.array(sharedAccessRuleSchema).max(LIMITS.arrayLength).optional(),
    cloudToDevice: cloudToDevicePropertiesSchema.optional(),
    comments: boundedText.optional(),
    enableFileUploadNotifications: z.boolean().optional(),
    eventHubEndpoints: z.record(eventHubPropertiesSchema).optional(),
    features: z.enum(["None", "DeviceManagement"]).optional(),
    hostName: boundedText.optional(),
    ipFilterRules: z.array(ipFilterRuleSchema).max(LIMITS.arrayLength).optional(),
    messagingEndpoints: z.record(messagingEndpointPropertiesSchema).optional(),
    operationsMonitoringProperties: operationsMonitoringPropertiesSchema.optional(),
    provisioningState: boundedText.optional(),
    storageEndpoints: z.record(storageEndpointPropertiesSchema).optional(),
  })
  .strict();

const iotHubSkuInfoSchema = z.object({ capacity: z.number().int().min(0), name: z.enum(["F1", "S1", "S2", "S3"]), tier: z.enum(["Free", "Standard"]).optional() }).strict();

const iotHubDescriptionSchema = z
  .object({
    etag: boundedText.optional(),
    id: boundedText.optional(),
    location: identifier(256),
    name: boundedText.optional(),
    properties: iotHubPropertiesSchema.optional(),
    resourcegroup: identifier(256),
    sku: iotHubSkuInfoSchema,
    subscriptionid: identifier(256),
    tags: safeRecord.optional(),
    type: boundedText.optional(),
  })
  .strict();

const createOrUpdateSchema = z.object({ ...hubShape, body: iotHubDescriptionSchema }).strict();
const exportDevicesSchema = z
  .object({ ...hubShape, body: z.object({ ExcludeKeys: z.boolean(), ExportBlobContainerUri: identifier(LIMITS.stringLength) }).strict() })
  .strict();
const importDevicesSchema = z
  .object({
    ...hubShape,
    body: z.object({ InputBlobContainerUri: identifier(LIMITS.stringLength), OutputBlobContainerUri: identifier(LIMITS.stringLength) }).strict(),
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
    const detail = error.issues.slice(0, 5).map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Bound the input before Zod sees it: depth, node count and size limits. */
function guard(input: unknown): void {
  assertSafeJson(input);
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    guard(input);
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

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
}

const SPECS: Readonly<Record<string, ToolSpec>> = {
  IotHubResource_ListBySubscription: {
    name: "iot_hub_resource_list_by_subscription",
    description: `Get all the IoT hubs in a subscription from GET ${SUB_HUBS_PATH}.`,
    operationId: "IotHubResource_ListBySubscription",
  },
  IotHubResource_CheckNameAvailability: {
    name: "iot_hub_resource_check_name_availability",
    description: `Check if an IoT hub name is available with POST ${CHECK_NAME_PATH}.`,
    operationId: "IotHubResource_CheckNameAvailability",
  },
  IotHubResource_ListByResourceGroup: {
    name: "iot_hub_resource_list_by_resource_group",
    description: `Get all the IoT hubs in a resource group from GET ${RG_HUBS_PATH}.`,
    operationId: "IotHubResource_ListByResourceGroup",
  },
  IotHubResource_Delete: {
    name: "iot_hub_resource_delete",
    description: `Delete an IoT hub with DELETE ${HUB_PATH}.`,
    operationId: "IotHubResource_Delete",
  },
  IotHubResource_Get: {
    name: "iot_hub_resource_get",
    description: `Get the non-security related metadata of an IoT hub from GET ${HUB_PATH}.`,
    operationId: "IotHubResource_Get",
  },
  IotHubResource_CreateOrUpdate: {
    name: "iot_hub_resource_create_or_update",
    description: `Create or update the metadata of an IoT hub with PUT ${HUB_PATH}.`,
    operationId: "IotHubResource_CreateOrUpdate",
  },
  IotHubResource_GetKeysForKeyName: {
    name: "iot_hub_resource_get_keys_for_key_name",
    description: `Get a shared access policy by name from an IoT hub with POST ${HUB_PATH}/IotHubKeys/{keyName}/listkeys.`,
    operationId: "IotHubResource_GetKeysForKeyName",
  },
  IotHubResource_GetStats: {
    name: "iot_hub_resource_get_stats",
    description: `Get the statistics from an IoT hub from GET ${HUB_PATH}/IotHubStats.`,
    operationId: "IotHubResource_GetStats",
  },
  IotHubResource_ListEventHubConsumerGroups: {
    name: "iot_hub_resource_list_event_hub_consumer_groups",
    description: `Get a list of the consumer groups in the Event Hub-compatible device-to-cloud endpoint from GET ${CONSUMER_GROUPS_PATH}.`,
    operationId: "IotHubResource_ListEventHubConsumerGroups",
  },
  IotHubResource_DeleteEventHubConsumerGroup: {
    name: "iot_hub_resource_delete_event_hub_consumer_group",
    description: `Delete a consumer group from an Event Hub-compatible endpoint in an IoT hub with DELETE ${CONSUMER_GROUP_PATH}.`,
    operationId: "IotHubResource_DeleteEventHubConsumerGroup",
  },
  IotHubResource_GetEventHubConsumerGroup: {
    name: "iot_hub_resource_get_event_hub_consumer_group",
    description: `Get a consumer group from the Event Hub-compatible device-to-cloud endpoint for an IoT hub from GET ${CONSUMER_GROUP_PATH}.`,
    operationId: "IotHubResource_GetEventHubConsumerGroup",
  },
  IotHubResource_CreateEventHubConsumerGroup: {
    name: "iot_hub_resource_create_event_hub_consumer_group",
    description: `Add a consumer group to an Event Hub-compatible endpoint in an IoT hub with PUT ${CONSUMER_GROUP_PATH}.`,
    operationId: "IotHubResource_CreateEventHubConsumerGroup",
  },
  IotHubResource_ExportDevices: {
    name: "iot_hub_resource_export_devices",
    description: `Exports all the device identities in the IoT hub identity registry to a blob container with POST ${HUB_PATH}/exportDevices.`,
    operationId: "IotHubResource_ExportDevices",
  },
  IotHubResource_ImportDevices: {
    name: "iot_hub_resource_import_devices",
    description: `Import, update, or delete device identities in the IoT hub identity registry from a blob with POST ${HUB_PATH}/importDevices.`,
    operationId: "IotHubResource_ImportDevices",
  },
  IotHubResource_ListJobs: {
    name: "iot_hub_resource_list_jobs",
    description: `Get a list of all the jobs in an IoT hub from GET ${HUB_PATH}/jobs.`,
    operationId: "IotHubResource_ListJobs",
  },
  IotHubResource_GetJob: {
    name: "iot_hub_resource_get_job",
    description: `Get the details of a job from an IoT hub from GET ${HUB_PATH}/jobs/{jobId}.`,
    operationId: "IotHubResource_GetJob",
  },
  IotHubResource_ListKeys: {
    name: "iot_hub_resource_list_keys",
    description: `Get the security metadata for an IoT hub with POST ${HUB_PATH}/listkeys.`,
    operationId: "IotHubResource_ListKeys",
  },
  IotHubResource_GetQuotaMetrics: {
    name: "iot_hub_resource_get_quota_metrics",
    description: `Get the quota metrics for an IoT hub from GET ${HUB_PATH}/quotaMetrics.`,
    operationId: "IotHubResource_GetQuotaMetrics",
  },
  IotHubResource_GetValidSkus: {
    name: "iot_hub_resource_get_valid_skus",
    description: `Get the list of valid SKUs for an IoT hub from GET ${HUB_PATH}/skus.`,
    operationId: "IotHubResource_GetValidSkus",
  },
};

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IotHubClient): readonly McpTool[] {
  const tools: McpTool[] = [];

  for (const endpoint of SDK_ENDPOINTS) {
    const spec = SPECS[endpoint.operationId];
    if (spec === undefined) {
      throw new Error(`Missing MCP tool specification for ${endpoint.operationId}`);
    }
    const base = { name: spec.name, description: spec.description, method: endpoint.method, path: endpoint.path, operationId: endpoint.operationId };
    const params = (parsed: HubInput) => ({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion, resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName });

    switch (endpoint.operationId) {
      case "IotHubResource_ListBySubscription":
        tools.push({ ...base, inputSchema: subscriptionSchema, handler: (input) => run(subscriptionSchema, input, (parsed: SubscriptionInput) => client.listBySubscription({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })) });
        break;
      case "IotHubResource_CheckNameAvailability":
        tools.push({ ...base, inputSchema: checkNameAvailabilitySchema, handler: (input) => run(checkNameAvailabilitySchema, input, (parsed: CheckNameAvailabilityInput) => client.checkNameAvailability(parsed.body, { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })) });
        break;
      case "IotHubResource_ListByResourceGroup":
        tools.push({ ...base, inputSchema: resourceGroupSchema, handler: (input) => run(resourceGroupSchema, input, (parsed: ResourceGroupInput) => client.listByResourceGroup({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion, resourceGroupName: parsed.resourceGroupName })) });
        break;
      case "IotHubResource_Delete":
        tools.push({ ...base, inputSchema: hubSchema, handler: (input) => run(hubSchema, input, (parsed: HubInput) => client.delete(params(parsed))) });
        break;
      case "IotHubResource_Get":
        tools.push({ ...base, inputSchema: hubSchema, handler: (input) => run(hubSchema, input, (parsed: HubInput) => client.get(params(parsed))) });
        break;
      case "IotHubResource_CreateOrUpdate":
        tools.push({ ...base, inputSchema: createOrUpdateSchema, handler: (input) => run(createOrUpdateSchema, input, (parsed: CreateOrUpdateInput) => client.createOrUpdate(parsed.body, params(parsed))) });
        break;
      case "IotHubResource_GetKeysForKeyName":
        tools.push({ ...base, inputSchema: keySchema, handler: (input) => run(keySchema, input, (parsed: KeyInput) => client.getKeysForKeyName({ ...params(parsed), keyName: parsed.keyName })) });
        break;
      case "IotHubResource_GetStats":
        tools.push({ ...base, inputSchema: hubSchema, handler: (input) => run(hubSchema, input, (parsed: HubInput) => client.getStats(params(parsed))) });
        break;
      case "IotHubResource_ListEventHubConsumerGroups":
        tools.push({ ...base, inputSchema: consumerGroupsSchema, handler: (input) => run(consumerGroupsSchema, input, (parsed: ConsumerGroupsInput) => client.listEventHubConsumerGroups({ ...params(parsed), eventHubEndpointName: parsed.eventHubEndpointName })) });
        break;
      case "IotHubResource_DeleteEventHubConsumerGroup":
        tools.push({ ...base, inputSchema: consumerGroupSchema, handler: (input) => run(consumerGroupSchema, input, (parsed: ConsumerGroupInput) => client.deleteEventHubConsumerGroup({ ...params(parsed), eventHubEndpointName: parsed.eventHubEndpointName, name: parsed.name })) });
        break;
      case "IotHubResource_GetEventHubConsumerGroup":
        tools.push({ ...base, inputSchema: consumerGroupSchema, handler: (input) => run(consumerGroupSchema, input, (parsed: ConsumerGroupInput) => client.getEventHubConsumerGroup({ ...params(parsed), eventHubEndpointName: parsed.eventHubEndpointName, name: parsed.name })) });
        break;
      case "IotHubResource_CreateEventHubConsumerGroup":
        tools.push({ ...base, inputSchema: consumerGroupSchema, handler: (input) => run(consumerGroupSchema, input, (parsed: ConsumerGroupInput) => client.createEventHubConsumerGroup({ ...params(parsed), eventHubEndpointName: parsed.eventHubEndpointName, name: parsed.name })) });
        break;
      case "IotHubResource_ExportDevices":
        tools.push({ ...base, inputSchema: exportDevicesSchema, handler: (input) => run(exportDevicesSchema, input, (parsed: ExportDevicesInput) => client.exportDevices(parsed.body, params(parsed))) });
        break;
      case "IotHubResource_ImportDevices":
        tools.push({ ...base, inputSchema: importDevicesSchema, handler: (input) => run(importDevicesSchema, input, (parsed: ImportDevicesInput) => client.importDevices(parsed.body, params(parsed))) });
        break;
      case "IotHubResource_ListJobs":
        tools.push({ ...base, inputSchema: hubSchema, handler: (input) => run(hubSchema, input, (parsed: HubInput) => client.listJobs(params(parsed))) });
        break;
      case "IotHubResource_GetJob":
        tools.push({ ...base, inputSchema: jobSchema, handler: (input) => run(jobSchema, input, (parsed: JobInput) => client.getJob({ ...params(parsed), jobId: parsed.jobId })) });
        break;
      case "IotHubResource_ListKeys":
        tools.push({ ...base, inputSchema: hubSchema, handler: (input) => run(hubSchema, input, (parsed: HubInput) => client.listKeys(params(parsed))) });
        break;
      case "IotHubResource_GetQuotaMetrics":
        tools.push({ ...base, inputSchema: hubSchema, handler: (input) => run(hubSchema, input, (parsed: HubInput) => client.getQuotaMetrics(params(parsed))) });
        break;
      case "IotHubResource_GetValidSkus":
        tools.push({ ...base, inputSchema: hubSchema, handler: (input) => run(hubSchema, input, (parsed: HubInput) => client.getValidSkus(params(parsed))) });
        break;
      default:
        throw new Error(`Unhandled operation ${endpoint.operationId}`);
    }
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IotHubClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
