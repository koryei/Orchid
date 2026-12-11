import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Backend API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-25";
const SERVER_VERSION = "0.0.1";

const BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends";
const ITEM = `${BASE}/{backendId}`;

const serviceParams = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group name"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const backendParams = {
  ...serviceParams,
  backendId: z.string().min(1).describe("Backend entity identifier"),
};

const listSchema = z
  .object({
    ...serviceParams,
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().positive().optional().describe("OData $top page size"),
    skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
  })
  .strict();

const tagSchema = z.object({ ...backendParams }).strict();

const getSchema = z.object({ ...backendParams }).strict();

const createSchema = z
  .object({
    ...backendParams,
    body: z.record(z.unknown()).describe("BackendContract payload"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();

const updateSchema = z
  .object({
    ...backendParams,
    body: z.record(z.unknown()).describe("BackendUpdateParameters payload"),
    ifMatch: z.string().min(1).describe("ETag of the current entity (required)"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...backendParams,
    ifMatch: z.string().min(1).describe("ETag of the current entity (required)"),
  })
  .strict();

const reconnectSchema = z
  .object({
    ...backendParams,
    after: z.string().min(1).optional().describe("ISO-8601 duration to wait before reconnecting"),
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

function paths(p: { subscriptionId: string; resourceGroupName: string; serviceName: string; backendId?: string }) {
  return {
    subscriptionId: p.subscriptionId,
    resourceGroupName: p.resourceGroupName,
    serviceName: p.serviceName,
    backendId: p.backendId ?? "",
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "backend_list_by_service",
      description: "List every backend configured in the API Management service instance.",
      method: "GET",
      path: BASE,
      operationId: "Backend_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.backendListByService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            $filter: parsed.filter,
            $top: parsed.top,
            $skip: parsed.skip,
          })
        ),
    },
    {
      name: "backend_get_entity_tag",
      description: "Read the ETag header of a backend entity for conditional requests.",
      method: "HEAD",
      path: ITEM,
      operationId: "Backend_GetEntityTag",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed) => {
          const response = await client.backendGetEntityTag(parsed);
          return { etag: response.headers.get("ETag") };
        }),
    },
    {
      name: "backend_get",
      description: "Get the details of a backend by identifier.",
      method: "GET",
      path: ITEM,
      operationId: "Backend_Get",
      inputSchema: getSchema,
      handler: (input) => run(getSchema, input, async (parsed) => client.backendGet(parsed)),
    },
    {
      name: "backend_create_or_update",
      description: "Create a new backend or update an existing one.",
      method: "PUT",
      path: ITEM,
      operationId: "Backend_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.backendCreateOrUpdate(paths(parsed), parsed.body, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "backend_update",
      description: "Update an existing backend, requires the current ETag.",
      method: "PATCH",
      path: ITEM,
      operationId: "Backend_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.backendUpdate(paths(parsed), parsed.body, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "backend_delete",
      description: "Delete a backend, requires the current ETag.",
      method: "DELETE",
      path: ITEM,
      operationId: "Backend_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.backendDelete(paths(parsed), { ifMatch: parsed.ifMatch });
          return { deleted: true };
        }),
    },
    {
      name: "backend_reconnect",
      description: "Ask the gateway to open a fresh connection to the backend after an optional delay.",
      method: "POST",
      path: `${ITEM}/reconnect`,
      operationId: "Backend_Reconnect",
      inputSchema: reconnectSchema,
      handler: (input) =>
        run(reconnectSchema, input, async (parsed) => {
          await client.backendReconnect(
            paths(parsed),
            parsed.after ? { properties: { after: parsed.after } } : undefined
          );
          return { reconnecting: true };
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
