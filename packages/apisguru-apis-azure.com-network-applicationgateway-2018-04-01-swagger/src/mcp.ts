import { z } from "zod";
import {
  API_PATHS,
  ApiError,
  OrchidClient,
  type ApplicationGateway,
  type ApplicationGatewayAvailableSslOptions,
  type ApplicationGatewayAvailableSslPredefinedPolicies,
  type ApplicationGatewayAvailableWafRuleSetsResult,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayDefinition,
  type ApplicationGatewayListResult,
  type ApplicationGatewaySslPredefinedPolicy,
  type ClientOptions,
  type TagsPatch,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2018-04-01-swagger";
const SERVER_VERSION = "2018.4.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const applicationGatewayName = z.string().min(1).describe("The name of the application gateway.");
const predefinedPolicyName = z
  .string()
  .min(1)
  .describe("Name of the Ssl predefined policy, e.g. AppGwSslPolicy20150501.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the client api-version query parameter for this call.");

const subscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();
const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const gatewaySchema = z
  .object({ subscriptionId, resourceGroupName, applicationGatewayName, apiVersion })
  .strict();
const predefinedPolicySchema = z
  .object({ subscriptionId, predefinedPolicyName, apiVersion })
  .strict();
const tagsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    tags: z.record(z.string()).describe("Resource tags to merge onto the application gateway."),
    apiVersion,
  })
  .strict();
const gatewayDefinitionSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    body: z
      .record(z.unknown())
      .describe("Application gateway definition (location, tags, properties, zones, ...)."),
    apiVersion,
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
    apiVersion,
  })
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
      name: "list_available_ssl_options",
      description:
        "Lists available Ssl options for configuring Ssl policy on an application gateway.",
      method: "GET",
      path: API_PATHS.availableSslOptions,
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslOptions> =>
            client.listAvailableSslOptions(parsed.subscriptionId, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_available_ssl_predefined_policies",
      description: "Lists all Ssl predefined policies for configuring Ssl policy.",
      method: "GET",
      path: API_PATHS.availableSslPredefinedPolicies,
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> =>
            client.listAvailableSslPredefinedPolicies(parsed.subscriptionId, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "get_ssl_predefined_policy",
      description: "Gets the Ssl predefined policy with the specified policy name.",
      method: "GET",
      path: API_PATHS.availableSslPredefinedPolicy,
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: predefinedPolicySchema,
      handler: (input) =>
        run(
          predefinedPolicySchema,
          input,
          async (parsed): Promise<ApplicationGatewaySslPredefinedPolicy> =>
            client.getSslPredefinedPolicy(parsed.subscriptionId, parsed.predefinedPolicyName, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_available_waf_rule_sets",
      description: "Lists all available web application firewall rule sets.",
      method: "GET",
      path: API_PATHS.availableWafRuleSets,
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableWafRuleSetsResult> =>
            client.listAvailableWafRuleSets(parsed.subscriptionId, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_all_application_gateways",
      description: "Gets all the application gateways in a subscription.",
      method: "GET",
      path: API_PATHS.applicationGatewaysBySubscription,
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> =>
            client.listAllApplicationGateways(parsed.subscriptionId, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_application_gateways",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: API_PATHS.applicationGatewaysByResourceGroup,
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> =>
            client.listApplicationGateways(parsed.subscriptionId, parsed.resourceGroupName, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "delete_application_gateway",
      description: "Deletes the specified application gateway.",
      method: "DELETE",
      path: API_PATHS.applicationGateway,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> =>
          client.deleteApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "get_application_gateway",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: API_PATHS.applicationGateway,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.getApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "update_application_gateway_tags",
      description: "Updates the specified application gateway tags.",
      method: "PATCH",
      path: API_PATHS.applicationGateway,
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: tagsSchema,
      handler: (input) =>
        run(tagsSchema, input, async (parsed): Promise<ApplicationGateway> => {
          const body: TagsPatch = { tags: parsed.tags };
          return client.updateApplicationGatewayTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "create_or_update_application_gateway",
      description: "Creates or updates the specified application gateway.",
      method: "PUT",
      path: API_PATHS.applicationGateway,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: gatewayDefinitionSchema,
      handler: (input) =>
        run(gatewayDefinitionSchema, input, async (parsed): Promise<ApplicationGateway> => {
          const body = parsed.body as ApplicationGatewayDefinition;
          return client.createOrUpdateApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "backend_health",
      description: "Gets the backend health of the specified application gateway.",
      method: "POST",
      path: API_PATHS.backendHealth,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(
          backendHealthSchema,
          input,
          async (parsed): Promise<ApplicationGatewayBackendHealth | undefined> =>
            client.backendHealth(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationGatewayName,
              { expand: parsed.expand },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "start_application_gateway",
      description: "Starts the specified application gateway.",
      method: "POST",
      path: API_PATHS.start,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> =>
          client.startApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "stop_application_gateway",
      description: "Stops the specified application gateway in a resource group.",
      method: "POST",
      path: API_PATHS.stop,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> =>
          client.stopApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName,
            { apiVersion: parsed.apiVersion }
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
