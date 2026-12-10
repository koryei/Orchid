import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendContract,
  type BackendCollection,
  type BackendReconnectContract,
  type BackendUpdateParameters,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the API Management Backend API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-16";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const BACKEND_PATH = `${SERVICE_PATH}/backends/{backendId}`;

const serviceScopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
  apiVersion: z.string().min(1).optional().describe("Overrides the default api-version query value"),
};

const backendScopeShape = {
  ...serviceScopeShape,
  backendId: z.string().min(1).describe("Backend entity identifier"),
  ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match header)"),
};

const proxySchema = z
  .object({
    url: z.string().optional(),
    username: z.string().optional(),
    password: z.string().optional(),
  })
  .strict();

const tlsSchema = z
  .object({
    validateCertificateChain: z.boolean().optional(),
    validateCertificateName: z.boolean().optional(),
  })
  .strict();

const propertiesSchema = z
  .object({
    title: z.string().optional(),
    description: z.string().optional(),
    resourceId: z.string().optional(),
    url: z.string().optional(),
    protocol: z.string().optional(),
    credentials: z.record(z.array(z.string())).optional(),
    proxy: proxySchema.optional(),
    tls: tlsSchema.optional(),
  })
  .strict();

const backendContractSchema = z
  .object({
    id: z.string().optional(),
    type: z.string().optional(),
    name: z.string().optional(),
    properties: propertiesSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...serviceScopeShape,
    filter: z.string().optional().describe("OData $filter expression"),
    top: z.number().int().nonnegative().optional().describe("OData $top page size"),
    skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
  })
  .strict();

const getSchema = z.object({ ...backendScopeShape }).strict();

const createSchema = z
  .object({ ...backendScopeShape, body: backendContractSchema })
  .strict();

const updateSchema = z
  .object({
    ...backendScopeShape,
    body: z.object({ properties: propertiesSchema.optional() }).strict(),
  })
  .strict();

const reconnectSchema = z
  .object({
    ...backendScopeShape,
    body: z
      .object({ properties: z.object({ after: z.string().optional() }).strict().optional() })
      .strict()
      .optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "backend_list_by_service",
      description: `Lists a collection of backends in the specified service instance (GET ${SERVICE_PATH}/backends).`,
      method: "GET",
      path: `${SERVICE_PATH}/backends`,
      operationId: "Backend_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<BackendCollection> =>
          client.listBackends({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "backend_get_entity_tag",
      description: `Gets the entity state (ETag) version of the backend (HEAD ${BACKEND_PATH}).`,
      method: "HEAD",
      path: BACKEND_PATH,
      operationId: "Backend_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<string> => {
          const etag = await client.getBackendEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            backendId: parsed.backendId,
            apiVersion: parsed.apiVersion,
          });
          return etag ?? "no-etag";
        }),
    },
    {
      name: "backend_get",
      description: `Gets the details of the backend specified by its identifier (GET ${BACKEND_PATH}).`,
      method: "GET",
      path: BACKEND_PATH,
      operationId: "Backend_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<BackendContract> =>
          client.getBackend({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            backendId: parsed.backendId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "backend_create_or_update",
      description: `Creates or updates a backend (PUT ${BACKEND_PATH}).`,
      method: "PUT",
      path: BACKEND_PATH,
      operationId: "Backend_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<BackendContract> =>
          client.createOrUpdateBackend(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
            },
            parsed.body
          )
        ),
    },
    {
      name: "backend_update",
      description: `Updates an existing backend (PATCH ${BACKEND_PATH}).`,
      method: "PATCH",
      path: BACKEND_PATH,
      operationId: "Backend_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<void> =>
          client.updateBackend(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
            },
            parsed.body as BackendUpdateParameters
          )
        ),
    },
    {
      name: "backend_delete",
      description: `Deletes the specified backend (DELETE ${BACKEND_PATH}).`,
      method: "DELETE",
      path: BACKEND_PATH,
      operationId: "Backend_Delete",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<void> =>
          client.deleteBackend({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            backendId: parsed.backendId,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "backend_reconnect",
      description: `Notifies the APIM proxy to reconnect to the backend (POST ${BACKEND_PATH}/reconnect).`,
      method: "POST",
      path: `${BACKEND_PATH}/reconnect`,
      operationId: "Backend_Reconnect",
      inputSchema: reconnectSchema,
      handler: (input) =>
        run(reconnectSchema, input, async (parsed): Promise<void> =>
          client.reconnectBackend(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as BackendReconnectContract | undefined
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
