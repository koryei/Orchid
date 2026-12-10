import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-iothub-2019-11-04-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the subscription configured on the client");
const resourceGroupName = z.string().min(1).describe("Resource group that contains the IoT hub");
const resourceName = z.string().min(1).describe("Name of the IoT hub");
const certificateName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9-._]{1,64}$/)
  .describe("Name of the certificate");
const eventHubEndpointName = z.string().min(1).describe("Event Hub-compatible endpoint name, e.g. events");
const consumerGroupName = z.string().min(1).describe("Name of the consumer group");
const keyName = z.string().min(1).describe("Name of the shared access policy");
const jobId = z.string().min(1).describe("Identifier of the job");
const query = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Extra query-string parameters merged over api-version");
const headers = z.record(z.string()).optional().describe("Extra HTTP headers for this call");
const body = (what: string) => z.record(z.unknown()).describe(what);

function pathSchema<Shape extends z.ZodRawShape>(shape: Shape) {
  return z.object({ subscriptionId, ...shape, query, headers }).strict();
}

interface CallExtras {
  readonly query?: Record<string, QueryValue> | undefined;
  readonly headers?: Record<string, string> | undefined;
}

function extras(input: CallExtras): { query?: Record<string, QueryValue>; headers?: Record<string, string> } {
  return { query: input.query, headers: input.headers };
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>) {
  return (client: OrchidClient): McpTool => ({
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input) => run(definition.inputSchema, input, (parsed) => definition.execute(client, parsed)),
  });
}

const P_ROOT = "/providers/Microsoft.Devices/operations";
const P_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices";
const P_HUBS = `${P_SUB}/IotHubs`;
const P_HUB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs";
const P_RES = `${P_HUB}/{resourceName}`;
const P_CERT = `${P_RES}/certificates/{certificateName}`;
const P_CG = `${P_RES}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;

const subSchema = pathSchema({});
const hubsSchema = pathSchema({ resourceGroupName });
const hubNameSchema = pathSchema({ resourceGroupName, iotHubName: resourceName });
const hubSchema = pathSchema({ resourceGroupName, resourceName });
const certSchema = pathSchema({ resourceGroupName, resourceName, certificateName });
const cgSchema = pathSchema({ resourceGroupName, resourceName, eventHubEndpointName, name: consumerGroupName });
const keySchema = pathSchema({ resourceGroupName, resourceName, keyName });
const jobSchema = pathSchema({ resourceGroupName, resourceName, jobId });

const TOOL_DEFINITIONS: readonly ((client: OrchidClient) => McpTool)[] = [
  defineTool({
    name: "operations_list",
    description: "List all available IoT Hub REST API operations.",
    method: "GET",
    path: P_ROOT,
    operationId: "Operations_List",
    inputSchema: subSchema,
    execute: (client, parsed) => client.operationsList(extras(parsed)),
  }),
  defineTool({
    name: "list_iot_hubs_by_subscription",
    description: "Get all the IoT hubs in a subscription.",
    method: "GET",
    path: P_HUBS,
    operationId: "IotHubResource_ListBySubscription",
    inputSchema: subSchema,
    execute: (client, parsed) => client.listIotHubsBySubscription({ subscriptionId: parsed.subscriptionId }, extras(parsed)),
  }),
  defineTool({
    name: "check_name_availability",
    description: "Check whether an IoT hub name is available.",
    method: "POST",
    path: `${P_SUB}/checkNameAvailability`,
    operationId: "IotHubResource_CheckNameAvailability",
    inputSchema: pathSchema({ body: body("OperationInputs payload with the candidate IoT hub name") }),
    execute: (client, parsed) =>
      client.checkNameAvailability(parsed.body, { subscriptionId: parsed.subscriptionId }, extras(parsed)),
  }),
  defineTool({
    name: "get_subscription_quota",
    description: "Get the number of free and paid IoT hubs in the subscription.",
    method: "GET",
    path: `${P_SUB}/usages`,
    operationId: "ResourceProviderCommon_GetSubscriptionQuota",
    inputSchema: subSchema,
    execute: (client, parsed) => client.getSubscriptionQuota({ subscriptionId: parsed.subscriptionId }, extras(parsed)),
  }),
  defineTool({
    name: "list_iot_hubs_by_resource_group",
    description: "Get all the IoT hubs in a resource group.",
    method: "GET",
    path: P_HUB,
    operationId: "IotHubResource_ListByResourceGroup",
    inputSchema: hubsSchema,
    execute: (client, parsed) => client.listIotHubsByResourceGroup(parsed, extras(parsed)),
  }),
  defineTool({
    name: "manual_failover",
    description: "Manually initiate a failover of the IoT hub to its secondary region.",
    method: "POST",
    path: `${P_HUB}/{iotHubName}/failover`,
    operationId: "IotHub_ManualFailover",
    inputSchema: pathSchema({
      resourceGroupName,
      iotHubName: resourceName,
      body: body("FailoverInput payload naming the paired failover region"),
    }),
    execute: (client, parsed) =>
      client.manualFailover(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          iotHubName: parsed.iotHubName,
        },
        parsed.body,
        extras(parsed)
      ),
  }),
  defineTool({
    name: "test_all_routes",
    description: "Test all routes configured in this IoT hub.",
    method: "POST",
    path: `${P_HUB}/{iotHubName}/routing/routes/$testall`,
    operationId: "IotHubResource_TestAllRoutes",
    inputSchema: pathSchema({
      resourceGroupName,
      iotHubName: resourceName,
      body: body("TestAllRoutesInput payload with routing source, message and twin"),
    }),
    execute: (client, parsed) =>
      client.testAllRoutes(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          iotHubName: parsed.iotHubName,
        },
        parsed.body,
        extras(parsed)
      ),
  }),
  defineTool({
    name: "test_route",
    description: "Test a new route for this IoT hub.",
    method: "POST",
    path: `${P_HUB}/{iotHubName}/routing/routes/$testnew`,
    operationId: "IotHubResource_TestRoute",
    inputSchema: pathSchema({
      resourceGroupName,
      iotHubName: resourceName,
      body: body("TestRouteInput payload containing the route to test"),
    }),
    execute: (client, parsed) =>
      client.testRoute(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          iotHubName: parsed.iotHubName,
        },
        parsed.body,
        extras(parsed)
      ),
  }),
  defineTool({
    name: "get_endpoint_health",
    description: "Get the health of the routing endpoints of an IoT hub.",
    method: "GET",
    path: `${P_HUB}/{iotHubName}/routingEndpointsHealth`,
    operationId: "IotHubResource_GetEndpointHealth",
    inputSchema: hubNameSchema,
    execute: (client, parsed) =>
      client.getEndpointHealth(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          iotHubName: parsed.iotHubName,
        },
        extras(parsed)
      ),
  }),
  defineTool({
    name: "delete_iot_hub",
    description: "Delete an IoT hub.",
    method: "DELETE",
    path: P_RES,
    operationId: "IotHubResource_Delete",
    inputSchema: hubSchema,
    execute: (client, parsed) => client.deleteIotHub(parsed, extras(parsed)),
  }),
  defineTool({
    name: "get_iot_hub",
    description: "Get the non-security related metadata of an IoT hub.",
    method: "GET",
    path: P_RES,
    operationId: "IotHubResource_Get",
    inputSchema: hubSchema,
    execute: (client, parsed) => client.getIotHub(parsed, extras(parsed)),
  }),
  defineTool({
    name: "update_iot_hub",
    description: "Update the tags of an existing IoT hub.",
    method: "PATCH",
    path: P_RES,
    operationId: "IotHubResource_Update",
    inputSchema: pathSchema({
      resourceGroupName,
      resourceName,
      body: body("TagsResource payload with the tags to apply"),
    }),
    execute: (client, parsed) => client.updateIotHub(parsed, parsed.body, extras(parsed)),
  }),
  defineTool({
    name: "create_or_update_iot_hub",
    description: "Create or update the metadata of an IoT hub.",
    method: "PUT",
    path: P_RES,
    operationId: "IotHubResource_CreateOrUpdate",
    inputSchema: pathSchema({
      resourceGroupName,
      resourceName,
      ifMatch: z.string().optional().describe("ETag of an existing hub; omit when creating a new one"),
      body: body("IotHubDescription payload with hub metadata and security metadata"),
    }),
    execute: (client, parsed) =>
      client.createOrUpdateIotHub(parsed, parsed.body, {
        ...extras(parsed),
        headers: { ...parsed.headers, ...(parsed.ifMatch === undefined ? {} : { "If-Match": parsed.ifMatch }) },
      }),
  }),
  defineTool({
    name: "get_keys_for_key_name",
    description: "Get a shared access policy by name from an IoT hub.",
    method: "POST",
    path: `${P_RES}/IotHubKeys/{keyName}/listkeys`,
    operationId: "IotHubResource_GetKeysForKeyName",
    inputSchema: keySchema,
    execute: (client, parsed) => client.getKeysForKeyName(parsed, extras(parsed)),
  }),
  defineTool({
    name: "get_iot_hub_stats",
    description: "Get the statistics from an IoT hub.",
    method: "GET",
    path: `${P_RES}/IotHubStats`,
    operationId: "IotHubResource_GetStats",
    inputSchema: hubSchema,
    execute: (client, parsed) => client.getIotHubStats(parsed, extras(parsed)),
  }),
  defineTool({
    name: "list_certificates",
    description: "List the certificates of an IoT hub.",
    method: "GET",
    path: `${P_RES}/certificates`,
    operationId: "Certificates_ListByIotHub",
    inputSchema: hubSchema,
    execute: (client, parsed) => client.listCertificates(parsed, extras(parsed)),
  }),
  defineTool({
    name: "delete_certificate",
    description: "Delete an existing X509 certificate of an IoT hub.",
    method: "DELETE",
    path: P_CERT,
    operationId: "Certificates_Delete",
    inputSchema: pathSchema({
      resourceGroupName,
      resourceName,
      certificateName,
      ifMatch: z.string().min(1).describe("ETag of the certificate"),
    }),
    execute: (client, parsed) =>
      client.deleteCertificate(parsed, { ...extras(parsed), headers: { ...parsed.headers, "If-Match": parsed.ifMatch } }),
  }),
  defineTool({
    name: "get_certificate",
    description: "Get one certificate of an IoT hub.",
    method: "GET",
    path: P_CERT,
    operationId: "Certificates_Get",
    inputSchema: certSchema,
    execute: (client, parsed) => client.getCertificate(parsed, extras(parsed)),
  }),
  defineTool({
    name: "create_or_update_certificate",
    description: "Add or replace an X509 certificate on an IoT hub.",
    method: "PUT",
    path: P_CERT,
    operationId: "Certificates_CreateOrUpdate",
    inputSchema: pathSchema({
      resourceGroupName,
      resourceName,
      certificateName,
      ifMatch: z.string().optional().describe("ETag of an existing certificate; omit when creating a new one"),
      body: body("CertificateBodyDescription payload with the certificate content"),
    }),
    execute: (client, parsed) =>
      client.createOrUpdateCertificate(parsed, parsed.body, {
        ...extras(parsed),
        headers: { ...parsed.headers, ...(parsed.ifMatch === undefined ? {} : { "If-Match": parsed.ifMatch }) },
      }),
  }),
  defineTool({
    name: "generate_verification_code",
    description: "Generate the verification code used for the certificate proof-of-possession flow.",
    method: "POST",
    path: `${P_CERT}/generateVerificationCode`,
    operationId: "Certificates_GenerateVerificationCode",
    inputSchema: pathSchema({
      resourceGroupName,
      resourceName,
      certificateName,
      ifMatch: z.string().min(1).describe("ETag of the certificate"),
    }),
    execute: (client, parsed) =>
      client.generateVerificationCode(parsed, {
        ...extras(parsed),
        headers: { ...parsed.headers, "If-Match": parsed.ifMatch },
      }),
  }),
  defineTool({
    name: "verify_certificate",
    description: "Verify the private key possession of a certificate by providing the leaf certificate.",
    method: "POST",
    path: `${P_CERT}/verify`,
    operationId: "Certificates_Verify",
    inputSchema: pathSchema({
      resourceGroupName,
      resourceName,
      certificateName,
      ifMatch: z.string().min(1).describe("ETag of the certificate"),
      body: body("CertificateVerificationDescription payload with the leaf certificate"),
    }),
    execute: (client, parsed) =>
      client.verifyCertificate(parsed, parsed.body, {
        ...extras(parsed),
        headers: { ...parsed.headers, "If-Match": parsed.ifMatch },
      }),
  }),
  defineTool({
    name: "list_event_hub_consumer_groups",
    description: "List the consumer groups of an Event Hub-compatible endpoint of an IoT hub.",
    method: "GET",
    path: P_CG,
    operationId: "IotHubResource_ListEventHubConsumerGroups",
    inputSchema: pathSchema({ resourceGroupName, resourceName, eventHubEndpointName }),
    execute: (client, parsed) => client.listEventHubConsumerGroups(parsed, extras(parsed)),
  }),
  defineTool({
    name: "delete_event_hub_consumer_group",
    description: "Delete a consumer group from an Event Hub-compatible endpoint.",
    method: "DELETE",
    path: `${P_CG}/{name}`,
    operationId: "IotHubResource_DeleteEventHubConsumerGroup",
    inputSchema: cgSchema,
    execute: (client, parsed) => client.deleteEventHubConsumerGroup(parsed, extras(parsed)),
  }),
  defineTool({
    name: "get_event_hub_consumer_group",
    description: "Get one consumer group of an Event Hub-compatible endpoint.",
    method: "GET",
    path: `${P_CG}/{name}`,
    operationId: "IotHubResource_GetEventHubConsumerGroup",
    inputSchema: cgSchema,
    execute: (client, parsed) => client.getEventHubConsumerGroup(parsed, extras(parsed)),
  }),
  defineTool({
    name: "create_event_hub_consumer_group",
    description: "Add a consumer group to an Event Hub-compatible endpoint.",
    method: "PUT",
    path: `${P_CG}/{name}`,
    operationId: "IotHubResource_CreateEventHubConsumerGroup",
    inputSchema: cgSchema,
    execute: (client, parsed) => client.createEventHubConsumerGroup(parsed, extras(parsed)),
  }),
  defineTool({
    name: "export_devices",
    description: "Export all device identities of an IoT hub registry to an Azure Storage blob container.",
    method: "POST",
    path: `${P_RES}/exportDevices`,
    operationId: "IotHubResource_ExportDevices",
    inputSchema: pathSchema({ resourceGroupName, resourceName, body: body("ExportDevicesRequest payload") }),
    execute: (client, parsed) => client.exportDevices(parsed, parsed.body, extras(parsed)),
  }),
  defineTool({
    name: "import_devices",
    description: "Import, update or delete device identities of an IoT hub registry from a blob.",
    method: "POST",
    path: `${P_RES}/importDevices`,
    operationId: "IotHubResource_ImportDevices",
    inputSchema: pathSchema({ resourceGroupName, resourceName, body: body("ImportDevicesRequest payload") }),
    execute: (client, parsed) => client.importDevices(parsed, parsed.body, extras(parsed)),
  }),
  defineTool({
    name: "list_jobs",
    description: "List all jobs in an IoT hub.",
    method: "GET",
    path: `${P_RES}/jobs`,
    operationId: "IotHubResource_ListJobs",
    inputSchema: hubSchema,
    execute: (client, parsed) => client.listJobs(parsed, extras(parsed)),
  }),
  defineTool({
    name: "get_job",
    description: "Get the details of one job of an IoT hub.",
    method: "GET",
    path: `${P_RES}/jobs/{jobId}`,
    operationId: "IotHubResource_GetJob",
    inputSchema: jobSchema,
    execute: (client, parsed) => client.getJob(parsed, extras(parsed)),
  }),
  defineTool({
    name: "list_keys",
    description: "Get the security metadata for an IoT hub.",
    method: "POST",
    path: `${P_RES}/listkeys`,
    operationId: "IotHubResource_ListKeys",
    inputSchema: hubSchema,
    execute: (client, parsed) => client.listKeys(parsed, extras(parsed)),
  }),
  defineTool({
    name: "get_quota_metrics",
    description: "Get the quota metrics for an IoT hub.",
    method: "GET",
    path: `${P_RES}/quotaMetrics`,
    operationId: "IotHubResource_GetQuotaMetrics",
    inputSchema: hubSchema,
    execute: (client, parsed) => client.getQuotaMetrics(parsed, extras(parsed)),
  }),
  defineTool({
    name: "get_valid_skus",
    description: "Get the list of valid SKUs for an IoT hub.",
    method: "GET",
    path: `${P_RES}/skus`,
    operationId: "IotHubResource_GetValidSkus",
    inputSchema: hubSchema,
    execute: (client, parsed) => client.getValidSkus(parsed, extras(parsed)),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map((build) => build(client));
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
