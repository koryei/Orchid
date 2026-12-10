import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Notion API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-notion.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const notionVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Notion-Version header, e.g. 2022-06-28");

const jsonBody = z.record(z.string(), z.unknown()).optional();

const idSchema = z.object({ id: z.string().min(1).describe("Notion object identifier"), notionVersion }).strict();

const idBodySchema = z
  .object({
    id: z.string().min(1).describe("Notion object identifier"),
    notionVersion,
    body: jsonBody.describe("JSON request body forwarded to the API"),
  })
  .strict();

const childrenSchema = z
  .object({
    id: z.string().min(1).describe("Block or page identifier whose children are addressed"),
    pageSize: z.union([z.string().min(1), z.number().int().positive()]).optional().describe("Pagination size"),
    notionVersion,
  })
  .strict();

const appendChildrenSchema = z
  .object({
    id: z.string().min(1).describe("Block or page identifier receiving the new children"),
    notionVersion,
    body: jsonBody.describe("JSON body containing the children array to append"),
  })
  .strict();

const commentsSchema = z
  .object({
    blockId: z.string().min(1).optional().describe("Filter comments by block identifier"),
    pageSize: z.union([z.string().min(1), z.number().int().positive()]).optional().describe("Pagination size"),
    notionVersion,
    body: jsonBody,
  })
  .strict();

const querySchema = z
  .object({
    id: z.string().min(1).describe("Database identifier to query"),
    notionVersion,
    body: jsonBody.describe("JSON body with filter, sorts and pagination"),
  })
  .strict();

const propertyItemSchema = z
  .object({
    pageId: z.string().min(1).describe("Page identifier owning the property"),
    propertyId: z.string().min(1).describe("Property identifier to retrieve"),
    notionVersion,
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
      name: "delete_a_block",
      description: "Archive (delete) a block by id: DELETE /v1/blocks/{id}.",
      method: "DELETE",
      path: "/v1/blocks/{id}",
      operationId: "deleteABlock",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, (parsed): Promise<JsonObject> =>
          client.deleteABlock({ id: parsed.id, notionVersion: parsed.notionVersion })
        ),
    },
    {
      name: "retrieve_a_block",
      description: "Retrieve a block by id: GET /v1/blocks/{id}.",
      method: "GET",
      path: "/v1/blocks/{id}",
      operationId: "retrieveABlock",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, (parsed): Promise<JsonObject> =>
          client.retrieveABlock({ id: parsed.id, notionVersion: parsed.notionVersion })
        ),
    },
    {
      name: "update_a_block",
      description: "Update block content: PATCH /v1/blocks/{id}.",
      method: "PATCH",
      path: "/v1/blocks/{id}",
      operationId: "updateABlock",
      inputSchema: idBodySchema,
      handler: (input) =>
        run(idBodySchema, input, (parsed): Promise<JsonObject> =>
          client.updateABlock({ id: parsed.id, notionVersion: parsed.notionVersion, body: parsed.body })
        ),
    },
    {
      name: "retrieve_block_children",
      description: "List the children of a block or page: GET /v1/blocks/{id}/children.",
      method: "GET",
      path: "/v1/blocks/{id}/children",
      operationId: "retrieveBlockChildren",
      inputSchema: childrenSchema,
      handler: (input) =>
        run(childrenSchema, input, (parsed): Promise<JsonObject> =>
          client.retrieveBlockChildren({
            id: parsed.id,
            pageSize: parsed.pageSize,
            notionVersion: parsed.notionVersion,
          })
        ),
    },
    {
      name: "append_block_children",
      description: "Append new children blocks: PATCH /v1/blocks/{id}/children.",
      method: "PATCH",
      path: "/v1/blocks/{id}/children",
      operationId: "appendBlockChildren",
      inputSchema: appendChildrenSchema,
      handler: (input) =>
        run(appendChildrenSchema, input, (parsed): Promise<JsonObject> =>
          client.appendBlockChildren({ id: parsed.id, notionVersion: parsed.notionVersion, body: parsed.body })
        ),
    },
    {
      name: "retrieve_comments",
      description: "Retrieve comments, optionally filtered by block: GET /v1/comments.",
      method: "GET",
      path: "/v1/comments",
      operationId: "retrieveComments",
      inputSchema: commentsSchema,
      handler: (input) =>
        run(commentsSchema, input, (parsed): Promise<JsonObject> =>
          client.retrieveComments({
            blockId: parsed.blockId,
            pageSize: parsed.pageSize,
            notionVersion: parsed.notionVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "retrieve_a_database",
      description: "Retrieve a database object: GET /v1/databases/{id}.",
      method: "GET",
      path: "/v1/databases/{id}",
      operationId: "retrieveADatabase",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, (parsed): Promise<JsonObject> =>
          client.retrieveADatabase({ id: parsed.id, notionVersion: parsed.notionVersion })
        ),
    },
    {
      name: "update_a_database",
      description: "Update database title or properties: PATCH /v1/databases/{id}.",
      method: "PATCH",
      path: "/v1/databases/{id}",
      operationId: "updateADatabase",
      inputSchema: idBodySchema,
      handler: (input) =>
        run(idBodySchema, input, (parsed): Promise<JsonObject> =>
          client.updateADatabase({ id: parsed.id, notionVersion: parsed.notionVersion, body: parsed.body })
        ),
    },
    {
      name: "query_a_database",
      description: "Query a database with filters and sorts: POST /v1/databases/{id}/query.",
      method: "POST",
      path: "/v1/databases/{id}/query",
      operationId: "queryADatabase",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, (parsed): Promise<JsonObject> =>
          client.queryADatabase({ id: parsed.id, notionVersion: parsed.notionVersion, body: parsed.body })
        ),
    },
    {
      name: "retrieve_a_page",
      description: "Retrieve a page object: GET /v1/pages/{id}.",
      method: "GET",
      path: "/v1/pages/{id}",
      operationId: "retrieveAPage",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, (parsed): Promise<JsonObject> =>
          client.retrieveAPage({ id: parsed.id, notionVersion: parsed.notionVersion })
        ),
    },
    {
      name: "update_page_properties",
      description: "Update page properties: PATCH /v1/pages/{id}.",
      method: "PATCH",
      path: "/v1/pages/{id}",
      operationId: "updatePageProperties",
      inputSchema: idBodySchema,
      handler: (input) =>
        run(idBodySchema, input, (parsed): Promise<JsonObject> =>
          client.updatePageProperties({ id: parsed.id, notionVersion: parsed.notionVersion, body: parsed.body })
        ),
    },
    {
      name: "retrieve_a_page_property_item",
      description: "Retrieve one property item of a page: GET /v1/pages/{page_id}/properties/{property_id}.",
      method: "GET",
      path: "/v1/pages/{page_id}/properties/{property_id}",
      operationId: "retrieveAPagePropertyItem",
      inputSchema: propertyItemSchema,
      handler: (input) =>
        run(propertyItemSchema, input, (parsed): Promise<JsonObject> =>
          client.retrieveAPagePropertyItem({
            pageId: parsed.pageId,
            propertyId: parsed.propertyId,
            notionVersion: parsed.notionVersion,
          })
        ),
    },
    {
      name: "retrieve_a_user",
      description: "Retrieve a user object: GET /v1/users/{id}.",
      method: "GET",
      path: "/v1/users/{id}",
      operationId: "retrieveAUser",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, (parsed): Promise<JsonObject> =>
          client.retrieveAUser({ id: parsed.id, notionVersion: parsed.notionVersion })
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
