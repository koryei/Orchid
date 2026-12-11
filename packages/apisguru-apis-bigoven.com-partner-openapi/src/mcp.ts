import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type Json,
  type PathParams,
  type QueryParams,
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

/** Semantic MCP server exposing every operation of the BigOven partner API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bigoven.com-partner-openapi";
const SERVER_VERSION = "0.0.1";

const jsonSchema = z.record(z.string(), z.unknown()).describe("JSON request payload");
const searchSchema = z.record(z.string(), z.unknown()).describe("Any query parameter supported by the endpoint");
const EMPTY = z.object({}).strict();

const TYPES: Record<string, () => z.ZodTypeAny> = {
  n: () => z.number().int(),
  s: () => z.string().min(1),
  b: () => z.boolean(),
  j: () => jsonSchema,
};

/** Build a strict Zod object from a compact `name:type[?]` field list. */
function shape(spec: string): z.ZodTypeAny {
  const fields: Record<string, z.ZodTypeAny> = {};
  for (const token of spec.split(" ").filter(Boolean)) {
    const [name = "", kind = ""] = token.split(":");
    const optional = kind.endsWith("?");
    const base = TYPES[kind.replace("?", "")]?.();
    if (!name || !base) {
      throw new Error(`Invalid schema token: ${token}`);
    }
    fields[name] = optional ? base.optional() : base;
  }
  return Object.keys(fields).length === 0 ? EMPTY : z.object(fields).strict();
}

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function execute(
  client: OrchidClient,
  method: string,
  path: string,
  input: Record<string, unknown>
): Promise<Json> {
  const names = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
  const pathParams: PathParams = {};
  const query: QueryParams = {};
  let body: Json | undefined;
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue;
    if (names.includes(key) && (typeof value === "string" || typeof value === "number")) {
      pathParams[key] = value;
    } else if (key === "body") {
      body = value as Json;
    } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return client.request<Json>(method, path, pathParams, query, body);
}

interface ToolSeed {
  name: string;
  description: string;
  method: string;
  path: string;
  schema: z.ZodTypeAny;
}

function seed(entry: string, description: string): ToolSeed {
  const [name = "", method = "", path = "", fields = "#"] = entry.split("|");
  return { name, description, method, path, schema: fields === "#" ? searchSchema : shape(fields) };
}

const SEEDS: readonly ToolSeed[] = [
  seed("collection_get|GET|/collection/{id}|id:n rpp:n? pg:n? test:b? sessionForLogging:s?", "Gets a recipe collection."),
  seed("collection_get_meta|GET|/collection/{id}/meta|id:n", "Gets a recipe collection metadata."),
  seed("collections_list|GET|/collections|test:s?", "Get the list of current, seasonal recipe collections."),
  seed("grocerylist_delete|DELETE|/grocerylist|", "Delete all the items on a grocery list."),
  seed("grocerylist_get|GET|/grocerylist|", "Get the user's grocery list."),
  seed("grocerylist_clear_checked_lines|POST|/grocerylist/clearcheckedlines|", "Clears the checked lines."),
  seed("grocerylist_department|POST|/grocerylist/department|body:j", "Departmentalize a list of strings."),
  seed("grocerylist_add_item|POST|/grocerylist/item|body:j", "Add a single line item to the grocery list."),
  seed("grocerylist_delete_item|DELETE|/grocerylist/item/{guid}|guid:s", "Delete this item assuming you own it."),
  seed("grocerylist_update_item|PUT|/grocerylist/item/{guid}|guid:s body:j", "Update a grocery item by GUID."),
  seed("grocerylist_add_line|POST|/grocerylist/line|body:j", "Add a single line item to the grocery list."),
  seed("grocerylist_add_recipe|POST|/grocerylist/recipe|body:j", "Add a Recipe to the grocery list."),
  seed("grocerylist_sync|POST|/grocerylist/sync|body:j", "Synchronize the grocery list."),
  seed("images_upload_avatar|POST|/image/avatar|", "Upload a user avatar image."),
  seed("me_index|GET|/me|", "Returns the current authenticated user."),
  seed("me_put|PUT|/me|body:j", "Updates the current authenticated user."),
  seed("me_put_personal|PUT|/me/personal|body:j", "Updates personal information of the current user."),
  seed("me_put_preferences|PUT|/me/preferences|body:j", "Updates preferences of the current user."),
  seed("me_get_options|GET|/me/preferences/options|", "Gets the preference options."),
  seed("me_put_profile|PUT|/me/profile|body:j", "Updates the profile of the current user."),
  seed("me_skinny|GET|/me/skinny|", "Returns the current user without heavy collections."),
  seed("recipe_post|POST|/recipe|body:j", "Add a new recipe."),
  seed("recipe_put|PUT|/recipe|body:j", "Update a recipe."),
  seed("recipe_autocomplete|GET|/recipe/autocomplete|query:s limit:n?", "Recipe titles starting with the query."),
  seed("recipe_autocomplete_all|GET|/recipe/autocomplete/all|query:s limit:n", "Autocomplete across all recipes."),
  seed("recipe_autocomplete_mine|GET|/recipe/autocomplete/mine|query:s limit:n", "Autocomplete across my recipes."),
  seed("recipe_categories|GET|/recipe/categories|", "Get a list of recipe categories."),
  seed("recipe_get_active|GET|/recipe/get/active/recipe|userName:s", "Returns last active recipe for the user."),
  seed("recipe_get_saved_step|POST|/recipe/get/saved/step|userName:s recipeId:n stepId:n", "Gets recipe single step as text."),
  seed("recipe_get_step_number|POST|/recipe/get/step/number|userName:s recipeId:n", "Returns stored step number and number of steps."),
  seed("images_get_pending|GET|/recipe/photos/pending|", "Gets the pending photos by user."),
  seed("recipe_post_step|POST|/recipe/post/step|userName:s recipeId:n stepId:n", "Stores recipe step number and returns saved step data."),
  seed("review_delete_reply|DELETE|/recipe/review/replies/{replyId}|replyId:s", "Delete a reply to a review."),
  seed("review_put_reply|PUT|/recipe/review/replies/{replyId}|replyId:s body:j", "Update a reply to a review."),
  seed("review_get_by_string_id|GET|/recipe/review/{reviewId}|reviewId:s", "Get a given review by string-style ID."),
  seed("review_put|PUT|/recipe/review/{reviewId}|reviewId:s body:j", "Update a given top-level review."),
  seed("review_get_replies|GET|/recipe/review/{reviewId}/replies|reviewId:s pg:n? rpp:n?", "Get a paged list of replies."),
  seed("review_post_reply|POST|/recipe/review/{reviewId}/replies|reviewId:s body:j", "Post a reply to a review."),
  seed("recipe_scan|POST|/recipe/scan|test:b? devicetype:s? lat:n? lng:n?", "POST an image as a new RecipeScan request."),
  seed("recipe_get_with_steps|GET|/recipe/steps/{id}|id:n prefetch:b?", "Return full recipe detail with steps."),
  seed("recipe_delete|DELETE|/recipe/{id}|id:n", "Delete a recipe you own."),
  seed("recipe_get|GET|/recipe/{id}|id:n prefetch:b?", "Return full recipe detail."),
  seed("recipe_zap|GET|/recipe/{id}/zap|id:n", "Zaps the recipe."),
  seed("recipe_feedback|POST|/recipe/{recipeId}/feedback|recipeId:n body:j", "Feedback on a recipe."),
  seed("images_upload_recipe_image|POST|/recipe/{recipeId}/image|recipeId:s caption:s? lat:n? lng:n?", "Upload a recipe image."),
  seed("images_get|GET|/recipe/{recipeId}/images|recipeId:n", "Get all the images for a recipe."),
  seed("note_post|POST|/recipe/{recipeId}/note|recipeId:n body:j", "Post a new note into the system."),
  seed("note_delete|DELETE|/recipe/{recipeId}/note/{noteId}|recipeId:n noteId:n", "Delete a note."),
  seed("note_get|GET|/recipe/{recipeId}/note/{noteId}|recipeId:n noteId:n", "Get a given note."),
  seed("note_put|PUT|/recipe/{recipeId}/note/{noteId}|recipeId:n noteId:n body:j", "Update a recipe note."),
  seed("note_get_notes|GET|/recipe/{recipeId}/notes|recipeId:n pg:n? rpp:n?", "Paged notes of a recipe."),
  seed("images_get_recipe_photos|GET|/recipe/{recipeId}/photos|recipeId:n pg:n? rpp:n?", "Get all the photos for a recipe."),
  seed("recipe_related|GET|/recipe/{recipeId}/related|recipeId:n pg:n? rpp:n?", "Get recipes related to the given recipe."),
  seed("review_get_mine|GET|/recipe/{recipeId}/review|recipeId:n", "Get my review for the recipe."),
  seed("review_post|POST|/recipe/{recipeId}/review|recipeId:n body:j", "Add a new review."),
  seed("review_delete|DELETE|/recipe/{recipeId}/review/{reviewId}|recipeId:n reviewId:n", "Deletes a review by recipe and review id."),
  seed("review_get|GET|/recipe/{recipeId}/review/{reviewId}|recipeId:n reviewId:n", "Get a given review (legacy)."),
  seed("review_put_legacy|PUT|/recipe/{recipeId}/review/{reviewId}|recipeId:n reviewId:n body:j", "Update a recipe review (legacy)."),
  seed("review_get_reviews|GET|/recipe/{recipeId}/reviews|recipeId:n pg:n? rpp:n?", "Get paged list of reviews for a recipe."),
  seed("images_get_scans|GET|/recipe/{recipeId}/scans|recipeId:n", "Gets a list of RecipeScan images."),
  seed("recipe_search|GET|/recipes|#", "Search for recipes."),
  seed("recipe_get_random|GET|/recipes/random|", "Get a random, home-page-quality recipe."),
  seed("recipe_raves|GET|/recipes/raves|pg:n? rpp:n?", "Recipes with 4 or 5 star ratings."),
  seed("recipe_recent_views|GET|/recipes/recentviews|pg:n? rpp:n?", "Recipes most recently viewed by the user."),
  seed("recipe_search_random|GET|/recipes/top25random|#", "Randomized search across the top recipes."),
  seed("recipe_get_v2|GET|/recipes/{id}|id:n prefetch:b?", "Same as GET recipe but includes the recipe videos."),
];

function operationId(method: string, path: string): string {
  return SDK_ENDPOINTS.find((entry) => entry.method === method && entry.path === path)?.operationId ?? `${method}_${path}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SEEDS.map((entry) => ({
    name: entry.name,
    description: entry.description,
    method: entry.method,
    path: entry.path,
    operationId: operationId(entry.method, entry.path),
    inputSchema: entry.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = entry.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await execute(client, entry.method, entry.path, parsed.data as Record<string, unknown>));
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient, options: ClientOptions = {}): McpServer {
  void options;
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      return tool ? tool.handler(input) : { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions, Json, PathParams, QueryParams };
