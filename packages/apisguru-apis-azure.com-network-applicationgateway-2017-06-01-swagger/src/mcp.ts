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

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const applicationGatewayNameSchema = z.string().min(1).describe("The name of the application gateway.");
const predefinedPolicyNameSchema = z.string().min(1).describe("Name of the Ssl predefined policy.");
const expandSchema = z
  .string()
  .optional()
  .describe("Expands BackendAddressPool and BackendHttpSettings referenced in the backend health response.");

const idSchema = z.string().optional().describe("Resource ID.");
const etagSchema = z
  .string()
  .optional()
  .describe("A unique read-only string that changes whenever the resource is updated.");
const nameSchema = z.string().optional().describe("Name of the resource that is unique within a resource group.");
const typeSchema = z.string().optional().describe("Type of the resource.");
const provisioningStateSchema = z.string().optional().describe("Provisioning state of the resource.");

const subResourceSchema = z.object({ id: idSchema }).strict().describe("Reference to another subresource.");

const sslProtocolSchema = z.enum(["TLSv1_0", "TLSv1_1", "TLSv1_2"]).describe("Ssl protocol version.");

const sslPolicySchema = z
  .object({
    cipherSuites: z.array(z.string()).optional().describe("Enabled Ssl cipher suites, in order."),
    disabledSslProtocols: z.array(sslProtocolSchema).optional().describe("Ssl protocols to be disabled."),
    minProtocolVersion: sslProtocolSchema.optional().describe("Minimum Ssl protocol version."),
    policyName: z
      .enum(["AppGwSslPolicy20150501", "AppGwSslPolicy20170401", "AppGwSslPolicy20170401S"])
      .optional()
      .describe("Predefined Ssl policy name."),
    policyType: z.enum(["Predefined", "Custom"]).optional().describe("Type of Ssl policy."),
  })
  .strict();

const skuSchema = z
  .object({
    capacity: z.number().int().optional().describe("Capacity (instance count) of the application gateway."),
    name: z
      .enum(["Standard_Small", "Standard_Medium", "Standard_Large", "WAF_Medium", "WAF_Large"])
      .optional()
      .describe("Name of the application gateway SKU."),
    tier: z.enum(["Standard", "WAF"]).optional().describe("Tier of the application gateway."),
  })
  .strict();

const disabledRuleGroupSchema = z
  .object({
    ruleGroupName: z.string().describe("The name of the rule group that will be disabled."),
    rules: z.array(z.number().int()).optional().describe("The rules that will be disabled; all when omitted."),
  })
  .strict();

const wafConfigurationSchema = z
  .object({
    disabledRuleGroups: z.array(disabledRuleGroupSchema).optional().describe("The disabled rule groups."),
    enabled: z.boolean().describe("Whether the web application firewall is enabled."),
    firewallMode: z.enum(["Detection", "Prevention"]).describe("Web application firewall mode."),
    ruleSetType: z.string().describe("The type of the web application firewall rule set, such as OWASP."),
    ruleSetVersion: z.string().describe("The version of the rule set type."),
  })
  .strict();

function resourceEnvelope<T extends z.ZodRawShape>(shape: T) {
  return z
    .object({
      id: idSchema,
      etag: etagSchema,
      name: nameSchema,
      type: typeSchema,
      properties: z.object(shape).strict().optional(),
    })
    .strict();
}

const backendAddressPoolSchema = resourceEnvelope({
  backendAddresses: z
    .array(z.object({ fqdn: z.string().optional(), ipAddress: z.string().optional() }).strict())
    .optional()
    .describe("Backend addresses."),
  backendIPConfigurations: z
    .array(subResourceSchema)
    .optional()
    .describe("Collection of references to IPs defined in network interfaces."),
  provisioningState: provisioningStateSchema,
});

const backendHttpSettingsSchema = resourceEnvelope({
  affinityCookieName: z.string().optional().describe("Cookie name to use for the affinity cookie."),
  authenticationCertificates: z
    .array(subResourceSchema)
    .optional()
    .describe("References to application gateway authentication certificates."),
  connectionDraining: z
    .object({
      drainTimeoutInSec: z.number().int().min(1).max(3600).describe("Seconds connection draining stays active."),
      enabled: z.boolean().describe("Whether connection draining is enabled."),
    })
    .strict()
    .optional(),
  cookieBasedAffinity: z.enum(["Enabled", "Disabled"]).optional().describe("Cookie based affinity."),
  hostName: z.string().optional().describe("Host header sent to the backend servers."),
  path: z.string().optional().describe("Path used as a prefix for all HTTP requests."),
  pickHostNameFromBackendAddress: z.boolean().optional().describe("Pick the host header from the backend address."),
  port: z.number().int().optional().describe("Backend port."),
  probe: subResourceSchema.optional(),
  probeEnabled: z.boolean().optional().describe("Whether the probe is enabled."),
  protocol: z.enum(["Http", "Https"]).optional().describe("Backend protocol."),
  provisioningState: provisioningStateSchema,
  requestTimeout: z.number().int().optional().describe("Request timeout in seconds."),
});

const frontendIpConfigurationSchema = resourceEnvelope({
  privateIPAddress: z.string().optional().describe("Private IP address of the frontend IP configuration."),
  privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional().describe("Private IP allocation method."),
  provisioningState: provisioningStateSchema,
  publicIPAddress: subResourceSchema.optional(),
  subnet: subResourceSchema.optional(),
});

const frontendPortSchema = resourceEnvelope({
  port: z.number().int().optional().describe("Frontend port."),
  provisioningState: provisioningStateSchema,
});

const ipConfigurationSchema = resourceEnvelope({
  provisioningState: provisioningStateSchema,
  subnet: subResourceSchema.optional(),
});

const httpListenerSchema = resourceEnvelope({
  frontendIPConfiguration: subResourceSchema.optional(),
  frontendPort: subResourceSchema.optional(),
  hostName: z.string().optional().describe("Host name of the HTTP listener."),
  protocol: z.enum(["Http", "Https"]).optional().describe("Protocol."),
  provisioningState: provisioningStateSchema,
  requireServerNameIndication: z.boolean().optional().describe("Enables SNI for multi-hosting."),
  sslCertificate: subResourceSchema.optional(),
});

const probeSchema = resourceEnvelope({
  host: z.string().optional().describe("Host name to send the probe to."),
  interval: z.number().int().optional().describe("Probing interval in seconds."),
  match: z
    .object({
      body: z.string().optional().describe("Body that must be contained in the health response."),
      statusCodes: z.array(z.string()).optional().describe("Allowed ranges of healthy status codes."),
    })
    .strict()
    .optional(),
  minServers: z.number().int().optional().describe("Minimum number of servers always marked healthy."),
  path: z.string().optional().describe("Relative path of the probe."),
  pickHostNameFromBackendHttpSettings: z
    .boolean()
    .optional()
    .describe("Whether the host header comes from the backend http settings."),
  protocol: z.enum(["Http", "Https"]).optional().describe("Protocol."),
  provisioningState: provisioningStateSchema,
  timeout: z.number().int().optional().describe("Probe timeout in seconds."),
  unhealthyThreshold: z.number().int().optional().describe("Probe retry count."),
});

const redirectConfigurationSchema = resourceEnvelope({
  includePath: z.boolean().optional().describe("Include path in the redirected url."),
  includeQueryString: z.boolean().optional().describe("Include query string in the redirected url."),
  pathRules: z.array(subResourceSchema).optional().describe("Path rules specifying redirect configuration."),
  redirectType: z.enum(["Permanent", "Found", "SeeOther", "Temporary"]).optional().describe("Redirect type."),
  requestRoutingRules: z
    .array(subResourceSchema)
    .optional()
    .describe("Request routing rules specifying redirect configuration."),
  targetListener: subResourceSchema.optional(),
  targetUrl: z.string().optional().describe("Url to redirect the request to."),
  urlPathMaps: z.array(subResourceSchema).optional().describe("Url path maps specifying redirect configuration."),
});

const requestRoutingRuleSchema = resourceEnvelope({
  backendAddressPool: subResourceSchema.optional(),
  backendHttpSettings: subResourceSchema.optional(),
  httpListener: subResourceSchema.optional(),
  provisioningState: provisioningStateSchema,
  redirectConfiguration: subResourceSchema.optional(),
  ruleType: z.enum(["Basic", "PathBasedRouting"]).optional().describe("Rule type."),
  urlPathMap: subResourceSchema.optional(),
});

const sslCertificateSchema = resourceEnvelope({
  data: z.string().optional().describe("Base-64 encoded pfx certificate. Only applicable in PUT request."),
  password: z.string().optional().describe("Password for the pfx file. Only applicable in PUT request."),
  provisioningState: provisioningStateSchema,
  publicCertData: z.string().optional().describe("Base-64 encoded public cert data. Only in GET request."),
});

const pathRuleSchema = resourceEnvelope({
  backendAddressPool: subResourceSchema.optional(),
  backendHttpSettings: subResourceSchema.optional(),
  paths: z.array(z.string()).optional().describe("Path rules of the URL path map."),
  provisioningState: provisioningStateSchema,
  redirectConfiguration: subResourceSchema.optional(),
});

const urlPathMapSchema = resourceEnvelope({
  defaultBackendAddressPool: subResourceSchema.optional(),
  defaultBackendHttpSettings: subResourceSchema.optional(),
  defaultRedirectConfiguration: subResourceSchema.optional(),
  pathRules: z.array(pathRuleSchema).optional().describe("Path rules of the URL path map."),
  provisioningState: provisioningStateSchema,
});

const gatewayPropertiesSchema = z
  .object({
    backendAddressPools: z
      .array(backendAddressPoolSchema)
      .optional()
      .describe("Backend address pools of the application gateway."),
    backendHttpSettingsCollection: z
      .array(backendHttpSettingsSchema)
      .optional()
      .describe("Backend http settings of the application gateway."),
    frontendIPConfigurations: z
      .array(frontendIpConfigurationSchema)
      .optional()
      .describe("Frontend IP addresses of the application gateway."),
    frontendPorts: z.array(frontendPortSchema).optional().describe("Frontend ports of the application gateway."),
    gatewayIPConfigurations: z
      .array(ipConfigurationSchema)
      .optional()
      .describe("Subnets of the application gateway."),
    httpListeners: z.array(httpListenerSchema).optional().describe("Http listeners of the application gateway."),
    operationalState: z
      .enum(["Stopped", "Starting", "Running", "Stopping"])
      .optional()
      .describe("Operational state of the application gateway."),
    probes: z.array(probeSchema).optional().describe("Probes of the application gateway."),
    provisioningState: provisioningStateSchema,
    redirectConfigurations: z
      .array(redirectConfigurationSchema)
      .optional()
      .describe("Redirect configurations of the application gateway."),
    requestRoutingRules: z
      .array(requestRoutingRuleSchema)
      .optional()
      .describe("Request routing rules of the application gateway."),
    resourceGuid: z.string().optional().describe("Resource GUID of the application gateway."),
    sku: skuSchema.optional().describe("SKU of the application gateway."),
    sslCertificates: z
      .array(sslCertificateSchema)
      .optional()
      .describe("SSL certificates of the application gateway."),
    sslPolicy: sslPolicySchema.optional().describe("Application Gateway Ssl policy."),
    urlPathMaps: z.array(urlPathMapSchema).optional().describe("URL path maps of the application gateway."),
    webApplicationFirewallConfiguration: wafConfigurationSchema
      .optional()
      .describe("Web application firewall configuration."),
  })
  .strict();

const applicationGatewaySchema: z.ZodType<ApplicationGateway> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: etagSchema,
    properties: gatewayPropertiesSchema.optional().describe("Properties of the application gateway."),
  })
  .strict() as z.ZodType<ApplicationGateway>;

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const predefinedPolicySchema = z
  .object({ subscriptionId: subscriptionIdSchema, predefinedPolicyName: predefinedPolicyNameSchema })
  .strict();

const listInGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const gatewayKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
  })
  .strict();

const gatewayWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    body: z
      .object({})
      .passthrough()
      .describe("Application gateway payload: location, tags and properties such as sku, sslPolicy and listeners."),
  })
  .strict();

const backendHealthSchema = gatewayKeySchema.extend({ expand: expandSchema }).strict();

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
      description: "Lists available Ssl options for configuring Ssl policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslOptions> =>
            client.listAvailableSslOptions(parsed.subscriptionId)
        ),
    },
    {
      name: "application_gateways_list_available_ssl_predefined_policies",
      description: "Lists all SSL predefined policies for configuring Ssl policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> =>
            client.listAvailableSslPredefinedPolicies(parsed.subscriptionId)
        ),
    },
    {
      name: "application_gateways_get_ssl_predefined_policy",
      description: "Gets the Ssl predefined policy with the specified policy name.",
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
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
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
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> => client.listApplicationGateways(parsed.subscriptionId)
        ),
    },
    {
      name: "application_gateways_list",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_List",
      inputSchema: listInGroupSchema,
      handler: (input) =>
        run(
          listInGroupSchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> =>
            client.listApplicationGatewaysInResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "application_gateways_delete",
      description: "Deletes the specified application gateway.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName
          );
          return null;
        }),
    },
    {
      name: "application_gateways_get",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(
          gatewayKeySchema,
          input,
          async (parsed): Promise<ApplicationGateway> =>
            client.getApplicationGateway(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationGatewayName
            )
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description: "Creates or updates the specified application gateway.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: gatewayWithBodySchema,
      handler: (input) =>
        run(
          gatewayWithBodySchema,
          input,
          async (parsed): Promise<ApplicationGateway> =>
            client.createOrUpdateApplicationGateway(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.applicationGatewayName,
              parsed.body as ApplicationGateway
            )
        ),
    },
    {
      name: "application_gateways_backend_health",
      description: "Gets the backend health of the specified application gateway in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(
          backendHealthSchema,
          input,
          async (parsed): Promise<ApplicationGatewayBackendHealth> =>
            client.backendHealth(parsed.subscriptionId, parsed.resourceGroupName, parsed.applicationGatewayName, {
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "application_gateways_start",
      description: "Starts the specified application gateway.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, async (parsed): Promise<null> => {
          await client.startApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName
          );
          return null;
        }),
    },
    {
      name: "application_gateways_stop",
      description: "Stops the specified application gateway in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewayKeySchema,
      handler: (input) =>
        run(gatewayKeySchema, input, async (parsed): Promise<null> => {
          await client.stopApplicationGateway(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.applicationGatewayName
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

/** Reusable Zod schemas for callers that assemble gateway payloads. */
export const schemas = {
  applicationGateway: applicationGatewaySchema,
  applicationGatewayProperties: gatewayPropertiesSchema,
  backendAddressPool: backendAddressPoolSchema,
  backendHttpSettings: backendHttpSettingsSchema,
  frontendIPConfiguration: frontendIpConfigurationSchema,
  frontendPort: frontendPortSchema,
  httpListener: httpListenerSchema,
  ipConfiguration: ipConfigurationSchema,
  pathRule: pathRuleSchema,
  probe: probeSchema,
  redirectConfiguration: redirectConfigurationSchema,
  requestRoutingRule: requestRoutingRuleSchema,
  sku: skuSchema,
  sslCertificate: sslCertificateSchema,
  sslPolicy: sslPolicySchema,
  subResource: subResourceSchema,
  urlPathMap: urlPathMapSchema,
  webApplicationFirewallConfiguration: wafConfigurationSchema,
} as const;
