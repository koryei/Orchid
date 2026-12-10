import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ServiceEndpointPolicy,
  type ServiceEndpointPolicyDefinition,
  type ServiceEndpointPolicyDefinitionListResult,
  type ServiceEndpointPolicyListResult,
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

/** Semantic MCP server exposing every operation of the Service Endpoint Policy provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-serviceendpointpolicy-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_SCOPE = "/subscriptions/{subscriptionId}";
const POLICY_COLLECTION =
  `${SUBSCRIPTION_SCOPE}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies`;
const POLICY_ITEM = `${POLICY_COLLECTION}/{serviceEndpointPolicyName}`;
const DEFINITION_COLLECTION = `${POLICY_ITEM}/serviceEndpointPolicyDefinitions`;
const DEFINITION_ITEM = `${DEFINITION_COLLECTION}/{serviceEndpointPolicyDefinitionName}`;
const SUBSCRIPTION_POLICIES = `${SUBSCRIPTION_SCOPE}/providers/Microsoft.Network/ServiceEndpointPolicies`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const policyNameSchema = z.string().min(1).describe("The name of the service endpoint policy");

const definitionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the service endpoint policy definition");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a string-to-string map");

const policyBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    etag: z.string().optional().describe("A unique read-only string for the resource"),
    properties: z
      .object({
        serviceEndpointPolicyDefinitions: z
          .array(
            z
              .object({
                id: z.string().optional(),
                name: z.string().optional(),
                etag: z.string().optional(),
                properties: z
                  .object({
                    description: z.string().optional(),
                    service: z.string().optional(),
                    serviceResources: z.array(z.string()).optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Service endpoint policy resource payload");

const definitionBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        description: z.string().optional(),
        service: z.string().optional(),
        serviceResources: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Service endpoint policy definition resource payload");

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyScopeSchema = z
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

const policyBodyInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    body: policyBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyTagsInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    body: z
      .object({ tags: tagsSchema.optional() })
      .strict()
      .describe("Tags object for patch operations"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    serviceEndpointPolicyDefinitionName: definitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionBodyInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    serviceEndpointPolicyDefinitionName: definitionNameSchema,
    body: definitionBodySchema,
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
      name: "service_endpoint_policies_list",
      description: `Gets all the service endpoint policies in a subscription from GET ${SUBSCRIPTION_POLICIES}.`,
      method: "GET",
      path: SUBSCRIPTION_POLICIES,
      operationId: "ServiceEndpointPolicies_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<ServiceEndpointPolicyListResult> =>
          client.serviceEndpointPoliciesList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "service_endpoint_policies_list_by_resource_group",
      description: `Gets all service endpoint policies in a resource group from GET ${POLICY_COLLECTION}.`,
      method: "GET",
      path: POLICY_COLLECTION,
      operationId: "ServiceEndpointPolicies_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<ServiceEndpointPolicyListResult> =>
          client.serviceEndpointPoliciesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "service_endpoint_policies_get",
      description: `Gets the specified service endpoint policy from GET ${POLICY_ITEM}.`,
      method: "GET",
      path: POLICY_ITEM,
      operationId: "ServiceEndpointPolicies_Get",
      inputSchema: policyGetSchema,
      handler: (input) =>
        run(policyGetSchema, input, async (parsed): Promise<ServiceEndpointPolicy> =>
          client.serviceEndpointPoliciesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "service_endpoint_policies_create_or_update",
      description: `Creates or updates a service endpoint policy from PUT ${POLICY_ITEM}.`,
      method: "PUT",
      path: POLICY_ITEM,
      operationId: "ServiceEndpointPolicies_CreateOrUpdate",
      inputSchema: policyBodyInputSchema,
      handler: (input) =>
        run(policyBodyInputSchema, input, async (parsed): Promise<ServiceEndpointPolicy> =>
          client.serviceEndpointPoliciesCreateOrUpdate(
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
      description: `Updates service endpoint policy tags from PATCH ${POLICY_ITEM}.`,
      method: "PATCH",
      path: POLICY_ITEM,
      operationId: "ServiceEndpointPolicies_Update",
      inputSchema: policyTagsInputSchema,
      handler: (input) =>
        run(policyTagsInputSchema, input, async (parsed): Promise<ServiceEndpointPolicy> =>
          client.serviceEndpointPoliciesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
              apiVersion: parsed.apiVersion,
            },
            { tags: parsed.body.tags }
          )
        ),
    },
    {
      name: "service_endpoint_policies_delete",
      description: `Deletes the specified service endpoint policy from DELETE ${POLICY_ITEM}.`,
      method: "DELETE",
      path: POLICY_ITEM,
      operationId: "ServiceEndpointPolicies_Delete",
      inputSchema: policyScopeSchema,
      handler: (input) =>
        run(policyScopeSchema, input, async (parsed): Promise<undefined> =>
          client.serviceEndpointPoliciesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "service_endpoint_policy_definitions_list_by_resource_group",
      description: `Gets all service endpoint policy definitions in a policy from GET ${DEFINITION_COLLECTION}.`,
      method: "GET",
      path: DEFINITION_COLLECTION,
      operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
      inputSchema: policyScopeSchema,
      handler: (input) =>
        run(
          policyScopeSchema,
          input,
          async (parsed): Promise<ServiceEndpointPolicyDefinitionListResult> =>
            client.serviceEndpointPolicyDefinitionsListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "service_endpoint_policy_definitions_get",
      description: `Gets one service endpoint policy definition from GET ${DEFINITION_ITEM}.`,
      method: "GET",
      path: DEFINITION_ITEM,
      operationId: "ServiceEndpointPolicyDefinitions_Get",
      inputSchema: definitionScopeSchema,
      handler: (input) =>
        run(definitionScopeSchema, input, async (parsed): Promise<ServiceEndpointPolicyDefinition> =>
          client.serviceEndpointPolicyDefinitionsGet({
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
      description: `Creates or updates a service endpoint policy definition from PUT ${DEFINITION_ITEM}.`,
      method: "PUT",
      path: DEFINITION_ITEM,
      operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate",
      inputSchema: definitionBodyInputSchema,
      handler: (input) =>
        run(definitionBodyInputSchema, input, async (parsed): Promise<ServiceEndpointPolicyDefinition> =>
          client.serviceEndpointPolicyDefinitionsCreateOrUpdate(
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
      description: `Deletes a service endpoint policy definition from DELETE ${DEFINITION_ITEM}.`,
      method: "DELETE",
      path: DEFINITION_ITEM,
      operationId: "ServiceEndpointPolicyDefinitions_Delete",
      inputSchema: definitionScopeSchema,
      handler: (input) =>
        run(definitionScopeSchema, input, async (parsed): Promise<undefined> =>
          client.serviceEndpointPolicyDefinitionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
            serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
            apiVersion: parsed.apiVersion,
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
