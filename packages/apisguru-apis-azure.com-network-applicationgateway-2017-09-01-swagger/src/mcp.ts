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
  type ApplicationGatewayPropertiesFormat,
  type ApplicationGatewaySku,
  type ApplicationGatewaySslPolicy,
  type ApplicationGatewaySslPredefinedPolicy,
  type ApplicationGatewayWebApplicationFirewallConfiguration,
  type ClientOptions,
  type SubResource,
  type TrackedChildResource,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const SSL_OPTIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default";
const PREDEFINED_POLICIES_PATH = `${SSL_OPTIONS_PATH}/predefinedPolicies`;
const PREDEFINED_POLICY_PATH = `${PREDEFINED_POLICIES_PATH}/{predefinedPolicyName}`;
const WAF_RULE_SETS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets";
const GATEWAYS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways";
const GROUP_GATEWAYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways";
const GATEWAY_PATH = `${GROUP_GATEWAYS_PATH}/{applicationGatewayName}`;
const BACKEND_HEALTH_PATH = `${GATEWAY_PATH}/backendhealth`;
const START_PATH = `${GATEWAY_PATH}/start`;
const STOP_PATH = `${GATEWAY_PATH}/stop`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-09-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const applicationGatewayNameSchema = z.string().min(1).describe("The name of the application gateway");

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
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

const cipherSuitesEnum = z.enum([
  "TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA384",
  "TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA256",
  "TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA",
  "TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA",
  "TLS_DHE_RSA_WITH_AES_256_GCM_SHA384",
  "TLS_DHE_RSA_WITH_AES_128_GCM_SHA256",
  "TLS_DHE_RSA_WITH_AES_256_CBC_SHA",
  "TLS_DHE_RSA_WITH_AES_128_CBC_SHA",
  "TLS_RSA_WITH_AES_256_GCM_SHA384",
  "TLS_RSA_WITH_AES_128_GCM_SHA256",
  "TLS_RSA_WITH_AES_256_CBC_SHA256",
  "TLS_RSA_WITH_AES_128_CBC_SHA256",
  "TLS_RSA_WITH_AES_256_CBC_SHA",
  "TLS_RSA_WITH_AES_128_CBC_SHA",
  "TLS_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384",
  "TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256",
  "TLS_ECDHE_ECDSA_WITH_AES_256_CBC_SHA384",
  "TLS_ECDHE_ECDSA_WITH_AES_128_CBC_SHA256",
  "TLS_ECDHE_ECDSA_WITH_AES_256_CBC_SHA",
  "TLS_ECDHE_ECDSA_WITH_AES_128_CBC_SHA",
  "TLS_DHE_DSS_WITH_AES_256_CBC_SHA256",
  "TLS_DHE_DSS_WITH_AES_128_CBC_SHA256",
  "TLS_DHE_DSS_WITH_AES_256_CBC_SHA",
  "TLS_DHE_DSS_WITH_AES_128_CBC_SHA",
  "TLS_RSA_WITH_3DES_EDE_CBC_SHA",
  "TLS_DHE_DSS_WITH_3DES_EDE_CBC_SHA",
  "TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256",
  "TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384",
]);

const protocolsEnum = z.enum(["TLSv1_0", "TLSv1_1", "TLSv1_2"]);
const policyNameEnum = z.enum(["AppGwSslPolicy20150501", "AppGwSslPolicy20170401", "AppGwSslPolicy20170401S"]);

const subResourceSchema: z.ZodType<SubResource> = z
  .object({
    id: z.string().optional().describe("Resource ID"),
  })
  .strict();

const trackedChildSchema: z.ZodType<TrackedChildResource> = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const skuSchema: z.ZodType<ApplicationGatewaySku> = z
  .object({
    capacity: z.number().int().optional(),
    name: z.enum(["Standard_Small", "Standard_Medium", "Standard_Large", "WAF_Medium", "WAF_Large"]).optional(),
    tier: z.enum(["Standard", "WAF"]).optional(),
  })
  .strict();

const sslPolicySchema: z.ZodType<ApplicationGatewaySslPolicy> = z
  .object({
    cipherSuites: z.array(cipherSuitesEnum).optional(),
    disabledSslProtocols: z.array(protocolsEnum).optional(),
    minProtocolVersion: protocolsEnum.optional(),
    policyName: policyNameEnum.optional(),
    policyType: z.enum(["Predefined", "Custom"]).optional(),
  })
  .strict();

const wafConfigurationSchema: z.ZodType<ApplicationGatewayWebApplicationFirewallConfiguration> = z
  .object({
    disabledRuleGroups: z
      .array(
        z
          .object({
            ruleGroupName: z.string(),
            rules: z.array(z.number().int()).optional(),
          })
          .strict()
      )
      .optional(),
    enabled: z.boolean(),
    firewallMode: z.enum(["Detection", "Prevention"]),
    ruleSetType: z.string(),
    ruleSetVersion: z.string(),
  })
  .strict();

const gatewayPropertiesSchema: z.ZodType<ApplicationGatewayPropertiesFormat> = z
  .object({
    authenticationCertificates: z.array(trackedChildSchema).optional(),
    backendAddressPools: z.array(trackedChildSchema).optional(),
    backendHttpSettingsCollection: z.array(trackedChildSchema).optional(),
    frontendIPConfigurations: z.array(trackedChildSchema).optional(),
    frontendPorts: z.array(trackedChildSchema).optional(),
    gatewayIPConfigurations: z.array(trackedChildSchema).optional(),
    httpListeners: z.array(trackedChildSchema).optional(),
    operationalState: z.enum(["Stopped", "Starting", "Running", "Stopping"]).optional(),
    probes: z.array(trackedChildSchema).optional(),
    provisioningState: z.string().optional(),
    redirectConfigurations: z.array(trackedChildSchema).optional(),
    requestRoutingRules: z.array(trackedChildSchema).optional(),
    resourceGuid: z.string().optional(),
    sku: skuSchema.optional(),
    sslCertificates: z.array(trackedChildSchema).optional(),
    sslPolicy: sslPolicySchema.optional(),
    urlPathMaps: z.array(trackedChildSchema).optional(),
    webApplicationFirewallConfiguration: wafConfigurationSchema.optional(),
  })
  .strict();

const applicationGatewaySchema: z.ZodType<ApplicationGateway> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: gatewayPropertiesSchema.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    applicationGatewayName: applicationGatewayNameSchema,
    applicationGateway: applicationGatewaySchema.describe(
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
    tags: z.record(z.string()).describe("Resource tags supplied to the patch operation"),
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
      name: "application_gateways_list_available_ssl_options",
      description:
        "Lists available Ssl options for configuring Ssl policy from GET " + `${SSL_OPTIONS_PATH}.`,
      method: "GET",
      path: SSL_OPTIONS_PATH,
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationGatewayAvailableSslOptions> =>
            client.applicationGatewaysListAvailableSslOptions({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "application_gateways_list_available_ssl_predefined_policies",
      description:
        "Lists all SSL predefined policies for configuring Ssl policy from GET " + `${PREDEFINED_POLICIES_PATH}.`,
      method: "GET",
      path: PREDEFINED_POLICIES_PATH,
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
        "Gets Ssl predefined policy with the specified policy name from GET " + `${PREDEFINED_POLICY_PATH}.`,
      method: "GET",
      path: PREDEFINED_POLICY_PATH,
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
      description: "Lists all available web application firewall rule sets from GET " + `${WAF_RULE_SETS_PATH}.`,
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
      description: "Gets all the application gateways in a subscription from GET " + `${GATEWAYS_PATH}.`,
      method: "GET",
      path: GATEWAYS_PATH,
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> =>
            client.applicationGatewaysListAll({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "application_gateways_list",
      description: "Lists all application gateways in a resource group from GET " + `${GROUP_GATEWAYS_PATH}.`,
      method: "GET",
      path: GROUP_GATEWAYS_PATH,
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ApplicationGatewayListResult> =>
            client.applicationGatewaysList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "application_gateways_delete",
      description: "Deletes the specified application gateway from DELETE " + `${GATEWAY_PATH}.`,
      method: "DELETE",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> => {
          await client.applicationGatewaysDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "application_gateways_get",
      description: "Gets the specified application gateway from GET " + `${GATEWAY_PATH}.`,
      method: "GET",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(
          gatewaySchema,
          input,
          async (parsed): Promise<ApplicationGateway> =>
            client.applicationGatewaysGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              applicationGatewayName: parsed.applicationGatewayName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "application_gateways_update_tags",
      description: "Updates the specified application gateway tags from PATCH " + `${GATEWAY_PATH}.`,
      method: "PATCH",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<ApplicationGateway> =>
            client.applicationGatewaysUpdateTags(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                applicationGatewayName: parsed.applicationGatewayName,
                apiVersion: parsed.apiVersion,
              },
              { tags: parsed.tags }
            )
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description: "Creates or updates the specified application gateway from PUT " + `${GATEWAY_PATH}.`,
      method: "PUT",
      path: GATEWAY_PATH,
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ApplicationGateway> =>
            client.applicationGatewaysCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                applicationGatewayName: parsed.applicationGatewayName,
                apiVersion: parsed.apiVersion,
              },
              parsed.applicationGateway
            )
        ),
    },
    {
      name: "application_gateways_backend_health",
      description:
        "Gets the backend health of the specified application gateway in a resource group from POST " +
        `${BACKEND_HEALTH_PATH}.`,
      method: "POST",
      path: BACKEND_HEALTH_PATH,
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(
          backendHealthSchema,
          input,
          async (parsed): Promise<ApplicationGatewayBackendHealth> =>
            client.applicationGatewaysBackendHealth({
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
      description: "Starts the specified application gateway from POST " + `${START_PATH}.`,
      method: "POST",
      path: START_PATH,
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> => {
          await client.applicationGatewaysStart({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "application_gateways_stop",
      description: "Stops the specified application gateway in a resource group from POST " + `${STOP_PATH}.`,
      method: "POST",
      path: STOP_PATH,
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> => {
          await client.applicationGatewaysStop({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            applicationGatewayName: parsed.applicationGatewayName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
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
