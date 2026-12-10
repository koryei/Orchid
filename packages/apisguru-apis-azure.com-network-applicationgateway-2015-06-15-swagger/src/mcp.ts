import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationGateway,
  type ApplicationGatewayListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2015-06-15-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";
const GATEWAY_BASE = `${GROUP_BASE}/{applicationGatewayName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const applicationGatewayNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the application gateway.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2015-06-15).");

const subResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource Identifier."),
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const backendAddressSchema = z
  .object({
    fqdn: z.string().optional().describe("Fully qualified domain name (FQDN)."),
    ipAddress: z.string().optional().describe("IP address."),
  })
  .strict();

const backendAddressPoolSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        backendAddresses: z.array(backendAddressSchema).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const backendHttpSettingsSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        cookieBasedAffinity: z.enum(["Enabled", "Disabled"]).optional(),
        port: z.number().int().optional(),
        protocol: z.enum(["Http", "Https"]).optional(),
        requestTimeout: z.number().int().optional(),
        probe: subResourceSchema.optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const frontendIPConfigurationSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        privateIPAddress: z.string().optional(),
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        publicIPAddress: subResourceSchema.optional(),
        subnet: subResourceSchema.optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const frontendPortSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        port: z.number().int().optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const httpListenerSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        frontendIPConfiguration: subResourceSchema.optional(),
        frontendPort: subResourceSchema.optional(),
        hostName: z.string().optional(),
        protocol: z.enum(["Http", "Https"]).optional(),
        requireServerNameIndication: z.boolean().optional(),
        sslCertificate: subResourceSchema.optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const ipConfigurationSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        subnet: subResourceSchema.optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const probeSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        host: z.string().optional(),
        interval: z.number().int().optional(),
        path: z.string().optional(),
        protocol: z.enum(["Http", "Https"]).optional(),
        timeout: z.number().int().optional(),
        unhealthyThreshold: z.number().int().optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const pathRuleSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        backendAddressPool: subResourceSchema.optional(),
        backendHttpSettings: subResourceSchema.optional(),
        paths: z.array(z.string()).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const requestRoutingRuleSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        backendAddressPool: subResourceSchema.optional(),
        backendHttpSettings: subResourceSchema.optional(),
        httpListener: subResourceSchema.optional(),
        ruleType: z.enum(["Basic", "PathBasedRouting"]).optional(),
        urlPathMap: subResourceSchema.optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const sslCertificateSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        data: z.string().optional(),
        password: z.string().optional(),
        publicCertData: z.string().optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const urlPathMapSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        defaultBackendAddressPool: subResourceSchema.optional(),
        defaultBackendHttpSettings: subResourceSchema.optional(),
        pathRules: z.array(pathRuleSchema).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.enum(["Standard_Small", "Standard_Medium", "Standard_Large"]).optional(),
    tier: z.enum(["Standard"]).optional(),
    capacity: z.number().int().optional(),
  })
  .strict();

const gatewayPropertiesSchema = z
  .object({
    sku: skuSchema.optional(),
    sslCertificates: z.array(sslCertificateSchema).optional(),
    gatewayIPConfigurations: z.array(ipConfigurationSchema).optional(),
    frontendIPConfigurations: z.array(frontendIPConfigurationSchema).optional(),
    frontendPorts: z.array(frontendPortSchema).optional(),
    probes: z.array(probeSchema).optional(),
    backendAddressPools: z.array(backendAddressPoolSchema).optional(),
    backendHttpSettingsCollection: z.array(backendHttpSettingsSchema).optional(),
    httpListeners: z.array(httpListenerSchema).optional(),
    urlPathMaps: z.array(urlPathMapSchema).optional(),
    requestRoutingRules: z.array(requestRoutingRuleSchema).optional(),
    resourceGuid: z.string().optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const applicationGatewayBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional().describe("Resource location."),
    tags: tagsSchema.optional(),
    etag: z.string().optional(),
    properties: gatewayPropertiesSchema.optional(),
  })
  .strict();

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

const gatewayWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    body: applicationGatewayBodySchema,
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

async function execute<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  call: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await call(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "application_gateways_list_all",
      description:
        "Gets all the application gateways in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways).",
      method: "GET",
      path: SUB_BASE,
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        execute(subscriptionSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.applicationGatewaysListAll(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_gateways_list",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: GROUP_BASE,
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        execute(resourceGroupSchema, input, async (parsed): Promise<ApplicationGatewayListResult> =>
          client.applicationGatewaysList(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_gateways_delete",
      description: "Deletes the specified application gateway (long running operation).",
      method: "DELETE",
      path: GATEWAY_BASE,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        execute(gatewaySchema, input, async (parsed): Promise<void> =>
          client.applicationGatewaysDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_gateways_get",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: GATEWAY_BASE,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        execute(gatewaySchema, input, async (parsed): Promise<ApplicationGateway> =>
          client.applicationGatewaysGet(
            {
              subscriptionId: parsed.subscriptionId,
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
      inputSchema: gatewayWithBodySchema,
      handler: (input) =>
        execute(gatewayWithBodySchema, input, async (parsed): Promise<ApplicationGateway> => {
          const body: ApplicationGateway = parsed.body;
          return client.applicationGatewaysCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "application_gateways_start",
      description: "Starts the specified application gateway (long running operation).",
      method: "POST",
      path: `${GATEWAY_BASE}/start`,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        execute(gatewaySchema, input, async (parsed): Promise<void> =>
          client.applicationGatewaysStart(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "application_gateways_stop",
      description: "Stops the specified application gateway in a resource group (long running operation).",
      method: "POST",
      path: `${GATEWAY_BASE}/stop`,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        execute(gatewaySchema, input, async (parsed): Promise<void> =>
          client.applicationGatewaysStop(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
            },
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
