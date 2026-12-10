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

/** Semantic MCP server exposing every operation of the Policy Set Definitions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-policysetdefinitions-2018-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const managementGroupIdSchema = z.string().min(1).describe("The ID of the management group.");
const policySetDefinitionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the policy set definition, for example CostManagement.");

const policyTypeSchema = z
  .string()
  .optional()
  .describe("The type of policy definition: NotSpecified, BuiltIn or Custom.");

const policyDefinitionReferenceSchema = z
  .object({
    parameters: z.record(z.string(), z.unknown()).optional().describe("Required if a parameter is used in policy rule."),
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
    metadata: z.record(z.string(), z.unknown()).optional().describe("The policy set definition metadata."),
    parameters: z
      .record(z.string(), z.unknown())
      .optional()
      .describe("The parameters that can be used in policy definition references."),
    policyDefinitions: z
      .array(policyDefinitionReferenceSchema)
      .describe("An array of policy definition references."),
    policyType: policyTypeSchema,
  })
  .strict();

const policySetDefinitionSchema: z.ZodType<PolicySetDefinition> = z
  .object({
    id: z.string().optional().describe("The ID of the policy set definition."),
    name: z.string().optional().describe("The name of the policy set definition."),
    properties: policySetDefinitionPropertiesSchema
      .optional()
      .describe("The policy set definition properties."),
    type: z
      .string()
      .optional()
      .describe("The type of the resource (Microsoft.Authorization/policySetDefinitions)."),
  })
  .strict();

const noInputSchema = z.object({}).strict();

const nameOnlySchema = z.object({ policySetDefinitionName: policySetDefinitionNameSchema }).strict();

const managementGroupSchema = z
  .object({ managementGroupId: managementGroupIdSchema, policySetDefinitionName: policySetDefinitionNameSchema })
  .strict();

const managementGroupListSchema = z.object({ managementGroupId: managementGroupIdSchema }).strict();

const managementGroupCreateSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    body: policySetDefinitionSchema.describe("The policy set definition properties."),
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const subscriptionNameSchema = z
  .object({ subscriptionId: subscriptionIdSchema, policySetDefinitionName: policySetDefinitionNameSchema })
  .strict();

const subscriptionCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    body: policySetDefinitionSchema.describe("The policy set definition properties."),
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
      inputSchema: noInputSchema,
      handler: (input) =>
        run(
          noInputSchema,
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
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(
          nameOnlySchema,
          input,
          async (parsed): Promise<PolicySetDefinition> =>
            client.getBuiltInPolicySetDefinition(parsed.policySetDefinitionName)
        ),
    },
    {
      name: "policy_set_definitions_list_by_management_group",
      description: "Retrieves all policy set definitions in the given management group.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions",
      operationId: "PolicySetDefinitions_ListByManagementGroup",
      inputSchema: managementGroupListSchema,
      handler: (input) =>
        run(
          managementGroupListSchema,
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
      inputSchema: managementGroupSchema,
      handler: (input) =>
        run(managementGroupSchema, input, async (parsed): Promise<null> => {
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
      inputSchema: managementGroupSchema,
      handler: (input) =>
        run(
          managementGroupSchema,
          input,
          async (parsed): Promise<PolicySetDefinition> =>
            client.getPolicySetDefinitionAtManagementGroup(parsed.managementGroupId, parsed.policySetDefinitionName)
        ),
    },
    {
      name: "policy_set_definitions_create_or_update_at_management_group",
      description: "Creates or updates a policy set definition in the given management group with the given name.",
      method: "PUT",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      operationId: "PolicySetDefinitions_CreateOrUpdateAtManagementGroup",
      inputSchema: managementGroupCreateSchema,
      handler: (input) =>
        run(
          managementGroupCreateSchema,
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
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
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
      inputSchema: subscriptionNameSchema,
      handler: (input) =>
        run(subscriptionNameSchema, input, async (parsed): Promise<null> => {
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
      inputSchema: subscriptionNameSchema,
      handler: (input) =>
        run(
          subscriptionNameSchema,
          input,
          async (parsed): Promise<PolicySetDefinition> =>
            client.getPolicySetDefinition(parsed.subscriptionId, parsed.policySetDefinitionName)
        ),
    },
    {
      name: "policy_set_definitions_create_or_update",
      description: "Creates or updates a policy set definition in the given subscription with the given name.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      operationId: "PolicySetDefinitions_CreateOrUpdate",
      inputSchema: subscriptionCreateSchema,
      handler: (input) =>
        run(
          subscriptionCreateSchema,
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
