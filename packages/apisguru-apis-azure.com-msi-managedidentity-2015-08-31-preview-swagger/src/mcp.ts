import { z } from "zod";
import {
  ApiError,
  ManagedIdentityClient,
  type Identity,
  type OperationListResult,
  type UserAssignedIdentitiesListResult,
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

/** Semantic MCP server exposing every operation of the ManagedIdentity API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-msi-managedidentity-2015-08-31-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Id of the Subscription to which the identity belongs.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Resource Group to which the identity belongs.");
const resourceNameSchema = z.string().min(1).describe("The name of the identity resource.");

const identitySchema: z.ZodType<Identity> = z
  .object({
    id: z.string().optional().describe("The id of the created identity."),
    location: z.string().optional().describe("The Azure region where the identity lives."),
    name: z.string().optional().describe("The name of the created identity."),
    properties: z
      .object({
        clientId: z.string().optional().describe("The id of the app associated with the identity."),
        clientSecretUrl: z.string().optional().describe("The ManagedServiceIdentity data plane URL."),
        principalId: z.string().optional().describe("The id of the service principal object."),
        tenantId: z.string().optional().describe("The id of the tenant which the identity belongs to."),
      })
      .strict()
      .optional()
      .describe("The properties associated with the identity."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z
      .string()
      .optional()
      .describe("The type of resource i.e. Microsoft.ManagedIdentity/userAssignedIdentities."),
  })
  .strict();

const operationsListSchema = z.object({}).strict();

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const identityKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
  })
  .strict();

const identityBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: identitySchema.describe("Parameters for the identity resource."),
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
export function createMcpTools(client: ManagedIdentityClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists available operations for the Microsoft.ManagedIdentity provider.",
      method: "GET",
      path: "/providers/Microsoft.ManagedIdentity/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "user_assigned_identities_list_by_subscription",
      description: "Lists all the userAssignedIdentities available under the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ManagedIdentity/userAssignedIdentities",
      operationId: "UserAssignedIdentities_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<UserAssignedIdentitiesListResult> =>
            client.listBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "user_assigned_identities_list_by_resource_group",
      description: "Lists all the userAssignedIdentities available under the specified Resource Group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities",
      operationId: "UserAssignedIdentities_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<UserAssignedIdentitiesListResult> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "user_assigned_identities_delete",
      description: "Deletes the identity.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
      operationId: "UserAssignedIdentities_Delete",
      inputSchema: identityKeySchema,
      handler: (input) =>
        run(identityKeySchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName);
          return null;
        }),
    },
    {
      name: "user_assigned_identities_get",
      description: "Gets the identity.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
      operationId: "UserAssignedIdentities_Get",
      inputSchema: identityKeySchema,
      handler: (input) =>
        run(
          identityKeySchema,
          input,
          async (parsed): Promise<Identity> =>
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName)
        ),
    },
    {
      name: "user_assigned_identities_update",
      description: "Update an identity in the specified subscription and resource group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
      operationId: "UserAssignedIdentities_Update",
      inputSchema: identityBodySchema,
      handler: (input) =>
        run(
          identityBodySchema,
          input,
          async (parsed): Promise<Identity> =>
            client.update(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName, parsed.body)
        ),
    },
    {
      name: "user_assigned_identities_create_or_update",
      description: "Create or update an identity in the specified subscription and resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}",
      operationId: "UserAssignedIdentities_CreateOrUpdate",
      inputSchema: identityBodySchema,
      handler: (input) =>
        run(
          identityBodySchema,
          input,
          async (parsed): Promise<Identity> =>
            client.createOrUpdate(parsed.subscriptionId, parsed.resourceGroupName, parsed.resourceName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ManagedIdentityClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ManagedIdentityClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ManagedIdentityClient());
