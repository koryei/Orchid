/**
 * Semantic MCP catalogue of the Azure IoT Hub management API.
 *
 * One tool per OpenAPI operation, generated from the endpoint table: the Zod
 * input schema is assembled from the path parameters of the row plus the body
 * schema and `If-Match` header the operation accepts, so the schemas are real
 * without being typed out by hand.
 */
import { z } from "zod";
import { BODY_SCHEMAS } from "./body-schemas";
import { ApiError, IotHubClient } from "./engine";
import { SDK_ENDPOINTS, pathParamNames } from "./endpoints";
import type { EndpointSpec } from "./types";

export * from "./body-schemas";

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

const SERVER_NAME = "apisguru-apis-azure.com-iothub-2019-03-22-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Tool name of every operation id. */
const TOOL_NAMES: Readonly<Record<string, string>> = {
  Operations_List: "operations_list",
  IotHubResource_ListBySubscription: "iothub_list_by_subscription",
  IotHubResource_CheckNameAvailability: "iothub_check_name_availability",
  ResourceProviderCommon_GetSubscriptionQuota: "resource_provider_get_subscription_quota",
  IotHubResource_ListByResourceGroup: "iothub_list_by_resource_group",
  IotHub_ManualFailover: "iothub_manual_failover",
  IotHubResource_TestAllRoutes: "iothub_test_all_routes",
  IotHubResource_TestRoute: "iothub_test_route",
  IotHubResource_GetEndpointHealth: "iothub_get_endpoint_health",
  IotHubResource_Delete: "iothub_delete",
  IotHubResource_Get: "iothub_get",
  IotHubResource_Update: "iothub_update",
  IotHubResource_CreateOrUpdate: "iothub_create_or_update",
  IotHubResource_GetKeysForKeyName: "iothub_get_keys_for_key_name",
  IotHubResource_GetStats: "iothub_get_stats",
  Certificates_ListByIotHub: "certificates_list_by_iothub",
  Certificates_Delete: "certificates_delete",
  Certificates_Get: "certificates_get",
  Certificates_CreateOrUpdate: "certificates_create_or_update",
  Certificates_GenerateVerificationCode: "certificates_generate_verification_code",
  Certificates_Verify: "certificates_verify",
  IotHubResource_ListEventHubConsumerGroups: "iothub_list_eventhub_consumer_groups",
  IotHubResource_DeleteEventHubConsumerGroup: "iothub_delete_eventhub_consumer_group",
  IotHubResource_GetEventHubConsumerGroup: "iothub_get_eventhub_consumer_group",
  IotHubResource_CreateEventHubConsumerGroup: "iothub_create_eventhub_consumer_group",
  IotHubResource_ExportDevices: "iothub_export_devices",
  IotHubResource_ImportDevices: "iothub_import_devices",
  IotHubResource_ListJobs: "iothub_list_jobs",
  IotHubResource_GetJob: "iothub_get_job",
  IotHubResource_ListKeys: "iothub_list_keys",
  IotHubResource_GetQuotaMetrics: "iothub_get_quota_metrics",
  IotHubResource_GetValidSkus: "iothub_get_valid_skus",
};

/** Operations whose `If-Match` header is mandatory. */
const REQUIRED_IF_MATCH: ReadonlySet<string> = new Set([
  "Certificates_Delete",
  "Certificates_GenerateVerificationCode",
  "Certificates_Verify",
]);

/** Operations whose `If-Match` header is optional. */
const OPTIONAL_IF_MATCH: ReadonlySet<string> = new Set([
  "IotHubResource_CreateOrUpdate",
  "Certificates_CreateOrUpdate",
]);

/** Operations that answer with a status object instead of a payload. */
const STATUS_RESULTS: Readonly<Record<string, string>> = {
  IotHub_ManualFailover: "accepted",
  Certificates_Delete: "deleted",
  IotHubResource_DeleteEventHubConsumerGroup: "deleted",
};

/** Human description of a path parameter. */
const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "The subscription identifier.",
  resourceGroupName: "The name of the resource group that contains the IoT hub.",
  resourceName: "The name of the IoT hub.",
  iotHubName: "The IoT Hub to operate on.",
  certificateName: "The name of the certificate.",
  eventHubEndpointName: "The name of the Event Hub-compatible endpoint.",
  name: "The name of the consumer group.",
  keyName: "The shared access policy name.",
  jobId: "The job identifier.",
};

const CERTIFICATE_NAME = /^[A-Za-z0-9-._]{1,64}$/;

/** Schema of one path parameter. */
function paramSchema(name: string): z.ZodTypeAny {
  const base = z.string().min(1).describe(PARAM_DESCRIPTIONS[name] ?? `The ${name} value.`);
  return name === "certificateName" ? base.regex(CERTIFICATE_NAME) : base;
}

/** Strict input schema of one operation, derived from its row. */
function operationSchema(endpoint: EndpointSpec): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = paramSchema(name);
  }
  const bodySchema = BODY_SCHEMAS[endpoint.operationId];
  if (bodySchema !== undefined) {
    shape.body = bodySchema;
  }
  if (REQUIRED_IF_MATCH.has(endpoint.operationId)) {
    shape.ifMatch = z.string().min(1).describe("ETag of the resource.");
  }
  if (OPTIONAL_IF_MATCH.has(endpoint.operationId)) {
    shape.ifMatch = z.string().min(1).optional().describe("ETag of the resource.");
  }
  return z.object(shape).strict() as z.ZodType<Record<string, unknown>>;
}

/** Encodes a tool result as text content. */
function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Encodes a failure as an MCP tool error, prefixing the HTTP status when known. */
function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Executes one validated tool call against the SDK. */
async function dispatch(
  client: IotHubClient,
  endpoint: EndpointSpec,
  schema: z.ZodType<Record<string, unknown>>,
  input: unknown
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  const value = parsed.data;
  const params: Record<string, string> = {};
  for (const name of pathParamNames(endpoint.path)) {
    params[name] = String(value[name]);
  }
  const ifMatch = value.ifMatch;
  const headers = typeof ifMatch === "string" ? { "If-Match": ifMatch } : undefined;
  try {
    const data = await client.callOperation(endpoint.operationId, params, { body: value.body, headers });
    const status = STATUS_RESULTS[endpoint.operationId];
    return textResult(status === undefined ? data : { status });
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IotHubClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = operationSchema(endpoint);
    const name = TOOL_NAMES[endpoint.operationId];
    if (name === undefined) {
      throw new Error(`Missing tool name for ${endpoint.operationId}`);
    }
    return {
      name,
      description: `Azure IoT Hub ${endpoint.method} ${endpoint.path}.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: (input: unknown): Promise<McpToolResult> => dispatch(client, endpoint, schema, input),
    };
  });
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
