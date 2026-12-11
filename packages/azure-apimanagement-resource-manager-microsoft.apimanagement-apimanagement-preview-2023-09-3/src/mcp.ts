import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiResponse,
  type ClientOptions,
  type CreatePortalConfigParams,
  type EntityTagParams,
  type GetPortalConfigParams,
  type JsonObject,
  type ListParams,
  type UpdatePortalConfigParams,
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

/** Semantic MCP server exposing every operation of the ApiManagement portal configuration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-3";
const SERVER_VERSION = "0.0.1";

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group name"),
  serviceName: z.string().min(1).describe("API Management service name"),
  apiVersion: z.string().min(1).optional().describe("Azure API version, defaults to 2023-09-01-preview"),
};

const listSchema = z.object({ ...scopeShape }).strict();

const itemSchema = z
  .object({
    ...scopeShape,
    portalConfigId: z.string().min(1).describe("Portal configuration identifier"),
  })
  .strict();

const bodySchema = z.record(z.string(), z.unknown()).describe("Portal configuration contract payload");

const writeSchema = z
  .object({
    ...scopeShape,
    portalConfigId: z.string().min(1).describe("Portal configuration identifier"),
    ifMatch: z.string().min(1).describe("Entity tag sent as the If-Match header"),
    body: bodySchema,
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

function summarize<T>(response: ApiResponse<T>): Record<string, unknown> {
  return {
    status: response.status,
    etag: response.headers.get("ETag"),
    data: response.data ?? null,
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
      name: "portal_config_list_by_service",
      description:
        "List the developer portal configurations of an API Management service (GET .../portalconfigs).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs",
      operationId: "PortalConfig_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<Record<string, unknown>> => {
          const params: ListParams = parsed;
          return summarize(await client.portalConfigListByService(params));
        }),
    },
    {
      name: "portal_config_get_entity_tag",
      description:
        "Get the entity state (Etag) of one developer portal configuration (HEAD .../portalconfigs/{portalConfigId}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}",
      operationId: "PortalConfig_GetEntityTag",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<Record<string, unknown>> => {
          const params: EntityTagParams = parsed;
          return summarize(await client.portalConfigGetEntityTag(params));
        }),
    },
    {
      name: "portal_config_get",
      description:
        "Get one developer portal configuration (GET .../portalconfigs/{portalConfigId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}",
      operationId: "PortalConfig_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<Record<string, unknown>> => {
          const params: GetPortalConfigParams = parsed;
          return summarize(await client.portalConfigGet(params));
        }),
    },
    {
      name: "portal_config_update",
      description:
        "Update one developer portal configuration with an If-Match entity tag (PATCH .../portalconfigs/{portalConfigId}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}",
      operationId: "PortalConfig_Update",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed): Promise<Record<string, unknown>> => {
          const params: UpdatePortalConfigParams = {
            ...parsed,
            body: parsed.body as JsonObject,
          };
          return summarize(await client.portalConfigUpdate(params));
        }),
    },
    {
      name: "portal_config_create_or_update",
      description:
        "Create or update one developer portal configuration with an If-Match entity tag (PUT .../portalconfigs/{portalConfigId}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs/{portalConfigId}",
      operationId: "PortalConfig_CreateOrUpdate",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed): Promise<Record<string, unknown>> => {
          const params: CreatePortalConfigParams = {
            ...parsed,
            body: parsed.body as JsonObject,
          };
          return summarize(await client.portalConfigCreateOrUpdate(params));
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
