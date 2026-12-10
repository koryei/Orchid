import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  OPERATION_PATHS,
  type ApplicationGateway,
  type ApplicationGatewayAvailableSslOptions,
  type ApplicationGatewayAvailableSslPredefinedPolicies,
  type ApplicationGatewayAvailableWafRuleSetsResult,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayBackendHealthOnDemand,
  type ApplicationGatewayListResult,
  type ApplicationGatewayOnDemandProbe,
  type ApplicationGatewaySslPredefinedPolicy,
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

/** Semantic MCP server exposing every operation of the Application Gateway RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-02-01");

const subscriptionId = z.string().min(1).describe("The Microsoft Azure subscription ID");

const resourceGroupName = z.string().min(1).describe("The name of the resource group");

const applicationGatewayName = z.string().min(1).describe("The name of the application gateway");

const expand = z
  .string()
  .optional()
  .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health");

const tags = z.record(z.string()).describe("The ARM resource tags");

const subResource = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict()
  .describe("Reference to another sub resource");

const backendAddress = z
  .object({
    fqdn: z.string().optional().describe("Fully qualified domain name (FQDN)"),
    ipAddress: z.string().optional().describe("IP address"),
  })
  .strict();

const backendAddressPool = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        backendAddresses: z.array(backendAddress).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const backendHttpSettings = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        affinityCookieName: z.string().optional(),
        connectionDraining: z
          .object({
            drainTimeoutInSec: z.number().int().min(1).max(3600).optional(),
            enabled: z.boolean().optional(),
          })
          .strict()
          .optional(),
        cookieBasedAffinity: z.enum(["Enabled", "Disabled"]).optional(),
        hostName: z.string().optional(),
        path: z.string().optional(),
        pickHostNameFromBackendAddress: z.boolean().optional(),
        port: z.number().int().optional(),
        probeEnabled: z.boolean().optional(),
        protocol: z.enum(["Http", "Https"]).optional(),
        provisioningState: z.string().optional(),
        requestTimeout: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const frontendIpConfiguration = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        privateIPAddress: z.string().optional(),
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        provisioningState: z.string().optional(),
        publicIPAddress: subResource.optional(),
        subnet: subResource.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const frontendPort = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({ port: z.number().int().optional(), provisioningState: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const ipConfiguration = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({ provisioningState: z.string().optional(), subnet: subResource.optional() })
      .strict()
      .optional(),
  })
  .strict();

const customError = z
  .object({
    customErrorPageUrl: z.string().optional(),
    statusCode: z.enum(["HttpStatus403", "HttpStatus502"]).optional(),
  })
  .strict();

const httpListener = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        customErrorConfigurations: z.array(customError).optional(),
        frontendIPConfiguration: subResource.optional(),
        frontendPort: subResource.optional(),
        hostName: z.string().optional(),
        protocol: z.enum(["Http", "Https"]).optional(),
        provisioningState: z.string().optional(),
        requireServerNameIndication: z.boolean().optional(),
        sslCertificate: subResource.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const probeMatch = z
  .object({
    body: z.string().optional(),
    statusCodes: z.array(z.string()).optional(),
  })
  .strict();

const probe = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        host: z.string().optional(),
        interval: z.number().int().optional(),
        match: probeMatch.optional(),
        minServers: z.number().int().optional(),
        path: z.string().optional(),
        pickHostNameFromBackendHttpSettings: z.boolean().optional(),
        protocol: z.enum(["Http", "Https"]).optional(),
        provisioningState: z.string().optional(),
        timeout: z.number().int().optional(),
        unhealthyThreshold: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const requestRoutingRule = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        backendAddressPool: subResource.optional(),
        backendHttpSettings: subResource.optional(),
        httpListener: subResource.optional(),
        provisioningState: z.string().optional(),
        redirectConfiguration: subResource.optional(),
        rewriteRuleSet: subResource.optional(),
        ruleType: z.enum(["Basic", "PathBasedRouting"]).optional(),
        urlPathMap: subResource.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const headerConfiguration = z
  .object({ headerName: z.string().optional(), headerValue: z.string().optional() })
  .strict();

const rewriteRule = z
  .object({
    actionSet: z
      .object({
        requestHeaderConfigurations: z.array(headerConfiguration).optional(),
        responseHeaderConfigurations: z.array(headerConfiguration).optional(),
      })
      .strict()
      .optional(),
    conditions: z
      .array(
        z
          .object({
            ignoreCase: z.boolean().optional(),
            negate: z.boolean().optional(),
            pattern: z.string().optional(),
            variable: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    name: z.string().optional(),
    ruleSequence: z.number().int().optional(),
  })
  .strict();

const rewriteRuleSet = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        provisioningState: z.string().optional(),
        rewriteRules: z.array(rewriteRule).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const sslCertificate = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        data: z.string().optional(),
        keyVaultSecretId: z.string().optional(),
        password: z.string().optional(),
        provisioningState: z.string().optional(),
        publicCertData: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const trustedRootCertificate = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        data: z.string().optional(),
        keyVaultSecretId: z.string().optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const pathRule = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        backendAddressPool: subResource.optional(),
        backendHttpSettings: subResource.optional(),
        paths: z.array(z.string()).optional(),
        provisioningState: z.string().optional(),
        redirectConfiguration: subResource.optional(),
        rewriteRuleSet: subResource.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const urlPathMap = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        defaultBackendAddressPool: subResource.optional(),
        defaultBackendHttpSettings: subResource.optional(),
        defaultRedirectConfiguration: subResource.optional(),
        defaultRewriteRuleSet: subResource.optional(),
        pathRules: z.array(pathRule).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const sslPolicy = z
  .object({
    cipherSuites: z.array(z.string()).optional(),
    disabledSslProtocols: z.array(z.string()).optional(),
    minProtocolVersion: z.string().optional(),
    policyName: z.string().optional(),
    policyType: z.enum(["Predefined", "Custom"]).optional(),
  })
  .strict();

const sku = z
  .object({
    capacity: z.number().int().optional(),
    name: z.string().optional(),
    tier: z.string().optional(),
  })
  .strict();

const autoscaleConfiguration = z
  .object({
    maxCapacity: z.number().int().min(2).optional(),
    minCapacity: z.number().int().min(0),
  })
  .strict();

const firewallDisabledRuleGroup = z
  .object({
    ruleGroupName: z.string().min(1),
    rules: z.array(z.number().int()).optional(),
  })
  .strict();

const firewallExclusion = z
  .object({
    matchVariable: z.string().min(1),
    selector: z.string(),
    selectorMatchOperator: z.string().min(1),
  })
  .strict();

const webApplicationFirewallConfiguration = z
  .object({
    disabledRuleGroups: z.array(firewallDisabledRuleGroup).optional(),
    enabled: z.boolean(),
    exclusions: z.array(firewallExclusion).optional(),
    fileUploadLimitInMb: z.number().int().min(0).optional(),
    firewallMode: z.enum(["Detection", "Prevention"]),
    maxRequestBodySize: z.number().int().min(8).max(128).optional(),
    maxRequestBodySizeInKb: z.number().int().min(8).max(128).optional(),
    requestBodyCheck: z.boolean().optional(),
    ruleSetType: z.string().min(1),
    ruleSetVersion: z.string().min(1),
  })
  .strict();

const gatewayProperties = z
  .object({
    authenticationCertificates: z.array(subResource).optional(),
    autoscaleConfiguration: autoscaleConfiguration.optional(),
    backendAddressPools: z.array(backendAddressPool).optional(),
    backendHttpSettingsCollection: z.array(backendHttpSettings).optional(),
    customErrorConfigurations: z.array(customError).optional(),
    enableFips: z.boolean().optional(),
    enableHttp2: z.boolean().optional(),
    firewallPolicy: subResource.optional(),
    frontendIPConfigurations: z.array(frontendIpConfiguration).optional(),
    frontendPorts: z.array(frontendPort).optional(),
    gatewayIPConfigurations: z.array(ipConfiguration).optional(),
    httpListeners: z.array(httpListener).optional(),
    probes: z.array(probe).optional(),
    redirectConfigurations: z.array(subResource).optional(),
    requestRoutingRules: z.array(requestRoutingRule).optional(),
    resourceGuid: z.string().optional(),
    rewriteRuleSets: z.array(rewriteRuleSet).optional(),
    sku: sku.optional(),
    sslCertificates: z.array(sslCertificate).optional(),
    sslPolicy: sslPolicy.optional(),
    trustedRootCertificates: z.array(trustedRootCertificate).optional(),
    urlPathMaps: z.array(urlPathMap).optional(),
    webApplicationFirewallConfiguration: webApplicationFirewallConfiguration.optional(),
  })
  .strict();

const applicationGateway = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: tags.optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    identity: z
      .object({
        principalId: z.string().optional(),
        tenantId: z.string().optional(),
        type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]).optional(),
        userAssignedIdentities: z
          .record(
            z
              .object({ clientId: z.string().optional(), principalId: z.string().optional() })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
    properties: gatewayProperties.optional(),
    zones: z.array(z.string()).optional(),
  })
  .strict()
  .describe("Application gateway resource");

const tagsObject = z
  .object({ tags: tags.optional() })
  .strict()
  .describe("Tags object for patch operations");

const onDemandProbe = z
  .object({
    backendAddressPool: subResource.optional(),
    backendHttpSettings: subResource.optional(),
    host: z.string().optional(),
    match: probeMatch.optional(),
    path: z.string().optional(),
    pickHostNameFromBackendHttpSettings: z.boolean().optional(),
    protocol: z.enum(["Http", "Https"]).optional(),
    timeout: z.number().int().optional(),
  })
  .strict()
  .describe("Details of an on-demand test probe request");

const subscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();

const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const predefinedPolicySchema = z
  .object({ subscriptionId, predefinedPolicyName: z.string().min(1), apiVersion })
  .strict();

const gatewaySchema = z
  .object({ subscriptionId, resourceGroupName, applicationGatewayName, apiVersion })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    apiVersion,
    body: tagsObject,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    apiVersion,
    body: applicationGateway,
  })
  .strict();

const backendHealthSchema = z
  .object({ subscriptionId, resourceGroupName, applicationGatewayName, apiVersion, expand })
  .strict();

const backendHealthOnDemandSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    apiVersion,
    expand,
    body: onDemandProbe,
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
      name: "application_gateways_list_available_request_headers",
      description: `Lists all available request headers (GET ${OPERATION_PATHS.ApplicationGateways_ListAvailableRequestHeaders}).`,
      method: "GET",
      path: OPERATION_PATHS.ApplicationGateways_ListAvailableRequestHeaders ?? "",
      operationId: "ApplicationGateways_ListAvailableRequestHeaders",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (p): Promise<readonly string[]> =>
          client.listAvailableRequestHeaders({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "application_gateways_list_available_response_headers",
      description: `Lists all available response headers (GET ${OPERATION_PATHS.ApplicationGateways_ListAvailableResponseHeaders}).`,
      method: "GET",
      path: OPERATION_PATHS.ApplicationGateways_ListAvailableResponseHeaders ?? "",
      operationId: "ApplicationGateways_ListAvailableResponseHeaders",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (p): Promise<readonly string[]> =>
          client.listAvailableResponseHeaders({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "application_gateways_list_available_server_variables",
      description: `Lists all available server variables (GET ${OPERATION_PATHS.ApplicationGateways_ListAvailableServerVariables}).`,
      method: "GET",
      path: OPERATION_PATHS.ApplicationGateways_ListAvailableServerVariables ?? "",
      operationId: "ApplicationGateways_ListAvailableServerVariables",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (p): Promise<readonly string[]> =>
          client.listAvailableServerVariables({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "application_gateways_list_available_ssl_options",
      description: `Lists available Ssl options for configuring Ssl policy (GET ${OPERATION_PATHS.ApplicationGateways_ListAvailableSslOptions}).`,
      method: "GET",
      path: OPERATION_PATHS.ApplicationGateways_ListAvailableSslOptions ?? "",
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (p): Promise<ApplicationGatewayAvailableSslOptions> =>
          client.listAvailableSslOptions({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "application_gateways_list_available_ssl_predefined_policies",
      description: `Lists all SSL predefined policies for configuring Ssl policy (GET ${OPERATION_PATHS.ApplicationGateways_ListAvailableSslPredefinedPolicies}).`,
      method: "GET",
      path: OPERATION_PATHS.ApplicationGateways_ListAvailableSslPredefinedPolicies ?? "",
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (p): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> =>
          client.listAvailableSslPredefinedPolicies({
            subscriptionId: p.subscriptionId,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_get_ssl_predefined_policy",
      description: `Gets the Ssl predefined policy with the specified policy name (GET ${OPERATION_PATHS.ApplicationGateways_GetSslPredefinedPolicy}).`,
      method: "GET",
      path: OPERATION_PATHS.ApplicationGateways_GetSslPredefinedPolicy ?? "",
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: predefinedPolicySchema,
      handler: (input) =>
        run(predefinedPolicySchema, input, async (p): Promise<ApplicationGatewaySslPredefinedPolicy> =>
          client.getSslPredefinedPolicy({
            subscriptionId: p.subscriptionId,
            predefinedPolicyName: p.predefinedPolicyName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_list_available_waf_rule_sets",
      description: `Lists all available web application firewall rule sets (GET ${OPERATION_PATHS.ApplicationGateways_ListAvailableWafRuleSets}).`,
      method: "GET",
      path: OPERATION_PATHS.ApplicationGateways_ListAvailableWafRuleSets ?? "",
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (p): Promise<ApplicationGatewayAvailableWafRuleSetsResult> =>
          client.listAvailableWafRuleSets({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "application_gateways_list_all",
      description: `Gets all the application gateways in a subscription (GET ${OPERATION_PATHS.ApplicationGateways_ListAll}).`,
      method: "GET",
      path: OPERATION_PATHS.ApplicationGateways_ListAll ?? "",
      operationId: "ApplicationGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (p): Promise<ApplicationGatewayListResult> =>
          client.listAll({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "application_gateways_list",
      description: `Lists all application gateways in a resource group (GET ${OPERATION_PATHS.ApplicationGateways_List}).`,
      method: "GET",
      path: OPERATION_PATHS.ApplicationGateways_List ?? "",
      operationId: "ApplicationGateways_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (p): Promise<ApplicationGatewayListResult> =>
          client.list({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_delete",
      description: `Deletes the specified application gateway (DELETE ${OPERATION_PATHS.ApplicationGateways_Delete}).`,
      method: "DELETE",
      path: OPERATION_PATHS.ApplicationGateways_Delete ?? "",
      operationId: "ApplicationGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (p): Promise<undefined> =>
          client.delete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            applicationGatewayName: p.applicationGatewayName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_get",
      description: `Gets the specified application gateway (GET ${OPERATION_PATHS.ApplicationGateways_Get}).`,
      method: "GET",
      path: OPERATION_PATHS.ApplicationGateways_Get ?? "",
      operationId: "ApplicationGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (p): Promise<ApplicationGateway> =>
          client.get({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            applicationGatewayName: p.applicationGatewayName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_update_tags",
      description: `Updates the specified application gateway tags (PATCH ${OPERATION_PATHS.ApplicationGateways_UpdateTags}).`,
      method: "PATCH",
      path: OPERATION_PATHS.ApplicationGateways_UpdateTags ?? "",
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (p): Promise<ApplicationGateway> =>
          client.updateTags({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            applicationGatewayName: p.applicationGatewayName,
            apiVersion: p.apiVersion,
            body: p.body as TagsObject,
          })
        ),
    },
    {
      name: "application_gateways_create_or_update",
      description: `Creates or updates the specified application gateway (PUT ${OPERATION_PATHS.ApplicationGateways_CreateOrUpdate}).`,
      method: "PUT",
      path: OPERATION_PATHS.ApplicationGateways_CreateOrUpdate ?? "",
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (p): Promise<ApplicationGateway> =>
          client.createOrUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            applicationGatewayName: p.applicationGatewayName,
            apiVersion: p.apiVersion,
            body: p.body as ApplicationGateway,
          })
        ),
    },
    {
      name: "application_gateways_backend_health",
      description: `Gets the backend health of the specified application gateway (POST ${OPERATION_PATHS.ApplicationGateways_BackendHealth}).`,
      method: "POST",
      path: OPERATION_PATHS.ApplicationGateways_BackendHealth ?? "",
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: backendHealthSchema,
      handler: (input) =>
        run(
          backendHealthSchema,
          input,
          async (p): Promise<ApplicationGatewayBackendHealth | undefined> =>
            client.backendHealth({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              applicationGatewayName: p.applicationGatewayName,
              apiVersion: p.apiVersion,
              expand: p.expand,
            })
        ),
    },
    {
      name: "application_gateways_backend_health_on_demand",
      description: `Gets the backend health for a given combination of backend pool and http setting (POST ${OPERATION_PATHS.ApplicationGateways_BackendHealthOnDemand}).`,
      method: "POST",
      path: OPERATION_PATHS.ApplicationGateways_BackendHealthOnDemand ?? "",
      operationId: "ApplicationGateways_BackendHealthOnDemand",
      inputSchema: backendHealthOnDemandSchema,
      handler: (input) =>
        run(
          backendHealthOnDemandSchema,
          input,
          async (p): Promise<ApplicationGatewayBackendHealthOnDemand | undefined> =>
            client.backendHealthOnDemand({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              applicationGatewayName: p.applicationGatewayName,
              apiVersion: p.apiVersion,
              expand: p.expand,
              body: p.body as ApplicationGatewayOnDemandProbe,
            })
        ),
    },
    {
      name: "application_gateways_start",
      description: `Starts the specified application gateway (POST ${OPERATION_PATHS.ApplicationGateways_Start}).`,
      method: "POST",
      path: OPERATION_PATHS.ApplicationGateways_Start ?? "",
      operationId: "ApplicationGateways_Start",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (p): Promise<undefined> =>
          client.start({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            applicationGatewayName: p.applicationGatewayName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "application_gateways_stop",
      description: `Stops the specified application gateway in a resource group (POST ${OPERATION_PATHS.ApplicationGateways_Stop}).`,
      method: "POST",
      path: OPERATION_PATHS.ApplicationGateways_Stop ?? "",
      operationId: "ApplicationGateways_Stop",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (p): Promise<undefined> =>
          client.stop({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            applicationGatewayName: p.applicationGatewayName,
            apiVersion: p.apiVersion,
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
