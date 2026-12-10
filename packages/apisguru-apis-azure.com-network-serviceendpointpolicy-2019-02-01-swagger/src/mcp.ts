import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ServiceEndpointPolicy,
  type ServiceEndpointPolicyDefinition,
  type ServiceEndpointPolicyDefinitionListResult,
  type ServiceEndpointPolicyListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-serviceendpointpolicy-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const policyPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}";
const definitionsPath = `${policyPath}/serviceEndpointPolicyDefinitions`;
const definitionPath = `${definitionsPath}/{serviceEndpointPolicyDefinitionName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const serviceEndpointPolicyName = z.string().min(1).describe("The name of the service endpoint policy");
const serviceEndpointPolicyDefinitionName = z
  .string()
  .min(1)
  .describe("The name of the service endpoint policy definition");
const apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2019-02-01");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const policyDefinitionPropertiesSchema = z
  .object({
    description: z.string().max(140).optional().describe("A description for this rule, restricted to 140 chars"),
    service: z.string().optional().describe("Service endpoint name"),
    serviceResources: z.array(z.string()).optional().describe("A list of service resources"),
  })
  .strict();

const policyDefinitionSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: policyDefinitionPropertiesSchema.optional(),
  })
  .strict();

const policyPropertiesSchema = z
  .object({
    serviceEndpointPolicyDefinitions: z
      .array(policyDefinitionSchema)
      .optional()
      .describe("A collection of service endpoint policy definitions of the service endpoint policy"),
  })
  .strict();

const policySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: policyPropertiesSchema.optional(),
  })
  .strict();

const listAllSchema = z
  .object({
    subscriptionId,
    apiVersion,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    apiVersion,
  })
  .strict();

const policyRefSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    apiVersion,
  })
  .strict();

const getPolicySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    apiVersion,
    expand: z.string().optional().describe("Expands referenced resources"),
  })
  .strict();

const putPolicySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    apiVersion,
    body: policySchema.describe("Parameters supplied to the create or update service endpoint policy operation"),
  })
  .strict();

const patchPolicySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    apiVersion,
    body: z
      .object({ tags: tagsSchema.optional() })
      .strict()
      .describe("Parameters supplied to update service endpoint policy tags"),
  })
  .strict();

const definitionRefSchema = z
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
    apiVersion,
    body: policyDefinitionSchema.describe(
      "Parameters supplied to the create or update service endpoint policy definition operation"
    ),
  })
  .strict();

const ACCEPTED = { status: "accepted" };

function textResult(data: unknown): McpToolResult {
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
        "Gets all the service endpoint policies in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      operationId: "ServiceEndpointPolicies_List",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<ServiceEndpointPolicyListResult> =>
          client.listServiceEndpointPolicies(parsed.subscriptionId)
        ),
    },
    {
      name: "service_endpoint_policies_list_by_resource_group",
      description:
        "Gets all service endpoint policies in a resource group from GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      operationId: "ServiceEndpointPolicies_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<ServiceEndpointPolicyListResult> =>
          client.listServiceEndpointPoliciesByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "service_endpoint_policies_get",
      description: "Gets the specified service endpoint policy in a resource group.",
      method: "GET",
      path: policyPath,
      operationId: "ServiceEndpointPolicies_Get",
      inputSchema: getPolicySchema,
      handler: (input) =>
        run(getPolicySchema, input, async (parsed): Promise<ServiceEndpointPolicy> =>
          client.getServiceEndpointPolicy({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "service_endpoint_policies_create_or_update",
      description: "Creates or updates a service endpoint policy (long-running operation).",
      method: "PUT",
      path: policyPath,
      operationId: "ServiceEndpointPolicies_CreateOrUpdate",
      inputSchema: putPolicySchema,
      handler: (input) =>
        run(putPolicySchema, input, async (parsed): Promise<ServiceEndpointPolicy> =>
          client.createOrUpdateServiceEndpointPolicy(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "service_endpoint_policies_update",
      description: "Updates service endpoint policy tags (long-running operation).",
      method: "PATCH",
      path: policyPath,
      operationId: "ServiceEndpointPolicies_Update",
      inputSchema: patchPolicySchema,
      handler: (input) =>
        run(patchPolicySchema, input, async (parsed): Promise<ServiceEndpointPolicy> => {
          const tags: TagsObject = parsed.body.tags === undefined ? {} : { tags: parsed.body.tags };
          return client.updateServiceEndpointPolicyTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
              apiVersion: parsed.apiVersion,
            },
            tags
          );
        }),
    },
    {
      name: "service_endpoint_policies_delete",
      description: "Deletes the specified service endpoint policy (long-running operation).",
      method: "DELETE",
      path: policyPath,
      operationId: "ServiceEndpointPolicies_Delete",
      inputSchema: policyRefSchema,
      handler: (input) =>
        run(policyRefSchema, input, async (parsed): Promise<unknown> => {
          await client.deleteServiceEndpointPolicy({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            apiVersion: parsed.apiVersion,
          });
          return ACCEPTED;
        }),
    },
    {
      name: "service_endpoint_policy_definitions_list_by_resource_group",
      description: "Gets all service endpoint policy definitions in a service endpoint policy.",
      method: "GET",
      path: definitionsPath,
      operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
      inputSchema: policyRefSchema,
      handler: (input) =>
        run(policyRefSchema, input, async (parsed): Promise<ServiceEndpointPolicyDefinitionListResult> =>
          client.listServiceEndpointPolicyDefinitions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "service_endpoint_policy_definitions_get",
      description: "Gets the specified service endpoint policy definition from a service endpoint policy.",
      method: "GET",
      path: definitionPath,
      operationId: "ServiceEndpointPolicyDefinitions_Get",
      inputSchema: definitionRefSchema,
      handler: (input) =>
        run(definitionRefSchema, input, async (parsed): Promise<ServiceEndpointPolicyDefinition> =>
          client.getServiceEndpointPolicyDefinition({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "service_endpoint_policy_definitions_create_or_update",
      description: "Creates or updates a service endpoint policy definition (long-running operation).",
      method: "PUT",
      path: definitionPath,
      operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate",
      inputSchema: putDefinitionSchema,
      handler: (input) =>
        run(putDefinitionSchema, input, async (parsed): Promise<ServiceEndpointPolicyDefinition> =>
          client.createOrUpdateServiceEndpointPolicyDefinition(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
              serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_delete",
      description: "Deletes the specified service endpoint policy definition (long-running operation).",
      method: "DELETE",
      path: definitionPath,
      operationId: "ServiceEndpointPolicyDefinitions_Delete",
      inputSchema: definitionRefSchema,
      handler: (input) =>
        run(definitionRefSchema, input, async (parsed): Promise<unknown> => {
          await client.deleteServiceEndpointPolicyDefinition({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
            apiVersion: parsed.apiVersion,
          });
          return ACCEPTED;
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
