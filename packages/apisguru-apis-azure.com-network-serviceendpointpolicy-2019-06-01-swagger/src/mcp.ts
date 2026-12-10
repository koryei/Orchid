import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ServiceEndpointPolicy,
  type ServiceEndpointPolicyDefinition,
  type ServiceEndpointPolicyDefinitionListResult,
  type ServiceEndpointPolicyListResult,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the Service Endpoint Policies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-serviceendpointpolicy-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_POLICIES =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies";
const GROUP_POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies";
const POLICY_PATH = `${GROUP_POLICIES}/{serviceEndpointPolicyName}`;
const DEFINITIONS_PATH = `${POLICY_PATH}/serviceEndpointPolicyDefinitions`;
const DEFINITION_PATH = `${DEFINITIONS_PATH}/{serviceEndpointPolicyDefinitionName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group.");

const policyNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the service endpoint policy.");

const definitionNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the service endpoint policy definition.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-06-01).");

const expandSchema = z.string().optional().describe("Expands referenced resources.");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags.")
  .optional();

const definitionPropertiesSchema = z
  .object({
    description: z.string().max(140).optional().describe("A description for this rule. Restricted to 140 chars."),
    provisioningState: z.string().optional().describe("The provisioning state of the definition."),
    service: z.string().optional().describe("Service endpoint name."),
    serviceResources: z.array(z.string()).optional().describe("A list of service resources."),
  })
  .strict();

const definitionSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: definitionPropertiesSchema.optional(),
  })
  .strict();

const policyPropertiesSchema = z
  .object({
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    serviceEndpointPolicyDefinitions: z.array(definitionSchema).optional(),
    subnets: z.array(z.object({ id: z.string().optional() }).passthrough()).optional(),
  })
  .strict();

const policySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: tagsSchema,
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: policyPropertiesSchema.optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: tagsSchema,
  })
  .strict();

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyKeySchema = z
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
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyPatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    apiVersion: apiVersionSchema,
    body: tagsObjectSchema,
  })
  .strict();

const policyPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    apiVersion: apiVersionSchema,
    body: policySchema,
  })
  .strict();

const definitionKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    serviceEndpointPolicyDefinitionName: definitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceEndpointPolicyName: policyNameSchema,
    serviceEndpointPolicyDefinitionName: definitionNameSchema,
    apiVersion: apiVersionSchema,
    body: definitionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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
    return errorResult(new Error(parsed.error.message));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface PolicyKey {
  subscriptionId: string;
  resourceGroupName: string;
  serviceEndpointPolicyName: string;
}

interface DefinitionKey extends PolicyKey {
  serviceEndpointPolicyDefinitionName: string;
}

function policyParams(parsed: PolicyKey): PolicyKey {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceEndpointPolicyName: parsed.serviceEndpointPolicyName,
  };
}

function definitionParams(parsed: DefinitionKey): DefinitionKey {
  return {
    ...policyParams(parsed),
    serviceEndpointPolicyDefinitionName: parsed.serviceEndpointPolicyDefinitionName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_service_endpoint_policies",
      description: "Gets all the service endpoint policies in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_POLICIES,
      operationId: "ServiceEndpointPolicies_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(
          subscriptionListSchema,
          input,
          async (parsed): Promise<ServiceEndpointPolicyListResult> =>
            client.listServiceEndpointPolicies(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list_service_endpoint_policies_by_resource_group",
      description: "Gets all service endpoint Policies in a resource group.",
      method: "GET",
      path: GROUP_POLICIES,
      operationId: "ServiceEndpointPolicies_ListByResourceGroup",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(
          groupListSchema,
          input,
          async (parsed): Promise<ServiceEndpointPolicyListResult> =>
            client.listServiceEndpointPoliciesByResourceGroup(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "delete_service_endpoint_policy",
      description: "Deletes the specified service endpoint policy.",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "ServiceEndpointPolicies_Delete",
      inputSchema: policyKeySchema,
      handler: (input) =>
        run(policyKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteServiceEndpointPolicy(policyParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "get_service_endpoint_policy",
      description: "Gets the specified service Endpoint Policies in a specified resource group.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "ServiceEndpointPolicies_Get",
      inputSchema: policyGetSchema,
      handler: (input) =>
        run(
          policyGetSchema,
          input,
          async (parsed): Promise<ServiceEndpointPolicy> =>
            client.getServiceEndpointPolicy(policyParams(parsed), {
              apiVersion: parsed.apiVersion,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "update_service_endpoint_policy",
      description: "Updates service Endpoint Policies tags.",
      method: "PATCH",
      path: POLICY_PATH,
      operationId: "ServiceEndpointPolicies_Update",
      inputSchema: policyPatchSchema,
      handler: (input) =>
        run(
          policyPatchSchema,
          input,
          async (parsed): Promise<ServiceEndpointPolicy> =>
            client.updateServiceEndpointPolicy(policyParams(parsed), parsed.body as TagsObject, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "create_or_update_service_endpoint_policy",
      description: "Creates or updates a service Endpoint Policies.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "ServiceEndpointPolicies_CreateOrUpdate",
      inputSchema: policyPutSchema,
      handler: (input) =>
        run(
          policyPutSchema,
          input,
          async (parsed): Promise<ServiceEndpointPolicy> =>
            client.createOrUpdateServiceEndpointPolicy(
              policyParams(parsed),
              parsed.body as ServiceEndpointPolicy,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "list_service_endpoint_policy_definitions",
      description: "Gets all service endpoint policy definitions in a service end point policy.",
      method: "GET",
      path: DEFINITIONS_PATH,
      operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
      inputSchema: policyKeySchema,
      handler: (input) =>
        run(
          policyKeySchema,
          input,
          async (parsed): Promise<ServiceEndpointPolicyDefinitionListResult> =>
            client.listServiceEndpointPolicyDefinitions(policyParams(parsed), {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "delete_service_endpoint_policy_definition",
      description: "Deletes the specified ServiceEndpoint policy definitions.",
      method: "DELETE",
      path: DEFINITION_PATH,
      operationId: "ServiceEndpointPolicyDefinitions_Delete",
      inputSchema: definitionKeySchema,
      handler: (input) =>
        run(definitionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteServiceEndpointPolicyDefinition(definitionParams(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "get_service_endpoint_policy_definition",
      description: "Get the specified service endpoint policy definitions from service endpoint policy.",
      method: "GET",
      path: DEFINITION_PATH,
      operationId: "ServiceEndpointPolicyDefinitions_Get",
      inputSchema: definitionKeySchema,
      handler: (input) =>
        run(
          definitionKeySchema,
          input,
          async (parsed): Promise<ServiceEndpointPolicyDefinition> =>
            client.getServiceEndpointPolicyDefinition(definitionParams(parsed), {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "create_or_update_service_endpoint_policy_definition",
      description: "Creates or updates a service endpoint policy definition in the specified service endpoint policy.",
      method: "PUT",
      path: DEFINITION_PATH,
      operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate",
      inputSchema: definitionPutSchema,
      handler: (input) =>
        run(
          definitionPutSchema,
          input,
          async (parsed): Promise<ServiceEndpointPolicyDefinition> =>
            client.createOrUpdateServiceEndpointPolicyDefinition(
              definitionParams(parsed),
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
