import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationGateway,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayListResult,
  type ClientOptions,
  type JsonValue,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the Azure Application Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group name"),
  })
  .strict();

const gatewaySchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group name"),
    applicationGatewayName: z.string().min(1).describe("Application gateway name"),
  })
  .strict();

const predefinedPolicySchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    predefinedPolicyName: z
      .string()
      .min(1)
      .describe("Ssl predefined policy name, e.g. AppGwSslPolicy20150501"),
  })
  .strict();

const backendHealthSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group name"),
    applicationGatewayName: z.string().min(1).describe("Application gateway name"),
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health"),
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group name"),
    applicationGatewayName: z.string().min(1).describe("Application gateway name"),
    tags: z.record(z.string()).describe("Resource tags to merge onto the application gateway"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group name"),
    applicationGatewayName: z.string().min(1).describe("Application gateway name"),
    location: z.string().min(1).optional().describe("Azure region of the gateway"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z.record(z.unknown()).optional().describe("Gateway properties payload"),
    identity: z.record(z.unknown()).optional().describe("Managed identity payload"),
    zones: z.array(z.string()).optional().describe("Availability zones"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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

function gatewayPathParams(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  applicationGatewayName: string;
}): { subscriptionId: string; resourceGroupName: string; applicationGatewayName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    applicationGatewayName: parsed.applicationGatewayName,
  };
}

const SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders";
const RESPONSE_HEADERS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders";
const SERVER_VARIABLES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables";
const SSL_OPTIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default";
const SSL_POLICIES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies";
const SSL_POLICY_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}";
const WAF_RULE_SETS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets";
const ALL_GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways";
const GROUP_GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";
const GATEWAY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}";
const BACKEND_HEALTH_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth";
const START_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start";
const STOP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "application_gateways_list_available_request_headers",
      description:
        "Lists all available request headers that an application gateway may forward, from GET " +
        SUBSCRIPTION_PATH +
        ".",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "ApplicationGateways_ListAvailableRequestHeaders",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<JsonValue> => client.listAvailableRequestHeaders(parsed)
        ),
    },
    {
      name: "application_gateways_list_available_response_headers",
      description:
        "Lists all available response headers an application gateway may return, from GET " +
        RESPONSE_HEADERS_PATH +
        ".",
      method: "GET",
      path: RESPONSE_HEADERS_PATH,
      operationId: "ApplicationGateways_ListAvailableResponseHeaders",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<JsonValue> => client.listAvailableResponseHeaders(parsed)
        ),
    },
    {
      name: "application_gateways_list_available_server_variables",
      description:
        "Lists all available server variables usable in rewrite rules, from GET " +
        SERVER_VARIABLES_PATH +
        ".",
      method: "GET",
      path: SERVER_VARIABLES_PATH,
      operationId: "ApplicationGateways_ListAvailableServerVariables",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<JsonValue> => client.listAvailableServerVariables(parsed)
        ),
    },
    {
      name: "application_gateways_list_available_ssl_options",
      description:
        "Lists available Ssl options for configuring an Ssl policy, from GET " +
        SSL_OPTIONS_PATH +
        ".",
      method: "GET",
      path: SSL_OPTIONS_PATH,
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<JsonValue> => client.listAvailableSslOptions(parsed)
        ),
    },
    {
      name: "application_gateways_list_available_ssl_predefined_policies",
      description:
        "Lists all Ssl predefined policies for configuring an Ssl policy, from GET " +
        SSL_POLICIES_PATH +
        ".",
      method: "GET",
      path: SSL_POLICIES_PATH,
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<JsonValue> => client.listAvailableSslPredefinedPolicies(parsed)
        ),
    },
    {
      name: "application_gateways_get_ssl_predefined_policy",
      description:
        "Gets the Ssl predefined policy with the specified policy name, from GET " +
        SSL_POLICY_PATH +
        ".",
      method: "GET",
      path: SSL_POLICY_PATH,
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: predefinedPolicySchema,
      handler: (input) =>
        run(
          predefinedPolicySchema,
          input,
          async (parsed): Promise<JsonValue> => client.getSslPredefinedPolicy(parsed)
        ),
    },
    {
      name: "application_gateways_list_available_waf_rule_sets",
      description:
        "Lists all available web application firewall rule sets, from GET " + WAF_RULE_SETS_PATH + ".",
      method: "GET",
      path: WAF_RULE_SETS_PATH,
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<JsonValue> => client.listAvailableWafRuleSets(parsed)
        ),
    },
    {
      name: "application_gateways_list_all",
      description:
        "Gets all the application gateways in a subscription, from GET " + ALL_GATEWAYS_PATH + ".",
      method: "GET",
      path: ALL_GATEWAYS_PATH,
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> => client.listAll(parsed)
        ),
    },
    {
      name: "application_gateways_list",
      description:
        "Lists all application gateways in a resource group, from GET " + GROUP_GATEWAYS_PATH + ".",
      method: "GET",
      path: GROUP_GATEWAYS_PATH,
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> => client.list(parsed)
        ),
    },
    {
      name: "application_gateways_delete",
      description: "Deletes the specified application gateway, from DELETE " + GATEWAY_PATH + ".",
      method: "DELETE",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> => client.delete(parsed)),
    },
    {
      name: "application_gateways_get",
      description: "Gets the specified application gateway, from GET " + GATEWAY_PATH + ".",
      method: "GET",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<ApplicationGateway> => client.get(parsed)),
    },
    {
      name: "application_gateways_update_tags",
      description:
        "Updates the tags of the specified application gateway, from PATCH " + GATEWAY_PATH + ".",
      method: "PATCH",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<ApplicationGateway> => {
            const body: TagsObject = { tags: parsed.tags };
            return client.updateTags(gatewayPathParams(parsed), body);
          }
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description:
        "Creates or updates the specified application gateway, from PUT " + GATEWAY_PATH + ".",
      method: "PUT",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ApplicationGateway> => {
            const body: ApplicationGateway = {
              location: parsed.location,
              tags: parsed.tags,
              properties: parsed.properties,
              identity: parsed.identity,
              zones: parsed.zones,
            };
            return client.createOrUpdate(gatewayPathParams(parsed), body);
          }
        ),
    },
    {
      name: "application_gateways_backend_health",
      description:
        "Gets the backend health of the specified application gateway, from POST " +
        BACKEND_HEALTH_PATH +
        ".",
      method: "POST",
      path: BACKEND_HEALTH_PATH,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(
          backendHealthSchema,
          input,
          async (parsed): Promise<ApplicationGatewayBackendHealth> =>
            client.backendHealth(gatewayPathParams(parsed), { expand: parsed.expand })
        ),
    },
    {
      name: "application_gateways_start",
      description: "Starts the specified application gateway, from POST " + START_PATH + ".",
      method: "POST",
      path: START_PATH,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> => client.start(parsed)),
    },
    {
      name: "application_gateways_stop",
      description: "Stops the specified application gateway, from POST " + STOP_PATH + ".",
      method: "POST",
      path: STOP_PATH,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> => client.stop(parsed)),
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

export type { ClientOptions, TagsObject };
