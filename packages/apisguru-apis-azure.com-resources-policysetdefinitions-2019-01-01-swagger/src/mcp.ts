import { z } from "zod";
import {
  ApiError,
  PolicySetDefinitionsClient,
  type PolicySetDefinition,
  type PolicySetDefinitionListResult,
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

/** Semantic MCP server exposing every operation of the Azure Policy Set Definitions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-policysetdefinitions-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const managementGroupIdSchema = z.string().min(1).describe("The ID of the management group.");
const policySetDefinitionNameSchema = z.string().min(1).describe("The name of the policy set definition.");

const metadataSchema = z.record(z.string(), z.unknown()).describe("Arbitrary metadata object.");
const parametersSchema = z
  .record(z.string(), z.unknown())
  .describe("The policy set definition parameters that can be used in policy definition references.");

const policyDefinitionReferenceSchema = z
  .object({
    parameters: metadataSchema.optional().describe("Required if a parameter is used in policy rule."),
    policyDefinitionId: z
      .string()
      .optional()
      .describe("The ID of the policy definition or policy set definition."),
  })
  .strict();

const policySetDefinitionPropertiesSchema = z
  .object({
    description: z.string().optional().describe("The policy set definition description."),
    displayName: z.string().optional().describe("The display name of the policy set definition."),
    metadata: metadataSchema.optional().describe("The policy set definition metadata."),
    parameters: parametersSchema.optional(),
    policyDefinitions: z
      .array(policyDefinitionReferenceSchema)
      .describe("An array of policy definition references."),
    policyType: z
      .enum(["NotSpecified", "BuiltIn", "Custom"])
      .optional()
      .describe("The type of policy definition."),
  })
  .strict();

const policySetDefinitionSchema: z.ZodType<PolicySetDefinition> = z
  .object({
    id: z.string().optional().describe("The ID of the policy set definition."),
    name: z.string().optional().describe("The name of the policy set definition."),
    properties: policySetDefinitionPropertiesSchema
      .optional()
      .describe("The policy set definition properties."),
    type: z.string().optional().describe("The type of the resource."),
  })
  .strict();

const policySetDefinitionBodySchema = z
  .object({
    properties: policySetDefinitionPropertiesSchema.describe("The policy set definition properties."),
  })
  .describe("The policy set definition properties.");

const emptyInputSchema = z.object({}).strict();

const subscriptionScopedSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const subscriptionNamedSchema = z
  .object({ subscriptionId: subscriptionIdSchema, policySetDefinitionName: policySetDefinitionNameSchema })
  .strict();

const subscriptionNamedWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    body: policySetDefinitionBodySchema,
  })
  .strict();

const builtInNamedSchema = z.object({ policySetDefinitionName: policySetDefinitionNameSchema }).strict();

const managementGroupScopedSchema = z.object({ managementGroupId: managementGroupIdSchema }).strict();

const managementGroupNamedSchema = z
  .object({ managementGroupId: managementGroupIdSchema, policySetDefinitionName: policySetDefinitionNameSchema })
  .strict();

const managementGroupNamedWithBodySchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    body: policySetDefinitionBodySchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PolicySetDefinitionsClient): readonly McpTool[] {
  return [
    {
      name: "policy_set_definitions_list_built_in",
      description: "Retrieves a list of all the built-in policy set definitions.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/policySetDefinitions",
      operationId: "PolicySetDefinitions_ListBuiltIn",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(
          emptyInputSchema,
          input,
          async (): Promise<PolicySetDefinitionListResult> => client.listBuiltInPolicySetDefinitions()
        ),
    },
    {
      name: "policy_set_definitions_get_built_in",
      description: "Retrieves the built-in policy set definition with the given name.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      operationId: "PolicySetDefinitions_GetBuiltIn",
      inputSchema: builtInNamedSchema,
      handler: (input) =>
        run(
          builtInNamedSchema,
          input,
          async (parsed): Promise<PolicySetDefinition> =>
            client.getBuiltInPolicySetDefinition(parsed.policySetDefinitionName)
        ),
    },
    {
      name: "policy_set_definitions_list_by_management_group",
      description: "Retrieves a list of all the policy set definitions in the given management group.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions",
      operationId: "PolicySetDefinitions_ListByManagementGroup",
      inputSchema: managementGroupScopedSchema,
      handler: (input) =>
        run(
          managementGroupScopedSchema,
          input,
          async (parsed): Promise<PolicySetDefinitionListResult> =>
            client.listPolicySetDefinitionsByManagementGroup(parsed.managementGroupId)
        ),
    },
    {
      name: "policy_set_definitions_delete_at_management_group",
      description: "Deletes the policy set definition in the given management group with the given name.",
      method: "DELETE",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      operationId: "PolicySetDefinitions_DeleteAtManagementGroup",
      inputSchema: managementGroupNamedSchema,
      handler: (input) =>
        run(managementGroupNamedSchema, input, async (parsed): Promise<null> => {
          await client.deletePolicySetDefinitionAtManagementGroup(
            parsed.managementGroupId,
            parsed.policySetDefinitionName
          );
          return null;
        }),
    },
    {
      name: "policy_set_definitions_get_at_management_group",
      description: "Retrieves the policy set definition in the given management group with the given name.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      operationId: "PolicySetDefinitions_GetAtManagementGroup",
      inputSchema: managementGroupNamedSchema,
      handler: (input) =>
        run(
          managementGroupNamedSchema,
          input,
          async (parsed): Promise<PolicySetDefinition> =>
            client.getPolicySetDefinitionAtManagementGroup(
              parsed.managementGroupId,
              parsed.policySetDefinitionName
            )
        ),
    },
    {
      name: "policy_set_definitions_create_or_update_at_management_group",
      description:
        "Creates or updates a policy set definition in the given management group with the given name.",
      method: "PUT",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      operationId: "PolicySetDefinitions_CreateOrUpdateAtManagementGroup",
      inputSchema: managementGroupNamedWithBodySchema,
      handler: (input) =>
        run(
          managementGroupNamedWithBodySchema,
          input,
          async (parsed): Promise<PolicySetDefinition> =>
            client.createOrUpdatePolicySetDefinitionAtManagementGroup(
              parsed.managementGroupId,
              parsed.policySetDefinitionName,
              parsed.body
            )
        ),
    },
    {
      name: "policy_set_definitions_list",
      description: "Retrieves a list of all the policy set definitions in the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions",
      operationId: "PolicySetDefinitions_List",
      inputSchema: subscriptionScopedSchema,
      handler: (input) =>
        run(
          subscriptionScopedSchema,
          input,
          async (parsed): Promise<PolicySetDefinitionListResult> =>
            client.listPolicySetDefinitions(parsed.subscriptionId)
        ),
    },
    {
      name: "policy_set_definitions_delete",
      description: "Deletes the policy set definition in the given subscription with the given name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      operationId: "PolicySetDefinitions_Delete",
      inputSchema: subscriptionNamedSchema,
      handler: (input) =>
        run(subscriptionNamedSchema, input, async (parsed): Promise<null> => {
          await client.deletePolicySetDefinition(parsed.subscriptionId, parsed.policySetDefinitionName);
          return null;
        }),
    },
    {
      name: "policy_set_definitions_get",
      description: "Retrieves the policy set definition in the given subscription with the given name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      operationId: "PolicySetDefinitions_Get",
      inputSchema: subscriptionNamedSchema,
      handler: (input) =>
        run(
          subscriptionNamedSchema,
          input,
          async (parsed): Promise<PolicySetDefinition> =>
            client.getPolicySetDefinition(parsed.subscriptionId, parsed.policySetDefinitionName)
        ),
    },
    {
      name: "policy_set_definitions_create_or_update",
      description:
        "Creates or updates a policy set definition in the given subscription with the given name.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      operationId: "PolicySetDefinitions_CreateOrUpdate",
      inputSchema: subscriptionNamedWithBodySchema,
      handler: (input) =>
        run(
          subscriptionNamedWithBodySchema,
          input,
          async (parsed): Promise<PolicySetDefinition> =>
            client.createOrUpdatePolicySetDefinition(
              parsed.subscriptionId,
              parsed.policySetDefinitionName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PolicySetDefinitionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PolicySetDefinitionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PolicySetDefinitionsClient());
