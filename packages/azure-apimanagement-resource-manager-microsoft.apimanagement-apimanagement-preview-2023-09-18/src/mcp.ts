import { z } from "zod";
import {
  ApiError,
  ApiManagementDocumentationClient,
  type ClientOptions,
  type DocumentationContract,
  type DocumentationUpdateContract,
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

/** Semantic MCP server exposing every Documentation operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-18";
const SERVER_VERSION = "0.0.1";

const scopeShape = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id (defaults to client value)"),
  resourceGroupName: z.string().min(1).optional().describe("Resource group name (defaults to client value)"),
  serviceName: z.string().min(1).optional().describe("API Management service name (defaults to client value)"),
  apiVersion: z.string().min(1).optional().describe("API version, defaults to 2023-09-01-preview"),
};

const documentationId = z
  .string()
  .min(1)
  .regex(/^[^/\\]+$/, "Documentation id must not contain path separators")
  .describe("Documentation identifier");

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().min(1).optional().describe("OData filter, e.g. name eq 'doc-1'"),
    top: z.number().int().positive().max(500).optional().describe("Maximum number of items to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of items to skip"),
  })
  .strict();

const entitySchema = z.object({ ...scopeShape, documentationId }).strict();

const createSchema = z
  .object({
    ...scopeShape,
    documentationId,
    title: z.string().min(1).describe("Documentation title"),
    content: z.string().describe("Documentation content (markdown or plain text)"),
    ifMatch: z.string().min(1).optional().describe("ETag for conditional update"),
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    documentationId,
    title: z.string().min(1).optional().describe("New documentation title"),
    content: z.string().optional().describe("New documentation content"),
    ifMatch: z.string().min(1).describe("ETag of the current entity (required by PATCH)"),
  })
  .strict();

const deleteSchema = z
  .object({ ...scopeShape, documentationId, ifMatch: z.string().min(1).describe("ETag of the current entity") })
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

type ScopeInput = z.infer<typeof entitySchema>;

function scopeOf(parsed: ScopeInput): { subscriptionId?: string; resourceGroupName?: string; serviceName?: string; apiVersion?: string } {
  const scope: { subscriptionId?: string; resourceGroupName?: string; serviceName?: string; apiVersion?: string } = {};
  if (parsed.subscriptionId !== undefined) {
    scope.subscriptionId = parsed.subscriptionId;
  }
  if (parsed.resourceGroupName !== undefined) {
    scope.resourceGroupName = parsed.resourceGroupName;
  }
  if (parsed.serviceName !== undefined) {
    scope.serviceName = parsed.serviceName;
  }
  if (parsed.apiVersion !== undefined) {
    scope.apiVersion = parsed.apiVersion;
  }
  return scope;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApiManagementDocumentationClient): readonly McpTool[] {
  return [
    {
      name: "documentation_list_by_service",
      description: "List every Documentation entity of an API Management service instance (GET documentations).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations",
      operationId: "Documentation_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listByService(scopeOf(parsed as unknown as ScopeInput), {
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "documentation_get_entity_tag",
      description: "Read the ETag (entity state) of one Documentation entity (HEAD documentations/{id}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations/{documentationId}",
      operationId: "Documentation_GetEntityTag",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed) =>
          client.getEntityTag(parsed.documentationId, scopeOf(parsed))
        ),
    },
    {
      name: "documentation_get",
      description: "Fetch the details of one Documentation entity (GET documentations/{id}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations/{documentationId}",
      operationId: "Documentation_Get",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed) => client.get(parsed.documentationId, scopeOf(parsed))),
    },
    {
      name: "documentation_create_or_update",
      description: "Create a Documentation or replace an existing one (PUT documentations/{id}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations/{documentationId}",
      operationId: "Documentation_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<DocumentationContract> => {
          const body: DocumentationContract = { properties: { title: parsed.title, content: parsed.content } };
          return client.createOrUpdate(parsed.documentationId, body, scopeOf(parsed), {
            ifMatch: parsed.ifMatch,
          });
        }),
    },
    {
      name: "documentation_update",
      description: "Update the title or content of one Documentation entity (PATCH documentations/{id}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations/{documentationId}",
      operationId: "Documentation_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<DocumentationContract> => {
          const body: DocumentationUpdateContract = { properties: {} };
          if (parsed.title !== undefined || parsed.content !== undefined) {
            (body.properties as { title?: string; content?: string }).title = parsed.title;
            (body.properties as { title?: string; content?: string }).content = parsed.content;
          }
          return client.update(parsed.documentationId, body, scopeOf(parsed), { ifMatch: parsed.ifMatch });
        }),
    },
    {
      name: "documentation_delete",
      description: "Delete one Documentation entity (DELETE documentations/{id}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations/{documentationId}",
      operationId: "Documentation_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.remove(parsed.documentationId, scopeOf(parsed), { ifMatch: parsed.ifMatch });
          return `Deleted documentation ${parsed.documentationId}`;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementDocumentationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementDocumentationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementDocumentationClient());

export type { ClientOptions };
