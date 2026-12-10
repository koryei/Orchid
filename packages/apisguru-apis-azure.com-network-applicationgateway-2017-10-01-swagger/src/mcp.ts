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

/** Semantic MCP server exposing every operation of the Azure Network Application Gateway RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const GATEWAY = `${RG}/providers/Microsoft.Network/applicationGateways`;
const GATEWAY_NAME = `${GATEWAY}/{applicationGatewayName}`;
const SSL_OPTIONS = `${SUB}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-10-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const applicationGatewayNameSchema = z
  .string()
  .min(1)
  .describe("The name of the application gateway");

const tagsSchema = z
  .record(z.string(), z.string())
  .describe("Resource tags keyed by tag name");

const gatewayBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    etag: z.string().optional().describe("A unique read-only string of the resource"),
    sku: z
      .object({
        capacity: z.number().int().optional(),
        name: z.string().optional(),
        tier: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("SKU of the application gateway"),
    properties: z
      .record(z.string(), z.unknown())
      .optional()
      .describe("Properties of the application gateway"),
  })
  .strict();

const subscriptionScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const predefinedPolicySchema = z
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

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    tags: tagsSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    body: gatewayBodySchema,
    apiVersion: apiVersionSchema,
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
      name: "list_available_ssl_options",
      description: "Lists available Ssl options for configuring Ssl policy.",
      method: "GET",
      path: SSL_OPTIONS,
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionScopedSchema,
      handler: (input) =>
        run(
          subscriptionScopedSchema,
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
      description: "Lists all SSL predefined policies for configuring Ssl policy.",
      method: "GET",
      path: `${SSL_OPTIONS}/predefinedPolicies`,
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionScopedSchema,
      handler: (input) =>
        run(
          subscriptionScopedSchema,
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
      description: "Gets Ssl predefined policy with the specified policy name.",
      method: "GET",
      path: `${SSL_OPTIONS}/predefinedPolicies/{predefinedPolicyName}`,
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
      description: "Lists all available web application firewall rule sets.",
      method: "GET",
      path: `${SUB}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`,
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionScopedSchema,
      handler: (input) =>
        run(
          subscriptionScopedSchema,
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
      description: "Gets all the application gateways in a subscription.",
      method: "GET",
      path: `${SUB}/providers/Microsoft.Network/applicationGateways`,
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionScopedSchema,
      handler: (input) =>
        run(
          subscriptionScopedSchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> =>
            client.listAll({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: GATEWAY,
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupScopedSchema,
      handler: (input) =>
        run(
          resourceGroupScopedSchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> =>
            client.list({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "delete",
      description: "Deletes the specified application gateway.",
      method: "DELETE",
      path: GATEWAY_NAME,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewayScopedSchema,
      handler: (input) =>
        run(gatewayScopedSchema, input, async (parsed): Promise<undefined> =>
          client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: GATEWAY_NAME,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewayScopedSchema,
      handler: (input) =>
        run(
          gatewayScopedSchema,
          input,
          async (parsed): Promise<ApplicationGateway> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "update_tags",
      description: "Updates the specified application gateway tags.",
      method: "PATCH",
      path: GATEWAY_NAME,
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<ApplicationGateway> => {
            const body: TagsObject = { tags: parsed.tags };
            return client.updateTags(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                applicationGatewayName: parsed.applicationGatewayName,
                apiVersion: parsed.apiVersion,
              },
              body
            );
          }
        ),
    },
    {
      name: "create_or_update",
      description: "Creates or updates the specified application gateway.",
      method: "PUT",
      path: GATEWAY_NAME,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ApplicationGateway> => {
            const body: ApplicationGateway = parsed.body;
            return client.createOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                applicationGatewayName: parsed.applicationGatewayName,
                apiVersion: parsed.apiVersion,
              },
              body
            );
          }
        ),
    },
    {
      name: "backend_health",
      description: "Gets the backend health of the specified application gateway in a resource group.",
      method: "POST",
      path: `${GATEWAY_NAME}/backendhealth`,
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
      name: "start",
      description: "Starts the specified application gateway.",
      method: "POST",
      path: `${GATEWAY_NAME}/start`,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewayScopedSchema,
      handler: (input) =>
        run(gatewayScopedSchema, input, async (parsed): Promise<undefined> =>
          client.start({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "stop",
      description: "Stops the specified application gateway in a resource group.",
      method: "POST",
      path: `${GATEWAY_NAME}/stop`,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewayScopedSchema,
      handler: (input) =>
        run(gatewayScopedSchema, input, async (parsed): Promise<undefined> =>
          client.stop({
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
