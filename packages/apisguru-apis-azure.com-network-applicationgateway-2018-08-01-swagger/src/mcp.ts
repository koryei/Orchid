import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationGateway,
  type ApplicationGatewayAvailableSslOptions,
  type ApplicationGatewayAvailableSslPredefinedPolicies,
  type ApplicationGatewayAvailableWafRuleSetsResult,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayListResult,
  type ApplicationGatewaySslPredefinedPolicy,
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

/** Semantic MCP server exposing every operation of the Application Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const applicationGatewayName = z.string().min(1).describe("The name of the application gateway.");
const predefinedPolicyName = z.string().min(1).describe("Name of Ssl predefined policy.");

const subscriptionSchema = z.object({ subscriptionId }).strict();
const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const gatewaySchema = z.object({ subscriptionId, resourceGroupName, applicationGatewayName }).strict();
const policySchema = z.object({ subscriptionId, predefinedPolicyName }).strict();

const applicationGatewayBodySchema = z
  .record(z.unknown())
  .describe("ApplicationGateway resource payload (properties, sku, sslCertificates, ...).");

const createSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    body: applicationGatewayBodySchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    body: z
      .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
      .strict()
      .describe("Tags object for patch operations."),
  })
  .strict();

const backendHealthSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    expand: z
      .string()
      .optional()
      .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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
      name: "application_gateways_list_available_ssl_options",
      description:
        "Lists available Ssl options for configuring Ssl policy. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ApplicationGatewayAvailableSslOptions> =>
          client.listAvailableSslOptions(parsed.subscriptionId)
        ),
    },
    {
      name: "application_gateways_list_available_ssl_predefined_policies",
      description:
        "Lists all SSL predefined policies for configuring Ssl policy. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> =>
            client.listAvailableSslPredefinedPolicies(parsed.subscriptionId)
        ),
    },
    {
      name: "application_gateways_get_ssl_predefined_policy",
      description:
        "Gets Ssl predefined policy with the specified policy name. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<ApplicationGatewaySslPredefinedPolicy> =>
          client.getSslPredefinedPolicy(parsed.subscriptionId, parsed.predefinedPolicyName)
        ),
    },
    {
      name: "application_gateways_list_available_waf_rule_sets",
      description:
        "Lists all available web application firewall rule sets. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ApplicationGatewayAvailableWafRuleSetsResult> =>
          client.listAvailableWafRuleSets(parsed.subscriptionId)
        ),
    },
    {
      name: "application_gateways_list_all",
      description:
        "Gets all the application gateways in a subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.listAllApplicationGateways(parsed.subscriptionId)
        ),
    },
    {
      name: "application_gateways_list",
      description:
        "Lists all application gateways in a resource group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.listApplicationGateways(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "application_gateways_delete",
      description:
        "Deletes the specified application gateway. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> => {
          await client.deleteApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName
          );
        }),
    },
    {
      name: "application_gateways_get",
      description:
        "Gets the specified application gateway. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.getApplicationGateway(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName)
        ),
    },
    {
      name: "application_gateways_update_tags",
      description:
        "Updates the specified application gateway tags. PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.updateApplicationGatewayTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description:
        "Creates or updates the specified application gateway. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.createOrUpdateApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.body as ApplicationGateway
          )
        ),
    },
    {
      name: "application_gateways_backend_health",
      description:
        "Gets the backend health of the specified application gateway in a resource group. POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(backendHealthSchema, input, async (parsed): Promise<ApplicationGatewayBackendHealth> =>
          client.backendHealth(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            parsed.expand
          )
        ),
    },
    {
      name: "application_gateways_start",
      description:
        "Starts the specified application gateway. POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> => {
          await client.startApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName
          );
        }),
    },
    {
      name: "application_gateways_stop",
      description:
        "Stops the specified application gateway in a resource group. POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> => {
          await client.stopApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName
          );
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
