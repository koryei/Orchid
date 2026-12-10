import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-iothub-2019-03-22-swagger";
const SERVER_VERSION = "0.0.1";

const P_SUB = "/subscriptions/{subscriptionId}";
const P_HUBS = `${P_SUB}/providers/Microsoft.Devices/IotHubs`;
const P_GROUP_HUBS = `${P_SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs`;
const P_HUB = `${P_GROUP_HUBS}/{resourceName}`;
const P_CERT = `${P_HUB}/certificates/{certificateName}`;
const P_CONSUMER = `${P_HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}`;

const subscriptionId = z.string().min(1).describe("The subscription identifier");
const resourceGroupName = z.string().min(1).describe("The resource group that contains the IoT hub");
const resourceName = z.string().min(1).describe("The name of the IoT hub");
const certificateName = z
  .string()
  .regex(/^[A-Za-z0-9-._]{1,64}$/)
  .describe("The name of the certificate");
const iotHubName = z.string().min(1).describe("Name of the IoT hub");
const eventHubEndpointName = z.string().min(1).describe("The Event Hub-compatible endpoint name, e.g. events");
const consumerGroupName = z.string().min(1).describe("The consumer group name");
const jobId = z.string().min(1).describe("The job identifier");
const keyName = z.string().min(1).describe("The shared access policy name, e.g. iothubowner");
const ifMatch = z.string().min(1).optional().describe("ETag of the resource (If-Match header)");

const subScope = { subscriptionId };
const groupScope = { subscriptionId, resourceGroupName };
const hubScope = { subscriptionId, resourceGroupName, resourceName };
const certificateScope = { ...hubScope, certificateName };
const consumerScope = { ...hubScope, eventHubEndpointName, name: consumerGroupName };

const body = z.record(z.string(), z.unknown()).describe("JSON request body");

const subSchema = z.object(subScope).strict();
const groupSchema = z.object(groupScope).strict();
const hubSchema = z.object(hubScope).strict();
const hubIfMatchSchema = z.object({ ...hubScope, ifMatch }).strict();
const certificateSchema = z.object(certificateScope).strict();
const certificateIfMatchSchema = z.object({ ...certificateScope, ifMatch }).strict();
const consumerSchema = z.object(consumerScope).strict();

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly execute: (client: OrchidClient, input: unknown) => Promise<unknown>;
}

function defineTool<S extends z.ZodTypeAny>(def: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: S;
  run: (client: OrchidClient, input: z.infer<S>) => Promise<unknown>;
}): ToolDef {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    execute: (client, input) => def.run(client, def.inputSchema.parse(input)),
  };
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

async function runTool(def: ToolDef, client: OrchidClient, input: unknown): Promise<McpToolResult> {
  try {
    return textResult(await def.execute(client, input));
  } catch (error) {
    return errorResult(error);
  }
}

const TOOL_DEFS: readonly ToolDef[] = [
  defineTool({
    name: "operations_list",
    description: "Lists all of the available IoT Hub REST API operations.",
    method: "GET",
    path: "/providers/Microsoft.Devices/operations",
    operationId: "Operations_List",
    inputSchema: z.object({}).strict(),
    run: (client) => client.operationsList(),
  }),
  defineTool({
    name: "iot_hub_resource_list_by_subscription",
    description: "Get all the IoT hubs in a subscription.",
    method: "GET",
    path: P_HUBS,
    operationId: "IotHubResource_ListBySubscription",
    inputSchema: subSchema,
    run: (client, input) => client.iotHubResourceListBySubscription({ subscriptionId: input.subscriptionId }),
  }),
  defineTool({
    name: "iot_hub_resource_check_name_availability",
    description: "Check if an IoT hub name is available.",
    method: "POST",
    path: `${P_SUB}/providers/Microsoft.Devices/checkNameAvailability`,
    operationId: "IotHubResource_CheckNameAvailability",
    inputSchema: z.object({ subscriptionId, name: z.string().min(1).describe("IoT hub name to check") }).strict(),
    run: (client, input) =>
      client.iotHubResourceCheckNameAvailability({ subscriptionId: input.subscriptionId }, { name: input.name }),
  }),
  defineTool({
    name: "resource_provider_common_get_subscription_quota",
    description: "Get the number of free and paid IoT hubs in the subscription.",
    method: "GET",
    path: `${P_SUB}/providers/Microsoft.Devices/usages`,
    operationId: "ResourceProviderCommon_GetSubscriptionQuota",
    inputSchema: subSchema,
    run: (client, input) =>
      client.resourceProviderCommonGetSubscriptionQuota({ subscriptionId: input.subscriptionId }),
  }),
  defineTool({
    name: "iot_hub_resource_list_by_resource_group",
    description: "Get all the IoT hubs in a resource group.",
    method: "GET",
    path: P_GROUP_HUBS,
    operationId: "IotHubResource_ListByResourceGroup",
    inputSchema: groupSchema,
    run: (client, input) =>
      client.iotHubResourceListByResourceGroup({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
      }),
  }),
  defineTool({
    name: "iot_hub_manual_failover",
    description: "Manually initiate a failover for the IoT Hub to its secondary region.",
    method: "POST",
    path: `${P_GROUP_HUBS}/{iotHubName}/failover`,
    operationId: "IotHub_ManualFailover",
    inputSchema: z
      .object({
        subscriptionId,
        resourceGroupName,
        iotHubName,
        failoverRegion: z.string().min(1).describe("Azure paired region to fail over to"),
      })
      .strict(),
    run: (client, input) =>
      client.iotHubManualFailover(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          iotHubName: input.iotHubName,
        },
        { failoverRegion: input.failoverRegion }
      ),
  }),
  defineTool({
    name: "iot_hub_resource_test_all_routes",
    description: "Test all routes configured in this IoT Hub.",
    method: "POST",
    path: `${P_GROUP_HUBS}/{iotHubName}/routing/routes/$testall`,
    operationId: "IotHubResource_TestAllRoutes",
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, iotHubName, body })
      .strict(),
    run: (client, input) =>
      client.iotHubResourceTestAllRoutes(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          iotHubName: input.iotHubName,
        },
        input.body
      ),
  }),
  defineTool({
    name: "iot_hub_resource_test_route",
    description: "Test the new route for this IoT Hub.",
    method: "POST",
    path: `${P_GROUP_HUBS}/{iotHubName}/routing/routes/$testnew`,
    operationId: "IotHubResource_TestRoute",
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, iotHubName, body })
      .strict(),
    run: (client, input) =>
      client.iotHubResourceTestRoute(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          iotHubName: input.iotHubName,
        },
        input.body
      ),
  }),
  defineTool({
    name: "iot_hub_resource_get_endpoint_health",
    description: "Get the health for routing endpoints.",
    method: "GET",
    path: `${P_GROUP_HUBS}/{iotHubName}/routingEndpointsHealth`,
    operationId: "IotHubResource_GetEndpointHealth",
    inputSchema: z.object({ subscriptionId, resourceGroupName, iotHubName }).strict(),
    run: (client, input) =>
      client.iotHubResourceGetEndpointHealth({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        iotHubName: input.iotHubName,
      }),
  }),
  defineTool({
    name: "iot_hub_resource_delete",
    description: "Delete an IoT hub.",
    method: "DELETE",
    path: P_HUB,
    operationId: "IotHubResource_Delete",
    inputSchema: hubSchema,
    run: (client, input) => client.iotHubResourceDelete(input),
  }),
  defineTool({
    name: "iot_hub_resource_get",
    description: "Get the non-security related metadata of an IoT hub.",
    method: "GET",
    path: P_HUB,
    operationId: "IotHubResource_Get",
    inputSchema: hubSchema,
    run: (client, input) => client.iotHubResourceGet(input),
  }),
  defineTool({
    name: "iot_hub_resource_update",
    description: "Update an existing IoT Hub tags.",
    method: "PATCH",
    path: P_HUB,
    operationId: "IotHubResource_Update",
    inputSchema: z.object({ ...hubScope, body }).strict(),
    run: (client, input) =>
      client.iotHubResourceUpdate(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          resourceName: input.resourceName,
        },
        input.body
      ),
  }),
  defineTool({
    name: "iot_hub_resource_create_or_update",
    description: "Create or update the metadata of an IoT hub.",
    method: "PUT",
    path: P_HUB,
    operationId: "IotHubResource_CreateOrUpdate",
    inputSchema: z.object({ ...hubScope, ifMatch, body }).strict(),
    run: (client, input) =>
      client.iotHubResourceCreateOrUpdate(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          resourceName: input.resourceName,
        },
        input.body,
        input.ifMatch === undefined ? {} : { headers: { "If-Match": input.ifMatch } }
      ),
  }),
  defineTool({
    name: "iot_hub_resource_get_keys_for_key_name",
    description: "Get a shared access policy by name from an IoT hub.",
    method: "POST",
    path: `${P_HUB}/IotHubKeys/{keyName}/listkeys`,
    operationId: "IotHubResource_GetKeysForKeyName",
    inputSchema: z.object({ ...hubScope, keyName }).strict(),
    run: (client, input) =>
      client.iotHubResourceGetKeysForKeyName({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        resourceName: input.resourceName,
        keyName: input.keyName,
      }),
  }),
  defineTool({
    name: "iot_hub_resource_get_stats",
    description: "Get the statistics from an IoT hub.",
    method: "GET",
    path: `${P_HUB}/IotHubStats`,
    operationId: "IotHubResource_GetStats",
    inputSchema: hubSchema,
    run: (client, input) => client.iotHubResourceGetStats(input),
  }),
  defineTool({
    name: "certificates_list_by_iot_hub",
    description: "Returns the list of certificates of an IoT hub.",
    method: "GET",
    path: `${P_HUB}/certificates`,
    operationId: "Certificates_ListByIotHub",
    inputSchema: hubSchema,
    run: (client, input) => client.certificatesListByIotHub(input),
  }),
  defineTool({
    name: "certificates_delete",
    description: "Deletes an existing X509 certificate or does nothing if it does not exist.",
    method: "DELETE",
    path: P_CERT,
    operationId: "Certificates_Delete",
    inputSchema: certificateIfMatchSchema,
    run: (client, input) =>
      client.certificatesDelete(input, input.ifMatch === undefined ? {} : { headers: { "If-Match": input.ifMatch } }),
  }),
  defineTool({
    name: "certificates_get",
    description: "Returns the certificate.",
    method: "GET",
    path: P_CERT,
    operationId: "Certificates_Get",
    inputSchema: certificateSchema,
    run: (client, input) => client.certificatesGet(input),
  }),
  defineTool({
    name: "certificates_create_or_update",
    description: "Adds a new certificate or replaces the existing one.",
    method: "PUT",
    path: P_CERT,
    operationId: "Certificates_CreateOrUpdate",
    inputSchema: z.object({ ...certificateScope, ifMatch, body }).strict(),
    run: (client, input) =>
      client.certificatesCreateOrUpdate(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          resourceName: input.resourceName,
          certificateName: input.certificateName,
        },
        input.body,
        input.ifMatch === undefined ? {} : { headers: { "If-Match": input.ifMatch } }
      ),
  }),
  defineTool({
    name: "certificates_generate_verification_code",
    description: "Generates a verification code for the proof of possession flow.",
    method: "POST",
    path: `${P_CERT}/generateVerificationCode`,
    operationId: "Certificates_GenerateVerificationCode",
    inputSchema: certificateIfMatchSchema,
    run: (client, input) =>
      client.certificatesGenerateVerificationCode(
        input,
        input.ifMatch === undefined ? {} : { headers: { "If-Match": input.ifMatch } }
      ),
  }),
  defineTool({
    name: "certificates_verify",
    description: "Verifies the certificate's private key possession.",
    method: "POST",
    path: `${P_CERT}/verify`,
    operationId: "Certificates_Verify",
    inputSchema: z.object({ ...certificateScope, ifMatch, body }).strict(),
    run: (client, input) =>
      client.certificatesVerify(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          resourceName: input.resourceName,
          certificateName: input.certificateName,
        },
        input.body,
        input.ifMatch === undefined ? {} : { headers: { "If-Match": input.ifMatch } }
      ),
  }),
  defineTool({
    name: "iot_hub_resource_list_event_hub_consumer_groups",
    description: "Get the consumer groups of the Event Hub-compatible endpoint in an IoT hub.",
    method: "GET",
    path: `${P_HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`,
    operationId: "IotHubResource_ListEventHubConsumerGroups",
    inputSchema: z.object({ ...hubScope, eventHubEndpointName }).strict(),
    run: (client, input) =>
      client.iotHubResourceListEventHubConsumerGroups({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        resourceName: input.resourceName,
        eventHubEndpointName: input.eventHubEndpointName,
      }),
  }),
  defineTool({
    name: "iot_hub_resource_delete_event_hub_consumer_group",
    description: "Delete a consumer group from an Event Hub-compatible endpoint in an IoT hub.",
    method: "DELETE",
    path: P_CONSUMER,
    operationId: "IotHubResource_DeleteEventHubConsumerGroup",
    inputSchema: consumerSchema,
    run: (client, input) => client.iotHubResourceDeleteEventHubConsumerGroup(input),
  }),
  defineTool({
    name: "iot_hub_resource_get_event_hub_consumer_group",
    description: "Get a consumer group from the Event Hub-compatible endpoint for an IoT hub.",
    method: "GET",
    path: P_CONSUMER,
    operationId: "IotHubResource_GetEventHubConsumerGroup",
    inputSchema: consumerSchema,
    run: (client, input) => client.iotHubResourceGetEventHubConsumerGroup(input),
  }),
  defineTool({
    name: "iot_hub_resource_create_event_hub_consumer_group",
    description: "Add a consumer group to an Event Hub-compatible endpoint in an IoT hub.",
    method: "PUT",
    path: P_CONSUMER,
    operationId: "IotHubResource_CreateEventHubConsumerGroup",
    inputSchema: consumerSchema,
    run: (client, input) => client.iotHubResourceCreateEventHubConsumerGroup(input),
  }),
  defineTool({
    name: "iot_hub_resource_export_devices",
    description: "Exports all device identities from the IoT hub identity registry to a blob container.",
    method: "POST",
    path: `${P_HUB}/exportDevices`,
    operationId: "IotHubResource_ExportDevices",
    inputSchema: z.object({ ...hubScope, body }).strict(),
    run: (client, input) =>
      client.iotHubResourceExportDevices(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          resourceName: input.resourceName,
        },
        input.body
      ),
  }),
  defineTool({
    name: "iot_hub_resource_import_devices",
    description: "Imports, updates or deletes device identities from a blob into the IoT hub identity registry.",
    method: "POST",
    path: `${P_HUB}/importDevices`,
    operationId: "IotHubResource_ImportDevices",
    inputSchema: z.object({ ...hubScope, body }).strict(),
    run: (client, input) =>
      client.iotHubResourceImportDevices(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          resourceName: input.resourceName,
        },
        input.body
      ),
  }),
  defineTool({
    name: "iot_hub_resource_list_jobs",
    description: "Get a list of all the jobs in an IoT hub.",
    method: "GET",
    path: `${P_HUB}/jobs`,
    operationId: "IotHubResource_ListJobs",
    inputSchema: hubSchema,
    run: (client, input) => client.iotHubResourceListJobs(input),
  }),
  defineTool({
    name: "iot_hub_resource_get_job",
    description: "Get the details of a job from an IoT hub.",
    method: "GET",
    path: `${P_HUB}/jobs/{jobId}`,
    operationId: "IotHubResource_GetJob",
    inputSchema: z.object({ ...hubScope, jobId }).strict(),
    run: (client, input) =>
      client.iotHubResourceGetJob({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        resourceName: input.resourceName,
        jobId: input.jobId,
      }),
  }),
  defineTool({
    name: "iot_hub_resource_list_keys",
    description: "Get the security metadata for an IoT hub.",
    method: "POST",
    path: `${P_HUB}/listkeys`,
    operationId: "IotHubResource_ListKeys",
    inputSchema: hubSchema,
    run: (client, input) => client.iotHubResourceListKeys(input),
  }),
  defineTool({
    name: "iot_hub_resource_get_quota_metrics",
    description: "Get the quota metrics for an IoT hub.",
    method: "GET",
    path: `${P_HUB}/quotaMetrics`,
    operationId: "IotHubResource_GetQuotaMetrics",
    inputSchema: hubSchema,
    run: (client, input) => client.iotHubResourceGetQuotaMetrics(input),
  }),
  defineTool({
    name: "iot_hub_resource_get_valid_skus",
    description: "Get the list of valid SKUs for an IoT hub.",
    method: "GET",
    path: `${P_HUB}/skus`,
    operationId: "IotHubResource_GetValidSkus",
    inputSchema: hubSchema,
    run: (client, input) => client.iotHubResourceGetValidSkus(input),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input: unknown) => runTool(def, client, input),
  }));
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

export type { ClientOptions, JsonObject };
