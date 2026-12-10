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

/** Semantic MCP server exposing every operation of the Azure Application Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const GATEWAY_PATH = `${RESOURCE_GROUP_BASE}/applicationGateways/{applicationGatewayName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-12-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const applicationGatewayNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the application gateway");

const predefinedPolicyNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the Ssl predefined policy");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a string-to-string map");

const gatewaySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    zones: z.array(z.string()).optional().describe("Availability zones of the resource"),
    properties: z.record(z.unknown()).optional().describe("Application gateway properties"),
  })
  .strict()
  .describe("Application gateway resource to create or update");

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayParamsSchema = z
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
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    applicationGateway: gatewaySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    tags: tagsSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const predefinedPolicySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    predefinedPolicyName: predefinedPolicyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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
export function createMcpTools(client: ApplicationGatewayClient): readonly McpTool[] {
  return [
    {
      name: "application_gateways_list_available_request_headers",
      description: "Lists all available request headers for an application gateway.",
      method: "GET",
      path: `${PROVIDER_BASE}/applicationGatewayAvailableRequestHeaders`,
      operationId: "ApplicationGateways_ListAvailableRequestHeaders",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<readonly string[]> =>
          client.listAvailableRequestHeaders({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_gateways_list_available_response_headers",
      description: "Lists all available response headers for an application gateway.",
      method: "GET",
      path: `${PROVIDER_BASE}/applicationGatewayAvailableResponseHeaders`,
      operationId: "ApplicationGateways_ListAvailableResponseHeaders",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<readonly string[]> =>
          client.listAvailableResponseHeaders({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_gateways_list_available_server_variables",
      description: "Lists all available server variables for an application gateway.",
      method: "GET",
      path: `${PROVIDER_BASE}/applicationGatewayAvailableServerVariables`,
      operationId: "ApplicationGateways_ListAvailableServerVariables",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<readonly string[]> =>
          client.listAvailableServerVariables({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_gateways_list_available_ssl_options",
      description: "Lists available Ssl options for configuring an Ssl policy.",
      method: "GET",
      path: `${PROVIDER_BASE}/applicationGatewayAvailableSslOptions/default`,
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ApplicationGatewayAvailableSslOptions> =>
          client.listAvailableSslOptions({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_gateways_list_available_ssl_predefined_policies",
      description: "Lists all SSL predefined policies for configuring an Ssl policy.",
      method: "GET",
      path: `${PROVIDER_BASE}/applicationGatewayAvailableSslOptions/default/predefinedPolicies`,
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> =>
            client.listAvailableSslPredefinedPolicies({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_gateways_get_ssl_predefined_policy",
      description: "Gets the Ssl predefined policy with the specified policy name.",
      method: "GET",
      path: `${PROVIDER_BASE}/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}`,
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: predefinedPolicySchema,
      handler: (input) =>
        run(predefinedPolicySchema, input, async (parsed): Promise<ApplicationGatewaySslPredefinedPolicy> =>
          client.getSslPredefinedPolicy(parsed.predefinedPolicyName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_gateways_list_available_waf_rule_sets",
      description: "Lists all available web application firewall rule sets.",
      method: "GET",
      path: `${PROVIDER_BASE}/applicationGatewayAvailableWafRuleSets`,
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableWafRuleSetsResult> =>
            client.listAvailableWafRuleSets({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_gateways_list_all",
      description: "Gets all the application gateways in a subscription.",
      method: "GET",
      path: `${PROVIDER_BASE}/applicationGateways`,
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.listAllApplicationGateways({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_gateways_list",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: `${RESOURCE_GROUP_BASE}/applicationGateways`,
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.listApplicationGateways(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_gateways_get",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewayParamsSchema,
      handler: (input) =>
        run(gatewayParamsSchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.getApplicationGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description: "Creates or updates the specified application gateway (long running operation).",
      method: "PUT",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ApplicationGateway> => {
          const body: ApplicationGateway = parsed.applicationGateway;
          return client.createOrUpdateApplicationGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "application_gateways_update_tags",
      description: "Updates the specified application gateway tags (long running operation).",
      method: "PATCH",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<ApplicationGateway> => {
          const body: TagsObject = { tags: parsed.tags };
          return client.updateApplicationGatewayTags(
            {
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "application_gateways_delete",
      description: "Deletes the specified application gateway (long running operation).",
      method: "DELETE",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewayParamsSchema,
      handler: (input) =>
        run(gatewayParamsSchema, input, async (parsed): Promise<null> => {
          await client.deleteApplicationGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "application_gateways_backend_health",
      description: "Gets the backend health of the specified application gateway (long running operation).",
      method: "POST",
      path: `${GATEWAY_PATH}/backendhealth`,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(backendHealthSchema, input, async (parsed): Promise<ApplicationGatewayBackendHealth> =>
          client.backendHealth(
            {
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
            { apiVersion: parsed.apiVersion, expand: parsed.expand }
          )
        ),
    },
    {
      name: "application_gateways_start",
      description: "Starts the specified application gateway (long running operation).",
      method: "POST",
      path: `${GATEWAY_PATH}/start`,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewayParamsSchema,
      handler: (input) =>
        run(gatewayParamsSchema, input, async (parsed): Promise<null> => {
          await client.startApplicationGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "application_gateways_stop",
      description: "Stops the specified application gateway (long running operation).",
      method: "POST",
      path: `${GATEWAY_PATH}/stop`,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewayParamsSchema,
      handler: (input) =>
        run(gatewayParamsSchema, input, async (parsed): Promise<null> => {
          await client.stopApplicationGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          );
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApplicationGatewayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApplicationGatewayClient());

export type { ClientOptions };
