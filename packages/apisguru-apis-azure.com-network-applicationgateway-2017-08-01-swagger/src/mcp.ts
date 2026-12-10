import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationGateway,
  type ClientOptions,
  type JsonObject,
  type JsonValue,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2017-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValueSchema), z.record(jsonValueSchema)])
);

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(jsonValueSchema);

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure api-version query parameter, defaults to 2017-08-01");

const subscriptionSchema = z.object({
  subscriptionId: z.string().min(1).describe("Azure subscription id used in the request path"),
  apiVersion: apiVersionSchema,
});

const resourceGroupSchema = z.object({
  subscriptionId: z.string().min(1).describe("Azure subscription id used in the request path"),
  resourceGroupName: z.string().min(1).describe("Name of the resource group"),
  apiVersion: apiVersionSchema,
});

const gatewaySchema = z.object({
  subscriptionId: z.string().min(1).describe("Azure subscription id used in the request path"),
  resourceGroupName: z.string().min(1).describe("Name of the resource group"),
  applicationGatewayName: z.string().min(1).describe("Name of the application gateway"),
  apiVersion: apiVersionSchema,
});

const predefinedPolicySchema = z.object({
  subscriptionId: z.string().min(1).describe("Azure subscription id used in the request path"),
  predefinedPolicyName: z.string().min(1).describe("Name of the SSL predefined policy"),
  apiVersion: apiVersionSchema,
});

const backendHealthSchema = z.object({
  subscriptionId: z.string().min(1).describe("Azure subscription id used in the request path"),
  resourceGroupName: z.string().min(1).describe("Name of the resource group"),
  applicationGatewayName: z.string().min(1).describe("Name of the application gateway"),
  expand: z
    .string()
    .min(1)
    .optional()
    .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health"),
  apiVersion: apiVersionSchema,
});

const gatewayBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("Unique read-only string of the resource"),
    properties: jsonObjectSchema.optional().describe("Application gateway properties"),
  })
  .describe("ApplicationGateway resource payload");

const createOrUpdateSchema = z.object({
  subscriptionId: z.string().min(1).describe("Azure subscription id used in the request path"),
  resourceGroupName: z.string().min(1).describe("Name of the resource group"),
  applicationGatewayName: z.string().min(1).describe("Name of the application gateway"),
  body: gatewayBodySchema,
  apiVersion: apiVersionSchema,
});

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

function asGateway(body: z.infer<typeof gatewayBodySchema>): ApplicationGateway {
  return {
    id: body.id,
    location: body.location,
    tags: body.tags,
    etag: body.etag,
    properties: body.properties,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "application_gateways_list_available_ssl_options",
      description:
        "Lists available SSL options for configuring SSL policy (GET applicationGatewayAvailableSslOptions/default).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed) =>
          client.listAvailableSslOptions({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_list_available_ssl_predefined_policies",
      description:
        "Lists all SSL predefined policies for configuring SSL policy (GET applicationGatewayAvailableSslOptions/default/predefinedPolicies).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed) =>
          client.listAvailableSslPredefinedPolicies({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_get_ssl_predefined_policy",
      description:
        "Gets the SSL predefined policy with the specified policy name (GET predefinedPolicies/{predefinedPolicyName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: predefinedPolicySchema,
      handler: (input) =>
        run(predefinedPolicySchema, input, (parsed) =>
          client.getSslPredefinedPolicy({
            subscriptionId: parsed.subscriptionId,
            predefinedPolicyName: parsed.predefinedPolicyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_list_available_waf_rule_sets",
      description:
        "Lists all available web application firewall rule sets (GET applicationGatewayAvailableWafRuleSets).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed) =>
          client.listAvailableWafRuleSets({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_list_all",
      description: "Gets all application gateways in a subscription (GET applicationGateways).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed) =>
          client.listAllApplicationGateways({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_list",
      description:
        "Lists all application gateways in a resource group (GET resourceGroups/{resourceGroupName}/applicationGateways).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed) =>
          client.listApplicationGateways({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_delete",
      description: "Deletes the specified application gateway (DELETE applicationGateways/{applicationGatewayName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed) => {
          await client.deleteApplicationGateway({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true, applicationGatewayName: parsed.applicationGatewayName };
        }),
    },
    {
      name: "application_gateways_get",
      description: "Gets the specified application gateway (GET applicationGateways/{applicationGatewayName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (parsed) =>
          client.getApplicationGateway({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description:
        "Creates or updates the specified application gateway (PUT applicationGateways/{applicationGatewayName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, (parsed) =>
          client.createOrUpdateApplicationGateway({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            body: asGateway(parsed.body),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_backend_health",
      description:
        "Gets the backend health of the specified application gateway (POST applicationGateways/{applicationGatewayName}/backendhealth).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(backendHealthSchema, input, (parsed) =>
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
      name: "application_gateways_start",
      description: "Starts the specified application gateway (POST applicationGateways/{applicationGatewayName}/start).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed) => {
          await client.startApplicationGateway({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return { started: true, applicationGatewayName: parsed.applicationGatewayName };
        }),
    },
    {
      name: "application_gateways_stop",
      description: "Stops the specified application gateway (POST applicationGateways/{applicationGatewayName}/stop).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed) => {
          await client.stopApplicationGateway({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return { stopped: true, applicationGatewayName: parsed.applicationGatewayName };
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

export type { ClientOptions };
