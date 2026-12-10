import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type RequestOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the eBay Taxonomy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebay.com-commerce-taxonomy-v1.0.0-swagger";
const SERVER_VERSION = "v1.0.0";

const timeoutField = z
  .number()
  .int()
  .positive()
  .max(120_000)
  .optional()
  .describe("Per-call request timeout in milliseconds");

const categoryTreeIdField = z
  .string()
  .min(1)
  .describe('The unique identifier of the eBay category tree (e.g. "0" for eBay US)');

const categoryIdField = z
  .string()
  .min(1)
  .describe("The unique identifier of an eBay category within the specified category tree");

const getCategoryTreeSchema = z.object({ categoryTreeId: categoryTreeIdField, timeoutMs: timeoutField }).strict();

const fetchItemAspectsSchema = z.object({ categoryTreeId: categoryTreeIdField, timeoutMs: timeoutField }).strict();

const getCategorySubtreeSchema = z
  .object({ categoryTreeId: categoryTreeIdField, categoryId: categoryIdField, timeoutMs: timeoutField })
  .strict();

const getCategorySuggestionsSchema = z
  .object({
    categoryTreeId: categoryTreeIdField,
    q: z.string().min(1).describe("A quoted string that describes or characterizes the item being offered for sale"),
    timeoutMs: timeoutField,
  })
  .strict();

const getCompatibilityPropertiesSchema = z
  .object({ categoryTreeId: categoryTreeIdField, categoryId: categoryIdField, timeoutMs: timeoutField })
  .strict();

const getCompatibilityPropertyValuesSchema = z
  .object({
    categoryTreeId: categoryTreeIdField,
    categoryId: categoryIdField,
    compatibilityProperty: z
      .string()
      .min(1)
      .describe("The compatible vehicle property name, e.g. Make, Model, Year, Engine or Trim"),
    filter: z
      .string()
      .optional()
      .describe("Comma-delimited name:value pairs narrowing the returned values, e.g. Year:2018,Make:Toyota"),
    timeoutMs: timeoutField,
  })
  .strict();

const getItemAspectsForCategorySchema = z
  .object({ categoryTreeId: categoryTreeIdField, categoryId: categoryIdField, timeoutMs: timeoutField })
  .strict();

const getDefaultCategoryTreeIdSchema = z
  .object({
    marketplaceId: z
      .string()
      .min(1)
      .describe("The ID of the eBay marketplace, for example EBAY_US, EBAY_GB or EBAY_DE"),
    acceptLanguage: z
      .string()
      .optional()
      .describe("Natural language the seller prefers for the response, sent as the Accept-Language header"),
    timeoutMs: timeoutField,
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

function callOptions(timeoutMs: number | undefined): RequestOptions {
  return timeoutMs === undefined ? {} : { timeoutMs };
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
      name: "get_category_tree",
      description:
        "Retrieve the complete eBay category tree identified by category_tree_id, including every node and the marketplaces that use the tree. The payload can be very large; the API supports gzip responses.",
      method: "GET",
      path: "/category_tree/{category_tree_id}",
      operationId: "getCategoryTree",
      inputSchema: getCategoryTreeSchema,
      handler: (input) =>
        run(getCategoryTreeSchema, input, (parsed) =>
          client.getCategoryTree(parsed.categoryTreeId, callOptions(parsed.timeoutMs))
        ),
    },
    {
      name: "fetch_item_aspects",
      description:
        "Return a complete list of aspects for all leaf categories of an eBay marketplace, identified by its category_tree_id. Useful for bulk aspect metadata comparison.",
      method: "GET",
      path: "/category_tree/{category_tree_id}/fetch_item_aspects",
      operationId: "fetchItemAspects",
      inputSchema: fetchItemAspectsSchema,
      handler: (input) =>
        run(fetchItemAspectsSchema, input, (parsed) =>
          client.fetchItemAspects(parsed.categoryTreeId, callOptions(parsed.timeoutMs))
        ),
    },
    {
      name: "get_category_subtree",
      description:
        "Retrieve every node of the hierarchy below a specified category of a category tree. The category must not be the root of the tree.",
      method: "GET",
      path: "/category_tree/{category_tree_id}/get_category_subtree",
      operationId: "getCategorySubtree",
      inputSchema: getCategorySubtreeSchema,
      handler: (input) =>
        run(getCategorySubtreeSchema, input, (parsed) =>
          client.getCategorySubtree(parsed.categoryTreeId, parsed.categoryId, callOptions(parsed.timeoutMs))
        ),
    },
    {
      name: "get_category_suggestions",
      description:
        "Return the leaf category tree nodes that eBay considers to most closely correspond to the free-form query string q, each with its localized name and ancestor chain.",
      method: "GET",
      path: "/category_tree/{category_tree_id}/get_category_suggestions",
      operationId: "getCategorySuggestions",
      inputSchema: getCategorySuggestionsSchema,
      handler: (input) =>
        run(getCategorySuggestionsSchema, input, (parsed) =>
          client.getCategorySuggestions(parsed.categoryTreeId, parsed.q, callOptions(parsed.timeoutMs))
        ),
    },
    {
      name: "get_compatibility_properties",
      description:
        "Retrieve the compatible vehicle aspects (Make, Model, Year, Engine, Trim, ...) used to define a vehicle compatible with a motor vehicle part or accessory in the given category.",
      method: "GET",
      path: "/category_tree/{category_tree_id}/get_compatibility_properties",
      operationId: "getCompatibilityProperties",
      inputSchema: getCompatibilityPropertiesSchema,
      handler: (input) =>
        run(getCompatibilityPropertiesSchema, input, (parsed) =>
          client.getCompatibilityProperties(parsed.categoryTreeId, parsed.categoryId, callOptions(parsed.timeoutMs))
        ),
    },
    {
      name: "get_compatibility_property_values",
      description:
        "Retrieve the applicable compatible vehicle property values for a marketplace, category and compatibility property, optionally narrowed by a filter of name:value pairs.",
      method: "GET",
      path: "/category_tree/{category_tree_id}/get_compatibility_property_values",
      operationId: "getCompatibilityPropertyValues",
      inputSchema: getCompatibilityPropertyValuesSchema,
      handler: (input) =>
        run(getCompatibilityPropertyValuesSchema, input, (parsed) =>
          client.getCompatibilityPropertyValues(
            parsed.categoryTreeId,
            parsed.categoryId,
            parsed.compatibilityProperty,
            parsed.filter,
            callOptions(parsed.timeoutMs)
          )
        ),
    },
    {
      name: "get_item_aspects_for_category",
      description:
        "Return the aspects appropriate or necessary for accurately describing items in a specified leaf category, including data type, entry mode, allowed values, variation support and whether each aspect is required.",
      method: "GET",
      path: "/category_tree/{category_tree_id}/get_item_aspects_for_category",
      operationId: "getItemAspectsForCategory",
      inputSchema: getItemAspectsForCategorySchema,
      handler: (input) =>
        run(getItemAspectsForCategorySchema, input, (parsed) =>
          client.getItemAspectsForCategory(parsed.categoryTreeId, parsed.categoryId, callOptions(parsed.timeoutMs))
        ),
    },
    {
      name: "get_default_category_tree_id",
      description:
        "Retrieve the identifier and version of the default category tree associated with the specified eBay marketplace ID.",
      method: "GET",
      path: "/get_default_category_tree_id",
      operationId: "getDefaultCategoryTreeId",
      inputSchema: getDefaultCategoryTreeIdSchema,
      handler: (input) =>
        run(getDefaultCategoryTreeIdSchema, input, (parsed) =>
          client.getDefaultCategoryTreeId(parsed.marketplaceId, {
            ...callOptions(parsed.timeoutMs),
            ...(parsed.acceptLanguage === undefined ? {} : { acceptLanguage: parsed.acceptLanguage }),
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
