import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Backend,
  type BackendCollection,
  type BackendReconnectContract,
  type BackendUpdateParameters,
  type ClientOptions,
  type ScopeParams,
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

/** Semantic MCP server exposing every operation of the Azure API Management Backend API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-21";
const SERVER_VERSION = "2022-04-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const BACKENDS_PATH = `${SERVICE_PATH}/backends`;
const BACKEND_PATH = `${BACKENDS_PATH}/{backendId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const backendShape = {
  ...scopeShape,
  backendId: z.string().min(1).describe("Backend entity identifier"),
};

const listSchema = z
  .object({
    ...scopeShape,
    $filter: z.string().min(1).optional().describe("OData filter over name, title and url"),
    $top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    $skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object(backendShape).strict();

const createOrUpdateSchema = z
  .object({
    ...backendShape,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the backend entity for conditional update"),
    body: z
      .object({
        properties: z
          .object({
            url: z.string().min(1).describe("Runtime URL of the backend"),
            protocol: z.string().min(1).describe("Backend communication protocol, e.g. http"),
            description: z.string().optional(),
            title: z.string().optional(),
            resourceId: z.string().optional(),
          })
          .strict(),
      })
      .strict()
      .describe("BackendContract payload"),
  })
  .strict();

const updateSchema = z
  .object({
    ...backendShape,
    ifMatch: z.string().min(1).describe("ETag of the entity, required by PATCH"),
    body: z
      .object({
        properties: z
          .object({
            url: z.string().min(1).optional(),
            protocol: z.string().min(1).optional(),
            description: z.string().optional(),
            title: z.string().optional(),
            resourceId: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("BackendUpdateParameters payload"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...backendShape,
    ifMatch: z.string().min(1).describe("ETag of the entity, required by DELETE"),
  })
  .strict();

const reconnectSchema = z
  .object({
    ...backendShape,
    body: z
      .object({
        properties: z
          .object({
            after: z
              .string()
              .min(1)
              .optional()
              .describe("ISO-8601 duration to wait before reconnecting"),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional()
      .describe("BackendReconnectContract payload"),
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

function scopeOf(source: ScopeParams): ScopeParams {
  return {
    subscriptionId: source.subscriptionId,
    resourceGroupName: source.resourceGroupName,
    serviceName: source.serviceName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "backend_list_by_service",
      description: `Lists a collection of backends in the specified service instance (GET ${BACKENDS_PATH}).`,
      method: "GET",
      path: BACKENDS_PATH,
      operationId: "Backend_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<BackendCollection> =>
          client.listBackends(scopeOf(parsed), {
            $filter: parsed.$filter,
            $top: parsed.$top,
            $skip: parsed.$skip,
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
        run(getSchema, input, async (parsed): Promise<string | null> =>
          client.getBackendEntityTag({ ...scopeOf(parsed), backendId: parsed.backendId })
        ),
    },
    {
      name: "backend_get",
      description: `Gets the details of the backend specified by its identifier (GET ${BACKEND_PATH}).`,
      method: "GET",
      path: BACKEND_PATH,
      operationId: "Backend_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Backend> =>
          client.getBackend({ ...scopeOf(parsed), backendId: parsed.backendId })
        ),
    },
    {
      name: "backend_create_or_update",
      description: `Creates or updates a backend (PUT ${BACKEND_PATH}).`,
      method: "PUT",
      path: BACKEND_PATH,
      operationId: "Backend_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<Backend> =>
          client.createOrUpdateBackend(
            { ...scopeOf(parsed), backendId: parsed.backendId },
            parsed.body,
            { ifMatch: parsed.ifMatch }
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
        run(updateSchema, input, async (parsed): Promise<Backend> =>
          client.updateBackend(
            { ...scopeOf(parsed), backendId: parsed.backendId },
            parsed.body as BackendUpdateParameters,
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "backend_delete",
      description: `Deletes the specified backend (DELETE ${BACKEND_PATH}).`,
      method: "DELETE",
      path: BACKEND_PATH,
      operationId: "Backend_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteBackend(
            { ...scopeOf(parsed), backendId: parsed.backendId },
            { ifMatch: parsed.ifMatch }
          );
          return "deleted";
        }),
    },
    {
      name: "backend_reconnect",
      description: `Notifies the gateway to reconnect to the backend (POST ${BACKEND_PATH}/reconnect).`,
      method: "POST",
      path: `${BACKEND_PATH}/reconnect`,
      operationId: "Backend_Reconnect",
      inputSchema: reconnectSchema,
      handler: (input) =>
        run(reconnectSchema, input, async (parsed): Promise<string> => {
          const reconnectBody: BackendReconnectContract | undefined = parsed.body;
          await client.reconnectBackend(
            { ...scopeOf(parsed), backendId: parsed.backendId },
            reconnectBody
          );
          return "reconnect accepted";
        }),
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
