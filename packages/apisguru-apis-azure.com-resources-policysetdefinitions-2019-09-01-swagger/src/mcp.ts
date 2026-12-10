import { z } from "zod";
import {
  ApiError,
  PolicySetDefinitionsClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type PolicySetDefinition,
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

const SERVER_NAME = "apisguru-apis-azure.com-resources-policysetdefinitions-2019-09-01-swagger";
const SERVER_VERSION = "2019-09-01";

/** Azure style resource names and identifiers. */
const nameSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "must be a plain Azure resource name")
  .describe("Policy set definition name, for example CostManagement");

const managementGroupIdSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "must be a plain management group id")
  .describe("Management group id, for example MyManagementGroup");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "must be a plain subscription id")
  .describe("Target subscription id (GUID)");

const policyDefinitionReferenceSchema = z.object({
  policyDefinitionId: z.string().min(1).describe("Policy definition or policy set definition id"),
  policyDefinitionReferenceId: z.string().min(1).optional(),
  parameters: z.record(z.object({ value: z.unknown().optional() })).optional(),
  groupNames: z.array(z.string().min(1)).optional(),
});

const policyDefinitionGroupSchema = z.object({
  name: z.string().min(1),
  displayName: z.string().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  additionalMetadataId: z.string().optional(),
});

const policySetDefinitionBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        policyType: z.enum(["NotSpecified", "BuiltIn", "Custom", "Static"]).optional(),
        displayName: z.string().optional(),
        description: z.string().optional(),
        metadata: z.record(z.unknown()).optional(),
        parameters: z.record(z.unknown()).optional(),
        policyDefinitionGroups: z.array(policyDefinitionGroupSchema).optional(),
        policyDefinitions: z.array(policyDefinitionReferenceSchema).min(1),
      })
      .describe("Policy set definition properties"),
  })
  .describe("Policy set definition payload");

const builtInListSchema = z.object({}).strict();

const builtInGetSchema = z.object({ policySetDefinitionName: nameSchema }).strict();

const managementGroupListSchema = z.object({ managementGroupId: managementGroupIdSchema }).strict();

const managementGroupItemSchema = z
  .object({ managementGroupId: managementGroupIdSchema, policySetDefinitionName: nameSchema })
  .strict();

const managementGroupPutSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    policySetDefinitionName: nameSchema,
    body: policySetDefinitionBodySchema,
  })
  .strict();

const subscriptionListSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const subscriptionItemSchema = z
  .object({ subscriptionId: subscriptionIdSchema, policySetDefinitionName: nameSchema })
  .strict();

const subscriptionPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policySetDefinitionName: nameSchema,
    body: policySetDefinitionBodySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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

function endpoint(index: number): { method: string; path: string; operationId: string } {
  const spec = SDK_ENDPOINTS[index];
  if (!spec) {
    throw new Error(`Missing endpoint at index ${index}`);
  }
  return spec;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PolicySetDefinitionsClient): readonly McpTool[] {
  const builtInList = endpoint(0);
  const builtInGet = endpoint(1);
  const managementGroupList = endpoint(2);
  const managementGroupDelete = endpoint(3);
  const managementGroupGet = endpoint(4);
  const managementGroupPut = endpoint(5);
  const subscriptionList = endpoint(6);
  const subscriptionDelete = endpoint(7);
  const subscriptionGet = endpoint(8);
  const subscriptionPut = endpoint(9);

  return [
    {
      name: "policy_set_definitions_list_built_in",
      description:
        "Retrieve every built-in policy set definition. Paginated through nextLink in the response.",
      ...builtInList,
      inputSchema: builtInListSchema,
      handler: (input) =>
        run(builtInListSchema, input, async () => client.listBuiltInPolicySetDefinitions()),
    },
    {
      name: "policy_set_definitions_get_built_in",
      description: "Retrieve one built-in policy set definition by name.",
      ...builtInGet,
      inputSchema: builtInGetSchema,
      handler: (input) =>
        run(builtInGetSchema, input, async (parsed) =>
          client.getBuiltInPolicySetDefinition(parsed.policySetDefinitionName)
        ),
    },
    {
      name: "policy_set_definitions_list_by_management_group",
      description: "Retrieve every policy set definition defined in a management group.",
      ...managementGroupList,
      inputSchema: managementGroupListSchema,
      handler: (input) =>
        run(managementGroupListSchema, input, async (parsed) =>
          client.listByManagementGroup(parsed.managementGroupId)
        ),
    },
    {
      name: "policy_set_definitions_delete_at_management_group",
      description: "Delete a policy set definition in a management group by name.",
      ...managementGroupDelete,
      inputSchema: managementGroupItemSchema,
      handler: (input) =>
        run(managementGroupItemSchema, input, async (parsed) => {
          await client.deleteAtManagementGroup(
            parsed.managementGroupId,
            parsed.policySetDefinitionName
          );
          return { deleted: parsed.policySetDefinitionName, scope: parsed.managementGroupId };
        }),
    },
    {
      name: "policy_set_definitions_get_at_management_group",
      description: "Retrieve one policy set definition in a management group by name.",
      ...managementGroupGet,
      inputSchema: managementGroupItemSchema,
      handler: (input) =>
        run(managementGroupItemSchema, input, async (parsed) =>
          client.getAtManagementGroup(parsed.managementGroupId, parsed.policySetDefinitionName)
        ),
    },
    {
      name: "policy_set_definitions_create_or_update_at_management_group",
      description: "Create or update a policy set definition in a management group.",
      ...managementGroupPut,
      inputSchema: managementGroupPutSchema,
      handler: (input) =>
        run(managementGroupPutSchema, input, async (parsed) =>
          client.createOrUpdateAtManagementGroup(
            parsed.managementGroupId,
            parsed.policySetDefinitionName,
            parsed.body as PolicySetDefinition
          )
        ),
    },
    {
      name: "policy_set_definitions_list",
      description:
        "Retrieve every policy set definition of a subscription. Paginated through nextLink.",
      ...subscriptionList,
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed) =>
          client.listPolicySetDefinitions(parsed.subscriptionId)
        ),
    },
    {
      name: "policy_set_definitions_delete",
      description: "Delete a policy set definition in a subscription by name.",
      ...subscriptionDelete,
      inputSchema: subscriptionItemSchema,
      handler: (input) =>
        run(subscriptionItemSchema, input, async (parsed) => {
          await client.deletePolicySetDefinition(parsed.subscriptionId, parsed.policySetDefinitionName);
          return { deleted: parsed.policySetDefinitionName, scope: parsed.subscriptionId };
        }),
    },
    {
      name: "policy_set_definitions_get",
      description: "Retrieve one policy set definition in a subscription by name.",
      ...subscriptionGet,
      inputSchema: subscriptionItemSchema,
      handler: (input) =>
        run(subscriptionItemSchema, input, async (parsed) =>
          client.getPolicySetDefinition(parsed.subscriptionId, parsed.policySetDefinitionName)
        ),
    },
    {
      name: "policy_set_definitions_create_or_update",
      description: "Create or update a policy set definition in a subscription.",
      ...subscriptionPut,
      inputSchema: subscriptionPutSchema,
      handler: (input) =>
        run(subscriptionPutSchema, input, async (parsed) =>
          client.createOrUpdatePolicySetDefinition(
            parsed.subscriptionId,
            parsed.policySetDefinitionName,
            parsed.body as PolicySetDefinition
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

export type { ClientOptions };
