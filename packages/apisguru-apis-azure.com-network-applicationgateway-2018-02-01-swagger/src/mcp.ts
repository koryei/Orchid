import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the ApplicationGateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default";
const RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";
const GW = `${RG}/{applicationGatewayName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const applicationGatewayName = z.string().min(1).describe("The name of the application gateway.");
const predefinedPolicyName = z.string().min(1).describe("Name of Ssl predefined policy.");
const apiVersion = z.string().min(1).optional().describe("Client API version override, default 2018-02-01.");

const subscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();
const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const gatewaySchema = z.object({ subscriptionId, resourceGroupName, applicationGatewayName, apiVersion }).strict();
const policySchema = z.object({ subscriptionId, predefinedPolicyName, apiVersion }).strict();
const backendHealthSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health."),
    apiVersion,
  })
  .strict();
const updateTagsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    tags: z.record(z.string()).describe("Resource tags to merge onto the application gateway."),
    apiVersion,
  })
  .strict();
const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    body: z
      .record(z.unknown())
      .describe("ApplicationGateway resource payload (properties, location, sku, tags...)."),
    apiVersion,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "OK" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "list_available_ssl_options",
      description: "Lists available Ssl options for configuring Ssl policy on Application Gateway.",
      method: "GET",
      path: SUB,
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (p) =>
          client.listAvailableSslOptions({ subscriptionId: p.subscriptionId }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "list_available_ssl_predefined_policies",
      description: "Lists all SSL predefined policies for configuring Ssl policy.",
      method: "GET",
      path: `${SUB}/predefinedPolicies`,
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (p) =>
          client.listAvailableSslPredefinedPolicies({ subscriptionId: p.subscriptionId }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "get_ssl_predefined_policy",
      description: "Gets Ssl predefined policy with the specified policy name.",
      method: "GET",
      path: `${SUB}/predefinedPolicies/{predefinedPolicyName}`,
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (p) =>
          client.getSslPredefinedPolicy(
            { subscriptionId: p.subscriptionId, predefinedPolicyName: p.predefinedPolicyName },
            { apiVersion: p.apiVersion }
          )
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
        run(subscriptionSchema, input, async (p) =>
          client.listAvailableWafRuleSets({ subscriptionId: p.subscriptionId }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "list_all_application_gateways",
      description: "Gets all the application gateways in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (p) =>
          client.listAll({ subscriptionId: p.subscriptionId }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "list_application_gateways",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: RG,
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (p) =>
          client.list(
            { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "delete_application_gateway",
      description: "Deletes the specified application gateway.",
      method: "DELETE",
      path: GW,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (p) =>
          client.delete(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              applicationGatewayName: p.applicationGatewayName,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "get_application_gateway",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: GW,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (p) =>
          client.get(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              applicationGatewayName: p.applicationGatewayName,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "update_application_gateway_tags",
      description: "Updates the specified application gateway tags.",
      method: "PATCH",
      path: GW,
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (p) =>
          client.updateTags(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              applicationGatewayName: p.applicationGatewayName,
              tags: p.tags,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "create_or_update_application_gateway",
      description: "Creates or updates the specified application gateway.",
      method: "PUT",
      path: GW,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (p) =>
          client.createOrUpdate(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              applicationGatewayName: p.applicationGatewayName,
              body: p.body,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "get_application_gateway_backend_health",
      description: "Gets the backend health of the specified application gateway in a resource group.",
      method: "POST",
      path: `${GW}/backendhealth`,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(backendHealthSchema, input, async (p) =>
          client.backendHealth(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              applicationGatewayName: p.applicationGatewayName,
              expand: p.expand,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "start_application_gateway",
      description: "Starts the specified application gateway.",
      method: "POST",
      path: `${GW}/start`,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (p) =>
          client.start(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              applicationGatewayName: p.applicationGatewayName,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "stop_application_gateway",
      description: "Stops the specified application gateway in a resource group.",
      method: "POST",
      path: `${GW}/stop`,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (p) =>
          client.stop(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              applicationGatewayName: p.applicationGatewayName,
            },
            { apiVersion: p.apiVersion }
          )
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
