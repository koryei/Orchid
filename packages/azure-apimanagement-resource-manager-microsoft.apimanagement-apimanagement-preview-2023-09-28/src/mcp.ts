import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendCollection,
  type BackendContract,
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

/** Semantic MCP server exposing every operation of the Backend API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-28";
const SERVER_VERSION = "2023-09-01-preview";

const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/backends";

const scopeSchema = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
  workspaceId: z.string().min(1).describe("Workspace identifier inside the service"),
};

const backendIdSchema = z.string().min(1).describe("Backend entity identifier");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag for optimistic concurrency (If-Match header)");

const propertiesSchema = z
  .object({
    title: z.string().optional(),
    description: z.string().optional(),
    url: z.string().url().optional(),
    protocol: z.string().optional(),
    credentials: z.record(z.unknown()).optional(),
    properties: z.record(z.unknown()).optional(),
    tls: z.record(z.unknown()).optional(),
    proxy: z.record(z.unknown()).optional(),
    resourceId: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const contractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: propertiesSchema.optional(),
  })
  .strict();

const listInputSchema = z
  .object({
    ...scopeSchema,
    filter: z.string().optional().describe("OData filter expression"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const entityInputSchema = z
  .object({
    ...scopeSchema,
    backendId: backendIdSchema,
    ifMatch: ifMatchSchema,
  })
  .strict();

const writeInputSchema = z
  .object({
    ...scopeSchema,
    backendId: backendIdSchema,
    ifMatch: ifMatchSchema,
    body: contractSchema.describe("Backend contract payload"),
  })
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
    return textResult(await execute(parsed.data as z.infer<Schema>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "workspace_backend_list_by_workspace",
      description:
        "List the backends configured in a workspace of an API Management service (GET /backends).",
      method: "GET",
      path: BASE_PATH,
      operationId: "WorkspaceBackend_ListByWorkspace",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, async (parsed): Promise<BackendCollection> =>
          client.listBackendsByWorkspace({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            workspaceId: parsed.workspaceId,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "workspace_backend_get_entity_tag",
      description: "Read the ETag of a backend entity (HEAD /backends/{backendId}).",
      method: "HEAD",
      path: `${BASE_PATH}/{backendId}`,
      operationId: "WorkspaceBackend_GetEntityTag",
      inputSchema: entityInputSchema,
      handler: (input) =>
        run(entityInputSchema, input, async (parsed): Promise<string> =>
          client.getBackendEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            workspaceId: parsed.workspaceId,
            backendId: parsed.backendId,
          })
        ),
    },
    {
      name: "workspace_backend_get",
      description: "Get a single backend entity by identifier (GET /backends/{backendId}).",
      method: "GET",
      path: `${BASE_PATH}/{backendId}`,
      operationId: "WorkspaceBackend_Get",
      inputSchema: entityInputSchema,
      handler: (input) =>
        run(entityInputSchema, input, async (parsed): Promise<BackendContract> =>
          client.getBackend({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            workspaceId: parsed.workspaceId,
            backendId: parsed.backendId,
          })
        ),
    },
    {
      name: "workspace_backend_create_or_update",
      description: "Create or replace a backend entity (PUT /backends/{backendId}).",
      method: "PUT",
      path: `${BASE_PATH}/{backendId}`,
      operationId: "WorkspaceBackend_CreateOrUpdate",
      inputSchema: writeInputSchema,
      handler: (input) =>
        run(writeInputSchema, input, async (parsed): Promise<BackendContract> =>
          client.createOrUpdateBackend(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              workspaceId: parsed.workspaceId,
              backendId: parsed.backendId,
              ifMatch: parsed.ifMatch,
            },
            parsed.body
          )
        ),
    },
    {
      name: "workspace_backend_update",
      description: "Patch an existing backend entity (PATCH /backends/{backendId}).",
      method: "PATCH",
      path: `${BASE_PATH}/{backendId}`,
      operationId: "WorkspaceBackend_Update",
      inputSchema: writeInputSchema,
      handler: (input) =>
        run(writeInputSchema, input, async (parsed): Promise<BackendContract> =>
          client.updateBackend(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              workspaceId: parsed.workspaceId,
              backendId: parsed.backendId,
              ifMatch: parsed.ifMatch,
            },
            parsed.body
          )
        ),
    },
    {
      name: "workspace_backend_delete",
      description: "Delete a backend entity (DELETE /backends/{backendId}).",
      method: "DELETE",
      path: `${BASE_PATH}/{backendId}`,
      operationId: "WorkspaceBackend_Delete",
      inputSchema: entityInputSchema,
      handler: (input) =>
        run(entityInputSchema, input, async (parsed): Promise<string> => {
          await client.deleteBackend({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            workspaceId: parsed.workspaceId,
            backendId: parsed.backendId,
            ifMatch: parsed.ifMatch,
          });
          return `deleted ${parsed.backendId}`;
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
