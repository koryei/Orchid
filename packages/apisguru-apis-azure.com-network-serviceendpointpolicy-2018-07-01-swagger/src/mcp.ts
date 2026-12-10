import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ServiceEndpointPolicy,
  type ServiceEndpointPolicyDefinition,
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

/** Semantic MCP server exposing every operation of the Azure network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-serviceendpointpolicy-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client subscription id");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const policyPathFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceEndpointPolicyName: z.string().min(1).describe("The name of the service endpoint policy"),
};

const definitionPathFields = {
  ...policyPathFields,
  serviceEndpointPolicyDefinitionName: z
    .string()
    .min(1)
    .describe("The name of the service endpoint policy definition"),
};

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const policyPathSchema = z.object(policyPathFields).strict();

const definitionPathSchema = z.object(definitionPathFields).strict();

const getPolicySchema = z
  .object({
    ...policyPathFields,
    expand: z.string().min(1).optional().describe("Expands referenced resources"),
  })
  .strict();

const updatePolicySchema = z
  .object({
    ...policyPathFields,
    tags: z.record(z.string()).optional().describe("Resource tags to patch"),
  })
  .strict();

const policyBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const createPolicySchema = z
  .object({
    ...policyPathFields,
    body: policyBodySchema.describe("Parameters supplied to the create or update operation"),
  })
  .strict();

const definitionBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        description: z.string().optional(),
        provisioningState: z.string().optional(),
        service: z.string().optional(),
        serviceResources: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const createDefinitionSchema = z
  .object({
    ...definitionPathFields,
    body: definitionBodySchema.describe("Parameters supplied to the create or update operation"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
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
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; "))
    );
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
        "Gets all the service endpoint policies in a subscription (ServiceEndpointPolicies_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      operationId: "ServiceEndpointPolicies_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed) =>
          client.listServiceEndpointPolicies(parsed.subscriptionId)
        ),
    },
    {
      name: "service_endpoint_policies_list_by_resource_group",
      description:
        "Gets all service endpoint policies in a resource group (serviceEndpointPolicies_ListByResourceGroup).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      operationId: "serviceEndpointPolicies_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed) =>
          client.listByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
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
        run(getPolicySchema, input, (parsed) =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            expand: parsed.expand,
          })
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
        run(createPolicySchema, input, (parsed) =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            },
            parsed.body as ServiceEndpointPolicy
          )
        ),
    },
    {
      name: "service_endpoint_policies_update",
      description: "Updates service endpoint policy tags (ServiceEndpointPolicies_Update).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Update",
      inputSchema: updatePolicySchema,
      handler: (input) =>
        run(updatePolicySchema, input, (parsed) =>
          client.update(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            },
            { tags: parsed.tags }
          )
        ),
    },
    {
      name: "service_endpoint_policies_delete",
      description: "Deletes the specified service endpoint policy (ServiceEndpointPolicies_Delete).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Delete",
      inputSchema: policyPathSchema,
      handler: (input) =>
        run(policyPathSchema, input, async (parsed) => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
          });
          return undefined;
        }),
    },
    {
      name: "service_endpoint_policy_definitions_list",
      description:
        "Gets all service endpoint policy definitions in a service endpoint policy (ServiceEndpointPolicyDefinitions_ListByResourceGroup).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions",
      operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
      inputSchema: policyPathSchema,
      handler: (input) =>
        run(policyPathSchema, input, (parsed) =>
          client.listDefinitions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
          })
        ),
    },
    {
      name: "service_endpoint_policy_definitions_get",
      description:
        "Gets the specified service endpoint policy definition (ServiceEndpointPolicyDefinitions_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_Get",
      inputSchema: definitionPathSchema,
      handler: (input) =>
        run(definitionPathSchema, input, (parsed) =>
          client.getDefinition({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
          })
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
        run(createDefinitionSchema, input, (parsed) =>
          client.createOrUpdateDefinition(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
              serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
            },
            parsed.body as ServiceEndpointPolicyDefinition
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_delete",
      description:
        "Deletes the specified service endpoint policy definition (ServiceEndpointPolicyDefinitions_Delete).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_Delete",
      inputSchema: definitionPathSchema,
      handler: (input) =>
        run(definitionPathSchema, input, async (parsed) => {
          await client.deleteDefinition({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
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
