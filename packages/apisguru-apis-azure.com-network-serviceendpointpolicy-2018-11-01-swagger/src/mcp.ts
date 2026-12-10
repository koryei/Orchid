import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Service Endpoint Policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-serviceendpointpolicy-2018-11-01-swagger";
const SERVER_VERSION = "2018-11-01";

const subscriptionId = z.string().min(1).describe("The Azure subscription id that owns the resource");
const resourceGroupName = z.string().min(1).describe("The resource group holding the resource");
const serviceEndpointPolicyName = z.string().min(1).describe("The service endpoint policy name");
const serviceEndpointPolicyDefinitionName = z
  .string()
  .min(1)
  .describe("The service endpoint policy definition name");
const tags = z.record(z.string()).describe("Resource tags");

const subscriptionOnly = z.object({ subscriptionId }).strict();

const resourceGroupOnly = z.object({ subscriptionId, resourceGroupName }).strict();

const policyPath = z.object({ subscriptionId, resourceGroupName, serviceEndpointPolicyName }).strict();

const getPolicySchema = policyPath
  .extend({ expand: z.string().min(1).optional().describe("Expands referenced resources") })
  .strict();

const policyDefinitionPath = policyPath.extend({ serviceEndpointPolicyDefinitionName }).strict();

const updatePolicySchema = policyPath.extend({ tags: tags.optional() }).strict();

const definitionProperties = z
  .object({
    description: z.string().optional(),
    provisioningState: z.string().optional(),
    service: z.string().optional(),
    serviceResources: z.array(z.string()).optional(),
  })
  .strict();

const definitionBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: definitionProperties.optional(),
  })
  .strict();

const policyProperties = z
  .object({
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    serviceEndpointPolicyDefinitions: z.array(definitionBody).optional(),
    subnets: z.array(z.object({ id: z.string().optional(), name: z.string().optional() }).strict()).optional(),
  })
  .strict();

const policyBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: tags.optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: policyProperties.optional(),
  })
  .strict();

const createPolicySchema = policyPath.extend({ body: policyBody }).strict();

const createDefinitionSchema = policyDefinitionPath.extend({ body: definitionBody }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
      description:
        "Gets all the service endpoint policies in a subscription (ServiceEndpointPolicies_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      operationId: "ServiceEndpointPolicies_List",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, async (parsed) =>
          client.listServiceEndpointPolicies(parsed.subscriptionId)
        ),
    },
    {
      name: "service_endpoint_policies_list_by_resource_group",
      description:
        "Gets all service endpoint policies in a resource group (ServiceEndpointPolicies_ListByResourceGroup).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      operationId: "ServiceEndpointPolicies_ListByResourceGroup",
      inputSchema: resourceGroupOnly,
      handler: (input) =>
        run(resourceGroupOnly, input, async (parsed) =>
          client.listServiceEndpointPoliciesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "service_endpoint_policies_delete",
      description: "Deletes the specified service endpoint policy (ServiceEndpointPolicies_Delete).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Delete",
      inputSchema: policyPath,
      handler: (input) =>
        run(policyPath, input, async (parsed) =>
          client.deleteServiceEndpointPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName
          )
        ),
    },
    {
      name: "service_endpoint_policies_get",
      description:
        "Gets the specified service endpoint policy in a resource group (ServiceEndpointPolicies_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Get",
      inputSchema: getPolicySchema,
      handler: (input) =>
        run(getPolicySchema, input, async (parsed) =>
          client.getServiceEndpointPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            { expand: parsed.expand }
          )
        ),
    },
    {
      name: "service_endpoint_policies_update",
      description: "Updates the tags of a service endpoint policy (ServiceEndpointPolicies_Update).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Update",
      inputSchema: updatePolicySchema,
      handler: (input) =>
        run(updatePolicySchema, input, async (parsed) =>
          client.updateServiceEndpointPolicyTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            { tags: parsed.tags }
          )
        ),
    },
    {
      name: "service_endpoint_policies_create_or_update",
      description: "Creates or updates a service endpoint policy (ServiceEndpointPolicies_CreateOrUpdate).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_CreateOrUpdate",
      inputSchema: createPolicySchema,
      handler: (input) =>
        run(createPolicySchema, input, async (parsed) =>
          client.createOrUpdateServiceEndpointPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.body
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_list",
      description:
        "Gets all service endpoint policy definitions of a service endpoint policy (ServiceEndpointPolicyDefinitions_ListByResourceGroup).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions",
      operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
      inputSchema: policyPath,
      handler: (input) =>
        run(policyPath, input, async (parsed) =>
          client.listServiceEndpointPolicyDefinitions(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_delete",
      description: "Deletes a service endpoint policy definition (ServiceEndpointPolicyDefinitions_Delete).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_Delete",
      inputSchema: policyDefinitionPath,
      handler: (input) =>
        run(policyDefinitionPath, input, async (parsed) =>
          client.deleteServiceEndpointPolicyDefinition(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.serviceEndpointPolicyDefinitionName
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_get",
      description: "Gets a service endpoint policy definition (ServiceEndpointPolicyDefinitions_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_Get",
      inputSchema: policyDefinitionPath,
      handler: (input) =>
        run(policyDefinitionPath, input, async (parsed) =>
          client.getServiceEndpointPolicyDefinition(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.serviceEndpointPolicyDefinitionName
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_create_or_update",
      description:
        "Creates or updates a service endpoint policy definition (ServiceEndpointPolicyDefinitions_CreateOrUpdate).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate",
      inputSchema: createDefinitionSchema,
      handler: (input) =>
        run(createDefinitionSchema, input, async (parsed) =>
          client.createOrUpdateServiceEndpointPolicyDefinition(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.serviceEndpointPolicyDefinitionName,
            parsed.body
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
