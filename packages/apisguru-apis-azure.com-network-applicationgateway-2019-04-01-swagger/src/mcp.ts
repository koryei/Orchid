import { z } from "zod";
import {
  ApiError,
  ApplicationGatewayClient,
  type BackendHealth,
  type BackendHealthOnDemand,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Application Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2019-04-01-swagger";
const SERVER_VERSION = "2019-04-01";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client's configured subscription");

const resourceGroupSchema = z.string().min(1).describe("The name of the resource group");

const gatewayNameSchema = z.string().min(1).describe("The name of the application gateway");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health");

const gatewayBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("Read-only etag of the resource"),
    zones: z.array(z.string()).optional().describe("Availability zones"),
    properties: z.record(z.unknown()).optional().describe("Application gateway properties"),
  })
  .passthrough()
  .describe("Application gateway resource payload");

const onDemandProbeSchema = z
  .object({
    backendAddressPool: z.record(z.unknown()).optional().describe("Backend address pool reference"),
    backendHttpSettings: z.record(z.unknown()).optional().describe("Backend http settings reference"),
    host: z.string().optional().describe("Host name to send the probe to"),
    path: z.string().optional().describe("Relative path of the probe"),
    protocol: z.enum(["Http", "Https"]).optional().describe("Probe protocol"),
    timeout: z.number().int().optional().describe("Probe timeout in seconds"),
    pickHostNameFromBackendHttpSettings: z
      .boolean()
      .optional()
      .describe("Whether the host header should be picked from the backend http settings"),
    match: z.record(z.unknown()).optional().describe("Health response match criteria"),
  })
  .strict()
  .describe("Details of the on-demand test probe request");

const subscriptionFields = { subscriptionId: subscriptionIdSchema };

const emptySchema = z.object({ ...subscriptionFields }).strict();

const rgSchema = z
  .object({ resourceGroupName: resourceGroupSchema, ...subscriptionFields })
  .strict();

const gatewayFields = {
  resourceGroupName: resourceGroupSchema,
  applicationGatewayName: gatewayNameSchema,
  ...subscriptionFields,
};

const gatewaySchema = z.object({ ...gatewayFields }).strict();

const policyNameSchema = z
  .object({
    predefinedPolicyName: z.string().min(1).describe("Name of the SSL predefined policy"),
    ...subscriptionFields,
  })
  .strict();

const tagsCallSchema = z
  .object({ ...gatewayFields, tags: z.record(z.string()).optional().describe("Resource tags") })
  .strict();

const createCallSchema = z.object({ ...gatewayFields, body: gatewayBodySchema }).strict();

const backendHealthCallSchema = z.object({ ...gatewayFields, expand: expandSchema }).strict();

const onDemandCallSchema = z
  .object({ ...gatewayFields, probe: onDemandProbeSchema, expand: expandSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Resolve the client for a tool call, overriding the subscription when supplied. */
function resolveClient(
  client: ApplicationGatewayClient,
  subscriptionId: string | undefined
): ApplicationGatewayClient {
  return subscriptionId === undefined ? client : client.withSubscription(subscriptionId);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApplicationGatewayClient): readonly McpTool[] {
  return [
    {
      name: "list_available_request_headers",
      description: "Lists all available request headers for application gateway routing.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders",
      operationId: "ApplicationGateways_ListAvailableRequestHeaders",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).listAvailableRequestHeaders()
        ),
    },
    {
      name: "list_available_response_headers",
      description: "Lists all available response headers for application gateway routing.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders",
      operationId: "ApplicationGateways_ListAvailableResponseHeaders",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).listAvailableResponseHeaders()
        ),
    },
    {
      name: "list_available_server_variables",
      description: "Lists all available server variables usable in application gateway rewrite rules.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables",
      operationId: "ApplicationGateways_ListAvailableServerVariables",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).listAvailableServerVariables()
        ),
    },
    {
      name: "list_available_ssl_options",
      description: "Lists available SSL options for configuring an application gateway SSL policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).listAvailableSslOptions()
        ),
    },
    {
      name: "list_available_ssl_predefined_policies",
      description: "Lists all SSL predefined policies for configuring an application gateway SSL policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).listAvailableSslPredefinedPolicies()
        ),
    },
    {
      name: "get_ssl_predefined_policy",
      description: "Gets the SSL predefined policy with the specified policy name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: policyNameSchema,
      handler: (input) =>
        run(policyNameSchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).getSslPredefinedPolicy(parsed.predefinedPolicyName)
        ),
    },
    {
      name: "list_available_waf_rule_sets",
      description: "Lists all available web application firewall rule sets.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).listAvailableWafRuleSets()
        ),
    },
    {
      name: "list_all_application_gateways",
      description: "Gets all the application gateways in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_ListAll",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).listAllApplicationGateways()
        ),
    },
    {
      name: "list_application_gateways",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_List",
      inputSchema: rgSchema,
      handler: (input) =>
        run(rgSchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).listApplicationGateways(parsed.resourceGroupName)
        ),
    },
    {
      name: "delete_application_gateway",
      description: "Deletes the specified application gateway.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).deleteApplicationGateway(
            parsed.resourceGroupName,
            parsed.applicationGatewayName
          )
        ),
    },
    {
      name: "get_application_gateway",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).getApplicationGateway(
            parsed.resourceGroupName,
            parsed.applicationGatewayName
          )
        ),
    },
    {
      name: "update_application_gateway_tags",
      description: "Updates the tags of the specified application gateway.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: tagsCallSchema,
      handler: (input) =>
        run(tagsCallSchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).updateApplicationGatewayTags(
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            { tags: parsed.tags }
          )
        ),
    },
    {
      name: "create_or_update_application_gateway",
      description: "Creates or updates the specified application gateway.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createCallSchema,
      handler: (input) =>
        run(createCallSchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).createOrUpdateApplicationGateway(
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.body
          )
        ),
    },
    {
      name: "backend_health",
      description: "Gets the backend health of the specified application gateway in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthCallSchema,
      handler: (input) =>
        run(backendHealthCallSchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).backendHealth(
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.expand
          )
        ),
    },
    {
      name: "backend_health_on_demand",
      description:
        "Gets the backend health for a given combination of backend pool and http setting of the specified application gateway.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand",
      operationId: "ApplicationGateways_BackendHealthOnDemand",
      inputSchema: onDemandCallSchema,
      handler: (input) =>
        run(onDemandCallSchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).backendHealthOnDemand(
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.probe,
            parsed.expand
          )
        ),
    },
    {
      name: "start_application_gateway",
      description: "Starts the specified application gateway.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).startApplicationGateway(
            parsed.resourceGroupName,
            parsed.applicationGatewayName
          )
        ),
    },
    {
      name: "stop_application_gateway",
      description: "Stops the specified application gateway in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed) =>
          resolveClient(client, parsed.subscriptionId).stopApplicationGateway(
            parsed.resourceGroupName,
            parsed.applicationGatewayName
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApplicationGatewayClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApplicationGatewayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApplicationGatewayClient());

export type { BackendHealth, BackendHealthOnDemand, ClientOptions };
