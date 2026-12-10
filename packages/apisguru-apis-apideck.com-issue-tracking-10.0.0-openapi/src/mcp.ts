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

/** Semantic MCP server exposing every operation of the Apideck Issue Tracking API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-issue-tracking-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const scalarRecordSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean()])
);

const deepObjectSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])
);

const pagingSchema = {
  cursor: z.string().min(1).optional().describe("Cursor from meta.cursors for the next page"),
  limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200 (default 20)"),
  raw: z.boolean().optional().describe("Include raw response, mostly for debugging"),
  fields: z
    .string()
    .min(1)
    .optional()
    .describe("Comma-separated response fields, e.g. id,updated_at"),
  passThrough: scalarRecordSchema
    .optional()
    .describe("Unmapped key/values forwarded downstream as query parameters"),
};

const collectionIdSchema = z
  .string()
  .min(1)
  .describe("The collection ID, e.g. apideck-io");

const ticketIdSchema = z.string().min(1).describe("ID of the ticket you are acting upon");

const idSchema = z.string().min(1).describe("ID of the record you are acting upon");

const collectionSchema = z
  .object({
    ...pagingSchema,
    sort: scalarRecordSchema
      .optional()
      .describe("Apply sorting, e.g. { by: 'name', direction: 'desc' }"),
  })
  .strict();

const collectionOneSchema = z
  .object({
    collectionId: collectionIdSchema,
    raw: z.boolean().optional(),
    fields: z.string().min(1).optional(),
  })
  .strict();

const collectionScopedListSchema = z
  .object({
    collectionId: collectionIdSchema,
    ...pagingSchema,
  })
  .strict();

const ticketListSchema = z
  .object({
    collectionId: collectionIdSchema,
    ...pagingSchema,
    sort: scalarRecordSchema
      .optional()
      .describe("Apply sorting, e.g. { by: 'created_at', direction: 'desc' }"),
    filter: deepObjectSchema
      .optional()
      .describe("Apply filters, e.g. { status: ['open'], assignee_id: '123' }"),
  })
  .strict();

const ticketCreateSchema = z
  .object({
    collectionId: collectionIdSchema,
    ticket: z
      .record(z.string(), z.unknown())
      .describe("Ticket payload, e.g. { subject: 'Help', description: 'Broken', status: 'open' }"),
    raw: z.boolean().optional(),
  })
  .strict();

const ticketScopedSchema = z
  .object({
    collectionId: collectionIdSchema,
    ticketId: ticketIdSchema,
    raw: z.boolean().optional(),
  })
  .strict();

const ticketOneSchema = ticketScopedSchema
  .extend({ fields: z.string().min(1).optional() })
  .strict();

const ticketUpdateSchema = z
  .object({
    collectionId: collectionIdSchema,
    ticketId: ticketIdSchema,
    ticket: z.record(z.string(), z.unknown()).describe("Fields to update on the ticket"),
    raw: z.boolean().optional(),
  })
  .strict();

const commentListSchema = z
  .object({
    collectionId: collectionIdSchema,
    ticketId: ticketIdSchema,
    ...pagingSchema,
    sort: scalarRecordSchema
      .optional()
      .describe("Apply sorting, e.g. { by: 'created_at', direction: 'asc' }"),
  })
  .strict();

const commentCreateSchema = z
  .object({
    collectionId: collectionIdSchema,
    ticketId: ticketIdSchema,
    comment: z
      .record(z.string(), z.unknown())
      .describe("Comment payload, e.g. { body: 'What internet provider do you use?' }"),
    raw: z.boolean().optional(),
  })
  .strict();

const commentScopedSchema = z
  .object({
    collectionId: collectionIdSchema,
    ticketId: ticketIdSchema,
    id: idSchema,
    raw: z.boolean().optional(),
  })
  .strict();

const commentOneSchema = commentScopedSchema
  .extend({
    cursor: z.string().min(1).optional(),
    limit: z.number().int().min(1).max(200).optional(),
    fields: z.string().min(1).optional(),
  })
  .strict();

const commentUpdateSchema = z
  .object({
    collectionId: collectionIdSchema,
    ticketId: ticketIdSchema,
    id: idSchema,
    comment: z.record(z.string(), z.unknown()).describe("Fields to update on the comment"),
    raw: z.boolean().optional(),
  })
  .strict();

const userOneSchema = z
  .object({
    collectionId: collectionIdSchema,
    id: idSchema,
    raw: z.boolean().optional(),
    fields: z.string().min(1).optional(),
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
      name: "collections_all",
      description: "List issue-tracking collections (GET /issue-tracking/collections).",
      method: "GET",
      path: "/issue-tracking/collections",
      operationId: "collectionsAll",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed) =>
          client.collectionsAll({
            cursor: parsed.cursor,
            limit: parsed.limit,
            raw: parsed.raw,
            fields: parsed.fields,
            passThrough: parsed.passThrough,
            sort: parsed.sort,
          })
        ),
    },
    {
      name: "collections_one",
      description: "Get one collection by id (GET /issue-tracking/collections/{collection_id}).",
      method: "GET",
      path: "/issue-tracking/collections/{collection_id}",
      operationId: "collectionsOne",
      inputSchema: collectionOneSchema,
      handler: (input) =>
        run(collectionOneSchema, input, async (parsed) =>
          client.collectionsOne({
            collectionId: parsed.collectionId,
            raw: parsed.raw,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "collection_tags_all",
      description:
        "List tags of a collection (GET /issue-tracking/collections/{collection_id}/tags).",
      method: "GET",
      path: "/issue-tracking/collections/{collection_id}/tags",
      operationId: "collectionTagsAll",
      inputSchema: collectionScopedListSchema,
      handler: (input) =>
        run(collectionScopedListSchema, input, async (parsed) =>
          client.collectionTagsAll({
            collectionId: parsed.collectionId,
            cursor: parsed.cursor,
            limit: parsed.limit,
            raw: parsed.raw,
            fields: parsed.fields,
            passThrough: parsed.passThrough,
          })
        ),
    },
    {
      name: "collection_tickets_all",
      description:
        "List tickets of a collection (GET /issue-tracking/collections/{collection_id}/tickets).",
      method: "GET",
      path: "/issue-tracking/collections/{collection_id}/tickets",
      operationId: "collectionTicketsAll",
      inputSchema: ticketListSchema,
      handler: (input) =>
        run(ticketListSchema, input, async (parsed) =>
          client.collectionTicketsAll({
            collectionId: parsed.collectionId,
            cursor: parsed.cursor,
            limit: parsed.limit,
            raw: parsed.raw,
            fields: parsed.fields,
            passThrough: parsed.passThrough,
            sort: parsed.sort,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "collection_tickets_add",
      description:
        "Create a ticket in a collection (POST /issue-tracking/collections/{collection_id}/tickets).",
      method: "POST",
      path: "/issue-tracking/collections/{collection_id}/tickets",
      operationId: "collectionTicketsAdd",
      inputSchema: ticketCreateSchema,
      handler: (input) =>
        run(ticketCreateSchema, input, async (parsed) =>
          client.collectionTicketsAdd({
            collectionId: parsed.collectionId,
            ticket: parsed.ticket,
            raw: parsed.raw,
          })
        ),
    },
    {
      name: "collection_tickets_delete",
      description:
        "Delete a ticket (DELETE /issue-tracking/collections/{collection_id}/tickets/{ticket_id}).",
      method: "DELETE",
      path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}",
      operationId: "collectionTicketsDelete",
      inputSchema: ticketScopedSchema,
      handler: (input) =>
        run(ticketScopedSchema, input, async (parsed) =>
          client.collectionTicketsDelete({
            collectionId: parsed.collectionId,
            ticketId: parsed.ticketId,
            raw: parsed.raw,
          })
        ),
    },
    {
      name: "collection_tickets_one",
      description:
        "Get one ticket (GET /issue-tracking/collections/{collection_id}/tickets/{ticket_id}).",
      method: "GET",
      path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}",
      operationId: "collectionTicketsOne",
      inputSchema: ticketOneSchema,
      handler: (input) =>
        run(ticketOneSchema, input, async (parsed) =>
          client.collectionTicketsOne({
            collectionId: parsed.collectionId,
            ticketId: parsed.ticketId,
            raw: parsed.raw,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "collection_tickets_update",
      description:
        "Update a ticket (PATCH /issue-tracking/collections/{collection_id}/tickets/{ticket_id}).",
      method: "PATCH",
      path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}",
      operationId: "collectionTicketsUpdate",
      inputSchema: ticketUpdateSchema,
      handler: (input) =>
        run(ticketUpdateSchema, input, async (parsed) =>
          client.collectionTicketsUpdate({
            collectionId: parsed.collectionId,
            ticketId: parsed.ticketId,
            ticket: parsed.ticket,
            raw: parsed.raw,
          })
        ),
    },
    {
      name: "collection_ticket_comments_all",
      description:
        "List comments of a ticket (GET /issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments).",
      method: "GET",
      path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments",
      operationId: "collectionTicketCommentsAll",
      inputSchema: commentListSchema,
      handler: (input) =>
        run(commentListSchema, input, async (parsed) =>
          client.collectionTicketCommentsAll({
            collectionId: parsed.collectionId,
            ticketId: parsed.ticketId,
            cursor: parsed.cursor,
            limit: parsed.limit,
            raw: parsed.raw,
            fields: parsed.fields,
            passThrough: parsed.passThrough,
            sort: parsed.sort,
          })
        ),
    },
    {
      name: "collection_ticket_comments_add",
      description:
        "Create a comment on a ticket (POST /issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments).",
      method: "POST",
      path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments",
      operationId: "collectionTicketCommentsAdd",
      inputSchema: commentCreateSchema,
      handler: (input) =>
        run(commentCreateSchema, input, async (parsed) =>
          client.collectionTicketCommentsAdd({
            collectionId: parsed.collectionId,
            ticketId: parsed.ticketId,
            comment: parsed.comment,
            raw: parsed.raw,
          })
        ),
    },
    {
      name: "collection_ticket_comments_delete",
      description:
        "Delete a comment (DELETE /issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}).",
      method: "DELETE",
      path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}",
      operationId: "collectionTicketCommentsDelete",
      inputSchema: commentScopedSchema,
      handler: (input) =>
        run(commentScopedSchema, input, async (parsed) =>
          client.collectionTicketCommentsDelete({
            collectionId: parsed.collectionId,
            ticketId: parsed.ticketId,
            id: parsed.id,
            raw: parsed.raw,
          })
        ),
    },
    {
      name: "collection_ticket_comments_one",
      description:
        "Get one comment (GET /issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}).",
      method: "GET",
      path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}",
      operationId: "collectionTicketCommentsOne",
      inputSchema: commentOneSchema,
      handler: (input) =>
        run(commentOneSchema, input, async (parsed) =>
          client.collectionTicketCommentsOne({
            collectionId: parsed.collectionId,
            ticketId: parsed.ticketId,
            id: parsed.id,
            raw: parsed.raw,
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "collection_ticket_comments_update",
      description:
        "Update a comment (PATCH /issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}).",
      method: "PATCH",
      path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}",
      operationId: "collectionTicketCommentsUpdate",
      inputSchema: commentUpdateSchema,
      handler: (input) =>
        run(commentUpdateSchema, input, async (parsed) =>
          client.collectionTicketCommentsUpdate({
            collectionId: parsed.collectionId,
            ticketId: parsed.ticketId,
            id: parsed.id,
            comment: parsed.comment,
            raw: parsed.raw,
          })
        ),
    },
    {
      name: "collection_users_all",
      description:
        "List users of a collection (GET /issue-tracking/collections/{collection_id}/users).",
      method: "GET",
      path: "/issue-tracking/collections/{collection_id}/users",
      operationId: "collectionUsersAll",
      inputSchema: collectionScopedListSchema,
      handler: (input) =>
        run(collectionScopedListSchema, input, async (parsed) =>
          client.collectionUsersAll({
            collectionId: parsed.collectionId,
            cursor: parsed.cursor,
            limit: parsed.limit,
            raw: parsed.raw,
            fields: parsed.fields,
            passThrough: parsed.passThrough,
          })
        ),
    },
    {
      name: "collection_users_one",
      description:
        "Get one collection user (GET /issue-tracking/collections/{collection_id}/users/{id}).",
      method: "GET",
      path: "/issue-tracking/collections/{collection_id}/users/{id}",
      operationId: "collectionUsersOne",
      inputSchema: userOneSchema,
      handler: (input) =>
        run(userOneSchema, input, async (parsed) =>
          client.collectionUsersOne({
            collectionId: parsed.collectionId,
            id: parsed.id,
            raw: parsed.raw,
            fields: parsed.fields,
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
