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

/** Semantic MCP server exposing every operation of the ApplicationGateways API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Azure subscription id");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const applicationGatewayName = z.string().min(1).describe("The name of the application gateway");
const tagsBody = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict()
  .describe("Tags object for patch operations");

const subscriptionSchema = z.object({ subscriptionId }).strict();
const gatewaySchema = z.object({ subscriptionId, resourceGroupName, applicationGatewayName }).strict();
const createOrUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, applicationGatewayName, body: z.record(z.unknown()) })
  .strict();
const updateTagsSchema = z
  .object({ subscriptionId, resourceGroupName, applicationGatewayName, body: tagsBody })
  .strict();
const backendHealthSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health"),
  })
  .strict();
const predefinedPolicySchema = z
  .object({
    subscriptionId,
    predefinedPolicyName: z.string().min(1).describe("Name of the Ssl predefined policy"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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

const GATEWAY_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_available_ssl_options",
      description:
        "Lists available Ssl options for configuring Ssl policy on application gateways.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<JsonObject> =>
          client.listAvailableSslOptions(parsed.subscriptionId)
        ),
    },
    {
      name: "list_available_ssl_predefined_policies",
      description: "Lists all SSL predefined policies for configuring Ssl policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<JsonObject> =>
          client.listAvailableSslPredefinedPolicies(parsed.subscriptionId)
        ),
    },
    {
      name: "get_ssl_predefined_policy",
      description: "Gets the Ssl predefined policy with the specified policy name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: predefinedPolicySchema,
      handler: (input) =>
        run(predefinedPolicySchema, input, async (parsed): Promise<JsonObject> =>
          client.getSslPredefinedPolicy(parsed.subscriptionId, parsed.predefinedPolicyName)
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
        run(subscriptionSchema, input, async (parsed): Promise<JsonObject> =>
          client.listAvailableWafRuleSets(parsed.subscriptionId)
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
        run(subscriptionSchema, input, async (parsed): Promise<JsonObject> => client.listAll(parsed.subscriptionId)),
    },
    {
      name: "list_application_gateways_in_resource_group",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_List",
      inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName }).strict(),
          input,
          async (parsed): Promise<JsonObject> => client.list(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "get_application_gateway",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: GATEWAY_BASE,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<JsonObject> =>
          client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName)
        ),
    },
    {
      name: "create_or_update_application_gateway",
      description: "Creates or updates the specified application gateway.",
      method: "PUT",
      path: GATEWAY_BASE,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<JsonObject> =>
          client.createOrUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.body
          )
        ),
    },
    {
      name: "update_application_gateway_tags",
      description: "Updates the specified application gateway tags.",
      method: "PATCH",
      path: GATEWAY_BASE,
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<JsonObject> =>
          client.updateTags(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName, parsed.body)
        ),
    },
    {
      name: "delete_application_gateway",
      description: "Deletes the specified application gateway.",
      method: "DELETE",
      path: GATEWAY_BASE,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName);
          return null;
        }),
    },
    {
      name: "get_backend_health",
      description: "Gets the backend health of the specified application gateway in a resource group.",
      method: "POST",
      path: `${GATEWAY_BASE}/backendhealth`,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(backendHealthSchema, input, async (parsed): Promise<JsonObject> =>
          client.backendHealth(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName, {
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "start_application_gateway",
      description: "Starts the specified application gateway.",
      method: "POST",
      path: `${GATEWAY_BASE}/start`,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<null> => {
          await client.start(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName);
          return null;
        }),
    },
    {
      name: "stop_application_gateway",
      description: "Stops the specified application gateway in a resource group.",
      method: "POST",
      path: `${GATEWAY_BASE}/stop`,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<null> => {
          await client.stop(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName);
          return null;
        }),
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
