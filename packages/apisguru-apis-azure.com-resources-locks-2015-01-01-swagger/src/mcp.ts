import { z } from "zod";
import {
  ApiError,
  LocksClient,
  type ManagementLockListResult,
  type ManagementLockObject,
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

/** Semantic MCP server exposing every operation of the Azure Management Locks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-locks-2015-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group. The name is case insensitive.");
const lockNameSchema = z.string().min(1).describe("The name of the management lock.");
const filterSchema = z.string().optional().describe("The filter to apply on the operation.");

const lockLevelSchema = z
  .enum(["NotSpecified", "CanNotDelete", "ReadOnly"])
  .describe("The lock level of the management lock.");

const managementLockPropertiesSchema = z
  .object({
    level: lockLevelSchema.optional(),
    notes: z.string().optional().describe("The notes of the management lock."),
  })
  .strict();

const managementLockObjectSchema: z.ZodType<ManagementLockObject> = z
  .object({
    id: z.string().optional().describe("The Id of the lock."),
    name: z.string().optional().describe("The name of the lock."),
    properties: managementLockPropertiesSchema.optional().describe("The management lock properties."),
    type: z.string().optional().describe("The type of the lock."),
  })
  .strict();

const subscriptionKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, lockName: lockNameSchema })
  .strict();

const subscriptionListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, filter: filterSchema })
  .strict();

const resourceGroupListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, filter: filterSchema })
  .strict();

const resourceGroupKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    lockName: lockNameSchema,
  })
  .strict();

const resourceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: z.string().min(1).describe("Resource identity."),
    parentResourcePath: z.string().min(1).describe("Resource identity."),
    resourceType: z.string().min(1).describe("Resource identity."),
    resourceName: z.string().min(1).describe("Resource identity."),
  })
  .strict();

const resourceScopeListSchema = resourceScopeSchema.extend({ filter: filterSchema }).strict();

const resourceScopeKeySchema = resourceScopeSchema.extend({ lockName: lockNameSchema }).strict();

const subscriptionCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    lockName: lockNameSchema,
    body: managementLockObjectSchema.describe("The management lock parameters."),
  })
  .strict();

const resourceGroupCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    lockName: lockNameSchema,
    body: managementLockObjectSchema.describe("The management lock parameters."),
  })
  .strict();

const resourceLevelCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceProviderNamespace: z.string().min(1).describe("Resource identity."),
    parentResourcePath: z.string().min(1).describe("Resource identity."),
    resourceType: z.string().min(1).describe("Resource identity."),
    resourceName: z.string().min(1).describe("Resource identity."),
    lockName: lockNameSchema,
    body: managementLockObjectSchema.describe("Create or update management lock parameters."),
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
export function createMcpTools(client: LocksClient): readonly McpTool[] {
  return [
    {
      name: "locks_list_at_subscription_level",
      description: "Gets all the management locks of a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks",
      operationId: "ManagementLocks_ListAtSubscriptionLevel",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(
          subscriptionListSchema,
          input,
          async (parsed): Promise<ManagementLockListResult> =>
            client.listAtSubscriptionLevel(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "locks_delete_at_subscription_level",
      description: "Deletes the management lock of a subscription.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_DeleteAtSubscriptionLevel",
      inputSchema: subscriptionKeySchema,
      handler: (input) =>
        run(subscriptionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAtSubscriptionLevel(parsed.subscriptionId, parsed.lockName);
          return null;
        }),
    },
    {
      name: "locks_get",
      description: "Gets the management lock of a scope.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_Get",
      inputSchema: subscriptionKeySchema,
      handler: (input) =>
        run(
          subscriptionKeySchema,
          input,
          async (parsed): Promise<ManagementLockObject> => client.get(parsed.subscriptionId, parsed.lockName)
        ),
    },
    {
      name: "locks_create_or_update_at_subscription_level",
      description: "Create or update a management lock at the subscription level.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_CreateOrUpdateAtSubscriptionLevel",
      inputSchema: subscriptionCreateSchema,
      handler: (input) =>
        run(
          subscriptionCreateSchema,
          input,
          async (parsed): Promise<ManagementLockObject> =>
            client.createOrUpdateAtSubscriptionLevel(parsed.subscriptionId, parsed.lockName, parsed.body)
        ),
    },
    {
      name: "locks_list_at_resource_group_level",
      description: "Gets all the management locks of a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks",
      operationId: "ManagementLocks_ListAtResourceGroupLevel",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(
          resourceGroupListSchema,
          input,
          async (parsed): Promise<ManagementLockListResult> =>
            client.listAtResourceGroupLevel(parsed.subscriptionId, parsed.resourceGroupName, {
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "locks_delete_at_resource_group_level",
      description: "Deletes the management lock of a resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_DeleteAtResourceGroupLevel",
      inputSchema: resourceGroupKeySchema,
      handler: (input) =>
        run(resourceGroupKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAtResourceGroupLevel(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.lockName
          );
          return null;
        }),
    },
    {
      name: "locks_get_at_resource_group_level",
      description: "Gets a management lock at the resource group level.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_GetAtResourceGroupLevel",
      inputSchema: resourceGroupKeySchema,
      handler: (input) =>
        run(
          resourceGroupKeySchema,
          input,
          async (parsed): Promise<ManagementLockObject> =>
            client.getAtResourceGroupLevel(parsed.subscriptionId, parsed.resourceGroupName, parsed.lockName)
        ),
    },
    {
      name: "locks_create_or_update_at_resource_group_level",
      description: "Create or update a management lock at the resource group level.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_CreateOrUpdateAtResourceGroupLevel",
      inputSchema: resourceGroupCreateSchema,
      handler: (input) =>
        run(
          resourceGroupCreateSchema,
          input,
          async (parsed): Promise<ManagementLockObject> =>
            client.createOrUpdateAtResourceGroupLevel(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.lockName,
              parsed.body
            )
        ),
    },
    {
      name: "locks_list_at_resource_level",
      description: "Gets all the management locks of a resource or any level below resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks",
      operationId: "ManagementLocks_ListAtResourceLevel",
      inputSchema: resourceScopeListSchema,
      handler: (input) =>
        run(
          resourceScopeListSchema,
          input,
          async (parsed): Promise<ManagementLockListResult> =>
            client.listAtResourceLevel(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                resourceProviderNamespace: parsed.resourceProviderNamespace,
                parentResourcePath: parsed.parentResourcePath,
                resourceType: parsed.resourceType,
                resourceName: parsed.resourceName,
              },
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "locks_delete_at_resource_level",
      description: "Deletes the management lock of a resource or any level below resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_DeleteAtResourceLevel",
      inputSchema: resourceScopeKeySchema,
      handler: (input) =>
        run(resourceScopeKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAtResourceLevel(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceProviderNamespace: parsed.resourceProviderNamespace,
              parentResourcePath: parsed.parentResourcePath,
              resourceType: parsed.resourceType,
              resourceName: parsed.resourceName,
            },
            parsed.lockName
          );
          return null;
        }),
    },
    {
      name: "locks_create_or_update_at_resource_level",
      description: "Create or update a management lock at the resource level or any level below resource.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/locks/{lockName}",
      operationId: "ManagementLocks_CreateOrUpdateAtResourceLevel",
      inputSchema: resourceLevelCreateSchema,
      handler: (input) =>
        run(
          resourceLevelCreateSchema,
          input,
          async (parsed): Promise<ManagementLockObject> =>
            client.createOrUpdateAtResourceLevel(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                resourceProviderNamespace: parsed.resourceProviderNamespace,
                parentResourcePath: parsed.parentResourcePath,
                resourceType: parsed.resourceType,
                resourceName: parsed.resourceName,
              },
              parsed.lockName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LocksClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LocksClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LocksClient());
