import { z } from "zod";
import {
  ApiError,
  PolicyDefinitionsClient,
  type CloudError,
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

const SERVER_NAME = "apisguru-apis-azure.com-resources-policydefinitions-2019-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const policyDefinitionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the policy definition, for example ResourceNaming.");
const managementGroupIdSchema = z.string().min(1).describe("The ID of the management group.");
const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");

const parameterDefinitionsValueSchema = z
  .object({
    allowedValues: z.array(z.unknown()).optional().describe("The allowed values for the parameter."),
    defaultValue: z.unknown().optional().describe("The default value for the parameter."),
    metadata: z
      .object({
        description: z.string().optional().describe("The description of the parameter."),
        displayName: z.string().optional().describe("The display name for the parameter."),
      })
      .strict()
      .optional()
      .describe("General metadata for the parameter."),
    type: z
      .enum(["String", "Array", "Object", "Boolean", "Integer", "Float", "DateTime"])
      .optional()
      .describe("The data type of the parameter."),
  })
  .strict();

const policyDefinitionPropertiesSchema = z
  .object({
    description: z.string().optional().describe("The policy definition description."),
    displayName: z.string().optional().describe("The display name of the policy definition."),
    metadata: z
      .record(z.string(), z.unknown())
      .optional()
      .describe("The policy definition metadata, an open ended collection of key value pairs."),
    mode: z
      .string()
      .optional()
      .describe("The policy definition mode, for example All, Indexed or Microsoft.KeyVault.Data."),
    parameters: z
      .record(z.string(), parameterDefinitionsValueSchema)
      .optional()
      .describe("The parameter definitions for parameters used in the policy."),
    policyRule: z.record(z.string(), z.unknown()).optional().describe("The policy rule."),
    policyType: z
      .enum(["NotSpecified", "BuiltIn", "Custom", "Static"])
      .optional()
      .describe("The type of policy definition."),
  })
  .strict();

const policyDefinitionSchema: z.ZodType<PolicyDefinition> = z
  .object({
    id: z.string().optional().describe("The ID of the policy definition."),
    name: z.string().optional().describe("The name of the policy definition."),
    properties: policyDefinitionPropertiesSchema.optional().describe("The policy definition properties."),
    type: z.string().optional().describe("The type of the resource."),
  })
  .strict();

const builtInKeySchema = z.object({ policyDefinitionName: policyDefinitionNameSchema }).strict();

const managementGroupListSchema = z.object({ managementGroupId: managementGroupIdSchema }).strict();

const managementGroupKeySchema = z
  .object({ managementGroupId: managementGroupIdSchema, policyDefinitionName: policyDefinitionNameSchema })
  .strict();

const managementGroupCreateSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    body: policyDefinitionSchema.describe("The policy definition properties."),
  })
  .strict();

const subscriptionListSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const subscriptionKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, policyDefinitionName: policyDefinitionNameSchema })
  .strict();

const subscriptionCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    body: policyDefinitionSchema.describe("The policy definition properties."),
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

/** Cloud error payload type re-exported for tool consumers. */
export type ToolError = CloudError;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PolicyDefinitionsClient): readonly McpTool[] {
  return [
    {
      name: "policy_definitions_list_built_in",
      description: "Retrieves a list of all the built-in policy definitions.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/policyDefinitions",
      operationId: "PolicyDefinitions_ListBuiltIn",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(
          z.object({}).strict(),
          input,
          async (): Promise<PolicyDefinitionListResult> => client.listBuiltInPolicyDefinitions()
        ),
    },
    {
      name: "policy_definitions_get_built_in",
      description: "Retrieves the built-in policy definition with the given name.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_GetBuiltIn",
      inputSchema: builtInKeySchema,
      handler: (input) =>
        run(
          builtInKeySchema,
          input,
          async (parsed): Promise<PolicyDefinition> => client.getBuiltInPolicyDefinition(parsed.policyDefinitionName)
        ),
    },
    {
      name: "policy_definitions_list_by_management_group",
      description: "Retrieves a list of all the policy definitions in a given management group.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions",
      operationId: "PolicyDefinitions_ListByManagementGroup",
      inputSchema: managementGroupListSchema,
      handler: (input) =>
        run(
          managementGroupListSchema,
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
      inputSchema: managementGroupKeySchema,
      handler: (input) =>
        run(managementGroupKeySchema, input, async (parsed): Promise<null> => {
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
      inputSchema: managementGroupKeySchema,
      handler: (input) =>
        run(
          managementGroupKeySchema,
          input,
          async (parsed): Promise<PolicyDefinition> =>
            client.getPolicyDefinitionAtManagementGroup(parsed.managementGroupId, parsed.policyDefinitionName)
        ),
    },
    {
      name: "policy_definitions_create_or_update_at_management_group",
      description: "Creates or updates a policy definition in the given management group with the given name.",
      method: "PUT",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_CreateOrUpdateAtManagementGroup",
      inputSchema: managementGroupCreateSchema,
      handler: (input) =>
        run(
          managementGroupCreateSchema,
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
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(
          subscriptionListSchema,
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
      inputSchema: subscriptionKeySchema,
      handler: (input) =>
        run(subscriptionKeySchema, input, async (parsed): Promise<null> => {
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
      inputSchema: subscriptionKeySchema,
      handler: (input) =>
        run(
          subscriptionKeySchema,
          input,
          async (parsed): Promise<PolicyDefinition> =>
            client.getPolicyDefinition(parsed.subscriptionId, parsed.policyDefinitionName)
        ),
    },
    {
      name: "policy_definitions_create_or_update",
      description: "Creates or updates a policy definition in the given subscription with the given name.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_CreateOrUpdate",
      inputSchema: subscriptionCreateSchema,
      handler: (input) =>
        run(
          subscriptionCreateSchema,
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
