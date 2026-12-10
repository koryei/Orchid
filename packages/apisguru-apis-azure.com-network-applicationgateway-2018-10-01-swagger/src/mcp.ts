import { z } from "zod";
import {
  ApiError,
  ApplicationGatewayClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}`;
const GATEWAY_PATH = `${GROUP_PATH}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const applicationGatewayNameSchema = z.string().min(1).describe("The name of the application gateway.");
const predefinedPolicyNameSchema = z
  .string()
  .min(1)
  .describe("Name of the SSL predefined policy, for example AppGwSslPolicy20150501.");
const expandSchema = z
  .string()
  .optional()
  .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health.");

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const applicationGatewaySchema: z.ZodType<ApplicationGateway> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z
      .record(z.unknown())
      .optional()
      .describe("Properties of the application gateway, as defined by ApplicationGatewayPropertiesFormat."),
    zones: z.array(z.string()).optional().describe("Availability zones the resource comes from."),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const predefinedPolicySchema = z
  .object({ subscriptionId: subscriptionIdSchema, predefinedPolicyName: predefinedPolicyNameSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const gatewayKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
  })
  .strict();

const gatewayTagsSchema = gatewayKeySchema
  .extend({ body: tagsObjectSchema.describe("Parameters supplied to update application gateway tags.") })
  .strict();

const gatewayBodySchema = gatewayKeySchema
  .extend({
    body: applicationGatewaySchema.describe("Parameters supplied to create or update the application gateway."),
  })
  .strict();

const gatewayBackendHealthSchema = gatewayKeySchema.extend({ expand: expandSchema }).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApplicationGatewayClient): readonly McpTool[] {
  return [
    {
      name: "application_gateways_list_available_ssl_options",
      description: "Lists available SSL options for configuring an SSL policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslOptions> =>
            client.listAvailableSslOptions(parsed.subscriptionId)
        ),
    },
    {
      name: "application_gateways_list_available_ssl_predefined_policies",
      description: "Lists all SSL predefined policies for configuring an SSL policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> =>
            client.listAvailableSslPredefinedPolicies(parsed.subscriptionId)
        ),
    },
    {
      name: "application_gateways_get_ssl_predefined_policy",
      description: "Gets the SSL predefined policy with the specified policy name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: predefinedPolicySchema,
      handler: (input) =>
        run(
          predefinedPolicySchema,
          input,
          async (parsed): Promise<ApplicationGatewaySslPredefinedPolicy> =>
            client.getSslPredefinedPolicy(parsed.subscriptionId, parsed.predefinedPolicyName)
        ),
    },
    {
      name: "application_gateways_list_available_waf_rule_sets",
      description: "Lists all available web application firewall rule sets.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableWafRuleSetsResult> =>
            client.listAvailableWafRuleSets(parsed.subscriptionId)
        ),
    },
    {
      name: "application_gateways_list_all",
      description: "Gets all the application gateways in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> => client.listAll(parsed.subscriptionId)
        ),
    },
    {
      name: "application_gateways_list",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: `${GROUP_PATH}/providers/Microsoft.Network/applicationGateways`,
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> =>
            client.list(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "application_gateways_delete",
      description: "Deletes the specified application gateway.",
      method: "DELETE",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName);
          return null;
        }),
    },
    {
      name: "application_gateways_get",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(
          gatewayKeySchema,
          input,
          async (parsed): Promise<ApplicationGateway> =>
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName)
        ),
    },
    {
      name: "application_gateways_update_tags",
      description: "Updates the specified application gateway tags.",
      method: "PATCH",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: gatewayTagsSchema,
      handler: (input) =>
        run(
          gatewayTagsSchema,
          input,
          async (parsed): Promise<ApplicationGateway> =>
            client.updateTags(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationGatewayName,
              parsed.body
            )
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description: "Creates or updates the specified application gateway.",
      method: "PUT",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(
          gatewayBodySchema,
          input,
          async (parsed): Promise<ApplicationGateway> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationGatewayName,
              parsed.body
            )
        ),
    },
    {
      name: "application_gateways_backend_health",
      description: "Gets the backend health of the specified application gateway in a resource group.",
      method: "POST",
      path: `${GATEWAY_PATH}/backendhealth`,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: gatewayBackendHealthSchema,
      handler: (input) =>
        run(
          gatewayBackendHealthSchema,
          input,
          async (parsed): Promise<ApplicationGatewayBackendHealth> =>
            client.backendHealth(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationGatewayName,
              { expand: parsed.expand }
            )
        ),
    },
    {
      name: "application_gateways_start",
      description: "Starts the specified application gateway.",
      method: "POST",
      path: `${GATEWAY_PATH}/start`,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, async (parsed): Promise<null> => {
          await client.start(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName);
          return null;
        }),
    },
    {
      name: "application_gateways_stop",
      description: "Stops the specified application gateway in a resource group.",
      method: "POST",
      path: `${GATEWAY_PATH}/stop`,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, async (parsed): Promise<null> => {
          await client.stop(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName);
          return null;
        }),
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
