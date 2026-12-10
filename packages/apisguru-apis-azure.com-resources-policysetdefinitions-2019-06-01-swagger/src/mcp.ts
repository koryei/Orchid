import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-resources-policysetdefinitions-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const AUTHORIZATION_PATH = "/providers/Microsoft.Authorization/policySetDefinitions";
const AUTHORIZATION_ITEM_PATH = `${AUTHORIZATION_PATH}/{policySetDefinitionName}`;
const MANAGEMENT_GROUP_PATH =
  "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions";
const MANAGEMENT_GROUP_ITEM_PATH = `${MANAGEMENT_GROUP_PATH}/{policySetDefinitionName}`;
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions";
const SUBSCRIPTION_ITEM_PATH = `${SUBSCRIPTION_PATH}/{policySetDefinitionName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the operation, e.g. 2019-06-01");

const policySetDefinitionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the policy set definition");

const managementGroupIdSchema = z.string().min(1).describe("The ID of the management group");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const policyDefinitionReferenceSchema = z
  .object({
    policyDefinitionId: z.string().optional().describe("The ID of the policy definition or policy set definition"),
    parameters: z
      .record(z.string(), z.unknown())
      .optional()
      .describe("Required if a parameter is used in policy rule"),
  })
  .strict();

const policySetDefinitionSchema = z
  .object({
    id: z.string().optional().describe("The ID of the policy set definition"),
    name: z.string().optional().describe("The name of the policy set definition"),
    type: z.string().optional().describe("The type of the resource"),
    properties: z
      .object({
        description: z.string().optional().describe("The policy set definition description"),
        displayName: z.string().optional().describe("The display name of the policy set definition"),
        metadata: z.record(z.string(), z.unknown()).optional().describe("The policy set definition metadata"),
        parameters: z
          .record(z.string(), z.unknown())
          .optional()
          .describe("The policy set definition parameters"),
        policyDefinitions: z
          .array(policyDefinitionReferenceSchema)
          .describe("An array of policy definition references"),
        policyType: z
          .enum(["NotSpecified", "BuiltIn", "Custom"])
          .optional()
          .describe("The type of policy definition"),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const getBuiltInSchema = z
  .object({
    policySetDefinitionName: policySetDefinitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managementGroupListSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managementGroupItemSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managementGroupUpsertSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    body: policySetDefinitionSchema.describe("The policy set definition properties"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionItemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionUpsertSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policySetDefinitionName: policySetDefinitionNameSchema,
    body: policySetDefinitionSchema.describe("The policy set definition properties"),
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

function asPolicySetDefinition(body: z.infer<typeof policySetDefinitionSchema>): PolicySetDefinition {
  return body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_set_definitions_list_built_in",
      description:
        "Retrieves built-in policy set definitions from GET " + `${AUTHORIZATION_PATH}.`,
      method: "GET",
      path: AUTHORIZATION_PATH,
      operationId: "PolicySetDefinitions_ListBuiltIn",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PolicySetDefinitionListResult> =>
          client.policySetDefinitionsListBuiltIn({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_set_definitions_get_built_in",
      description:
        "Retrieves the built-in policy set definition with the given name from GET " +
        `${AUTHORIZATION_ITEM_PATH}.`,
      method: "GET",
      path: AUTHORIZATION_ITEM_PATH,
      operationId: "PolicySetDefinitions_GetBuiltIn",
      inputSchema: getBuiltInSchema,
      handler: (input) =>
        run(getBuiltInSchema, input, async (parsed): Promise<PolicySetDefinition> =>
          client.policySetDefinitionsGetBuiltIn({
            policySetDefinitionName: parsed.policySetDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_set_definitions_list_by_management_group",
      description:
        "Retrieves all policy set definitions in a management group from GET " + `${MANAGEMENT_GROUP_PATH}.`,
      method: "GET",
      path: MANAGEMENT_GROUP_PATH,
      operationId: "PolicySetDefinitions_ListByManagementGroup",
      inputSchema: managementGroupListSchema,
      handler: (input) =>
        run(managementGroupListSchema, input, async (parsed): Promise<PolicySetDefinitionListResult> =>
          client.policySetDefinitionsListByManagementGroup({
            managementGroupId: parsed.managementGroupId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_set_definitions_get_at_management_group",
      description:
        "Retrieves a policy set definition in a management group from GET " + `${MANAGEMENT_GROUP_ITEM_PATH}.`,
      method: "GET",
      path: MANAGEMENT_GROUP_ITEM_PATH,
      operationId: "PolicySetDefinitions_GetAtManagementGroup",
      inputSchema: managementGroupItemSchema,
      handler: (input) =>
        run(managementGroupItemSchema, input, async (parsed): Promise<PolicySetDefinition> =>
          client.policySetDefinitionsGetAtManagementGroup({
            managementGroupId: parsed.managementGroupId,
            policySetDefinitionName: parsed.policySetDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_set_definitions_create_or_update_at_management_group",
      description:
        "Creates or updates a policy set definition in a management group via PUT " +
        `${MANAGEMENT_GROUP_ITEM_PATH}.`,
      method: "PUT",
      path: MANAGEMENT_GROUP_ITEM_PATH,
      operationId: "PolicySetDefinitions_CreateOrUpdateAtManagementGroup",
      inputSchema: managementGroupUpsertSchema,
      handler: (input) =>
        run(managementGroupUpsertSchema, input, async (parsed): Promise<PolicySetDefinition> =>
          client.policySetDefinitionsCreateOrUpdateAtManagementGroup({
            managementGroupId: parsed.managementGroupId,
            policySetDefinitionName: parsed.policySetDefinitionName,
            body: asPolicySetDefinition(parsed.body),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_set_definitions_delete_at_management_group",
      description:
        "Deletes a policy set definition in a management group via DELETE " +
        `${MANAGEMENT_GROUP_ITEM_PATH}.`,
      method: "DELETE",
      path: MANAGEMENT_GROUP_ITEM_PATH,
      operationId: "PolicySetDefinitions_DeleteAtManagementGroup",
      inputSchema: managementGroupItemSchema,
      handler: (input) =>
        run(managementGroupItemSchema, input, async (parsed): Promise<PolicySetDefinition | undefined> =>
          client.policySetDefinitionsDeleteAtManagementGroup({
            managementGroupId: parsed.managementGroupId,
            policySetDefinitionName: parsed.policySetDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_set_definitions_list",
      description:
        "Retrieves the policy set definitions for a subscription from GET " + `${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "PolicySetDefinitions_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<PolicySetDefinitionListResult> =>
          client.policySetDefinitionsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_set_definitions_get",
      description:
        "Retrieves a policy set definition in a subscription from GET " + `${SUBSCRIPTION_ITEM_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_ITEM_PATH,
      operationId: "PolicySetDefinitions_Get",
      inputSchema: subscriptionItemSchema,
      handler: (input) =>
        run(subscriptionItemSchema, input, async (parsed): Promise<PolicySetDefinition> =>
          client.policySetDefinitionsGet({
            subscriptionId: parsed.subscriptionId,
            policySetDefinitionName: parsed.policySetDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_set_definitions_create_or_update",
      description:
        "Creates or updates a policy set definition in a subscription via PUT " + `${SUBSCRIPTION_ITEM_PATH}.`,
      method: "PUT",
      path: SUBSCRIPTION_ITEM_PATH,
      operationId: "PolicySetDefinitions_CreateOrUpdate",
      inputSchema: subscriptionUpsertSchema,
      handler: (input) =>
        run(subscriptionUpsertSchema, input, async (parsed): Promise<PolicySetDefinition> =>
          client.policySetDefinitionsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            policySetDefinitionName: parsed.policySetDefinitionName,
            body: asPolicySetDefinition(parsed.body),
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_set_definitions_delete",
      description:
        "Deletes a policy set definition in a subscription via DELETE " + `${SUBSCRIPTION_ITEM_PATH}.`,
      method: "DELETE",
      path: SUBSCRIPTION_ITEM_PATH,
      operationId: "PolicySetDefinitions_Delete",
      inputSchema: subscriptionItemSchema,
      handler: (input) =>
        run(subscriptionItemSchema, input, async (parsed): Promise<PolicySetDefinition | undefined> =>
          client.policySetDefinitionsDelete({
            subscriptionId: parsed.subscriptionId,
            policySetDefinitionName: parsed.policySetDefinitionName,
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

export type { ClientOptions };
