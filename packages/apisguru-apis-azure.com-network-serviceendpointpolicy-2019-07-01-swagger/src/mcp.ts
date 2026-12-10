import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure service endpoint policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-serviceendpointpolicy-2019-07-01-swagger";
const SERVER_VERSION = "2019-07-01";

/** Azure subscription GUID-shaped identifier (also accepts the documented `subid` example). */
const subscriptionId = z
  .string()
  .min(1)
  .max(128)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group.");

const serviceEndpointPolicyName = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the service endpoint policy.");

const serviceEndpointPolicyDefinitionName = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the service endpoint policy definition.");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version overriding the default 2019-07-01.");

const tags = z
  .record(z.string())
  .describe("Resource tags as a flat string map, e.g. { env: 'prod' }.");

const policyDefinitionBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z
      .object({
        description: z.string().max(140).optional().describe("A description for this rule. Restricted to 140 chars."),
        service: z.string().optional().describe("Service endpoint name."),
        serviceResources: z.array(z.string()).optional().describe("A list of service resources."),
      })
      .strict()
      .optional()
      .describe("Service Endpoint policy definition resource."),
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
        serviceEndpointPolicyDefinitions: z
          .array(policyDefinitionBody)
          .optional()
          .describe("A collection of service endpoint policy definitions of the service endpoint policy."),
      })
      .strict()
      .optional()
      .describe("Service Endpoint Policy resource properties."),
  })
  .strict();

const listInSubscription = z.object({ subscriptionId, apiVersion }).strict();

const listInResourceGroup = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const getPolicy = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    expand: z.string().optional().describe("Expands referenced resources."),
    apiVersion,
  })
  .strict();

const writePolicy = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    body: policyBody.describe("Parameters supplied to the create or update service endpoint policy operation."),
    waitForCompletion: z
      .boolean()
      .optional()
      .describe("Poll the Azure-AsyncOperation receipt until the long-running operation completes."),
    apiVersion,
  })
  .strict();

const patchPolicy = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    tags,
    waitForCompletion: z
      .boolean()
      .optional()
      .describe("Poll the Azure-AsyncOperation receipt until the long-running operation completes."),
    apiVersion,
  })
  .strict();

const deletePolicy = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    waitForCompletion: z
      .boolean()
      .optional()
      .describe("Poll the Location receipt until the long-running operation completes."),
    apiVersion,
  })
  .strict();

const listDefinitions = z
  .object({ subscriptionId, resourceGroupName, serviceEndpointPolicyName, apiVersion })
  .strict();

const getDefinition = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    serviceEndpointPolicyDefinitionName,
    apiVersion,
  })
  .strict();

const writeDefinition = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    serviceEndpointPolicyDefinitionName,
    body: policyDefinitionBody.describe(
      "Parameters supplied to the create or update service endpoint policy definition operation."
    ),
    waitForCompletion: z
      .boolean()
      .optional()
      .describe("Poll the Azure-AsyncOperation receipt until the long-running operation completes."),
    apiVersion,
  })
  .strict();

const deleteDefinition = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceEndpointPolicyName,
    serviceEndpointPolicyDefinitionName,
    waitForCompletion: z
      .boolean()
      .optional()
      .describe("Poll the Location receipt until the long-running operation completes."),
    apiVersion,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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
        "Gets all the service endpoint policies in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      operationId: "ServiceEndpointPolicies_List",
      inputSchema: listInSubscription,
      handler: (input) =>
        run(listInSubscription, input, (parsed) =>
          client.listServiceEndpointPolicies(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "service_endpoint_policies_list_by_resource_group",
      description:
        "Gets all service endpoint policies in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      operationId: "ServiceEndpointPolicies_ListByResourceGroup",
      inputSchema: listInResourceGroup,
      handler: (input) =>
        run(listInResourceGroup, input, (parsed) =>
          client.listServiceEndpointPoliciesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "service_endpoint_policies_get",
      description:
        "Gets the specified service endpoint policy in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Get",
      inputSchema: getPolicy,
      handler: (input) =>
        run(getPolicy, input, (parsed) =>
          client.getServiceEndpointPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            { expand: parsed.expand, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policies_create_or_update",
      description:
        "Creates or updates a service endpoint policy from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_CreateOrUpdate",
      inputSchema: writePolicy,
      handler: (input) =>
        run(writePolicy, input, (parsed) =>
          client.createOrUpdateServiceEndpointPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.body as ServiceEndpointPolicy,
            { waitForCompletion: parsed.waitForCompletion, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policies_update",
      description:
        "Updates service endpoint policy tags from PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Update",
      inputSchema: patchPolicy,
      handler: (input) =>
        run(patchPolicy, input, (parsed) =>
          client.updateServiceEndpointPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.tags,
            { waitForCompletion: parsed.waitForCompletion, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policies_delete",
      description:
        "Deletes the specified service endpoint policy from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      operationId: "ServiceEndpointPolicies_Delete",
      inputSchema: deletePolicy,
      handler: (input) =>
        run(deletePolicy, input, async (parsed): Promise<string> => {
          await client.deleteServiceEndpointPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            { waitForCompletion: parsed.waitForCompletion, apiVersion: parsed.apiVersion }
          );
          return "deleted";
        }),
    },
    {
      name: "service_endpoint_policy_definitions_list_by_resource_group",
      description:
        "Gets all service endpoint policy definitions in a service endpoint policy from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions",
      operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
      inputSchema: listDefinitions,
      handler: (input) =>
        run(listDefinitions, input, (parsed) =>
          client.listServiceEndpointPolicyDefinitions(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_get",
      description:
        "Gets the specified service endpoint policy definition from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_Get",
      inputSchema: getDefinition,
      handler: (input) =>
        run(getDefinition, input, (parsed) =>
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
      description:
        "Creates or updates a service endpoint policy definition from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate",
      inputSchema: writeDefinition,
      handler: (input) =>
        run(writeDefinition, input, (parsed) =>
          client.createOrUpdateServiceEndpointPolicyDefinition(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.serviceEndpointPolicyDefinitionName,
            parsed.body as ServiceEndpointPolicyDefinition,
            { waitForCompletion: parsed.waitForCompletion, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_delete",
      description:
        "Deletes the specified service endpoint policy definition from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      operationId: "ServiceEndpointPolicyDefinitions_Delete",
      inputSchema: deleteDefinition,
      handler: (input) =>
        run(deleteDefinition, input, async (parsed): Promise<string> => {
          await client.deleteServiceEndpointPolicyDefinition(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serviceEndpointPolicyName,
            parsed.serviceEndpointPolicyDefinitionName,
            { waitForCompletion: parsed.waitForCompletion, apiVersion: parsed.apiVersion }
          );
          return "deleted";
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
