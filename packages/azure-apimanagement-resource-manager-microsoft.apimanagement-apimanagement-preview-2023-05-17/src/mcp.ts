import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DocumentationCollection,
  type DocumentationContract,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-17";
const SERVER_VERSION = "0.0.1";

const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations";
const ITEM_PATH = `${BASE_PATH}/{documentationId}`;

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client configuration");

const scopeShape = {
  subscriptionId,
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const itemShape = {
  ...scopeShape,
  documentationId: z.string().min(1).describe("Documentation identifier"),
};

const documentationProperties = z
  .object({
    title: z.string().optional().describe("Documentation title"),
    content: z.string().optional().describe("Markdown content of the documentation"),
  })
  .strict();

const documentationContract = z
  .object({ properties: documentationProperties.optional() })
  .strict();

const documentationUpdate = z
  .object({ properties: documentationProperties.optional() })
  .strict();

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("OData filter, e.g. name eq 'doc'"),
    top: z.number().int().positive().optional().describe("Maximum number of items to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of items to skip"),
  })
  .strict();

const itemSchema = z.object(itemShape).strict();
const createSchema = z
  .object({
    ...itemShape,
    body: documentationContract,
    ifMatch: z.string().optional().describe("ETag for optimistic concurrency"),
  })
  .strict();
const updateSchema = z
  .object({ ...itemShape, body: documentationUpdate, ifMatch: z.string().min(1).describe("ETag of the entity") })
  .strict();
const deleteSchema = z.object({ ...itemShape, ifMatch: z.string().min(1).describe("ETag of the entity") }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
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
      name: "documentation_list_by_service",
      description: "Lists all Documentations of the API Management service instance.",
      method: "GET",
      path: BASE_PATH,
      operationId: "Documentation_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DocumentationCollection> => {
          const res = await client.listDocumentations(parsed);
          return res.data ?? {};
        }),
    },
    {
      name: "documentation_get_entity_tag",
      description: "Gets the entity state (ETag) version of the Documentation by its identifier.",
      method: "HEAD",
      path: ITEM_PATH,
      operationId: "Documentation_GetEntityTag",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<string> => {
          const res = await client.getDocumentationEntityTag(parsed);
          return res.etag ?? "";
        }),
    },
    {
      name: "documentation_get",
      description: "Gets the details of the Documentation specified by its identifier.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "Documentation_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<DocumentationContract> => {
          const res = await client.getDocumentation(parsed);
          return res.data ?? {};
        }),
    },
    {
      name: "documentation_create_or_update",
      description: "Creates a new Documentation or updates an existing one.",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "Documentation_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<DocumentationContract> => {
          const { body, ifMatch, ...scope } = parsed;
          const res = await client.createOrUpdateDocumentation(scope, body, ifMatch);
          return res.data ?? {};
        }),
    },
    {
      name: "documentation_update",
      description: "Updates the details of the Documentation for an API specified by its identifier.",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "Documentation_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<DocumentationContract> => {
          const { body, ifMatch, ...scope } = parsed;
          const res = await client.updateDocumentation(scope, body, ifMatch);
          return res.data ?? {};
        }),
    },
    {
      name: "documentation_delete",
      description: "Deletes the specified Documentation from an API.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "Documentation_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          const { ifMatch, ...scope } = parsed;
          const res = await client.deleteDocumentation(scope, ifMatch);
          return `deleted status ${res.status}`;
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
