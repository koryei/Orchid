import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject, type TagsObject } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client's subscription id");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const applicationGatewayName = z.string().min(1).describe("The name of the application gateway");
const predefinedPolicyName = z.string().min(1).describe("Name of Ssl predefined policy");
const expand = z
  .string()
  .min(1)
  .optional()
  .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health");
const tagsBody = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict()
  .describe("Tags object for patch operations");
const gatewayBody = z
  .record(z.unknown())
  .describe("ApplicationGateway resource definition");
const onDemandBody = z
  .record(z.unknown())
  .describe("Request body for the on-demand test probe operation");

const subscriptionSchema = z.object({ subscriptionId }).strict();
const resourceGroupSchema = z.object({ resourceGroupName, subscriptionId }).strict();
const gatewaySchema = z
  .object({ resourceGroupName, applicationGatewayName, subscriptionId })
  .strict();
const predefinedSchema = z.object({ predefinedPolicyName, subscriptionId }).strict();
const backendHealthSchema = z.object({ resourceGroupName, applicationGatewayName, expand, subscriptionId }).strict();
const onDemandSchema = z
  .object({ resourceGroupName, applicationGatewayName, body: onDemandBody, expand, subscriptionId })
  .strict();
const patchSchema = z
  .object({ resourceGroupName, applicationGatewayName, body: tagsBody, subscriptionId })
  .strict();
const putSchema = z
  .object({ resourceGroupName, applicationGatewayName, body: gatewayBody, subscriptionId })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_available_request_headers",
      description: "Lists all available request headers for Azure Application Gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders",
      operationId: "ApplicationGateways_ListAvailableRequestHeaders",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) =>
          client.listAvailableRequestHeaders(parsed.subscriptionId)
        ),
    },
    {
      name: "list_available_response_headers",
      description: "Lists all available response headers for Azure Application Gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders",
      operationId: "ApplicationGateways_ListAvailableResponseHeaders",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) =>
          client.listAvailableResponseHeaders(parsed.subscriptionId)
        ),
    },
    {
      name: "list_available_server_variables",
      description: "Lists all available server variables for Azure Application Gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables",
      operationId: "ApplicationGateways_ListAvailableServerVariables",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) =>
          client.listAvailableServerVariables(parsed.subscriptionId)
        ),
    },
    {
      name: "list_available_ssl_options",
      description: "Lists available Ssl options for configuring Ssl policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) => client.listAvailableSslOptions(parsed.subscriptionId)),
    },
    {
      name: "list_available_ssl_predefined_policies",
      description: "Lists all SSL predefined policies for configuring Ssl policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) =>
          client.listAvailableSslPredefinedPolicies(parsed.subscriptionId)
        ),
    },
    {
      name: "get_ssl_predefined_policy",
      description: "Gets Ssl predefined policy with the specified policy name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: predefinedSchema,
      handler: (input) =>
        run(predefinedSchema, input, async (parsed) =>
          client.getSslPredefinedPolicy(parsed.predefinedPolicyName, parsed.subscriptionId)
        ),
    },
    {
      name: "list_available_waf_rule_sets",
      description: "Lists all available web application firewall rule sets.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) => client.listAvailableWafRuleSets(parsed.subscriptionId)),
    },
    {
      name: "list_all_application_gateways",
      description: "Gets all the application gateways in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) => run(subscriptionSchema, input, async (parsed) => client.listAll(parsed.subscriptionId)),
    },
    {
      name: "list_application_gateways",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed) =>
          client.list(parsed.resourceGroupName, parsed.subscriptionId)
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
          client.deleteApplicationGateway(
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.subscriptionId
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
          client.get(parsed.resourceGroupName, parsed.applicationGatewayName, parsed.subscriptionId)
        ),
    },
    {
      name: "update_application_gateway_tags",
      description: "Updates the specified application gateway tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed) =>
          client.updateTags(
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.body as TagsObject,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "create_or_update_application_gateway",
      description: "Creates or updates the specified application gateway.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, async (parsed) =>
          client.createOrUpdate(
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.body as JsonObject,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "get_backend_health",
      description: "Gets the backend health of the specified application gateway in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(backendHealthSchema, input, async (parsed) =>
          client.backendHealth(
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.expand,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "get_backend_health_on_demand",
      description:
        "Gets the backend health for a given combination of backend pool and http setting of the specified application gateway.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand",
      operationId: "ApplicationGateways_BackendHealthOnDemand",
      inputSchema: onDemandSchema,
      handler: (input) =>
        run(onDemandSchema, input, async (parsed) =>
          client.backendHealthOnDemand(
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.body as JsonObject,
            parsed.expand,
            parsed.subscriptionId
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
          client.start(parsed.resourceGroupName, parsed.applicationGatewayName, parsed.subscriptionId)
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
          client.stop(parsed.resourceGroupName, parsed.applicationGatewayName, parsed.subscriptionId)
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
