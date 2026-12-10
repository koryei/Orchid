import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Json } from "./client";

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

/** Semantic MCP server exposing every operation of The Noun Project API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-thenounproject.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const intId = z.number().int().min(0).describe("Numeric resource identifier");
const slug = z.string().min(1).max(256).describe("Collection slug");
const term = z.string().min(1).max(256).describe("Icon search term");
const username = z.string().min(1).max(256).describe("User name");
const limit = z.number().int().min(1).optional().describe("Maximum number of results");
const offset = z.number().int().min(0).optional().describe("Number of results to skip over");
const page = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Number of results of limit length to skip over");

const pageFields = { limit, offset, page };

const idPathSchema = z.object({ id: intId }).strict();
const idIconsSchema = z.object({ id: intId, ...pageFields }).strict();
const slugPathSchema = z.object({ slug }).strict();
const slugIconsSchema = z.object({ slug, ...pageFields }).strict();
const collectionsSchema = z.object({ ...pageFields }).strict();
const termPathSchema = z.object({ term }).strict();
const recentSchema = z.object({ ...pageFields }).strict();
const termSearchSchema = z
  .object({
    term,
    limitToPublicDomain: z
      .number()
      .int()
      .min(0)
      .max(1)
      .optional()
      .describe("Set to 1 to restrict results to public domain icons"),
    ...pageFields,
  })
  .strict();
const quotaSchema = z.object({}).strict();
const userCollectionsSchema = z.object({ userId: intId }).strict();
const userCollectionSchema = z.object({ userId: intId, slug }).strict();
const userUploadsSchema = z.object({ username, ...pageFields }).strict();

function textResult(data: Json): McpToolResult {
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Json>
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
      name: "get_collection_by_id",
      description: "Get a single Noun Project collection by its numeric id (GET /collection/{id}).",
      method: "GET",
      path: "/collection/{id}",
      operationId: "getCollectionById",
      inputSchema: idPathSchema,
      handler: (input) =>
        run(idPathSchema, input, (parsed) => client.getCollectionById(parsed.id)),
    },
    {
      name: "get_collection_icons_by_id",
      description:
        "List the icons associated with a collection id, with limit/offset/page pagination (GET /collection/{id}/icons).",
      method: "GET",
      path: "/collection/{id}/icons",
      operationId: "getCollectionIconsById",
      inputSchema: idIconsSchema,
      handler: (input) =>
        run(idIconsSchema, input, (parsed) =>
          client.getCollectionIconsById(parsed.id, {
            limit: parsed.limit,
            offset: parsed.offset,
            page: parsed.page,
          })
        ),
    },
    {
      name: "get_collection_by_slug",
      description: "Get a single Noun Project collection by slug (GET /collection/{slug}).",
      method: "GET",
      path: "/collection/{slug}",
      operationId: "getCollectionBySlug",
      inputSchema: slugPathSchema,
      handler: (input) =>
        run(slugPathSchema, input, (parsed) => client.getCollectionBySlug(parsed.slug)),
    },
    {
      name: "get_collection_icons_by_slug",
      description:
        "List the icons associated with a collection slug, with pagination (GET /collection/{slug}/icons).",
      method: "GET",
      path: "/collection/{slug}/icons",
      operationId: "getCollectionIconsBySlug",
      inputSchema: slugIconsSchema,
      handler: (input) =>
        run(slugIconsSchema, input, (parsed) =>
          client.getCollectionIconsBySlug(parsed.slug, {
            limit: parsed.limit,
            offset: parsed.offset,
            page: parsed.page,
          })
        ),
    },
    {
      name: "get_all_collections",
      description: "List every Noun Project collection, with pagination (GET /collections).",
      method: "GET",
      path: "/collections",
      operationId: "getAllCollections",
      inputSchema: collectionsSchema,
      handler: (input) =>
        run(collectionsSchema, input, (parsed) =>
          client.getAllCollections({ limit: parsed.limit, offset: parsed.offset, page: parsed.page })
        ),
    },
    {
      name: "get_icon_by_id",
      description: "Get a single Noun Project icon by its numeric id (GET /icon/{id}).",
      method: "GET",
      path: "/icon/{id}",
      operationId: "getIconById",
      inputSchema: idPathSchema,
      handler: (input) => run(idPathSchema, input, (parsed) => client.getIconById(parsed.id)),
    },
    {
      name: "get_icon_by_term",
      description: "Get a single Noun Project icon by term (GET /icon/{term}).",
      method: "GET",
      path: "/icon/{term}",
      operationId: "getIconByTerm",
      inputSchema: termPathSchema,
      handler: (input) =>
        run(termPathSchema, input, (parsed) => client.getIconByTerm(parsed.term)),
    },
    {
      name: "get_recent_icons",
      description: "List the most recently uploaded icons (GET /icons/recent_uploads).",
      method: "GET",
      path: "/icons/recent_uploads",
      operationId: "getRecentIcons",
      inputSchema: recentSchema,
      handler: (input) =>
        run(recentSchema, input, (parsed) =>
          client.getRecentIcons({ limit: parsed.limit, offset: parsed.offset, page: parsed.page })
        ),
    },
    {
      name: "get_icons_by_term",
      description:
        "Search icons by term, optionally restricted to public domain icons (GET /icons/{term}).",
      method: "GET",
      path: "/icons/{term}",
      operationId: "getIconsByTerm",
      inputSchema: termSearchSchema,
      handler: (input) =>
        run(termSearchSchema, input, (parsed) =>
          client.getIconsByTerm(parsed.term, {
            limitToPublicDomain: parsed.limitToPublicDomain,
            limit: parsed.limit,
            offset: parsed.offset,
            page: parsed.page,
          })
        ),
    },
    {
      name: "get_api_quota_status",
      description: "Get current OAuth usage and rate limits (GET /oauth/usage).",
      method: "GET",
      path: "/oauth/usage",
      operationId: "getApiQuotaStatus",
      inputSchema: quotaSchema,
      handler: (input) => run(quotaSchema, input, () => client.getApiQuotaStatus()),
    },
    {
      name: "get_user_collections",
      description: "List the collections associated with a user id (GET /user/{user_id}/collections).",
      method: "GET",
      path: "/user/{user_id}/collections",
      operationId: "getUserCollections",
      inputSchema: userCollectionsSchema,
      handler: (input) =>
        run(userCollectionsSchema, input, (parsed) => client.getUserCollections(parsed.userId)),
    },
    {
      name: "get_user_collection",
      description:
        "Get one collection of a user by collection slug (GET /user/{user_id}/collections/{slug}).",
      method: "GET",
      path: "/user/{user_id}/collections/{slug}",
      operationId: "getUserCollection",
      inputSchema: userCollectionSchema,
      handler: (input) =>
        run(userCollectionSchema, input, (parsed) =>
          client.getUserCollection(parsed.userId, parsed.slug)
        ),
    },
    {
      name: "get_user_uploads_with_user",
      description:
        "List uploads associated with a username, with pagination (GET /user/{username}/uploads).",
      method: "GET",
      path: "/user/{username}/uploads",
      operationId: "getUserUploadsWithUser",
      inputSchema: userUploadsSchema,
      handler: (input) =>
        run(userUploadsSchema, input, (parsed) =>
          client.getUserUploadsWithUser(parsed.username, {
            limit: parsed.limit,
            offset: parsed.offset,
            page: parsed.page,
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
