import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationGateway,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network Application Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways";
const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";
const GATEWAY_BASE = `${RESOURCE_GROUP_BASE}/{applicationGatewayName}`;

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
  .describe("Client API version override (defaults to 2016-12-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const gatewayNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the application gateway");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict();

const gatewayPropertiesSchema = z
  .object({
    sku: z
      .object({
        capacity: z.number().int().min(1).max(32).optional(),
        name: z
          .enum(["Standard_Small", "Standard_Medium", "Standard_Large", "WAF_Medium", "WAF_Large"])
          .optional(),
        tier: z.enum(["Standard", "WAF"]).optional(),
      })
      .strict()
      .optional(),
    sslPolicy: z
      .object({
        disabledSslProtocols: z.array(z.enum(["TLSv1_0", "TLSv1_1", "TLSv1_2"])).optional(),
      })
      .strict()
      .optional(),
    webApplicationFirewallConfiguration: z
      .object({
        enabled: z.boolean(),
        firewallMode: z.enum(["Detection", "Prevention"]).optional(),
      })
      .strict()
      .optional(),
    frontendPorts: z
      .array(
        z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            properties: z.object({ port: z.number().int().min(1).max(65535).optional() }).strict().optional(),
          })
          .strict()
      )
      .optional(),
    frontendIPConfigurations: z
      .array(
        z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            properties: z
              .object({
                privateIPAddress: z.string().optional(),
                privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                publicIPAddress: subResourceSchema.optional(),
                subnet: subResourceSchema.optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    gatewayIPConfigurations: z
      .array(
        z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            properties: z.object({ subnet: subResourceSchema.optional() }).strict().optional(),
          })
          .strict()
      )
      .optional(),
    backendAddressPools: z
      .array(
        z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            properties: z
              .object({
                backendAddresses: z
                  .array(z.object({ fqdn: z.string().optional(), ipAddress: z.string().optional() }).strict())
                  .optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    backendHttpSettingsCollection: z
      .array(
        z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            properties: z
              .object({
                cookieBasedAffinity: z.enum(["Enabled", "Disabled"]).optional(),
                port: z.number().int().min(1).max(65535).optional(),
                protocol: z.enum(["Http", "Https"]).optional(),
                requestTimeout: z.number().int().min(1).max(86400).optional(),
                connectionDraining: z
                  .object({ drainTimeoutInSec: z.number().int().min(1).max(3600), enabled: z.boolean() })
                  .strict()
                  .optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    httpListeners: z
      .array(
        z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            properties: z
              .object({
                frontendIPConfiguration: subResourceSchema.optional(),
                frontendPort: subResourceSchema.optional(),
                hostName: z.string().optional(),
                protocol: z.enum(["Http", "Https"]).optional(),
                requireServerNameIndication: z.boolean().optional(),
                sslCertificate: subResourceSchema.optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    requestRoutingRules: z
      .array(
        z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            properties: z
              .object({
                backendAddressPool: subResourceSchema.optional(),
                backendHttpSettings: subResourceSchema.optional(),
                httpListener: subResourceSchema.optional(),
                ruleType: z.enum(["Basic", "PathBasedRouting"]).optional(),
                urlPathMap: subResourceSchema.optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const gatewaySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: gatewayPropertiesSchema.optional(),
  })
  .strict();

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

const gatewayOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const backendHealthSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: gatewayNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: gatewayNameSchema,
    parameters: gatewaySchema,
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "application_gateways_list_all",
      description: "Gets all the application gateways in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.listAll({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_gateways_list",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_BASE,
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.list(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "application_gateways_get",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: GATEWAY_BASE,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewayOnlySchema,
      handler: (input) =>
        run(gatewayOnlySchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.get(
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
      path: GATEWAY_BASE,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ApplicationGateway> => {
          const body: ApplicationGateway = parsed.parameters;
          return client.createOrUpdate(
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
      path: GATEWAY_BASE,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewayOnlySchema,
      handler: (input) =>
        run(gatewayOnlySchema, input, async (parsed): Promise<null> => {
          await client.deleteGateway(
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
      description:
        "Gets the backend health of the specified application gateway in a resource group (long running operation).",
      method: "POST",
      path: `${GATEWAY_BASE}/backendhealth`,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(backendHealthSchema, input, async (parsed): Promise<ApplicationGatewayBackendHealth> =>
          client.backendHealth(
            {
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
            parsed.expand,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_gateways_start",
      description: "Starts the specified application gateway (long running operation).",
      method: "POST",
      path: `${GATEWAY_BASE}/start`,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewayOnlySchema,
      handler: (input) =>
        run(gatewayOnlySchema, input, async (parsed): Promise<null> => {
          await client.start(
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
      description: "Stops the specified application gateway in a resource group (long running operation).",
      method: "POST",
      path: `${GATEWAY_BASE}/stop`,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewayOnlySchema,
      handler: (input) =>
        run(gatewayOnlySchema, input, async (parsed): Promise<null> => {
          await client.stop(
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
