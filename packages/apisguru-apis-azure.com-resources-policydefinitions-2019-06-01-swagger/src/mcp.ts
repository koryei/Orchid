import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PolicyDefinition,
  type PolicyDefinitionListResult,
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

/** Semantic MCP server exposing every operation of the Policy Definitions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-policydefinitions-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const BUILT_IN_BASE = "/providers/Microsoft.Authorization/policyDefinitions";
const MANAGEMENT_GROUP_BASE =
  "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("A unique identifier for a Microsoft Azure subscription.");

const managementGroupIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The ID of the management group.");

const policyDefinitionNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the policy definition.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-06-01).");

const policyPropertiesSchema = z
  .object({
    description: z.string().optional().describe("The policy definition description."),
    displayName: z.string().optional().describe("The display name of the policy definition."),
    metadata: z.record(z.unknown()).optional().describe("The policy definition metadata."),
    mode: z
      .string()
      .optional()
      .describe("The policy definition mode. Some examples are All, Indexed, Microsoft.KeyVault.Data."),
    parameters: z.record(z.unknown()).optional().describe("Required if a parameter is used in policy rule."),
    policyRule: z.record(z.unknown()).optional().describe("The policy rule."),
    policyType: z
      .enum(["NotSpecified", "BuiltIn", "Custom"])
      .optional()
      .describe("The type of policy definition."),
  })
  .strict();

const policyDefinitionBodySchema = z
  .object({
    properties: policyPropertiesSchema.optional(),
  })
  .strict()
  .describe("The policy definition properties.");

const noParamsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const builtInNameSchema = z
  .object({
    policyDefinitionName: policyDefinitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managementGroupSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managementGroupPolicySchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managementGroupPolicyBodySchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    body: policyDefinitionBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionPolicySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionPolicyBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    body: policyDefinitionBodySchema,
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

function toPolicyDefinition(parsed: { properties?: z.infer<typeof policyPropertiesSchema> }): PolicyDefinition {
  return { properties: parsed.properties };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_definitions_list_built_in",
      description:
        "Retrieves a list of all the built-in policy definitions from GET /providers/Microsoft.Authorization/policyDefinitions.",
      method: "GET",
      path: BUILT_IN_BASE,
      operationId: "PolicyDefinitions_ListBuiltIn",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<PolicyDefinitionListResult> =>
          client.policyDefinitionsListBuiltIn({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_definitions_get_built_in",
      description: "Retrieves the built-in policy definition with the given name.",
      method: "GET",
      path: `${BUILT_IN_BASE}/{policyDefinitionName}`,
      operationId: "PolicyDefinitions_GetBuiltIn",
      inputSchema: builtInNameSchema,
      handler: (input) =>
        run(builtInNameSchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.policyDefinitionsGetBuiltIn(parsed.policyDefinitionName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_definitions_list_by_management_group",
      description: "Retrieves a list of all the policy definitions in a given management group.",
      method: "GET",
      path: MANAGEMENT_GROUP_BASE,
      operationId: "PolicyDefinitions_ListByManagementGroup",
      inputSchema: managementGroupSchema,
      handler: (input) =>
        run(managementGroupSchema, input, async (parsed): Promise<PolicyDefinitionListResult> =>
          client.policyDefinitionsListByManagementGroup(
            { managementGroupId: parsed.managementGroupId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_definitions_delete_at_management_group",
      description: "Deletes the policy definition in the given management group with the given name.",
      method: "DELETE",
      path: `${MANAGEMENT_GROUP_BASE}/{policyDefinitionName}`,
      operationId: "PolicyDefinitions_DeleteAtManagementGroup",
      inputSchema: managementGroupPolicySchema,
      handler: (input) =>
        run(managementGroupPolicySchema, input, async (parsed): Promise<void> =>
          client.policyDefinitionsDeleteAtManagementGroup(
            {
              managementGroupId: parsed.managementGroupId,
              policyDefinitionName: parsed.policyDefinitionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_definitions_get_at_management_group",
      description: "Retrieves the policy definition in the given management group with the given name.",
      method: "GET",
      path: `${MANAGEMENT_GROUP_BASE}/{policyDefinitionName}`,
      operationId: "PolicyDefinitions_GetAtManagementGroup",
      inputSchema: managementGroupPolicySchema,
      handler: (input) =>
        run(managementGroupPolicySchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.policyDefinitionsGetAtManagementGroup(
            {
              managementGroupId: parsed.managementGroupId,
              policyDefinitionName: parsed.policyDefinitionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_definitions_create_or_update_at_management_group",
      description: "Creates or updates a policy definition in the given management group with the given name.",
      method: "PUT",
      path: `${MANAGEMENT_GROUP_BASE}/{policyDefinitionName}`,
      operationId: "PolicyDefinitions_CreateOrUpdateAtManagementGroup",
      inputSchema: managementGroupPolicyBodySchema,
      handler: (input) =>
        run(managementGroupPolicyBodySchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.policyDefinitionsCreateOrUpdateAtManagementGroup(
            {
              managementGroupId: parsed.managementGroupId,
              policyDefinitionName: parsed.policyDefinitionName,
            },
            toPolicyDefinition(parsed.body),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_definitions_list",
      description: "Retrieves a list of all the policy definitions in a given subscription.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "PolicyDefinitions_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PolicyDefinitionListResult> =>
          client.policyDefinitionsList(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_definitions_delete",
      description: "Deletes the policy definition in the given subscription with the given name.",
      method: "DELETE",
      path: `${SUBSCRIPTION_BASE}/{policyDefinitionName}`,
      operationId: "PolicyDefinitions_Delete",
      inputSchema: subscriptionPolicySchema,
      handler: (input) =>
        run(subscriptionPolicySchema, input, async (parsed): Promise<void> =>
          client.policyDefinitionsDelete(
            { subscriptionId: parsed.subscriptionId, policyDefinitionName: parsed.policyDefinitionName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_definitions_get",
      description: "Retrieves the policy definition in the given subscription with the given name.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/{policyDefinitionName}`,
      operationId: "PolicyDefinitions_Get",
      inputSchema: subscriptionPolicySchema,
      handler: (input) =>
        run(subscriptionPolicySchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.policyDefinitionsGet(
            { subscriptionId: parsed.subscriptionId, policyDefinitionName: parsed.policyDefinitionName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_definitions_create_or_update",
      description: "Creates or updates a policy definition in the given subscription with the given name.",
      method: "PUT",
      path: `${SUBSCRIPTION_BASE}/{policyDefinitionName}`,
      operationId: "PolicyDefinitions_CreateOrUpdate",
      inputSchema: subscriptionPolicyBodySchema,
      handler: (input) =>
        run(subscriptionPolicyBodySchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.policyDefinitionsCreateOrUpdate(
            { subscriptionId: parsed.subscriptionId, policyDefinitionName: parsed.policyDefinitionName },
            toPolicyDefinition(parsed.body),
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
