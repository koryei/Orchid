import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendContract,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-23";
const SERVER_VERSION = "0.0.1";

const BACKENDS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends";
const BACKEND_PATH = `${BACKENDS_PATH}/{backendId}`;
const RECONNECT_PATH = `${BACKEND_PATH}/reconnect`;

const serviceFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const backendFields = {
  ...serviceFields,
  backendId: z.string().min(1).describe("Backend entity identifier"),
};

const credentialsSchema = z
  .object({
    certificate: z.array(z.string()).optional(),
    query: z.record(z.array(z.string())).optional(),
    header: z.record(z.array(z.string())).optional(),
  })
  .strict();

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
    credentials: credentialsSchema.optional(),
    proxy: proxySchema.optional(),
    tls: tlsSchema.optional(),
  })
  .strict();

const backendContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: propertiesSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...serviceFields,
    filter: z.string().optional().describe("OData $filter expression"),
    top: z.number().int().positive().optional().describe("Maximum number of entities to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of entities to skip"),
  })
  .strict();

const backendIdSchema = z.object({ ...backendFields }).strict();

const createSchema = z
  .object({
    ...backendFields,
    ifMatch: z.string().optional().describe("ETag for optimistic concurrency"),
    body: backendContractSchema.describe("Backend create parameters"),
  })
  .strict();

const updateSchema = z
  .object({
    ...backendFields,
    ifMatch: z.string().min(1).describe("ETag of the entity to update"),
    body: z.object({ properties: propertiesSchema.optional() }).strict().describe("Backend update parameters"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...backendFields,
    ifMatch: z.string().min(1).describe("ETag of the entity to delete"),
  })
  .strict();

const reconnectSchema = z
  .object({
    ...backendFields,
    body: z
      .object({ properties: z.object({ after: z.string().optional() }).strict().optional() })
      .strict()
      .optional()
      .describe("Reconnect request parameters"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "backend_list_by_service",
      description: "Lists a collection of backends in the specified API Management service instance.",
      method: "GET",
      path: BACKENDS_PATH,
      operationId: "Backend_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
          client.listBackends({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "backend_get_entity_tag",
      description: "Gets the entity state (ETag) version of the backend specified by its identifier.",
      method: "HEAD",
      path: BACKEND_PATH,
      operationId: "Backend_GetEntityTag",
      inputSchema: backendIdSchema,
      handler: (input) => run(backendIdSchema, input, (parsed) => client.getBackendEntityTag(parsed)),
    },
    {
      name: "backend_get",
      description: "Gets the details of the backend specified by its identifier.",
      method: "GET",
      path: BACKEND_PATH,
      operationId: "Backend_Get",
      inputSchema: backendIdSchema,
      handler: (input) =>
        run(backendIdSchema, input, (parsed): Promise<BackendContract> => client.getBackend(parsed)),
    },
    {
      name: "backend_create_or_update",
      description: "Creates or updates a backend.",
      method: "PUT",
      path: BACKEND_PATH,
      operationId: "Backend_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed) =>
          client.createOrUpdateBackend({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            backendId: parsed.backendId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "backend_update",
      description: "Updates an existing backend.",
      method: "PATCH",
      path: BACKEND_PATH,
      operationId: "Backend_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (parsed) =>
          client.updateBackend({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            backendId: parsed.backendId,
            ifMatch: parsed.ifMatch,
            body: parsed.body as BackendUpdateParameters,
          })
        ),
    },
    {
      name: "backend_delete",
      description: "Deletes the specified backend.",
      method: "DELETE",
      path: BACKEND_PATH,
      operationId: "Backend_Delete",
      inputSchema: deleteSchema,
      handler: (input) => run(deleteSchema, input, (parsed) => client.deleteBackend(parsed)),
    },
    {
      name: "backend_reconnect",
      description:
        "Notifies the API Management gateway to create a new connection to the backend after the specified timeout.",
      method: "POST",
      path: RECONNECT_PATH,
      operationId: "Backend_Reconnect",
      inputSchema: reconnectSchema,
      handler: (input) =>
        run(reconnectSchema, input, (parsed) =>
          client.reconnectBackend({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            backendId: parsed.backendId,
            body: parsed.body as BackendReconnectContract | undefined,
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
