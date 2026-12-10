import { z } from "zod";
import { CosmosPrivateEndpointConnectionClient, type ClientOptions } from "./client.js";

const privateEndpointSchema = z
  .object({
    id: z.string().optional().describe("Resource id of the private endpoint."),
  })
  .strict();

const privateLinkServiceConnectionStateSchema = z
  .object({
    actionsRequired: z
      .string()
      .optional()
      .describe("Any action required beyond the basic approve/reject/disconnect workflow."),
    description: z.string().optional().describe("The private link service connection description."),
    status: z.string().optional().describe("The private link service connection status."),
  })
  .strict();

const privateEndpointConnectionPropertiesSchema = z
  .object({
    privateEndpoint: privateEndpointSchema.optional().describe("Private endpoint which the connection belongs to."),
    privateLinkServiceConnectionState: privateLinkServiceConnectionStateSchema
      .optional()
      .describe("Connection state of the private endpoint connection."),
  })
  .strict();

const privateEndpointConnectionSchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: privateEndpointConnectionPropertiesSchema
      .optional()
      .describe("Properties of the private endpoint connection."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");
const accountName = z
  .string()
  .min(3)
  .max(50)
  .describe("Cosmos DB database account name.");
const privateEndpointConnectionName = z
  .string()
  .min(1)
  .describe("The name of the private endpoint connection.");

const accountScopeShape = { subscriptionId, resourceGroupName, accountName };
const connectionScopeShape = { ...accountScopeShape, privateEndpointConnectionName };

export const PrivateEndpointConnectionsListByDatabaseAccountInput = z.object(accountScopeShape).strict();
export const PrivateEndpointConnectionsGetInput = z.object(connectionScopeShape).strict();
export const PrivateEndpointConnectionsDeleteInput = z.object(connectionScopeShape).strict();
export const PrivateEndpointConnectionsCreateOrUpdateInput = z
  .object({
    ...connectionScopeShape,
    body: privateEndpointConnectionSchema.describe("The private endpoint connection to approve or reject."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const CONNECTIONS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/privateEndpointConnections";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new CosmosPrivateEndpointConnectionClient(options);
  return [
    {
      name: "cosmos_private_endpoint_connections_list",
      description: "List all private endpoint connections on a Cosmos DB account.",
      method: "GET",
      path: CONNECTIONS_BASE,
      operationId: "PrivateEndpointConnections_ListByDatabaseAccount",
      inputSchema: PrivateEndpointConnectionsListByDatabaseAccountInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PrivateEndpointConnectionsListByDatabaseAccountInput.parse(input);
        return client.listByDatabaseAccount(parsed);
      },
    },
    {
      name: "cosmos_private_endpoint_connections_get",
      description: "Gets a private endpoint connection.",
      method: "GET",
      path: `${CONNECTIONS_BASE}/{privateEndpointConnectionName}`,
      operationId: "PrivateEndpointConnections_Get",
      inputSchema: PrivateEndpointConnectionsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PrivateEndpointConnectionsGetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "cosmos_private_endpoint_connections_create_or_update",
      description: "Approve or reject a private endpoint connection with a given name.",
      method: "PUT",
      path: `${CONNECTIONS_BASE}/{privateEndpointConnectionName}`,
      operationId: "PrivateEndpointConnections_CreateOrUpdate",
      inputSchema: PrivateEndpointConnectionsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PrivateEndpointConnectionsCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
    {
      name: "cosmos_private_endpoint_connections_delete",
      description: "Deletes a private endpoint connection with a given name.",
      method: "DELETE",
      path: `${CONNECTIONS_BASE}/{privateEndpointConnectionName}`,
      operationId: "PrivateEndpointConnections_Delete",
      inputSchema: PrivateEndpointConnectionsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PrivateEndpointConnectionsDeleteInput.parse(input);
        await client.delete(parsed);
        return { deleted: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
