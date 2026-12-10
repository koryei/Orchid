import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiVersionSetCollection,
  type ApiVersionSetContract,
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

/** Semantic MCP server exposing every operation of the ARM API Version Set provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-39";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const VERSION_SET_PATH = `${SERVICE_PATH}/apiVersionSets`;
const VERSION_SET_ITEM_PATH = `${VERSION_SET_PATH}/{versionSetId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id (defaults to the client value)"),
  resourceGroupName: z.string().min(1).optional().describe("Resource group name (defaults to the client value)"),
  serviceName: z.string().min(1).optional().describe("API Management service name (defaults to the client value)"),
};

const itemShape = {
  ...scopeShape,
  versionSetId: z.string().min(1).describe("API Version Set identifier"),
};

const contractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().positive().optional().describe("OData $top page size"),
    skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
  })
  .strict();

const itemSchema = z.object({ ...itemShape }).strict();

const deleteSchema = z
  .object({
    ...itemShape,
    ifMatch: z.string().min(1).describe("Required ETag for DELETE"),
  })
  .strict();

const createSchema = z
  .object({
    ...itemShape,
    body: contractSchema.describe("ApiVersionSetContract payload"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();

const updateSchema = z
  .object({
    ...itemShape,
    body: z
      .object({ properties: z.record(z.string(), z.unknown()).optional() })
      .strict()
      .describe("ApiVersionSetUpdateParameters payload"),
    ifMatch: z.string().min(1).describe("Required ETag for PATCH"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_version_set_list_by_service",
      description: "List API Version Sets of an API Management service (GET .../apiVersionSets).",
      method: "GET",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApiVersionSetCollection> =>
          client.listApiVersionSets(parsed)
        ),
    },
    {
      name: "api_version_set_get_entity_tag",
      description: "Read the ETag of one API Version Set (HEAD .../apiVersionSets/{versionSetId}).",
      method: "HEAD",
      path: VERSION_SET_ITEM_PATH,
      operationId: "ApiVersionSet_GetEntityTag",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<string | null> =>
          (await client.getApiVersionSetEntityTag(parsed)) ?? null
        ),
    },
    {
      name: "api_version_set_get",
      description: "Get one API Version Set (GET .../apiVersionSets/{versionSetId}).",
      method: "GET",
      path: VERSION_SET_ITEM_PATH,
      operationId: "ApiVersionSet_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<ApiVersionSetContract> =>
          client.getApiVersionSet(parsed)
        ),
    },
    {
      name: "api_version_set_create_or_update",
      description: "Create or replace an API Version Set (PUT .../apiVersionSets/{versionSetId}).",
      method: "PUT",
      path: VERSION_SET_ITEM_PATH,
      operationId: "ApiVersionSet_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<ApiVersionSetContract> =>
          client.createOrUpdateApiVersionSet(parsed)
        ),
    },
    {
      name: "api_version_set_update",
      description: "Update an API Version Set (PATCH .../apiVersionSets/{versionSetId}).",
      method: "PATCH",
      path: VERSION_SET_ITEM_PATH,
      operationId: "ApiVersionSet_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<ApiVersionSetContract> =>
          client.updateApiVersionSet(parsed)
        ),
    },
    {
      name: "api_version_set_delete",
      description: "Delete an API Version Set (DELETE .../apiVersionSets/{versionSetId}).",
      method: "DELETE",
      path: VERSION_SET_ITEM_PATH,
      operationId: "ApiVersionSet_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteApiVersionSet(parsed);
          return `deleted ${parsed.versionSetId}`;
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
