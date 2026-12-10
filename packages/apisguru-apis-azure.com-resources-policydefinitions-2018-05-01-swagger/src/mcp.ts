import { z } from "zod";
import {
  ApiError,
  PolicyDefinitionsClient,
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

/** Semantic MCP server exposing every operation of the Azure Policy Definitions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-policydefinitions-2018-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const managementGroupIdSchema = z.string().min(1).describe("The ID of the management group.");
const policyDefinitionNameSchema = z.string().min(1).describe("The name of the policy definition.");

const policyModeSchema = z
  .enum(["NotSpecified", "Indexed", "All"])
  .describe("The policy definition mode. Possible values are NotSpecified, Indexed, and All.");

const policyTypeSchema = z
  .enum(["NotSpecified", "BuiltIn", "Custom"])
  .describe("The type of policy definition. Possible values are NotSpecified, BuiltIn, and Custom.");

const policyDefinitionPropertiesSchema = z
  .object({
    description: z.string().optional().describe("The policy definition description."),
    displayName: z.string().optional().describe("The display name of the policy definition."),
    metadata: z.record(z.unknown()).optional().describe("The policy definition metadata."),
    mode: policyModeSchema.optional(),
    parameters: z
      .record(z.unknown())
      .optional()
      .describe("Required if a parameter is used in policy rule."),
    policyRule: z.record(z.unknown()).optional().describe("The policy rule."),
    policyType: policyTypeSchema.optional(),
  })
  .strict();

const policyDefinitionSchema: z.ZodType<PolicyDefinition> = z
  .object({
    id: z.string().optional().describe("The ID of the policy definition."),
    name: z.string().optional().describe("The name of the policy definition."),
    properties: policyDefinitionPropertiesSchema.optional().describe("The policy definition properties."),
    type: z
      .string()
      .optional()
      .describe("The type of the resource (Microsoft.Authorization/policyDefinitions)."),
  })
  .strict();

const emptySchema = z.object({}).strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const managementGroupSchema = z.object({ managementGroupId: managementGroupIdSchema }).strict();

const subscriptionDefinitionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, policyDefinitionName: policyDefinitionNameSchema })
  .strict();

const managementGroupDefinitionSchema = z
  .object({ managementGroupId: managementGroupIdSchema, policyDefinitionName: policyDefinitionNameSchema })
  .strict();

const subscriptionDefinitionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    body: policyDefinitionSchema.describe("The policy definition properties."),
  })
  .strict();

const managementGroupDefinitionBodySchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    body: policyDefinitionSchema.describe("The policy definition properties."),
  })
  .strict();

const builtInNameSchema = z.object({ policyDefinitionName: policyDefinitionNameSchema }).strict();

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
export function createMcpTools(client: PolicyDefinitionsClient): readonly McpTool[] {
  return [
    {
      name: "policy_definitions_list_built_in",
      description: "Retrieves a list of all the built-in policy definitions.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/policyDefinitions",
      operationId: "PolicyDefinitions_ListBuiltIn",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<PolicyDefinitionListResult> =>
          client.listBuiltInPolicyDefinitions()
        ),
    },
    {
      name: "policy_definitions_get_built_in",
      description: "Retrieves the built-in policy definition with the given name.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_GetBuiltIn",
      inputSchema: builtInNameSchema,
      handler: (input) =>
        run(
          builtInNameSchema,
          input,
          async (parsed): Promise<PolicyDefinition> =>
            client.getBuiltInPolicyDefinition(parsed.policyDefinitionName)
        ),
    },
    {
      name: "policy_definitions_list_by_management_group",
      description: "Retrieves a list of all the policy definitions in a given management group.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions",
      operationId: "PolicyDefinitions_ListByManagementGroup",
      inputSchema: managementGroupSchema,
      handler: (input) =>
        run(
          managementGroupSchema,
          input,
          async (parsed): Promise<PolicyDefinitionListResult> =>
            client.listPolicyDefinitionsByManagementGroup(parsed.managementGroupId)
        ),
    },
    {
      name: "policy_definitions_delete_at_management_group",
      description: "Deletes the policy definition in the given management group with the given name.",
      method: "DELETE",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_DeleteAtManagementGroup",
      inputSchema: managementGroupDefinitionSchema,
      handler: (input) =>
        run(managementGroupDefinitionSchema, input, async (parsed): Promise<null> => {
          await client.deletePolicyDefinitionAtManagementGroup(
            parsed.managementGroupId,
            parsed.policyDefinitionName
          );
          return null;
        }),
    },
    {
      name: "policy_definitions_get_at_management_group",
      description: "Retrieves the policy definition in the given management group with the given name.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_GetAtManagementGroup",
      inputSchema: managementGroupDefinitionSchema,
      handler: (input) =>
        run(
          managementGroupDefinitionSchema,
          input,
          async (parsed): Promise<PolicyDefinition> =>
            client.getPolicyDefinitionAtManagementGroup(
              parsed.managementGroupId,
              parsed.policyDefinitionName
            )
        ),
    },
    {
      name: "policy_definitions_create_or_update_at_management_group",
      description: "Creates or updates a policy definition in a management group.",
      method: "PUT",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_CreateOrUpdateAtManagementGroup",
      inputSchema: managementGroupDefinitionBodySchema,
      handler: (input) =>
        run(
          managementGroupDefinitionBodySchema,
          input,
          async (parsed): Promise<PolicyDefinition> =>
            client.createOrUpdatePolicyDefinitionAtManagementGroup(
              parsed.managementGroupId,
              parsed.policyDefinitionName,
              parsed.body
            )
        ),
    },
    {
      name: "policy_definitions_list",
      description: "Retrieves a list of all the policy definitions in a given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions",
      operationId: "PolicyDefinitions_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<PolicyDefinitionListResult> =>
            client.listPolicyDefinitions(parsed.subscriptionId)
        ),
    },
    {
      name: "policy_definitions_delete",
      description: "Deletes the policy definition in the given subscription with the given name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_Delete",
      inputSchema: subscriptionDefinitionSchema,
      handler: (input) =>
        run(subscriptionDefinitionSchema, input, async (parsed): Promise<null> => {
          await client.deletePolicyDefinition(parsed.subscriptionId, parsed.policyDefinitionName);
          return null;
        }),
    },
    {
      name: "policy_definitions_get",
      description: "Retrieves the policy definition in the given subscription with the given name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_Get",
      inputSchema: subscriptionDefinitionSchema,
      handler: (input) =>
        run(
          subscriptionDefinitionSchema,
          input,
          async (parsed): Promise<PolicyDefinition> =>
            client.getPolicyDefinition(parsed.subscriptionId, parsed.policyDefinitionName)
        ),
    },
    {
      name: "policy_definitions_create_or_update",
      description: "Creates or updates a policy definition in a subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_CreateOrUpdate",
      inputSchema: subscriptionDefinitionBodySchema,
      handler: (input) =>
        run(
          subscriptionDefinitionBodySchema,
          input,
          async (parsed): Promise<PolicyDefinition> =>
            client.createOrUpdatePolicyDefinition(
              parsed.subscriptionId,
              parsed.policyDefinitionName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PolicyDefinitionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolicyDefinitionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolicyDefinitionsClient());
