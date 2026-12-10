import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the MSI client. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-msi-managedidentity-2018-11-30-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ManagedIdentity/operations";
const IDENTITIES_BY_SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ManagedIdentity/userAssignedIdentities";
const IDENTITIES_BY_RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities";
const IDENTITY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{resourceName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of API to invoke, for example 2018-11-30");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Id of the Subscription to which the identity belongs");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Resource Group to which the identity belongs");

const resourceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the identity resource");

const identityPropertiesSchema = z
  .object({
    clientId: z.string().optional().describe("The id of the app associated with the identity"),
    clientSecretUrl: z.string().optional().describe("The ManagedServiceIdentity DataPlane URL"),
    principalId: z.string().optional().describe("The id of the service principal object"),
    tenantId: z.string().optional().describe("The id of the tenant which the identity belongs to"),
  })
  .strict();

const identityBodySchema = z
  .object({
    location: z.string().optional().describe("The Azure region where the identity lives"),
    properties: identityPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict()
  .describe("Parameters for the identity resource");

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const listBySubscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const identitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const identityWriteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: identityBodySchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "Lists available operations for the Microsoft.ManagedIdentity provider from GET " + `${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "user_assigned_identities_list_by_subscription",
      description:
        "Lists all the userAssignedIdentities available under the specified subscription from GET " +
        `${IDENTITIES_BY_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: IDENTITIES_BY_SUBSCRIPTION_PATH,
      operationId: "UserAssignedIdentities_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<UserAssignedIdentitiesListResult> =>
            client.userAssignedIdentitiesListBySubscription({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "user_assigned_identities_list_by_resource_group",
      description:
        "Lists all the userAssignedIdentities available under the specified ResourceGroup from GET " +
        `${IDENTITIES_BY_RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: IDENTITIES_BY_RESOURCE_GROUP_PATH,
      operationId: "UserAssignedIdentities_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<UserAssignedIdentitiesListResult> =>
            client.userAssignedIdentitiesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "user_assigned_identities_get",
      description: "Gets the identity from GET " + `${IDENTITY_PATH}.`,
      method: "GET",
      path: IDENTITY_PATH,
      operationId: "UserAssignedIdentities_Get",
      inputSchema: identitySchema,
      handler: (input) =>
        run(identitySchema, input, async (parsed): Promise<Identity> =>
          client.userAssignedIdentitiesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "user_assigned_identities_create_or_update",
      description:
        "Creates or updates an identity in the specified subscription and resource group from PUT " +
        `${IDENTITY_PATH}.`,
      method: "PUT",
      path: IDENTITY_PATH,
      operationId: "UserAssignedIdentities_CreateOrUpdate",
      inputSchema: identityWriteSchema,
      handler: (input) =>
        run(identityWriteSchema, input, async (parsed): Promise<Identity> =>
          client.userAssignedIdentitiesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "user_assigned_identities_update",
      description:
        "Updates an identity in the specified subscription and resource group from PATCH " + `${IDENTITY_PATH}.`,
      method: "PATCH",
      path: IDENTITY_PATH,
      operationId: "UserAssignedIdentities_Update",
      inputSchema: identityWriteSchema,
      handler: (input) =>
        run(identityWriteSchema, input, async (parsed): Promise<Identity> =>
          client.userAssignedIdentitiesUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "user_assigned_identities_delete",
      description: "Deletes the identity from DELETE " + `${IDENTITY_PATH}.`,
      method: "DELETE",
      path: IDENTITY_PATH,
      operationId: "UserAssignedIdentities_Delete",
      inputSchema: identitySchema,
      handler: (input) =>
        run(identitySchema, input, async (parsed): Promise<undefined> =>
          client.userAssignedIdentitiesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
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
