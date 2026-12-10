import { z } from "zod";
import { ApiError, OrchidClient, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the application gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2017-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const GROUP = `${SUB}/resourceGroups/{resourceGroupName}`;
const GATEWAY = `${GROUP}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`;
const GATEWAY_COLLECTION = `${GROUP}/providers/Microsoft.Network/applicationGateways`;
const SSL_OPTIONS = `${SUB}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2017-11-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const applicationGatewayNameSchema = z.string().min(1).describe("The name of the application gateway");

const jsonValueSchema: z.ZodTypeAny = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const jsonObjectSchema = z.record(jsonValueSchema).describe("Arbitrary JSON object");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const groupSchema = z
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

const sslPolicySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    predefinedPolicyName: z.string().min(1).describe("Name of Ssl predefined policy"),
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
    body: jsonObjectSchema.describe(
      "Parameters supplied to the create or update application gateway operation"
    ),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    body: z
      .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
      .strict()
      .describe("Parameters supplied to update application gateway tags"),
    apiVersion: apiVersionSchema,
  })
  .strict();

type SubscriptionInput = z.infer<typeof subscriptionSchema>;
type SslPolicyInput = z.infer<typeof sslPolicySchema>;
type GroupInput = z.infer<typeof groupSchema>;
type GatewayInput = z.infer<typeof gatewaySchema>;
type BackendHealthInput = z.infer<typeof backendHealthSchema>;
type CreateOrUpdateInput = z.infer<typeof createOrUpdateSchema>;
type UpdateTagsInput = z.infer<typeof updateTagsSchema>;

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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
      description: `Lists available Ssl options for configuring Ssl policy (GET ${SSL_OPTIONS}).`,
      method: "GET",
      path: SSL_OPTIONS,
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed: SubscriptionInput): Promise<JsonObject> =>
          client.listAvailableSslOptions(parsed)
        ),
    },
    {
      name: "application_gateways_list_available_ssl_predefined_policies",
      description: `Lists all SSL predefined policies for configuring Ssl policy (GET ${SSL_OPTIONS}/predefinedPolicies).`,
      method: "GET",
      path: `${SSL_OPTIONS}/predefinedPolicies`,
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed: SubscriptionInput): Promise<JsonObject> =>
          client.listAvailableSslPredefinedPolicies(parsed)
        ),
    },
    {
      name: "application_gateways_get_ssl_predefined_policy",
      description: `Gets Ssl predefined policy with the specified policy name (GET ${SSL_OPTIONS}/predefinedPolicies/{predefinedPolicyName}).`,
      method: "GET",
      path: `${SSL_OPTIONS}/predefinedPolicies/{predefinedPolicyName}`,
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: sslPolicySchema,
      handler: (input) =>
        run(sslPolicySchema, input, (parsed: SslPolicyInput): Promise<JsonObject> =>
          client.getSslPredefinedPolicy(parsed)
        ),
    },
    {
      name: "application_gateways_list_available_waf_rule_sets",
      description: `Lists all available web application firewall rule sets (GET ${SUB}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets).`,
      method: "GET",
      path: `${SUB}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`,
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed: SubscriptionInput): Promise<JsonObject> =>
          client.listAvailableWafRuleSets(parsed)
        ),
    },
    {
      name: "application_gateways_list_all",
      description: `Gets all the application gateways in a subscription (GET ${SUB}/providers/Microsoft.Network/applicationGateways).`,
      method: "GET",
      path: `${SUB}/providers/Microsoft.Network/applicationGateways`,
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed: SubscriptionInput): Promise<JsonObject> =>
          client.listAllApplicationGateways(parsed)
        ),
    },
    {
      name: "application_gateways_list",
      description: `Lists all application gateways in a resource group (GET ${GATEWAY_COLLECTION}).`,
      method: "GET",
      path: GATEWAY_COLLECTION,
      operationId: "ApplicationGateways_List",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, (parsed: GroupInput): Promise<JsonObject> =>
          client.listApplicationGateways(parsed)
        ),
    },
    {
      name: "application_gateways_get",
      description: `Gets the specified application gateway (GET ${GATEWAY}).`,
      method: "GET",
      path: GATEWAY,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (parsed: GatewayInput): Promise<JsonObject> =>
          client.getApplicationGateway(parsed)
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description: `Creates or updates the specified application gateway (PUT ${GATEWAY}).`,
      method: "PUT",
      path: GATEWAY,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, (parsed: CreateOrUpdateInput): Promise<JsonObject> =>
          client.createOrUpdateApplicationGateway(parsed)
        ),
    },
    {
      name: "application_gateways_update_tags",
      description: `Updates the specified application gateway tags (PATCH ${GATEWAY}).`,
      method: "PATCH",
      path: GATEWAY,
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, (parsed: UpdateTagsInput): Promise<JsonObject> =>
          client.updateApplicationGatewayTags(parsed)
        ),
    },
    {
      name: "application_gateways_delete",
      description: `Deletes the specified application gateway (DELETE ${GATEWAY}).`,
      method: "DELETE",
      path: GATEWAY,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (parsed: GatewayInput) => client.deleteApplicationGateway(parsed)),
    },
    {
      name: "application_gateways_backend_health",
      description: `Gets the backend health of the specified application gateway in a resource group (POST ${GATEWAY}/backendhealth).`,
      method: "POST",
      path: `${GATEWAY}/backendhealth`,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(backendHealthSchema, input, (parsed: BackendHealthInput) => client.backendHealth(parsed)),
    },
    {
      name: "application_gateways_start",
      description: `Starts the specified application gateway (POST ${GATEWAY}/start).`,
      method: "POST",
      path: `${GATEWAY}/start`,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (parsed: GatewayInput) => client.startApplicationGateway(parsed)),
    },
    {
      name: "application_gateways_stop",
      description: `Stops the specified application gateway in a resource group (POST ${GATEWAY}/stop).`,
      method: "POST",
      path: `${GATEWAY}/stop`,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (parsed: GatewayInput) => client.stopApplicationGateway(parsed)),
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
