/**
 * Semantic MCP server for the Azure API Management Backend API.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link ApiManagementBackendClient}.
 */
import { z } from "zod";
import {
  ApiManagementBackendClient,
  type BackendContract,
  type BackendListQuery,
  type BackendPathParams,
  type BackendReconnectContract,
  type BackendUpdateParameters,
  type ClientConfig,
  type Json,
  type ServicePathParams,
} from "./client.js";

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonSchema), z.record(jsonSchema)])
);

const subscriptionId = z.string().min(1).describe("Azure subscription identifier.");
const resourceGroupName = z.string().min(1).describe("Resource group containing the API Management service.");
const serviceName = z.string().min(1).describe("API Management service instance name.");
const backendId = z.string().min(1).describe("Identifier of the backend entity.");
const ifMatch = z.string().min(1).describe("Entity state ETag; use '*' to force the operation.");

const serviceShape = { subscriptionId, resourceGroupName, serviceName };
const backendShape = { ...serviceShape, backendId };

const backendPropertiesSchema = z
  .object({
    title: z.string().optional().describe("Backend title."),
    description: z.string().optional().describe("Backend description."),
    resourceId: z.string().optional().describe("Azure resource identifier of the managed backend."),
    url: z.string().optional().describe("Runtime URL of the backend."),
    protocol: z.enum(["http", "soap"]).optional().describe("Backend communication protocol."),
  })
  .strict();

const backendCredentialsSchema = z
  .object({
    certificate: z.array(z.string()).optional().describe("Client certificate thumbprints."),
    header: z.record(z.array(z.string())).optional().describe("Header names mapped to their values."),
    query: z.record(z.array(z.string())).optional().describe("Query parameter names mapped to their values."),
    authorization: z
      .object({
        scheme: z.string().optional().describe("Authentication scheme, e.g. 'Basic'."),
        parameter: z.string().optional().describe("Authentication parameter, e.g. the token value."),
      })
      .strict()
      .optional(),
  })
  .strict();

const backendProxySchema = z
  .object({
    url: z.string().optional().describe("Proxy server URL."),
    username: z.string().optional().describe("Proxy server username."),
    password: z.string().optional().describe("Proxy server password."),
  })
  .strict();

const backendTlsSchema = z
  .object({
    validateCertificateChain: z.boolean().optional(),
    validateCertificateName: z.boolean().optional(),
  })
  .strict();

const backendContractSchema = z
  .object({
    id: z.string().optional().describe("Resource identifier."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: backendPropertiesSchema.optional(),
    credentials: backendCredentialsSchema.optional(),
    proxy: backendProxySchema.optional(),
    tls: backendTlsSchema.optional(),
  })
  .strict();

const backendUpdateSchema = z
  .object({
    properties: backendPropertiesSchema.optional(),
    credentials: backendCredentialsSchema.optional(),
    proxy: backendProxySchema.optional(),
    tls: backendTlsSchema.optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    resourceId: z.string().optional(),
    url: z.string().optional(),
    protocol: z.enum(["http", "soap"]).optional(),
  })
  .strict();

const reconnectSchema = z
  .object({
    after: z.string().optional().describe("ISO 8601 duration to wait before reconnecting."),
    properties: z.record(jsonSchema).optional().describe("Additional reconnect properties."),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementBackendClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

interface ListInput extends ServicePathParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

interface GetInput extends BackendPathParams {
  readonly ifMatch?: string;
}

interface CreateInput extends BackendPathParams {
  readonly body: BackendContract;
  readonly ifMatch?: string;
}

interface UpdateInput extends BackendPathParams {
  readonly body: BackendUpdateParameters;
  readonly ifMatch: string;
}

interface DeleteInput extends BackendPathParams {
  readonly ifMatch: string;
}

interface ReconnectInput extends BackendPathParams {
  readonly body?: BackendReconnectContract;
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "apimanagement_Backend_ListByService",
    description: "Lists a collection of backends in the specified API Management service instance.",
    method: "GET",
    path:
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends",
    operationId: "Backend_ListByService",
    inputSchema: z
      .object({
        ...serviceShape,
        filter: z.string().optional().describe("OData filter expression over name, title and url."),
        top: z.number().int().positive().optional().describe("Number of records to return."),
        skip: z.number().int().nonnegative().optional().describe("Number of records to skip."),
      })
      .strict(),
    handler: (input: ListInput, { client }) => {
      const query: BackendListQuery = { filter: input.filter, top: input.top, skip: input.skip };
      return client.listBackends(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
        },
        query
      );
    },
  }),
  defineTool({
    name: "apimanagement_Backend_GetEntityTag",
    description: "Gets the entity state (Etag) version of the backend specified by its identifier.",
    method: "HEAD",
    path:
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}",
    operationId: "Backend_GetEntityTag",
    inputSchema: z.object({ ...backendShape }).strict(),
    handler: (input: BackendPathParams, { client }) => client.getBackendEntityTag(input),
  }),
  defineTool({
    name: "apimanagement_Backend_Get",
    description: "Gets the details of the backend specified by its identifier.",
    method: "GET",
    path:
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}",
    operationId: "Backend_Get",
    inputSchema: z.object({ ...backendShape }).strict(),
    handler: (input: BackendPathParams, { client }) => client.getBackend(input),
  }),
  defineTool({
    name: "apimanagement_Backend_CreateOrUpdate",
    description: "Creates or updates a backend entity.",
    method: "PUT",
    path:
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}",
    operationId: "Backend_CreateOrUpdate",
    inputSchema: z
      .object({
        ...backendShape,
        body: backendContractSchema.describe("Create parameters."),
        ifMatch: ifMatch.optional(),
      })
      .strict(),
    handler: (input: CreateInput, { client }) =>
      client.createOrUpdateBackend(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          backendId: input.backendId,
        },
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "apimanagement_Backend_Update",
    description: "Updates an existing backend entity.",
    method: "PATCH",
    path:
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}",
    operationId: "Backend_Update",
    inputSchema: z
      .object({
        ...backendShape,
        body: backendUpdateSchema.describe("Update parameters."),
        ifMatch,
      })
      .strict(),
    handler: (input: UpdateInput, { client }) =>
      client.updateBackend(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          backendId: input.backendId,
        },
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "apimanagement_Backend_Delete",
    description: "Deletes the specified backend entity.",
    method: "DELETE",
    path:
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}",
    operationId: "Backend_Delete",
    inputSchema: z.object({ ...backendShape, ifMatch }).strict(),
    handler: (input: DeleteInput, { client }) =>
      client.deleteBackend(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          backendId: input.backendId,
        },
        input.ifMatch
      ),
  }),
  defineTool({
    name: "apimanagement_Backend_Reconnect",
    description:
      "Notifies the API Management proxy to create a new connection to the backend after the specified timeout.",
    method: "POST",
    path:
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}/reconnect",
    operationId: "Backend_Reconnect",
    inputSchema: z.object({ ...backendShape, body: reconnectSchema.optional() }).strict(),
    handler: (input: ReconnectInput, { client }) =>
      client.reconnectBackend(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          serviceName: input.serviceName,
          backendId: input.backendId,
        },
        input.body
      ),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ApiManagementBackendClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
