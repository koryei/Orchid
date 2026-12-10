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

/** Semantic MCP server exposing every operation of the Service Endpoint Policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-serviceendpointpolicy-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the id configured on the client");

const resourceGroupName = z.string().min(1).describe("Name of the Azure resource group");

const serviceEndpointPolicyName = z.string().min(1).describe("Name of the service endpoint policy");

const serviceEndpointPolicyDefinitionName = z
  .string()
  .min(1)
  .describe("Name of the service endpoint policy definition");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a flat string map")
  .optional();

const definitionPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Description of the rule (max 140 chars)"),
    service: z.string().optional().describe("Service endpoint name, e.g. Microsoft.Storage"),
    serviceResources: z
      .array(z.string())
      .optional()
      .describe("List of service resources the definition applies to"),
    provisioningState: z.string().optional().describe("Read-only provisioning state"),
  })
  .strict();

const policyDefinitionSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: definitionPropertiesSchema.optional(),
  })
  .strict();

const policyPropertiesSchema = z
  .object({
    provisioningState: z.string().optional().describe("Read-only provisioning state"),
    resourceGuid: z.string().optional().describe("Read-only resource GUID"),
    serviceEndpointPolicyDefinitions: z.array(policyDefinitionSchema).optional(),
    subnets: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
  })
  .strict();

const policySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: policyPropertiesSchema.optional(),
  })
  .strict();

const tagsBodySchema = z
  .object({ tags: z.record(z.string()).optional().describe("Tags to apply to the resource") })
  .strict();

const subscriptionScope = z.object({ subscriptionId }).strict();

const groupScope = z.object({ subscriptionId, resourceGroupName }).strict();

const policyScope = z
  .object({ subscriptionId, resourceGroupName, serviceEndpointPolicyName })
  .strict();

const policyGetScope = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    expand: z.string().optional().describe("Expands referenced resources ($expand)"),
  })
  .strict();

const definitionScope = z
  .object({ subscriptionId, resourceGroupName, serviceEndpointPolicyName, serviceEndpointPolicyDefinitionName })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "OK" }] };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "service_endpoint_policies_list",
      description:
        "Gets all the service endpoint policies in a subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      operationId: "ServiceEndpointPolicies_List",
      inputSchema: subscriptionScope,
      handler: (input) =>
        run(subscriptionScope, input, async (parsed) =>
          client.listServiceEndpointPolicies({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "service_endpoint_policies_list_by_resource_group",
      description:
        "Gets all service endpoint policies in a resource group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      operationId: "serviceEndpointPolicies_ListByResourceGroup",
      inputSchema: groupScope,
      handler: (input) =>
        run(groupScope, input, async (parsed) =>
          client.listServiceEndpointPoliciesByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "service_endpoint_policies_delete",
      description:
        "Deletes the specified service endpoint policy. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Delete",
      inputSchema: policyScope,
      handler: (input) =>
        run(policyScope, input, async (parsed) => {
          await client.deleteServiceEndpointPolicy(parsed);
          return undefined;
        }),
    },
    {
      name: "service_endpoint_policies_get",
      description:
        "Gets the specified service endpoint policy in a resource group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Get",
      inputSchema: policyGetScope,
      handler: (input) =>
        run(policyGetScope, input, async (parsed): Promise<ServiceEndpointPolicy> =>
          client.getServiceEndpointPolicy(parsed)
        ),
    },
    {
      name: "service_endpoint_policies_update",
      description:
        "Updates the tags of a service endpoint policy. PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Update",
      inputSchema: policyScope.extend({ tags: tagsSchema }),
      handler: (input) => {
        const schema = policyScope.extend({ tags: tagsSchema });
        return run(schema, input, async (parsed): Promise<ServiceEndpointPolicy> => {
          const body: TagsObject = { tags: parsed.tags };
          return client.updateServiceEndpointPolicy(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            },
            body
          );
        });
      },
    },
    {
      name: "service_endpoint_policies_create_or_update",
      description:
        "Creates or updates a service endpoint policy. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_CreateOrUpdate",
      inputSchema: policyScope.extend({ policy: policySchema }),
      handler: (input) => {
        const schema = policyScope.extend({ policy: policySchema });
        return run(schema, input, async (parsed): Promise<ServiceEndpointPolicy> =>
          client.createOrUpdateServiceEndpointPolicy(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            },
            parsed.policy as ServiceEndpointPolicy
          )
        );
      },
    },
    {
      name: "service_endpoint_policy_definitions_list",
      description:
        "Gets all service endpoint policy definitions in a service endpoint policy. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions",
      operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
      inputSchema: policyScope,
      handler: (input) =>
        run(policyScope, input, async (parsed) =>
          client.listServiceEndpointPolicyDefinitions(parsed)
        ),
    },
    {
      name: "service_endpoint_policy_definitions_delete",
      description:
        "Deletes a service endpoint policy definition. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_Delete",
      inputSchema: definitionScope,
      handler: (input) =>
        run(definitionScope, input, async (parsed) => {
          await client.deleteServiceEndpointPolicyDefinition(parsed);
          return undefined;
        }),
    },
    {
      name: "service_endpoint_policy_definitions_get",
      description:
        "Gets a service endpoint policy definition. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_Get",
      inputSchema: definitionScope,
      handler: (input) =>
        run(definitionScope, input, async (parsed): Promise<ServiceEndpointPolicyDefinition> =>
          client.getServiceEndpointPolicyDefinition(parsed)
        ),
    },
    {
      name: "service_endpoint_policy_definitions_create_or_update",
      description:
        "Creates or updates a service endpoint policy definition. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate",
      inputSchema: definitionScope.extend({ definition: policyDefinitionSchema }),
      handler: (input) => {
        const schema = definitionScope.extend({ definition: policyDefinitionSchema });
        return run(schema, input, async (parsed): Promise<ServiceEndpointPolicyDefinition> =>
          client.createOrUpdateServiceEndpointPolicyDefinition(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
              serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
            },
            parsed.definition as ServiceEndpointPolicyDefinition
          )
        );
      },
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
