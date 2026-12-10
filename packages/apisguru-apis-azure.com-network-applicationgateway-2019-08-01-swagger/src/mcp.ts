import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationGateway,
  type ApplicationGatewayAvailableSslOptions,
  type ApplicationGatewayAvailableSslPredefinedPolicies,
  type ApplicationGatewayAvailableWafRuleSetsResult,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayBackendHealthOnDemand,
  type ApplicationGatewayListResult,
  type ApplicationGatewayOnDemandProbe,
  type ApplicationGatewaySslPredefinedPolicy,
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

/** Semantic MCP server exposing every operation of the Application Gateway RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const COLLECTION_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";
const GATEWAY_ROOT = `${COLLECTION_ROOT}/{applicationGatewayName}`;

const AVAILABLE_REQUEST_HEADERS_PATH = `${SUBSCRIPTION_ROOT}/applicationGatewayAvailableRequestHeaders`;
const AVAILABLE_RESPONSE_HEADERS_PATH = `${SUBSCRIPTION_ROOT}/applicationGatewayAvailableResponseHeaders`;
const AVAILABLE_SERVER_VARIABLES_PATH = `${SUBSCRIPTION_ROOT}/applicationGatewayAvailableServerVariables`;
const AVAILABLE_SSL_OPTIONS_PATH = `${SUBSCRIPTION_ROOT}/applicationGatewayAvailableSslOptions/default`;
const PREDEFINED_POLICIES_PATH = `${AVAILABLE_SSL_OPTIONS_PATH}/predefinedPolicies`;
const PREDEFINED_POLICY_PATH = `${PREDEFINED_POLICIES_PATH}/{predefinedPolicyName}`;
const AVAILABLE_WAF_RULE_SETS_PATH = `${SUBSCRIPTION_ROOT}/applicationGatewayAvailableWafRuleSets`;
const LIST_ALL_PATH = `${SUBSCRIPTION_ROOT}/applicationGateways`;
const BACKEND_HEALTH_PATH = `${GATEWAY_ROOT}/backendhealth`;
const BACKEND_HEALTH_ON_DEMAND_PATH = `${GATEWAY_ROOT}/getBackendHealthOnDemand`;
const START_PATH = `${GATEWAY_ROOT}/start`;
const STOP_PATH = `${GATEWAY_ROOT}/stop`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const applicationGatewayNameSchema = z
  .string()
  .min(1)
  .describe("The name of the application gateway");

const expandSchema = z
  .string()
  .optional()
  .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health");

const subscriptionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const predefinedPolicySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    predefinedPolicyName: z.string().min(1).describe("Name of Ssl predefined policy, e.g. AppGwSslPolicy20150501"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const backendHealthSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
  })
  .strict();

const onDemandProbeSchema = z
  .object({
    backendAddressPool: subResourceSchema.optional().describe("Backend address pool to probe"),
    backendHttpSettings: subResourceSchema.optional().describe("Backend HTTP settings to probe"),
    host: z.string().optional().describe("Host name to send the probe to"),
    path: z.string().optional().describe("Relative path of probe, starting from '/'"),
    protocol: z.enum(["Http", "Https"]).optional().describe("Protocol used for the probe"),
    timeout: z.number().int().optional().describe("Probe timeout in seconds"),
    pickHostNameFromBackendHttpSettings: z
      .boolean()
      .optional()
      .describe("Whether the host header should be picked from the backend http settings"),
    match: z
      .object({
        body: z.string().optional().describe("Body that must be contained in the health response"),
        statusCodes: z.array(z.string()).optional().describe("Allowed ranges of healthy status codes"),
      })
      .strict()
      .optional()
      .describe("Probe health response match configuration"),
  })
  .strict();

const backendHealthOnDemandSchema = backendHealthSchema
  .extend({
    probe: onDemandProbeSchema.describe("Request body for the on-demand test probe operation"),
  })
  .strict();

const updateTagsSchema = gatewayScopeSchema
  .extend({
    tags: z.record(z.string()).describe("Resource tags to apply to the application gateway"),
  })
  .strict();

const applicationGatewayBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    location: z.string().optional().describe("Resource location"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z.record(z.unknown()).optional().describe("Properties of the application gateway"),
    sku: z
      .object({
        name: z
          .enum([
            "Standard_Small",
            "Standard_Medium",
            "Standard_Large",
            "WAF_Medium",
            "WAF_Large",
            "Standard_v2",
            "WAF_v2",
          ])
          .optional()
          .describe("Name of an application gateway SKU"),
        tier: z
          .enum(["Standard", "WAF", "Standard_v2", "WAF_v2"])
          .optional()
          .describe("Tier of an application gateway"),
        capacity: z.number().int().optional().describe("Capacity (instance count) of an application gateway"),
      })
      .strict()
      .optional()
      .describe("SKU of an application gateway"),
    zones: z.array(z.string()).optional().describe("Availability zones of the application gateway"),
  })
  .strict();

const createOrUpdateSchema = gatewayScopeSchema
  .extend({
    body: applicationGatewayBodySchema.describe("Parameters supplied to create or update an application gateway"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      description: `Lists all available request headers from GET ${AVAILABLE_REQUEST_HEADERS_PATH}.`,
      method: "GET",
      path: AVAILABLE_REQUEST_HEADERS_PATH,
      operationId: "ApplicationGateways_ListAvailableRequestHeaders",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<readonly string[]> =>
          client.listAvailableRequestHeaders({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_available_response_headers",
      description: `Lists all available response headers from GET ${AVAILABLE_RESPONSE_HEADERS_PATH}.`,
      method: "GET",
      path: AVAILABLE_RESPONSE_HEADERS_PATH,
      operationId: "ApplicationGateways_ListAvailableResponseHeaders",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<readonly string[]> =>
          client.listAvailableResponseHeaders({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_available_server_variables",
      description: `Lists all available server variables from GET ${AVAILABLE_SERVER_VARIABLES_PATH}.`,
      method: "GET",
      path: AVAILABLE_SERVER_VARIABLES_PATH,
      operationId: "ApplicationGateways_ListAvailableServerVariables",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<readonly string[]> =>
          client.listAvailableServerVariables({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_available_ssl_options",
      description: `Lists available Ssl options for configuring Ssl policy from GET ${AVAILABLE_SSL_OPTIONS_PATH}.`,
      method: "GET",
      path: AVAILABLE_SSL_OPTIONS_PATH,
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslOptions> =>
            client.listAvailableSslOptions({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_available_ssl_predefined_policies",
      description: `Lists all SSL predefined policies for configuring Ssl policy from GET ${PREDEFINED_POLICIES_PATH}.`,
      method: "GET",
      path: PREDEFINED_POLICIES_PATH,
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> =>
            client.listAvailableSslPredefinedPolicies({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "get_ssl_predefined_policy",
      description: `Gets the Ssl predefined policy with the specified policy name from GET ${PREDEFINED_POLICY_PATH}.`,
      method: "GET",
      path: PREDEFINED_POLICY_PATH,
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: predefinedPolicySchema,
      handler: (input) =>
        run(
          predefinedPolicySchema,
          input,
          async (parsed): Promise<ApplicationGatewaySslPredefinedPolicy> =>
            client.getSslPredefinedPolicy({
              subscriptionId: parsed.subscriptionId,
              predefinedPolicyName: parsed.predefinedPolicyName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_available_waf_rule_sets",
      description: `Lists all available web application firewall rule sets from GET ${AVAILABLE_WAF_RULE_SETS_PATH}.`,
      method: "GET",
      path: AVAILABLE_WAF_RULE_SETS_PATH,
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableWafRuleSetsResult> =>
            client.listAvailableWafRuleSets({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_all",
      description: `Gets all the application gateways in a subscription from GET ${LIST_ALL_PATH}.`,
      method: "GET",
      path: LIST_ALL_PATH,
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.listAll({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list",
      description: `Lists all application gateways in a resource group from GET ${COLLECTION_ROOT}.`,
      method: "GET",
      path: COLLECTION_ROOT,
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.list({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get",
      description: `Gets the specified application gateway from GET ${GATEWAY_ROOT}.`,
      method: "GET",
      path: GATEWAY_ROOT,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "create_or_update",
      description: `Creates or updates the specified application gateway from PUT ${GATEWAY_ROOT}.`,
      method: "PUT",
      path: GATEWAY_ROOT,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.createOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as ApplicationGateway,
          })
        ),
    },
    {
      name: "update_tags",
      description: `Updates the specified application gateway tags from PATCH ${GATEWAY_ROOT}.`,
      method: "PATCH",
      path: GATEWAY_ROOT,
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.updateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
            tags: parsed.tags,
          })
        ),
    },
    {
      name: "delete",
      description: `Deletes the specified application gateway from DELETE ${GATEWAY_ROOT}.`,
      method: "DELETE",
      path: GATEWAY_ROOT,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, async (parsed): Promise<null> => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "start",
      description: `Starts the specified application gateway from POST ${START_PATH}.`,
      method: "POST",
      path: START_PATH,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, async (parsed): Promise<null> => {
          await client.start({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "stop",
      description: `Stops the specified application gateway in a resource group from POST ${STOP_PATH}.`,
      method: "POST",
      path: STOP_PATH,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewayScopeSchema,
      handler: (input) =>
        run(gatewayScopeSchema, input, async (parsed): Promise<null> => {
          await client.stop({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "backend_health",
      description: `Gets the backend health of the specified application gateway in a resource group from POST ${BACKEND_HEALTH_PATH}.`,
      method: "POST",
      path: BACKEND_HEALTH_PATH,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(
          backendHealthSchema,
          input,
          async (parsed): Promise<ApplicationGatewayBackendHealth> =>
            client.backendHealth({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
              expand: parsed.expand,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "backend_health_on_demand",
      description: `Gets the backend health for a given combination of backend pool and http setting of the specified application gateway from POST ${BACKEND_HEALTH_ON_DEMAND_PATH}.`,
      method: "POST",
      path: BACKEND_HEALTH_ON_DEMAND_PATH,
      operationId: "ApplicationGateways_BackendHealthOnDemand",
      inputSchema: backendHealthOnDemandSchema,
      handler: (input) =>
        run(
          backendHealthOnDemandSchema,
          input,
          async (parsed): Promise<ApplicationGatewayBackendHealthOnDemand> =>
            client.backendHealthOnDemand({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
              expand: parsed.expand,
              apiVersion: parsed.apiVersion,
              probe: parsed.probe as ApplicationGatewayOnDemandProbe,
            })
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
