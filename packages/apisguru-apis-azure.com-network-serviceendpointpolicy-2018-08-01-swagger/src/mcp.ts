import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ServiceEndpointPolicy,
  type ServiceEndpointPolicyDefinition,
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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-serviceendpointpolicy-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Name of the resource group");
const serviceEndpointPolicyName = z.string().min(1).describe("Name of the service endpoint policy");
const serviceEndpointPolicyDefinitionName = z
  .string()
  .min(1)
  .describe("Name of the service endpoint policy definition");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the client api-version query parameter (default 2018-08-01)");

const definitionProperties = z
  .object({
    description: z.string().optional().describe("A description for this rule. Restricted to 140 chars."),
    service: z.string().optional().describe("Service endpoint name."),
    serviceResources: z.array(z.string()).optional().describe("A list of service resources."),
  })
  .strict();

const policyDefinitionBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    name: z.string().optional().describe("Name of the resource that is unique within a resource group."),
    properties: definitionProperties.optional(),
  })
  .strict();

const tagsObject = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const policyBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z
      .object({
        serviceEndpointPolicyDefinitions: z.array(policyDefinitionBody).optional().describe("Service endpoint policy definitions."),
      })
      .strict()
      .optional(),
  })
  .strict();

const listInSubscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();

const listInResourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const policyNameSchema = z
  .object({ subscriptionId, resourceGroupName, serviceEndpointPolicyName, apiVersion })
  .strict();

const getPolicySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    expand: z.string().optional().describe("Expands referenced resources."),
    apiVersion,
  })
  .strict();

const putPolicySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    body: policyBody.describe("Parameters supplied to the create or update operation."),
    apiVersion,
  })
  .strict();

const patchPolicySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    body: tagsObject.describe("Parameters supplied to update service endpoint policy tags."),
    apiVersion,
  })
  .strict();

const definitionNameSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    serviceEndpointPolicyDefinitionName,
    apiVersion,
  })
  .strict();

const putDefinitionSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    serviceEndpointPolicyDefinitionName,
    body: policyDefinitionBody.describe("Parameters supplied to the create or update operation."),
    apiVersion,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined || data === null) {
    text = "OK";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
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
      name: "service_endpoint_policies_list",
      description: "Gets all the service endpoint policies in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      operationId: "ServiceEndpointPolicies_List",
      inputSchema: listInSubscriptionSchema,
      handler: (input) =>
        run(listInSubscriptionSchema, input, async (parsed) =>
          client.listServiceEndpointPolicies(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "service_endpoint_policies_list_by_resource_group",
      description: "Gets all service endpoint policies in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      operationId: "serviceEndpointPolicies_ListByResourceGroup",
      inputSchema: listInResourceGroupSchema,
      handler: (input) =>
        run(listInResourceGroupSchema, input, async (parsed) =>
          client.listServiceEndpointPoliciesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "service_endpoint_policies_delete",
      description: "Deletes the specified service endpoint policy.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Delete",
      inputSchema: policyNameSchema,
      handler: (input) =>
        run(policyNameSchema, input, async (parsed) =>
          client.deleteServiceEndpointPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policies_get",
      description: "Gets the specified service endpoint policy in a specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Get",
      inputSchema: getPolicySchema,
      handler: (input) =>
        run(getPolicySchema, input, async (parsed): Promise<ServiceEndpointPolicy> =>
          client.getServiceEndpointPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            { expand: parsed.expand, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policies_update",
      description: "Updates service endpoint policy tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Update",
      inputSchema: patchPolicySchema,
      handler: (input) =>
        run(patchPolicySchema, input, async (parsed): Promise<ServiceEndpointPolicy> =>
          client.updateServiceEndpointPolicyTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.body as TagsObject,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policies_create_or_update",
      description: "Creates or updates a service endpoint policy.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_CreateOrUpdate",
      inputSchema: putPolicySchema,
      handler: (input) =>
        run(putPolicySchema, input, async (parsed): Promise<ServiceEndpointPolicy> =>
          client.createOrUpdateServiceEndpointPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.body as ServiceEndpointPolicy,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_list",
      description: "Gets all service endpoint policy definitions in a service endpoint policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions",
      operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
      inputSchema: policyNameSchema,
      handler: (input) =>
        run(policyNameSchema, input, async (parsed) =>
          client.listServiceEndpointPolicyDefinitions(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_delete",
      description: "Deletes the specified service endpoint policy definition.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_Delete",
      inputSchema: definitionNameSchema,
      handler: (input) =>
        run(definitionNameSchema, input, async (parsed) =>
          client.deleteServiceEndpointPolicyDefinition(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.serviceEndpointPolicyDefinitionName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_get",
      description: "Gets the specified service endpoint policy definition from a service endpoint policy.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_Get",
      inputSchema: definitionNameSchema,
      handler: (input) =>
        run(definitionNameSchema, input, async (parsed): Promise<ServiceEndpointPolicyDefinition> =>
          client.getServiceEndpointPolicyDefinition(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.serviceEndpointPolicyDefinitionName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_create_or_update",
      description: "Creates or updates a service endpoint policy definition in the specified service endpoint policy.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate",
      inputSchema: putDefinitionSchema,
      handler: (input) =>
        run(putDefinitionSchema, input, async (parsed): Promise<ServiceEndpointPolicyDefinition> =>
          client.createOrUpdateServiceEndpointPolicyDefinition(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.serviceEndpointPolicyDefinitionName,
            parsed.body as ServiceEndpointPolicyDefinition,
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

export type { ClientOptions };
