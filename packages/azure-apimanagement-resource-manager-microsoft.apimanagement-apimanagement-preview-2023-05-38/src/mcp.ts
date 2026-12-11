import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type EntityContract } from "./client";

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

/** Semantic MCP server exposing every operation of the Tag API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const TAGS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-38";
const SERVER_VERSION = "0.0.1";

const tagIdSchema = z.string().min(1).describe("Tag identifier");
const linkIdSchema = z.string().min(1).describe("Link identifier");
const ifMatchSchema = z.string().min(1).optional().describe("ETag precondition sent as If-Match");

const listSchema = z
  .object({
    filter: z.string().optional().describe("OData $filter expression"),
    top: z.number().int().nonnegative().optional().describe("Maximum number of records ($top)"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)"),
    scope: z.string().optional().describe("Scope like 'apis', 'products' or 'apis/{apiId}'"),
  })
  .strict();

const entitySchema = z
  .object({
    id: z.string().optional().describe("Resource identifier"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: z.record(z.unknown()).optional().describe("Entity specific properties"),
  })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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
  function make<Schema extends z.ZodTypeAny>(
    meta: { name: string; description: string; method: string; path: string; operationId: string },
    schema: Schema,
    execute: (parsed: z.infer<Schema>) => Promise<unknown>
  ): McpTool<Schema> {
    return {
      name: meta.name,
      description: meta.description,
      method: meta.method,
      path: meta.path,
      operationId: meta.operationId,
      inputSchema: schema,
      handler: (input) => run(schema, input, execute),
    };
  }

  const tagPath = `${TAGS}/{tagId}`;

  return [
    make(
      { name: "list_tags", description: "Lists the tags defined within an API Management service instance.", method: "GET", path: TAGS, operationId: "Tag_ListByService" },
      listSchema,
      (parsed) => client.listTags(parsed)
    ),
    make(
      { name: "get_tag_entity_state", description: "Gets the entity state (ETag) of a tag.", method: "HEAD", path: tagPath, operationId: "Tag_GetEntityState" },
      z.object({ tagId: tagIdSchema }).strict(),
      (parsed) => client.getTagEntityState(parsed.tagId)
    ),
    make(
      { name: "get_tag", description: "Gets the details of a tag.", method: "GET", path: tagPath, operationId: "Tag_Get" },
      z.object({ tagId: tagIdSchema }).strict(),
      (parsed) => client.getTag(parsed.tagId)
    ),
    make(
      { name: "create_or_update_tag", description: "Creates or updates a tag.", method: "PUT", path: tagPath, operationId: "Tag_CreateOrUpdate" },
      z.object({ tagId: tagIdSchema, ifMatch: ifMatchSchema, tag: entitySchema }).strict(),
      (parsed) => client.createOrUpdateTag(parsed.tagId, parsed.tag as EntityContract, { ifMatch: parsed.ifMatch })
    ),
    make(
      { name: "update_tag", description: "Updates the details of a tag.", method: "PATCH", path: tagPath, operationId: "Tag_Update" },
      z.object({ tagId: tagIdSchema, ifMatch: ifMatchSchema, tag: entitySchema }).strict(),
      (parsed) => client.updateTag(parsed.tagId, parsed.tag as EntityContract, { ifMatch: parsed.ifMatch })
    ),
    make(
      { name: "delete_tag", description: "Deletes a tag from the service instance.", method: "DELETE", path: tagPath, operationId: "Tag_Delete" },
      z.object({ tagId: tagIdSchema, ifMatch: ifMatchSchema }).strict(),
      async (parsed) => {
        await client.deleteTag(parsed.tagId, { ifMatch: parsed.ifMatch });
        return { deleted: parsed.tagId };
      }
    ),
    make(
      { name: "list_tag_api_links", description: "Lists the API links associated with a tag.", method: "GET", path: `${tagPath}/apiLinks`, operationId: "TagApiLink_ListByProduct" },
      listSchema.extend({ tagId: tagIdSchema }),
      (parsed) => {
        const { tagId, ...rest } = parsed;
        return client.listTagApiLinks(tagId, rest);
      }
    ),
    make(
      { name: "get_tag_api_link", description: "Gets the API link for a tag.", method: "GET", path: `${tagPath}/apiLinks/{apiLinkId}`, operationId: "TagApiLink_Get" },
      z.object({ tagId: tagIdSchema, apiLinkId: linkIdSchema }).strict(),
      (parsed) => client.getTagApiLink(parsed.tagId, parsed.apiLinkId)
    ),
    make(
      { name: "create_or_update_tag_api_link", description: "Adds an API to a tag via link.", method: "PUT", path: `${tagPath}/apiLinks/{apiLinkId}`, operationId: "TagApiLink_CreateOrUpdate" },
      z.object({ tagId: tagIdSchema, apiLinkId: linkIdSchema, link: entitySchema }).strict(),
      (parsed) => client.createOrUpdateTagApiLink(parsed.tagId, parsed.apiLinkId, parsed.link as EntityContract)
    ),
    make(
      { name: "delete_tag_api_link", description: "Deletes an API from a tag.", method: "DELETE", path: `${tagPath}/apiLinks/{apiLinkId}`, operationId: "TagApiLink_Delete" },
      z.object({ tagId: tagIdSchema, apiLinkId: linkIdSchema }).strict(),
      async (parsed) => {
        await client.deleteTagApiLink(parsed.tagId, parsed.apiLinkId);
        return { deleted: parsed.apiLinkId };
      }
    ),
    make(
      { name: "list_tag_operation_links", description: "Lists the operation links associated with a tag.", method: "GET", path: `${tagPath}/operationLinks`, operationId: "TagOperationLink_ListByProduct" },
      listSchema.extend({ tagId: tagIdSchema }),
      (parsed) => {
        const { tagId, ...rest } = parsed;
        return client.listTagOperationLinks(tagId, rest);
      }
    ),
    make(
      { name: "get_tag_operation_link", description: "Gets the operation link for a tag.", method: "GET", path: `${tagPath}/operationLinks/{operationLinkId}`, operationId: "TagOperationLink_Get" },
      z.object({ tagId: tagIdSchema, operationLinkId: linkIdSchema }).strict(),
      (parsed) => client.getTagOperationLink(parsed.tagId, parsed.operationLinkId)
    ),
    make(
      { name: "create_or_update_tag_operation_link", description: "Adds an operation to a tag via link.", method: "PUT", path: `${tagPath}/operationLinks/{operationLinkId}`, operationId: "TagOperationLink_CreateOrUpdate" },
      z.object({ tagId: tagIdSchema, operationLinkId: linkIdSchema, link: entitySchema }).strict(),
      (parsed) => client.createOrUpdateTagOperationLink(parsed.tagId, parsed.operationLinkId, parsed.link as EntityContract)
    ),
    make(
      { name: "delete_tag_operation_link", description: "Deletes an operation from a tag.", method: "DELETE", path: `${tagPath}/operationLinks/{operationLinkId}`, operationId: "TagOperationLink_Delete" },
      z.object({ tagId: tagIdSchema, operationLinkId: linkIdSchema }).strict(),
      async (parsed) => {
        await client.deleteTagOperationLink(parsed.tagId, parsed.operationLinkId);
        return { deleted: parsed.operationLinkId };
      }
    ),
    make(
      { name: "list_tag_product_links", description: "Lists the product links associated with a tag.", method: "GET", path: `${tagPath}/productLinks`, operationId: "TagProductLink_ListByProduct" },
      listSchema.extend({ tagId: tagIdSchema }),
      (parsed) => {
        const { tagId, ...rest } = parsed;
        return client.listTagProductLinks(tagId, rest);
      }
    ),
    make(
      { name: "get_tag_product_link", description: "Gets the product link for a tag.", method: "GET", path: `${tagPath}/productLinks/{productLinkId}`, operationId: "TagProductLink_Get" },
      z.object({ tagId: tagIdSchema, productLinkId: linkIdSchema }).strict(),
      (parsed) => client.getTagProductLink(parsed.tagId, parsed.productLinkId)
    ),
    make(
      { name: "create_or_update_tag_product_link", description: "Adds a product to a tag via link.", method: "PUT", path: `${tagPath}/productLinks/{productLinkId}`, operationId: "TagProductLink_CreateOrUpdate" },
      z.object({ tagId: tagIdSchema, productLinkId: linkIdSchema, link: entitySchema }).strict(),
      (parsed) => client.createOrUpdateTagProductLink(parsed.tagId, parsed.productLinkId, parsed.link as EntityContract)
    ),
    make(
      { name: "delete_tag_product_link", description: "Deletes a product from a tag.", method: "DELETE", path: `${tagPath}/productLinks/{productLinkId}`, operationId: "TagProductLink_Delete" },
      z.object({ tagId: tagIdSchema, productLinkId: linkIdSchema }).strict(),
      async (parsed) => {
        await client.deleteTagProductLink(parsed.tagId, parsed.productLinkId);
        return { deleted: parsed.productLinkId };
      }
    ),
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

export { emptySchema };
export type { ClientOptions };
