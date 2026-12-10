import { z } from "zod";
import {
  ApplicationGatewayClient,
  type ApplicationGateway,
  type ApplicationGatewayOnDemandProbe,
  type ClientOptions,
  type TagsObject,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const applicationGatewayName = z.string().min(1).describe("The name of the application gateway.");
const predefinedPolicyName = z.string().min(1).describe("Name of the Ssl predefined policy.");
const expand = z
  .string()
  .min(1)
  .optional()
  .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health.");

const resourceIdSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .describe("Reference to another subresource.");

const onDemandProbeSchema: z.ZodType<ApplicationGatewayOnDemandProbe> = z
  .object({
    protocol: z.enum(["Http", "Https"]).optional().describe("Protocol used by the probe."),
    host: z.string().optional().describe("Host name to send the probe to."),
    path: z.string().optional().describe("Relative path of probe, starting from '/'."),
    timeout: z.number().int().positive().optional().describe("The probe timeout in seconds."),
    pickHostNameFromBackendHttpSettings: z
      .boolean()
      .optional()
      .describe("Whether the host header should be picked from the backend http settings."),
    backendAddressPool: resourceIdSchema.optional().describe("Backend address pool of the probe."),
    backendHttpSettings: resourceIdSchema.optional().describe("Backend http settings of the probe."),
    match: z
      .object({
        body: z.string().optional().describe("Body that must be contained in the health response."),
        statusCodes: z.array(z.string()).optional().describe("Allowed ranges of healthy status codes."),
      })
      .optional()
      .describe("Probe health response match criteria."),
  })
  .describe("Details of on demand test probe request.");

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .describe("Tags object for patch operations.");

const applicationGatewaySchema: z.ZodType<ApplicationGateway> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    zones: z.array(z.string()).optional().describe("A list of availability zones denoting where the resource needs to come from."),
    identity: z
      .object({
        type: z
          .enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"])
          .optional()
          .describe("The type of identity used for the resource."),
        principalId: z.string().optional().describe("The principal id of the system assigned identity."),
        tenantId: z.string().optional().describe("The tenant id of the system assigned identity."),
      })
      .optional()
      .describe("Identity for the resource."),
    properties: z.record(z.unknown()).optional().describe("Properties of the application gateway."),
  })
  .describe("Application gateway resource.");

export const ListAvailableRequestHeadersInput = z.object({ subscriptionId }).strict();
export const ListAvailableResponseHeadersInput = z.object({ subscriptionId }).strict();
export const ListAvailableServerVariablesInput = z.object({ subscriptionId }).strict();
export const ListAvailableSslOptionsInput = z.object({ subscriptionId }).strict();
export const ListAvailableSslPredefinedPoliciesInput = z.object({ subscriptionId }).strict();
export const GetSslPredefinedPolicyInput = z.object({ subscriptionId, predefinedPolicyName }).strict();
export const ListAvailableWafRuleSetsInput = z.object({ subscriptionId }).strict();
export const ListAllInput = z.object({ subscriptionId }).strict();
export const ListInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const DeleteInput = z.object({ subscriptionId, resourceGroupName, applicationGatewayName }).strict();
export const GetInput = z.object({ subscriptionId, resourceGroupName, applicationGatewayName }).strict();
export const UpdateTagsInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    body: tagsObjectSchema.describe("Parameters supplied to update application gateway tags."),
  })
  .strict();
export const CreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    body: applicationGatewaySchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();
export const BackendHealthInput = z
  .object({ subscriptionId, resourceGroupName, applicationGatewayName, expand })
  .strict();
export const BackendHealthOnDemandInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    applicationGatewayName,
    expand,
    body: onDemandProbeSchema.describe("Request body for on-demand test probe operation."),
  })
  .strict();
export const StartInput = z.object({ subscriptionId, resourceGroupName, applicationGatewayName }).strict();
export const StopInput = z.object({ subscriptionId, resourceGroupName, applicationGatewayName }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ApplicationGatewayClient(options);
  return [
    {
      name: "application_gateways_list_available_request_headers",
      description: "Lists all available request headers for application gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders",
      operationId: "ApplicationGateways_ListAvailableRequestHeaders",
      inputSchema: ListAvailableRequestHeadersInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListAvailableRequestHeadersInput.parse(input);
        return client.listAvailableRequestHeaders(parsed);
      },
    },
    {
      name: "application_gateways_list_available_response_headers",
      description: "Lists all available response headers for application gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders",
      operationId: "ApplicationGateways_ListAvailableResponseHeaders",
      inputSchema: ListAvailableResponseHeadersInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListAvailableResponseHeadersInput.parse(input);
        return client.listAvailableResponseHeaders(parsed);
      },
    },
    {
      name: "application_gateways_list_available_server_variables",
      description: "Lists all available server variables for application gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables",
      operationId: "ApplicationGateways_ListAvailableServerVariables",
      inputSchema: ListAvailableServerVariablesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListAvailableServerVariablesInput.parse(input);
        return client.listAvailableServerVariables(parsed);
      },
    },
    {
      name: "application_gateways_list_available_ssl_options",
      description: "Lists available Ssl options for configuring Ssl policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      operationId: "ApplicationGateways_ListAvailableSslOptions",
      inputSchema: ListAvailableSslOptionsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListAvailableSslOptionsInput.parse(input);
        return client.listAvailableSslOptions(parsed);
      },
    },
    {
      name: "application_gateways_list_available_ssl_predefined_policies",
      description: "Lists all SSL predefined policies for configuring Ssl policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
      inputSchema: ListAvailableSslPredefinedPoliciesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListAvailableSslPredefinedPoliciesInput.parse(input);
        return client.listAvailableSslPredefinedPolicies(parsed);
      },
    },
    {
      name: "application_gateways_get_ssl_predefined_policy",
      description: "Gets Ssl predefined policy with the specified policy name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
      operationId: "ApplicationGateways_GetSslPredefinedPolicy",
      inputSchema: GetSslPredefinedPolicyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = GetSslPredefinedPolicyInput.parse(input);
        return client.getSslPredefinedPolicy(parsed);
      },
    },
    {
      name: "application_gateways_list_available_waf_rule_sets",
      description: "Lists all available web application firewall rule sets.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      operationId: "ApplicationGateways_ListAvailableWafRuleSets",
      inputSchema: ListAvailableWafRuleSetsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListAvailableWafRuleSetsInput.parse(input);
        return client.listAvailableWafRuleSets(parsed);
      },
    },
    {
      name: "application_gateways_list_all",
      description: "Gets all the application gateways in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_ListAll",
      inputSchema: ListAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListAllInput.parse(input);
        return client.listAll(parsed);
      },
    },
    {
      name: "application_gateways_list",
      description: "Lists all application gateways in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      operationId: "ApplicationGateways_List",
      inputSchema: ListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListInput.parse(input);
        return client.list(parsed);
      },
    },
    {
      name: "application_gateways_delete",
      description: "Deletes the specified application gateway.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Delete",
      inputSchema: DeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DeleteInput.parse(input);
        await client.delete(parsed);
        return { deleted: true };
      },
    },
    {
      name: "application_gateways_get",
      description: "Gets the specified application gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_Get",
      inputSchema: GetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = GetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "application_gateways_update_tags",
      description: "Updates the specified application gateway tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_UpdateTags",
      inputSchema: UpdateTagsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = UpdateTagsInput.parse(input);
        return client.updateTags(parsed);
      },
    },
    {
      name: "application_gateways_create_or_update",
      description: "Creates or updates the specified application gateway.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      operationId: "ApplicationGateways_CreateOrUpdate",
      inputSchema: CreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
    {
      name: "application_gateways_backend_health",
      description: "Gets the backend health of the specified application gateway in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
      operationId: "ApplicationGateways_BackendHealth",
      inputSchema: BackendHealthInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = BackendHealthInput.parse(input);
        return client.backendHealth(parsed);
      },
    },
    {
      name: "application_gateways_backend_health_on_demand",
      description:
        "Gets the backend health for given combination of backend pool and http setting of the specified application gateway.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand",
      operationId: "ApplicationGateways_BackendHealthOnDemand",
      inputSchema: BackendHealthOnDemandInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = BackendHealthOnDemandInput.parse(input);
        return client.backendHealthOnDemand(parsed);
      },
    },
    {
      name: "application_gateways_start",
      description: "Starts the specified application gateway.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
      operationId: "ApplicationGateways_Start",
      inputSchema: StartInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StartInput.parse(input);
        await client.start(parsed);
        return { started: true };
      },
    },
    {
      name: "application_gateways_stop",
      description: "Stops the specified application gateway in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
      operationId: "ApplicationGateways_Stop",
      inputSchema: StopInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = StopInput.parse(input);
        await client.stop(parsed);
        return { stopped: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
