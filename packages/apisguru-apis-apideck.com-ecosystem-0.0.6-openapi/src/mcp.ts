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

/** Semantic MCP server exposing every operation of the Apideck Ecosystem API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-ecosystem-0.0.6-openapi";
const SERVER_VERSION = "0.0.1";

const ecosystemIdSchema = z.string().min(1).describe("Unique identifier of the ecosystem");
const idSchema = z.string().min(1).describe("ID of the record you are acting upon");
const cursorSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Cursor to start from, as found in the meta.cursors property of a previous response");
const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(200)
  .optional()
  .describe("Number of records to return (1-200, defaults to 50)");

const ecosystemOnlySchema = z.object({ ecosystem_id: ecosystemIdSchema }).strict();
const ecosystemPagedSchema = z
  .object({ ecosystem_id: ecosystemIdSchema, cursor: cursorSchema, limit: limitSchema })
  .strict();
const ecosystemIdSchemaStrict = z.object({ ecosystem_id: ecosystemIdSchema, id: idSchema }).strict();
const ecosystemIdPagedSchema = z
  .object({ ecosystem_id: ecosystemIdSchema, id: idSchema, cursor: cursorSchema, limit: limitSchema })
  .strict();
const listingsSchema = z
  .object({
    ecosystem_id: ecosystemIdSchema,
    cursor: cursorSchema,
    limit: limitSchema,
    external_id: z.string().min(1).optional().describe("Filter on external_id"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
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

function tool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string; schema: Schema },
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: meta.schema,
    handler: (input) => run(meta.schema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      {
        name: "get_ecosystem",
        description: "Get the configuration of one ecosystem (GET /ecosystems/{ecosystem_id}).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}",
        operationId: "ecosystemsOne",
        schema: ecosystemOnlySchema,
      },
      async (parsed) => client.getEcosystem(parsed.ecosystem_id)
    ),
    tool(
      {
        name: "list_categories",
        description: "List the categories of an ecosystem with cursor pagination (GET /ecosystems/{ecosystem_id}/categories).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}/categories",
        operationId: "categoriesAll",
        schema: ecosystemPagedSchema,
      },
      async (parsed) => client.listCategories(parsed.ecosystem_id, { cursor: parsed.cursor, limit: parsed.limit })
    ),
    tool(
      {
        name: "get_category",
        description: "Get one category of an ecosystem (GET /ecosystems/{ecosystem_id}/categories/{id}).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}/categories/{id}",
        operationId: "categoriesOne",
        schema: ecosystemIdSchemaStrict,
      },
      async (parsed) => client.getCategory(parsed.ecosystem_id, parsed.id)
    ),
    tool(
      {
        name: "list_category_listings",
        description:
          "List the listings belonging to a category (GET /ecosystems/{ecosystem_id}/categories/{id}/listings).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}/categories/{id}/listings",
        operationId: "categoryListingsAll",
        schema: ecosystemIdPagedSchema,
      },
      async (parsed) =>
        client.listCategoryListings(parsed.ecosystem_id, parsed.id, { cursor: parsed.cursor, limit: parsed.limit })
    ),
    tool(
      {
        name: "list_collections",
        description: "List the collections of an ecosystem (GET /ecosystems/{ecosystem_id}/collections).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}/collections",
        operationId: "collectionsAll",
        schema: ecosystemPagedSchema,
      },
      async (parsed) => client.listCollections(parsed.ecosystem_id, { cursor: parsed.cursor, limit: parsed.limit })
    ),
    tool(
      {
        name: "get_collection",
        description: "Get one collection of an ecosystem (GET /ecosystems/{ecosystem_id}/collections/{id}).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}/collections/{id}",
        operationId: "collectionsOne",
        schema: ecosystemIdSchemaStrict,
      },
      async (parsed) => client.getCollection(parsed.ecosystem_id, parsed.id)
    ),
    tool(
      {
        name: "list_collection_listings",
        description:
          "List the listings belonging to a collection (GET /ecosystems/{ecosystem_id}/collections/{id}/listings).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}/collections/{id}/listings",
        operationId: "collectionListingsAll",
        schema: ecosystemIdPagedSchema,
      },
      async (parsed) =>
        client.listCollectionListings(parsed.ecosystem_id, parsed.id, { cursor: parsed.cursor, limit: parsed.limit })
    ),
    tool(
      {
        name: "list_listings",
        description:
          "List the integration listings of an ecosystem, optionally filtered by external ID (GET /ecosystems/{ecosystem_id}/listings).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}/listings",
        operationId: "listingsAll",
        schema: listingsSchema,
      },
      async (parsed) =>
        client.listListings(parsed.ecosystem_id, {
          cursor: parsed.cursor,
          limit: parsed.limit,
          external_id: parsed.external_id,
        })
    ),
    tool(
      {
        name: "get_listing",
        description: "Get one integration listing (GET /ecosystems/{ecosystem_id}/listings/{id}).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}/listings/{id}",
        operationId: "listingsOne",
        schema: ecosystemIdSchemaStrict,
      },
      async (parsed) => client.getListing(parsed.ecosystem_id, parsed.id)
    ),
    tool(
      {
        name: "list_products",
        description: "List the products of an ecosystem (GET /ecosystems/{ecosystem_id}/products).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}/products",
        operationId: "productsAll",
        schema: ecosystemOnlySchema,
      },
      async (parsed) => client.listProducts(parsed.ecosystem_id)
    ),
    tool(
      {
        name: "get_product",
        description: "Get one product of an ecosystem (GET /ecosystems/{ecosystem_id}/products/{id}).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}/products/{id}",
        operationId: "productsOne",
        schema: ecosystemIdSchemaStrict,
      },
      async (parsed) => client.getProduct(parsed.ecosystem_id, parsed.id)
    ),
    tool(
      {
        name: "list_product_listings",
        description:
          "List the listings attached to a product (GET /ecosystems/{ecosystem_id}/products/{id}/listings).",
        method: "GET",
        path: "/ecosystems/{ecosystem_id}/products/{id}/listings",
        operationId: "productListingsAll",
        schema: ecosystemIdPagedSchema,
      },
      async (parsed) =>
        client.listProductListings(parsed.ecosystem_id, parsed.id, { cursor: parsed.cursor, limit: parsed.limit })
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
