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

/** Semantic MCP server exposing every operation of the Azure Network Service Endpoint Policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-serviceendpointpolicy-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_POLICIES =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies";
const RESOURCE_GROUP_POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies";
const POLICY_PATH = `${RESOURCE_GROUP_POLICIES}/{serviceEndpointPolicyName}`;
const DEFINITIONS_PATH = `${POLICY_PATH}/serviceEndpointPolicyDefinitions`;
const DEFINITION_PATH = `${DEFINITIONS_PATH}/{serviceEndpointPolicyDefinitionName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-04-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const policyNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the service endpoint policy");

const definitionNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the service endpoint policy definition");

const policyDefinitionPropertiesSchema = z
  .object({
    description: z.string().max(140).optional().describe("A description for this rule"),
    provisioningState: z.string().optional().describe("The provisioning state of the definition"),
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
    provisioningState: z.string().optional().describe("The provisioning state of the policy"),
    resourceGuid: z.string().optional().describe("The resource GUID property of the policy resource"),
    serviceEndpointPolicyDefinitions: z.array(policyDefinitionSchema).optional(),
    subnets: z.array(z.object({ id: z.string().optional(), name: z.string().optional() }).strict()).optional(),
  })
  .strict();

const policySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: policyPropertiesSchema.optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    expand: z.string().optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    parameters: policySchema.describe("Parameters supplied to the create or update operation"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const tagsBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    parameters: tagsObjectSchema.describe("Parameters supplied to update tags"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    serviceEndpointPolicyDefinitionName: definitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    serviceEndpointPolicyDefinitionName: definitionNameSchema,
    parameters: policyDefinitionSchema.describe("Parameters supplied to the create or update operation"),
    apiVersion: apiVersionSchema,
  })
  .strict();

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
  const policyPath = (p: { resourceGroupName: string; serviceEndpointPolicyName: string }): PolicyPathParts => ({
    resourceGroupName: p.resourceGroupName,
    serviceEndpointPolicyName: p.serviceEndpointPolicyName,
  });

  return [
    {
      name: "service_endpoint_policies_list",
      description: "Gets all the service endpoint policies in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_POLICIES,
      operationId: "ServiceEndpointPolicies_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ServiceEndpointPolicyListResult> =>
          client.listServiceEndpointPolicies({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "service_endpoint_policies_list_by_resource_group",
      description: "Gets all service endpoint policies in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_POLICIES,
      operationId: "ServiceEndpointPolicies_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ServiceEndpointPolicyListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "service_endpoint_policies_delete",
      description: "Deletes the specified service endpoint policy (long running operation).",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "ServiceEndpointPolicies_Delete",
      inputSchema: policyInputSchema,
      handler: (input) =>
        run(policyInputSchema, input, async (parsed): Promise<null> => {
          await client.deletePolicy(policyPath(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "service_endpoint_policies_get",
      description: "Gets the specified service endpoint policy in a specified resource group.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "ServiceEndpointPolicies_Get",
      inputSchema: policyGetSchema,
      handler: (input) =>
        run(policyGetSchema, input, async (parsed): Promise<ServiceEndpointPolicy> =>
          client.get(policyPath(parsed), { apiVersion: parsed.apiVersion, expand: parsed.expand })
        ),
    },
    {
      name: "service_endpoint_policies_update",
      description: "Updates service endpoint policy tags (long running operation).",
      method: "PATCH",
      path: POLICY_PATH,
      operationId: "ServiceEndpointPolicies_Update",
      inputSchema: tagsBodySchema,
      handler: (input) =>
        run(tagsBodySchema, input, async (parsed): Promise<ServiceEndpointPolicy> => {
          const body: TagsObject = parsed.parameters;
          return client.update(policyPath(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "service_endpoint_policies_create_or_update",
      description: "Creates or updates a service endpoint policy (long running operation).",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "ServiceEndpointPolicies_CreateOrUpdate",
      inputSchema: policyBodySchema,
      handler: (input) =>
        run(policyBodySchema, input, async (parsed): Promise<ServiceEndpointPolicy> => {
          const body: ServiceEndpointPolicy = parsed.parameters;
          return client.createOrUpdate(policyPath(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "service_endpoint_policy_definitions_list_by_resource_group",
      description: "Gets all service endpoint policy definitions in a service endpoint policy.",
      method: "GET",
      path: DEFINITIONS_PATH,
      operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
      inputSchema: policyInputSchema,
      handler: (input) =>
        run(
          policyInputSchema,
          input,
          async (parsed): Promise<ServiceEndpointPolicyDefinitionListResult> =>
            client.listDefinitions(policyPath(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "service_endpoint_policy_definitions_delete",
      description: "Deletes the specified service endpoint policy definition (long running operation).",
      method: "DELETE",
      path: DEFINITION_PATH,
      operationId: "ServiceEndpointPolicyDefinitions_Delete",
      inputSchema: definitionInputSchema,
      handler: (input) =>
        run(definitionInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteDefinition(
            {
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
              serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "service_endpoint_policy_definitions_get",
      description: "Get the specified service endpoint policy definition from a service endpoint policy.",
      method: "GET",
      path: DEFINITION_PATH,
      operationId: "ServiceEndpointPolicyDefinitions_Get",
      inputSchema: definitionInputSchema,
      handler: (input) =>
        run(definitionInputSchema, input, async (parsed): Promise<ServiceEndpointPolicyDefinition> =>
          client.getDefinition(
            {
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
              serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_endpoint_policy_definitions_create_or_update",
      description: "Creates or updates a service endpoint policy definition (long running operation).",
      method: "PUT",
      path: DEFINITION_PATH,
      operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate",
      inputSchema: definitionBodySchema,
      handler: (input) =>
        run(definitionBodySchema, input, async (parsed): Promise<ServiceEndpointPolicyDefinition> => {
          const body: ServiceEndpointPolicyDefinition = parsed.parameters;
          return client.createOrUpdateDefinition(
            {
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
              serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
  ];
}

interface PolicyPathParts {
  readonly resourceGroupName: string;
  readonly serviceEndpointPolicyName: string;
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
