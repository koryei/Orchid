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

/** Semantic MCP server exposing every operation of the Azure Policy Definitions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-policydefinitions-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the client `api-version` query value for this call");

const nameField = z.string().min(1).describe("The name of the policy definition");

const subscriptionField = z.string().min(1).describe("The ID of the target subscription");

const managementGroupField = z.string().min(1).describe("The ID of the management group");

const policyDefinitionPropertiesSchema = z
  .object({
    description: z.string().optional().describe("The policy definition description"),
    displayName: z.string().optional().describe("The display name of the policy definition"),
    metadata: z.record(z.unknown()).optional().describe("The policy definition metadata"),
    mode: z
      .enum(["NotSpecified", "Indexed", "All"])
      .optional()
      .describe("The policy definition mode"),
    parameters: z
      .record(z.unknown())
      .optional()
      .describe("Required if a parameter is used in policy rule"),
    policyRule: z.record(z.unknown()).optional().describe("The policy rule"),
    policyType: z
      .enum(["NotSpecified", "BuiltIn", "Custom"])
      .optional()
      .describe("The type of policy definition"),
  })
  .strict();

const policyDefinitionBodySchema = z
  .object({
    id: z.string().optional().describe("The ID of the policy definition (read-only server side)"),
    name: z
      .string()
      .optional()
      .describe("The name of the policy definition (read-only server side)"),
    properties: policyDefinitionPropertiesSchema
      .optional()
      .describe("The policy definition properties"),
  })
  .strict();

const listBuiltInSchema = z.object({ apiVersion: apiVersionField }).strict();

const getBuiltInSchema = z
  .object({ policyDefinitionName: nameField, apiVersion: apiVersionField })
  .strict();

const listByManagementGroupSchema = z
  .object({ managementGroupId: managementGroupField, apiVersion: apiVersionField })
  .strict();

const deleteAtManagementGroupSchema = z
  .object({
    managementGroupId: managementGroupField,
    policyDefinitionName: nameField,
    apiVersion: apiVersionField,
  })
  .strict();

const getAtManagementGroupSchema = deleteAtManagementGroupSchema;

const putAtManagementGroupSchema = z
  .object({
    managementGroupId: managementGroupField,
    policyDefinitionName: nameField,
    body: policyDefinitionBodySchema.describe("The policy definition properties"),
    apiVersion: apiVersionField,
  })
  .strict();

const listSchema = z.object({ subscriptionId: subscriptionField, apiVersion: apiVersionField }).strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionField,
    policyDefinitionName: nameField,
    apiVersion: apiVersionField,
  })
  .strict();

const getSchema = deleteSchema;

const putSchema = z
  .object({
    subscriptionId: subscriptionField,
    policyDefinitionName: nameField,
    body: policyDefinitionBodySchema.describe("The policy definition properties"),
    apiVersion: apiVersionField,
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
  return [
    {
      name: "policy_definitions_list_built_in",
      description:
        "Gets all the built in policy definitions from GET /providers/Microsoft.Authorization/policyDefinitions.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/policyDefinitions",
      operationId: "PolicyDefinitions_ListBuiltIn",
      inputSchema: listBuiltInSchema,
      handler: (input) =>
        run(listBuiltInSchema, input, async (parsed): Promise<PolicyDefinitionListResult> =>
          client.listBuiltInPolicyDefinitions({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_definitions_get_built_in",
      description:
        "Gets one built in policy definition from GET /providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_GetBuiltIn",
      inputSchema: getBuiltInSchema,
      handler: (input) =>
        run(getBuiltInSchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.getBuiltInPolicyDefinition(parsed.policyDefinitionName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_definitions_list_by_management_group",
      description:
        "Gets all the policy definitions for a management group at management group level.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions",
      operationId: "PolicyDefinitions_ListByManagementGroup",
      inputSchema: listByManagementGroupSchema,
      handler: (input) =>
        run(
          listByManagementGroupSchema,
          input,
          async (parsed): Promise<PolicyDefinitionListResult> =>
            client.listPolicyDefinitionsByManagementGroup(parsed.managementGroupId, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "policy_definitions_delete_at_management_group",
      description: "Deletes a policy definition at management group level.",
      method: "DELETE",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_DeleteAtManagementGroup",
      inputSchema: deleteAtManagementGroupSchema,
      handler: (input) =>
        run(deleteAtManagementGroupSchema, input, async (parsed): Promise<string> => {
          await client.deletePolicyDefinitionAtManagementGroup(
            parsed.managementGroupId,
            parsed.policyDefinitionName,
            { apiVersion: parsed.apiVersion }
          );
          return "deleted";
        }),
    },
    {
      name: "policy_definitions_get_at_management_group",
      description: "Gets the policy definition at management group level.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_GetAtManagementGroup",
      inputSchema: getAtManagementGroupSchema,
      handler: (input) =>
        run(getAtManagementGroupSchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.getPolicyDefinitionAtManagementGroup(
            parsed.managementGroupId,
            parsed.policyDefinitionName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policy_definitions_create_or_update_at_management_group",
      description: "Creates or updates a policy definition at management group level.",
      method: "PUT",
      path: "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_CreateOrUpdateAtManagementGroup",
      inputSchema: putAtManagementGroupSchema,
      handler: (input) =>
        run(
          putAtManagementGroupSchema,
          input,
          async (parsed): Promise<PolicyDefinition> =>
            client.createOrUpdatePolicyDefinitionAtManagementGroup(
              parsed.managementGroupId,
              parsed.policyDefinitionName,
              parsed.body,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "policy_definitions_list",
      description: "Gets all the policy definitions for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions",
      operationId: "PolicyDefinitions_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PolicyDefinitionListResult> =>
          client.listPolicyDefinitions(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_definitions_delete",
      description: "Deletes a policy definition in a subscription.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.deletePolicyDefinition(parsed.subscriptionId, parsed.policyDefinitionName, {
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
        }),
    },
    {
      name: "policy_definitions_get",
      description: "Gets the policy definition in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.getPolicyDefinition(parsed.subscriptionId, parsed.policyDefinitionName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_definitions_create_or_update",
      description: "Creates or updates a policy definition in a subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      operationId: "PolicyDefinitions_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.createOrUpdatePolicyDefinition(
            parsed.subscriptionId,
            parsed.policyDefinitionName,
            parsed.body,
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
