import { z } from "zod";
import {
  ApiError,
  ManagementLockClient,
  type ManagementLockCreateOrUpdateParameters,
  type ManagementLockListResult,
  type ManagementLockObject,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Management Locks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-locks-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .regex(/^[-\w._()]+$/, "Resource group names allow only word characters, dots, underscores and parentheses.")
  .describe("The name of the resource group containing the locks.");
const lockNameSchema = z
  .string()
  .min(1)
  .max(260)
  .describe("The name of the lock. Maximum 260 characters, no control characters.");
const filterSchema = z
  .string()
  .optional()
  .describe("The filter to apply on the operation, for example atScope().");
const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope for the lock: /subscriptions/{id}, /subscriptions/{id}/resourcegroups/{rg} or a fully qualified resource ID."
  );
const resourceProviderNamespaceSchema = z.string().min(1).describe("The namespace of the resource provider.");
const parentResourcePathSchema = z.string().min(1).describe("The parent resource identity.");
const resourceTypeSchema = z.string().min(1).describe("The resource type of the locked resource.");
const resourceNameSchema = z.string().min(1).describe("The name of the locked resource.");

const lockLevelSchema = z
  .enum(["NotSpecified", "CanNotDelete", "ReadOnly"])
  .describe("The level of the lock. ReadOnly blocks modifications, CanNotDelete blocks deletions.");

const lockOwnerSchema = z
  .object({
    applicationId: z.string().optional().describe("The application ID of the lock owner."),
  })
  .strict();

const lockPropertiesSchema = z
  .object({
    level: lockLevelSchema,
    notes: z.string().max(512).optional().describe("Notes about the lock. Maximum of 512 characters."),
    owners: z.array(lockOwnerSchema).optional().describe("The owners of the lock."),
  })
  .strict();

const lockBodySchema: z.ZodType<ManagementLockCreateOrUpdateParameters> = z
  .object({
    properties: lockPropertiesSchema.describe("The management lock parameters."),
  })
  .strict();

const emptySchema = z.object({}).strict();

const filterOnlySchema = z.object({ filter: filterSchema }).strict();

const subscriptionListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, filter: filterSchema })
  .strict();

const subscriptionLockSchema = z
  .object({ subscriptionId: subscriptionIdSchema, lockName: lockNameSchema })
  .strict();

const subscriptionLockBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    lockName: lockNameSchema,
    body: lockBodySchema.describe("The management lock parameters."),
  })
  .strict();

const resourceGroupListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, filter: filterSchema })
  .strict();

const resourceGroupLockSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    lockName: lockNameSchema,
  })
  .strict();

const resourceGroupLockBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    lockName: lockNameSchema,
    body: lockBodySchema.describe("The management lock parameters."),
  })
  .strict();

const resourceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: resourceProviderNamespaceSchema,
    parentResourcePath: parentResourcePathSchema,
    resourceType: resourceTypeSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const resourceListSchema = resourceScopeSchema.extend({ filter: filterSchema }).strict();

const resourceLockSchema = resourceScopeSchema.extend({ lockName: lockNameSchema }).strict();

const resourceLockBodySchema = resourceScopeSchema
  .extend({ lockName: lockNameSchema, body: lockBodySchema.describe("The management lock parameters.") })
  .strict();

const scopeListSchema = z.object({ scope: scopeSchema, filter: filterSchema }).strict();

const scopeLockSchema = z.object({ scope: scopeSchema, lockName: lockNameSchema }).strict();

const scopeLockBodySchema = z
  .object({
    scope: scopeSchema,
    lockName: lockNameSchema,
    body: lockBodySchema.describe("The management lock parameters."),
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
export function createMcpTools(client: ManagementLockClient): readonly McpTool[] {
  return [
    {
      name: "authorization_operations_list",
      description: "Lists all of the available Microsoft.Authorization REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Authorization/operations",
      operationId: "AuthorizationOperations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "management_locks_list_at_subscription_level",
      description: "Gets all the management locks for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks",
      operationId: "ManagementLocks_ListAtSubscriptionLevel",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(
          subscriptionListSchema,
          input,
          async (parsed): Promise<ManagementLockListResult> =>
            client.listLocksAtSubscriptionLevel(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "management_locks_delete_at_subscription_level",
      description: "Deletes the management lock at the subscription level.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_DeleteAtSubscriptionLevel",
      inputSchema: subscriptionLockSchema,
      handler: (input) =>
        run(subscriptionLockSchema, input, async (parsed): Promise<null> => {
          await client.deleteLockAtSubscriptionLevel(parsed.subscriptionId, parsed.lockName);
          return null;
        }),
    },
    {
      name: "management_locks_get_at_subscription_level",
      description: "Gets a management lock at the subscription level.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_GetAtSubscriptionLevel",
      inputSchema: subscriptionLockSchema,
      handler: (input) =>
        run(
          subscriptionLockSchema,
          input,
          async (parsed): Promise<ManagementLockObject> =>
            client.getLockAtSubscriptionLevel(parsed.subscriptionId, parsed.lockName)
        ),
    },
    {
      name: "management_locks_create_or_update_at_subscription_level",
      description: "Creates or updates a management lock at the subscription level.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_CreateOrUpdateAtSubscriptionLevel",
      inputSchema: subscriptionLockBodySchema,
      handler: (input) =>
        run(
          subscriptionLockBodySchema,
          input,
          async (parsed): Promise<ManagementLockObject> =>
            client.createOrUpdateLockAtSubscriptionLevel(parsed.subscriptionId, parsed.lockName, parsed.body)
        ),
    },
    {
      name: "management_locks_list_at_resource_group_level",
      description: "Gets all the management locks for a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks",
      operationId: "ManagementLocks_ListAtResourceGroupLevel",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(
          resourceGroupListSchema,
          input,
          async (parsed): Promise<ManagementLockListResult> =>
            client.listLocksAtResourceGroupLevel(parsed.subscriptionId, parsed.resourceGroupName, {
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "management_locks_delete_at_resource_group_level",
      description: "Deletes a management lock at the resource group level.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_DeleteAtResourceGroupLevel",
      inputSchema: resourceGroupLockSchema,
      handler: (input) =>
        run(resourceGroupLockSchema, input, async (parsed): Promise<null> => {
          await client.deleteLockAtResourceGroupLevel(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.lockName
          );
          return null;
        }),
    },
    {
      name: "management_locks_get_at_resource_group_level",
      description: "Gets a management lock at the resource group level.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_GetAtResourceGroupLevel",
      inputSchema: resourceGroupLockSchema,
      handler: (input) =>
        run(
          resourceGroupLockSchema,
          input,
          async (parsed): Promise<ManagementLockObject> =>
            client.getLockAtResourceGroupLevel(parsed.subscriptionId, parsed.resourceGroupName, parsed.lockName)
        ),
    },
    {
      name: "management_locks_create_or_update_at_resource_group_level",
      description: "Creates or updates a management lock at the resource group level.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_CreateOrUpdateAtResourceGroupLevel",
      inputSchema: resourceGroupLockBodySchema,
      handler: (input) =>
        run(
          resourceGroupLockBodySchema,
          input,
          async (parsed): Promise<ManagementLockObject> =>
            client.createOrUpdateLockAtResourceGroupLevel(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.lockName,
              parsed.body
            )
        ),
    },
    {
      name: "management_locks_list_at_resource_level",
      description: "Gets all the management locks for a resource or any level below resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks",
      operationId: "ManagementLocks_ListAtResourceLevel",
      inputSchema: resourceListSchema,
      handler: (input) =>
        run(
          resourceListSchema,
          input,
          async (parsed): Promise<ManagementLockListResult> =>
            client.listLocksAtResourceLevel(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceProviderNamespace,
              parsed.parentResourcePath,
              parsed.resourceType,
              parsed.resourceName,
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "management_locks_delete_at_resource_level",
      description: "Deletes the management lock of a resource or any level below the resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_DeleteAtResourceLevel",
      inputSchema: resourceLockSchema,
      handler: (input) =>
        run(resourceLockSchema, input, async (parsed): Promise<null> => {
          await client.deleteLockAtResourceLevel(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.resourceProviderNamespace,
            parsed.parentResourcePath,
            parsed.resourceType,
            parsed.resourceName,
            parsed.lockName
          );
          return null;
        }),
    },
    {
      name: "management_locks_get_at_resource_level",
      description: "Gets the management lock of a resource or any level below the resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_GetAtResourceLevel",
      inputSchema: resourceLockSchema,
      handler: (input) =>
        run(
          resourceLockSchema,
          input,
          async (parsed): Promise<ManagementLockObject> =>
            client.getLockAtResourceLevel(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceProviderNamespace,
              parsed.parentResourcePath,
              parsed.resourceType,
              parsed.resourceName,
              parsed.lockName
            )
        ),
    },
    {
      name: "management_locks_create_or_update_at_resource_level",
      description: "Creates or updates a management lock at the resource level or any level below the resource.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_CreateOrUpdateAtResourceLevel",
      inputSchema: resourceLockBodySchema,
      handler: (input) =>
        run(
          resourceLockBodySchema,
          input,
          async (parsed): Promise<ManagementLockObject> =>
            client.createOrUpdateLockAtResourceLevel(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.resourceProviderNamespace,
              parsed.parentResourcePath,
              parsed.resourceType,
              parsed.resourceName,
              parsed.lockName,
              parsed.body
            )
        ),
    },
    {
      name: "management_locks_list_by_scope",
      description: "Gets all the management locks for a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/locks",
      operationId: "ManagementLocks_ListByScope",
      inputSchema: scopeListSchema,
      handler: (input) =>
        run(
          scopeListSchema,
          input,
          async (parsed): Promise<ManagementLockListResult> =>
            client.listLocksByScope(parsed.scope, { filter: parsed.filter })
        ),
    },
    {
      name: "management_locks_delete_by_scope",
      description: "Deletes a management lock by scope.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_DeleteByScope",
      inputSchema: scopeLockSchema,
      handler: (input) =>
        run(scopeLockSchema, input, async (parsed): Promise<null> => {
          await client.deleteLockByScope(parsed.scope, parsed.lockName);
          return null;
        }),
    },
    {
      name: "management_locks_get_by_scope",
      description: "Gets a management lock by scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_GetByScope",
      inputSchema: scopeLockSchema,
      handler: (input) =>
        run(
          scopeLockSchema,
          input,
          async (parsed): Promise<ManagementLockObject> => client.getLockByScope(parsed.scope, parsed.lockName)
        ),
    },
    {
      name: "management_locks_create_or_update_by_scope",
      description: "Creates or updates a management lock by scope.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_CreateOrUpdateByScope",
      inputSchema: scopeLockBodySchema,
      handler: (input) =>
        run(
          scopeLockBodySchema,
          input,
          async (parsed): Promise<ManagementLockObject> =>
            client.createOrUpdateLockByScope(parsed.scope, parsed.lockName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ManagementLockClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ManagementLockClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ManagementLockClient());
