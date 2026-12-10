import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type OperationResult,
  type PrivateEndpointConnection,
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

/** Semantic MCP server exposing every operation of the private endpoint API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-28";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const privateEndpointConnectionName = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/)
  .describe("Name of the private endpoint connection.");
const privateLinkSubResourceName = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/)
  .describe("Name of the private link resource.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");

const connectionState = z
  .object({
    status: z.string().optional().describe("Indicates whether the connection is approved, rejected or pending."),
    description: z.string().optional().describe("The reason for approval or rejection."),
    actionsRequired: z.string().optional().describe("A message indicating if changes are required."),
  })
  .strict();

const connectionBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    properties: z
      .object({
        privateEndpoint: z
          .object({ id: z.string().optional().describe("Resource ID of the private endpoint.") })
          .strict()
          .optional()
          .describe("The private endpoint resource."),
        privateLinkServiceConnectionState: connectionState
          .optional()
          .describe("A collection of information about the state of the connection."),
      })
      .strict()
      .optional()
      .describe("Properties of the private endpoint connection request."),
  })
  .strict()
  .describe("Private Endpoint Connection Approval Request.");

const serviceFields = { subscriptionId, resourceGroupName, serviceName, apiVersion };

const listConnectionsSchema = z.object({ ...serviceFields }).strict();

const connectionSchema = z
  .object({ ...serviceFields, privateEndpointConnectionName })
  .strict();

const createConnectionSchema = z
  .object({ ...serviceFields, privateEndpointConnectionName, body: connectionBody })
  .strict();

const privateLinkResourceSchema = z
  .object({ ...serviceFields, privateLinkSubResourceName })
  .strict();

function textResult(data: unknown): McpToolResult {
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

function summarize(result: OperationResult<PrivateEndpointConnection>): string {
  const name = result.value?.name ?? "privateEndpointConnection";
  return `${result.status} ${name}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_list_private_endpoint_connections",
      description:
        "Lists all private endpoint connections of the API Management service instance.",
      ...endpoint("PrivateEndpointConnection_ListByService"),
      operationId: "PrivateEndpointConnection_ListByService",
      inputSchema: listConnectionsSchema,
      handler: (input) =>
        run(listConnectionsSchema, input, async (parsed) =>
          client.listPrivateEndpointConnections(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_get_private_endpoint_connection",
      description:
        "Gets the details of the Private Endpoint Connection specified by its identifier.",
      ...endpoint("PrivateEndpointConnection_GetByName"),
      operationId: "PrivateEndpointConnection_GetByName",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed) =>
          client.getPrivateEndpointConnection(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              privateEndpointConnectionName: parsed.privateEndpointConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_create_or_update_private_endpoint_connection",
      description: "Creates a new Private Endpoint Connection or updates an existing one.",
      ...endpoint("PrivateEndpointConnection_CreateOrUpdate"),
      operationId: "PrivateEndpointConnection_CreateOrUpdate",
      inputSchema: createConnectionSchema,
      handler: (input) =>
        run(createConnectionSchema, input, async (parsed) =>
          summarize(
            await client.createOrUpdatePrivateEndpointConnection(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                privateEndpointConnectionName: parsed.privateEndpointConnectionName,
                body: parsed.body,
              },
              { apiVersion: parsed.apiVersion }
            )
          )
        ),
    },
    {
      name: "api_management_delete_private_endpoint_connection",
      description: "Deletes the specified Private Endpoint Connection.",
      ...endpoint("PrivateEndpointConnection_Delete"),
      operationId: "PrivateEndpointConnection_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed) =>
          client.deletePrivateEndpointConnection(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              privateEndpointConnectionName: parsed.privateEndpointConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_list_private_link_resources",
      description: "Gets the private link resources of the API Management service instance.",
      ...endpoint("PrivateEndpointConnection_ListPrivateLinkResources"),
      operationId: "PrivateEndpointConnection_ListPrivateLinkResources",
      inputSchema: listConnectionsSchema,
      handler: (input) =>
        run(listConnectionsSchema, input, async (parsed) =>
          client.listPrivateLinkResources(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_get_private_link_resource",
      description: "Gets a single private link resource of the API Management service instance.",
      ...endpoint("PrivateEndpointConnection_GetPrivateLinkResource"),
      operationId: "PrivateEndpointConnection_GetPrivateLinkResource",
      inputSchema: privateLinkResourceSchema,
      handler: (input) =>
        run(privateLinkResourceSchema, input, async (parsed) =>
          client.getPrivateLinkResource(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              privateLinkSubResourceName: parsed.privateLinkSubResourceName,
            },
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
