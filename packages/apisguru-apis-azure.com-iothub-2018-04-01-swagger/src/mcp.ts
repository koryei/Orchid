import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
  type JsonValue,
  type RequestOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-iothub-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Resource group containing the IoT hub");
const resourceName = z.string().min(1).describe("Name of the IoT hub");
const certificateName = z.string().min(1).describe("Name of the certificate");
const apiVersion = z.string().min(1).optional().describe("Azure API version, defaults to 2018-04-01");
const ifMatch = z.string().min(1).optional().describe("ETag of the resource for optimistic concurrency");

const jsonObject = z.record(z.string(), z.unknown()).describe("Arbitrary JSON object");

const hubParams = z.object({ subscriptionId, resourceGroupName, resourceName, apiVersion }).strict();
const endpointParams = z
  .object({ subscriptionId, resourceGroupName, resourceName, eventHubEndpointName: z.string().min(1), apiVersion })
  .strict();

/** Convert an arbitrary parsed value into a JSON-safe value (drops undefined). */
export function toJson(value: unknown): JsonValue {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => toJson(entry));
  }
  if (typeof value === "object") {
    const out: JsonObject = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry !== undefined) {
        out[key] = toJson(entry);
      }
    }
    return out;
  }
  return null;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly invoke: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<JsonValue | undefined>;
}

const PATHS = {
  operations: "/providers/Microsoft.Devices/operations",
  subscriptionHubs: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs",
  checkNameAvailability: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability",
  usages: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages",
  groupHubs: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs",
  testAllRoutes:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testall",
  testRoute:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testnew",
  endpointHealth:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routingEndpointsHealth",
  hub: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
  hubKey:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys",
  hubStats:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubStats",
  certificates:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates",
  certificate:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
  certificateVerificationCode:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/generateVerificationCode",
  certificateVerify:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/verify",
  consumerGroups:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups",
  consumerGroup:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
  exportDevices:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/exportDevices",
  importDevices:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/importDevices",
  jobs: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs",
  job: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs/{jobId}",
  keys: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/listkeys",
  quotaMetrics:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/quotaMetrics",
  skus: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus",
} as const;

function reqOptions(parsed: { apiVersion?: string; ifMatch?: string }): RequestOptions {
  return { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch };
}

const toolSpecs: readonly ToolSpec<z.ZodTypeAny>[] = [
  {
    name: "operations_list",
    description: "List all available IoT Hub REST API operations.",
    method: "GET",
    path: PATHS.operations,
    operationId: "Operations_List",
    inputSchema: z.object({ apiVersion }).strict(),
    invoke: (client, parsed) => client.operationsList(reqOptions(parsed)),
  },
  {
    name: "iot_hub_resource_list_by_subscription",
    description: "Get all IoT hubs in an Azure subscription.",
    method: "GET",
    path: PATHS.subscriptionHubs,
    operationId: "IotHubResource_ListBySubscription",
    inputSchema: z.object({ subscriptionId, apiVersion }).strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceListBySubscription(parsed.subscriptionId, reqOptions(parsed)),
  },
  {
    name: "iot_hub_resource_check_name_availability",
    description: "Check whether an IoT hub name is available.",
    method: "POST",
    path: PATHS.checkNameAvailability,
    operationId: "IotHubResource_CheckNameAvailability",
    inputSchema: z
      .object({ subscriptionId, name: z.string().min(1).describe("IoT hub name to check"), apiVersion })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceCheckNameAvailability(parsed.subscriptionId, { name: parsed.name }, reqOptions(parsed)),
  },
  {
    name: "resource_provider_common_get_subscription_quota",
    description: "Get the number of free and paid IoT hubs in the subscription.",
    method: "GET",
    path: PATHS.usages,
    operationId: "ResourceProviderCommon_GetSubscriptionQuota",
    inputSchema: z.object({ subscriptionId, apiVersion }).strict(),
    invoke: (client, parsed) =>
      client.resourceProviderCommonGetSubscriptionQuota(parsed.subscriptionId, reqOptions(parsed)),
  },
  {
    name: "iot_hub_resource_list_by_resource_group",
    description: "Get all IoT hubs in a resource group.",
    method: "GET",
    path: PATHS.groupHubs,
    operationId: "IotHubResource_ListByResourceGroup",
    inputSchema: z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, reqOptions(parsed)),
  },
  {
    name: "iot_hub_resource_test_all_routes",
    description: "Test a message against all routes configured on an IoT hub.",
    method: "POST",
    path: PATHS.testAllRoutes,
    operationId: "IotHubResource_TestAllRoutes",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        iotHubName: z.string().min(1).describe("IoT hub to be tested"),
        routingSource: z
          .enum(["Invalid", "DeviceMessages", "TwinChangeEvents", "DeviceLifecycleEvents", "DeviceJobLifecycleEvents"])
          .optional(),
        message: jsonObject.optional(),
        twin: jsonObject.optional(),
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceTestAllRoutes(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.iotHubName,
        toJson({ routingSource: parsed.routingSource, message: parsed.message, twin: parsed.twin }) as JsonObject,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_test_route",
    description: "Test a new route definition against an IoT hub.",
    method: "POST",
    path: PATHS.testRoute,
    operationId: "IotHubResource_TestRoute",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        iotHubName: z.string().min(1).describe("IoT hub to be tested"),
        route: jsonObject.describe("Route properties to test"),
        message: jsonObject.optional(),
        twin: jsonObject.optional(),
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceTestRoute(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.iotHubName,
        toJson({ route: parsed.route, message: parsed.message, twin: parsed.twin }) as JsonObject,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_get_endpoint_health",
    description: "Get the health of every routing endpoint of an IoT hub.",
    method: "GET",
    path: PATHS.endpointHealth,
    operationId: "IotHubResource_GetEndpointHealth",
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, iotHubName: z.string().min(1), apiVersion })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceGetEndpointHealth(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.iotHubName,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_delete",
    description: "Delete an IoT hub.",
    method: "DELETE",
    path: PATHS.hub,
    operationId: "IotHubResource_Delete",
    inputSchema: hubParams,
    invoke: (client, parsed) =>
      client.iotHubResourceDelete(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_get",
    description: "Get the non-security related metadata of an IoT hub.",
    method: "GET",
    path: PATHS.hub,
    operationId: "IotHubResource_Get",
    inputSchema: hubParams,
    invoke: (client, parsed) =>
      client.iotHubResourceGet(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName, reqOptions(parsed)),
  },
  {
    name: "iot_hub_resource_update",
    description: "Update the tags of an existing IoT hub.",
    method: "PATCH",
    path: PATHS.hub,
    operationId: "IotHubResource_Update",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        resourceName,
        tags: z.record(z.string(), z.string()).describe("Tags to set on the IoT hub"),
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceUpdate(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        { tags: parsed.tags },
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_create_or_update",
    description: "Create or update the metadata of an IoT hub.",
    method: "PUT",
    path: PATHS.hub,
    operationId: "IotHubResource_CreateOrUpdate",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        resourceName,
        location: z.string().min(1).describe("Azure region of the IoT hub"),
        sku: z.object({ name: z.string().min(1), capacity: z.number().int().optional() }).strict(),
        tags: z.record(z.string(), z.string()).optional(),
        properties: jsonObject.optional(),
        etag: z.string().optional(),
        ifMatch,
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceCreateOrUpdate(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        toJson({
          location: parsed.location,
          sku: parsed.sku,
          tags: parsed.tags,
          properties: parsed.properties,
          etag: parsed.etag,
        }) as JsonObject,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_get_keys_for_key_name",
    description: "Get one shared access policy, including keys, by name from an IoT hub.",
    method: "POST",
    path: PATHS.hubKey,
    operationId: "IotHubResource_GetKeysForKeyName",
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, resourceName, keyName: z.string().min(1), apiVersion })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceGetKeysForKeyName(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        parsed.keyName,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_get_stats",
    description: "Get identity registry statistics from an IoT hub.",
    method: "GET",
    path: PATHS.hubStats,
    operationId: "IotHubResource_GetStats",
    inputSchema: hubParams,
    invoke: (client, parsed) =>
      client.iotHubResourceGetStats(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        reqOptions(parsed)
      ),
  },
  {
    name: "certificates_list_by_iot_hub",
    description: "List the certificates of an IoT hub.",
    method: "GET",
    path: PATHS.certificates,
    operationId: "Certificates_ListByIotHub",
    inputSchema: hubParams,
    invoke: (client, parsed) =>
      client.certificatesListByIotHub(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        reqOptions(parsed)
      ),
  },
  {
    name: "certificates_delete",
    description: "Delete an X509 certificate from an IoT hub.",
    method: "DELETE",
    path: PATHS.certificate,
    operationId: "Certificates_Delete",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        resourceName,
        certificateName,
        ifMatch: z.string().min(1).describe("ETag of the certificate"),
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.certificatesDelete(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        parsed.certificateName,
        reqOptions(parsed)
      ),
  },
  {
    name: "certificates_get",
    description: "Get one certificate from an IoT hub.",
    method: "GET",
    path: PATHS.certificate,
    operationId: "Certificates_Get",
    inputSchema: z.object({ subscriptionId, resourceGroupName, resourceName, certificateName, apiVersion }).strict(),
    invoke: (client, parsed) =>
      client.certificatesGet(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        parsed.certificateName,
        reqOptions(parsed)
      ),
  },
  {
    name: "certificates_create_or_update",
    description: "Upload a new certificate or replace an existing one.",
    method: "PUT",
    path: PATHS.certificate,
    operationId: "Certificates_CreateOrUpdate",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        resourceName,
        certificateName,
        certificate: z.string().optional().describe("Base64 .cer or PEM certificate content"),
        ifMatch,
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.certificatesCreateOrUpdate(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        parsed.certificateName,
        { certificate: parsed.certificate },
        reqOptions(parsed)
      ),
  },
  {
    name: "certificates_generate_verification_code",
    description: "Generate a verification code for the proof-of-possession certificate flow.",
    method: "POST",
    path: PATHS.certificateVerificationCode,
    operationId: "Certificates_GenerateVerificationCode",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        resourceName,
        certificateName,
        ifMatch: z.string().min(1).describe("ETag of the certificate"),
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.certificatesGenerateVerificationCode(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        parsed.certificateName,
        reqOptions(parsed)
      ),
  },
  {
    name: "certificates_verify",
    description: "Verify possession of a certificate private key using an issued leaf certificate.",
    method: "POST",
    path: PATHS.certificateVerify,
    operationId: "Certificates_Verify",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        resourceName,
        certificateName,
        certificate: z.string().optional().describe("Base64 .cer or PEM leaf certificate"),
        ifMatch: z.string().min(1).describe("ETag of the certificate"),
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.certificatesVerify(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        parsed.certificateName,
        { certificate: parsed.certificate },
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_list_event_hub_consumer_groups",
    description: "List consumer groups of an Event Hub-compatible endpoint.",
    method: "GET",
    path: PATHS.consumerGroups,
    operationId: "IotHubResource_ListEventHubConsumerGroups",
    inputSchema: endpointParams,
    invoke: (client, parsed) =>
      client.iotHubResourceListEventHubConsumerGroups(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        parsed.eventHubEndpointName,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_delete_event_hub_consumer_group",
    description: "Delete a consumer group from an Event Hub-compatible endpoint.",
    method: "DELETE",
    path: PATHS.consumerGroup,
    operationId: "IotHubResource_DeleteEventHubConsumerGroup",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        resourceName,
        eventHubEndpointName: z.string().min(1),
        name: z.string().min(1),
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceDeleteEventHubConsumerGroup(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        parsed.eventHubEndpointName,
        parsed.name,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_get_event_hub_consumer_group",
    description: "Get one consumer group from an Event Hub-compatible endpoint.",
    method: "GET",
    path: PATHS.consumerGroup,
    operationId: "IotHubResource_GetEventHubConsumerGroup",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        resourceName,
        eventHubEndpointName: z.string().min(1),
        name: z.string().min(1),
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceGetEventHubConsumerGroup(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        parsed.eventHubEndpointName,
        parsed.name,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_create_event_hub_consumer_group",
    description: "Add a consumer group to an Event Hub-compatible endpoint.",
    method: "PUT",
    path: PATHS.consumerGroup,
    operationId: "IotHubResource_CreateEventHubConsumerGroup",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        resourceName,
        eventHubEndpointName: z.string().min(1),
        name: z.string().min(1),
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceCreateEventHubConsumerGroup(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        parsed.eventHubEndpointName,
        parsed.name,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_export_devices",
    description: "Export all device identities from the IoT hub identity registry to a blob container.",
    method: "POST",
    path: PATHS.exportDevices,
    operationId: "IotHubResource_ExportDevices",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        resourceName,
        exportBlobContainerUri: z.string().min(1),
        excludeKeys: z.boolean(),
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceExportDevices(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        { exportBlobContainerUri: parsed.exportBlobContainerUri, excludeKeys: parsed.excludeKeys },
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_import_devices",
    description: "Import, update or delete device identities in the IoT hub identity registry from a blob.",
    method: "POST",
    path: PATHS.importDevices,
    operationId: "IotHubResource_ImportDevices",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        resourceName,
        inputBlobContainerUri: z.string().min(1),
        outputBlobContainerUri: z.string().min(1),
        apiVersion,
      })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceImportDevices(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        {
          inputBlobContainerUri: parsed.inputBlobContainerUri,
          outputBlobContainerUri: parsed.outputBlobContainerUri,
        },
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_list_jobs",
    description: "List all jobs in an IoT hub.",
    method: "GET",
    path: PATHS.jobs,
    operationId: "IotHubResource_ListJobs",
    inputSchema: hubParams,
    invoke: (client, parsed) =>
      client.iotHubResourceListJobs(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_get_job",
    description: "Get the details of one job from an IoT hub.",
    method: "GET",
    path: PATHS.job,
    operationId: "IotHubResource_GetJob",
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, resourceName, jobId: z.string().min(1), apiVersion })
      .strict(),
    invoke: (client, parsed) =>
      client.iotHubResourceGetJob(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        parsed.jobId,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_list_keys",
    description: "Get the security metadata, including keys, for an IoT hub.",
    method: "POST",
    path: PATHS.keys,
    operationId: "IotHubResource_ListKeys",
    inputSchema: hubParams,
    invoke: (client, parsed) =>
      client.iotHubResourceListKeys(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_get_quota_metrics",
    description: "Get the quota metrics for an IoT hub.",
    method: "GET",
    path: PATHS.quotaMetrics,
    operationId: "IotHubResource_GetQuotaMetrics",
    inputSchema: hubParams,
    invoke: (client, parsed) =>
      client.iotHubResourceGetQuotaMetrics(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        reqOptions(parsed)
      ),
  },
  {
    name: "iot_hub_resource_get_valid_skus",
    description: "List the valid SKUs for an IoT hub.",
    method: "GET",
    path: PATHS.skus,
    operationId: "IotHubResource_GetValidSkus",
    inputSchema: hubParams,
    invoke: (client, parsed) =>
      client.iotHubResourceGetValidSkus(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.resourceName,
        reqOptions(parsed)
      ),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return toolSpecs.map((spec): McpTool => {
    const schema = spec.inputSchema;
    return {
      name: spec.name,
      description: spec.description,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema: schema,
      handler: (input) => run(schema, input, (parsed) => spec.invoke(client, parsed)),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
