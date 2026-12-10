import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
  type JsonValue,
  type PolicyDefinition,
  type PolicyDefinitionListResult,
  type PolicyMode,
  type PolicyType,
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

/** Semantic MCP server exposing every operation of the Azure Policy RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-policydefinitions-2018-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const BUILT_IN_PATH = "/providers/Microsoft.Authorization/policyDefinitions";
const BUILT_IN_NAME_PATH = "/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}";
const MG_PATH =
  "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions";
const MG_NAME_PATH = `${MG_PATH}/{policyDefinitionName}`;
const SUB_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions";
const SUB_NAME_PATH = `${SUB_PATH}/{policyDefinitionName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the operation (defaults to 2018-03-01).");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription.");

const managementGroupIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the management group.");

const policyDefinitionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the policy definition (built-in GUID or custom name).");

const modeSchema = z
  .enum(["NotSpecified", "Indexed", "All"])
  .describe("The policy definition mode.");

const policyTypeSchema = z
  .enum(["NotSpecified", "BuiltIn", "Custom"])
  .describe("The type of policy definition.");

const jsonObjectSchema = z.record(z.unknown());

const policyDefinitionBodySchema = z
  .object({
    description: z.string().describe("The policy definition description.").optional(),
    displayName: z.string().describe("The display name of the policy definition.").optional(),
    metadata: jsonObjectSchema.describe("The policy definition metadata.").optional(),
    mode: modeSchema.optional(),
    parameters: jsonObjectSchema
      .describe("Required if a parameter is used in policy rule.")
      .optional(),
    policyRule: jsonObjectSchema.describe("The policy rule.").optional(),
    policyType: policyTypeSchema.optional(),
  })
  .strict();

const collectionSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const definitionNameSchema = z
  .object({
    policyDefinitionName: policyDefinitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionCollectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managementGroupCollectionSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionDefinitionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const managementGroupDefinitionSchema = z
  .object({
    managementGroupId: managementGroupIdSchema,
    policyDefinitionName: policyDefinitionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionDefinitionBodySchema = subscriptionDefinitionSchema
  .extend({ policyDefinition: policyDefinitionBodySchema })
  .strict();

const managementGroupDefinitionBodySchema = managementGroupDefinitionSchema
  .extend({ policyDefinition: policyDefinitionBodySchema })
  .strict();

function toJsonValue(value: unknown): JsonValue {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => toJsonValue(entry));
  }
  if (typeof value === "object") {
    const out: Record<string, JsonValue> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = toJsonValue(entry);
    }
    return out;
  }
  return String(value);
}

function toJsonObject(value: Record<string, unknown> | undefined): JsonObject | undefined {
  if (value === undefined) {
    return undefined;
  }
  const converted = toJsonValue(value);
  return typeof converted === "object" && converted !== null && !Array.isArray(converted)
    ? (converted as JsonObject)
    : undefined;
}

interface PolicyDefinitionBody {
  readonly description?: string;
  readonly displayName?: string;
  readonly metadata?: Record<string, unknown>;
  readonly mode?: PolicyMode;
  readonly parameters?: Record<string, unknown>;
  readonly policyRule?: Record<string, unknown>;
  readonly policyType?: PolicyType;
}

function toPolicyDefinition(body: PolicyDefinitionBody): PolicyDefinition {
  const properties: Record<string, JsonValue | string | undefined> = {
    description: body.description,
    displayName: body.displayName,
    metadata: toJsonObject(body.metadata),
    mode: body.mode,
    parameters: toJsonObject(body.parameters),
    policyRule: toJsonObject(body.policyRule),
    policyType: body.policyType,
  };
  const cleaned: Record<string, JsonValue | string> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return { properties: cleaned as unknown as PolicyDefinition["properties"] };
}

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
      name: "policy_definitions_list_built_in",
      description: `Retrieves a list of all the built-in policy definitions from GET ${BUILT_IN_PATH}.`,
      method: "GET",
      path: BUILT_IN_PATH,
      operationId: "PolicyDefinitions_ListBuiltIn",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<PolicyDefinitionListResult> =>
          client.listBuiltInPolicyDefinitions({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policy_definitions_get_built_in",
      description: `Retrieves the built-in policy definition with the given name from GET ${BUILT_IN_NAME_PATH}.`,
      method: "GET",
      path: BUILT_IN_NAME_PATH,
      operationId: "PolicyDefinitions_GetBuiltIn",
      inputSchema: definitionNameSchema,
      handler: (input) =>
        run(definitionNameSchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.getBuiltInPolicyDefinition({
            policyDefinitionName: parsed.policyDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_definitions_list_by_management_group",
      description: `Retrieves a list of all the policy definitions in a given management group from GET ${MG_PATH}.`,
      method: "GET",
      path: MG_PATH,
      operationId: "PolicyDefinitions_ListByManagementGroup",
      inputSchema: managementGroupCollectionSchema,
      handler: (input) =>
        run(managementGroupCollectionSchema, input, async (parsed): Promise<PolicyDefinitionListResult> =>
          client.listPolicyDefinitionsByManagementGroup({
            managementGroupId: parsed.managementGroupId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_definitions_get_at_management_group",
      description: `Retrieves the policy definition in the given management group with the given name from GET ${MG_NAME_PATH}.`,
      method: "GET",
      path: MG_NAME_PATH,
      operationId: "PolicyDefinitions_GetAtManagementGroup",
      inputSchema: managementGroupDefinitionSchema,
      handler: (input) =>
        run(managementGroupDefinitionSchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.getPolicyDefinitionAtManagementGroup({
            managementGroupId: parsed.managementGroupId,
            policyDefinitionName: parsed.policyDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_definitions_create_or_update_at_management_group",
      description: `Creates or updates a policy definition in the given management group with the given name via PUT ${MG_NAME_PATH}.`,
      method: "PUT",
      path: MG_NAME_PATH,
      operationId: "PolicyDefinitions_CreateOrUpdateAtManagementGroup",
      inputSchema: managementGroupDefinitionBodySchema,
      handler: (input) =>
        run(managementGroupDefinitionBodySchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.createOrUpdatePolicyDefinitionAtManagementGroup(
            {
              managementGroupId: parsed.managementGroupId,
              policyDefinitionName: parsed.policyDefinitionName,
              apiVersion: parsed.apiVersion,
            },
            toPolicyDefinition(parsed.policyDefinition)
          )
        ),
    },
    {
      name: "policy_definitions_delete_at_management_group",
      description: `Deletes the policy definition in the given management group with the given name via DELETE ${MG_NAME_PATH}.`,
      method: "DELETE",
      path: MG_NAME_PATH,
      operationId: "PolicyDefinitions_DeleteAtManagementGroup",
      inputSchema: managementGroupDefinitionSchema,
      handler: (input) =>
        run(managementGroupDefinitionSchema, input, async (parsed): Promise<PolicyDefinition | undefined> =>
          client.deletePolicyDefinitionAtManagementGroup({
            managementGroupId: parsed.managementGroupId,
            policyDefinitionName: parsed.policyDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_definitions_list",
      description: `Retrieves a list of all the policy definitions in a given subscription from GET ${SUB_PATH}.`,
      method: "GET",
      path: SUB_PATH,
      operationId: "PolicyDefinitions_List",
      inputSchema: subscriptionCollectionSchema,
      handler: (input) =>
        run(subscriptionCollectionSchema, input, async (parsed): Promise<PolicyDefinitionListResult> =>
          client.listPolicyDefinitions({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_definitions_get",
      description: `Retrieves the policy definition in the given subscription with the given name from GET ${SUB_NAME_PATH}.`,
      method: "GET",
      path: SUB_NAME_PATH,
      operationId: "PolicyDefinitions_Get",
      inputSchema: subscriptionDefinitionSchema,
      handler: (input) =>
        run(subscriptionDefinitionSchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.getPolicyDefinition({
            subscriptionId: parsed.subscriptionId,
            policyDefinitionName: parsed.policyDefinitionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policy_definitions_create_or_update",
      description: `Creates or updates a policy definition in the given subscription with the given name via PUT ${SUB_NAME_PATH}.`,
      method: "PUT",
      path: SUB_NAME_PATH,
      operationId: "PolicyDefinitions_CreateOrUpdate",
      inputSchema: subscriptionDefinitionBodySchema,
      handler: (input) =>
        run(subscriptionDefinitionBodySchema, input, async (parsed): Promise<PolicyDefinition> =>
          client.createOrUpdatePolicyDefinition(
            {
              subscriptionId: parsed.subscriptionId,
              policyDefinitionName: parsed.policyDefinitionName,
              apiVersion: parsed.apiVersion,
            },
            toPolicyDefinition(parsed.policyDefinition)
          )
        ),
    },
    {
      name: "policy_definitions_delete",
      description: `Deletes the policy definition in the given subscription with the given name via DELETE ${SUB_NAME_PATH}.`,
      method: "DELETE",
      path: SUB_NAME_PATH,
      operationId: "PolicyDefinitions_Delete",
      inputSchema: subscriptionDefinitionSchema,
      handler: (input) =>
        run(subscriptionDefinitionSchema, input, async (parsed): Promise<PolicyDefinition | undefined> =>
          client.deletePolicyDefinition({
            subscriptionId: parsed.subscriptionId,
            policyDefinitionName: parsed.policyDefinitionName,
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
