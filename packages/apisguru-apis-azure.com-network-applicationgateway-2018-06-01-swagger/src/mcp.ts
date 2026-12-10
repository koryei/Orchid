import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationGateway,
  type ApplicationGatewayAvailableSslPredefinedPolicies,
  type ApplicationGatewayAvailableSslOptions,
  type ApplicationGatewayAvailableWafRuleSetsResult,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayListResult,
  type ApplicationGatewaySslPredefinedPolicy,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SSL_OPTIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default";
const WAF_RULE_SETS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets";
const SUBSCRIPTION_GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways";
const GROUP_GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";
const GATEWAY_PATH = `${GROUP_GATEWAYS_PATH}/{applicationGatewayName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const applicationGatewayNameSchema = z
  .string()
  .min(1)
  .describe("The name of the application gateway");

const predefinedPolicyNameSchema = z
  .string()
  .min(1)
  .describe("Name of the SSL predefined policy, e.g. AppGwSslPolicy20150501");

const jsonObjectSchema = z.record(z.string(), z.unknown());

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
  })
  .strict()
  .describe("Tags object for patch operations");

const applicationGatewayBodySchema = jsonObjectSchema.describe(
  "Application gateway resource payload (properties, sku, sslCertificates, ...)"
);

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayBodySchema = gatewaySchema
  .extend({ body: applicationGatewayBodySchema })
  .strict();

const gatewayTagsSchema = gatewaySchema
  .extend({ body: tagsObjectSchema })
  .strict();

const predefinedPolicySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    predefinedPolicyName: predefinedPolicyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const backendHealthSchema = gatewaySchema
  .extend({
    expand: z
      .string()
      .optional()
      .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health"),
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
      name: "application_gateways_list_available_ssl_options",
      description:
        `Lists available SSL options for configuring SSL policy from GET ${SSL_OPTIONS_PATH}.`,
      method: "GET",
      path: SSL_OPTIONS_PATH,
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ApplicationGatewayAvailableSslOptions> =>
          client.applicationGatewaysListAvailableSslOptions({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_list_available_ssl_predefined_policies",
      description:
        `Lists all SSL predefined policies for configuring SSL policy from GET ${SSL_OPTIONS_PATH}/predefinedPolicies.`,
      method: "GET",
      path: `${SSL_OPTIONS_PATH}/predefinedPolicies`,
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> =>
            client.applicationGatewaysListAvailableSslPredefinedPolicies({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "application_gateways_get_ssl_predefined_policy",
      description:
        `Gets the SSL predefined policy with the specified policy name from GET ${SSL_OPTIONS_PATH}/predefinedPolicies/{predefinedPolicyName}.`,
      method: "GET",
      path: `${SSL_OPTIONS_PATH}/predefinedPolicies/{predefinedPolicyName}`,
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: predefinedPolicySchema,
      handler: (input) =>
        run(
          predefinedPolicySchema,
          input,
          async (parsed): Promise<ApplicationGatewaySslPredefinedPolicy> =>
            client.applicationGatewaysGetSslPredefinedPolicy({
              subscriptionId: parsed.subscriptionId,
              predefinedPolicyName: parsed.predefinedPolicyName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "application_gateways_list_available_waf_rule_sets",
      description: `Lists all available web application firewall rule sets from GET ${WAF_RULE_SETS_PATH}.`,
      method: "GET",
      path: WAF_RULE_SETS_PATH,
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableWafRuleSetsResult> =>
            client.applicationGatewaysListAvailableWafRuleSets({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "application_gateways_list_all",
      description: `Gets all the application gateways in a subscription from GET ${SUBSCRIPTION_GATEWAYS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_GATEWAYS_PATH,
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.applicationGatewaysListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_list",
      description: `Lists all application gateways in a resource group from GET ${GROUP_GATEWAYS_PATH}.`,
      method: "GET",
      path: GROUP_GATEWAYS_PATH,
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.applicationGatewaysList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_get",
      description: `Gets the specified application gateway from GET ${GATEWAY_PATH}.`,
      method: "GET",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.applicationGatewaysGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description: `Creates or updates the specified application gateway from PUT ${GATEWAY_PATH}.`,
      method: "PUT",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: gatewayBodySchema,
      handler: (input) =>
        run(gatewayBodySchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.applicationGatewaysCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ApplicationGateway
          )
        ),
    },
    {
      name: "application_gateways_update_tags",
      description: `Updates the specified application gateway tags from PATCH ${GATEWAY_PATH}.`,
      method: "PATCH",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: gatewayTagsSchema,
      handler: (input) =>
        run(gatewayTagsSchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.applicationGatewaysUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "application_gateways_delete",
      description: `Deletes the specified application gateway from DELETE ${GATEWAY_PATH}.`,
      method: "DELETE",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<undefined> =>
          client.applicationGatewaysDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_backend_health",
      description: `Gets the backend health of the specified application gateway from POST ${GATEWAY_PATH}/backendhealth.`,
      method: "POST",
      path: `${GATEWAY_PATH}/backendhealth`,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(backendHealthSchema, input, async (parsed): Promise<ApplicationGatewayBackendHealth> =>
          client.applicationGatewaysBackendHealth({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "application_gateways_start",
      description: `Starts the specified application gateway from POST ${GATEWAY_PATH}/start.`,
      method: "POST",
      path: `${GATEWAY_PATH}/start`,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<undefined> =>
          client.applicationGatewaysStart({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_stop",
      description: `Stops the specified application gateway in a resource group from POST ${GATEWAY_PATH}/stop.`,
      method: "POST",
      path: `${GATEWAY_PATH}/stop`,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<undefined> =>
          client.applicationGatewaysStop({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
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
