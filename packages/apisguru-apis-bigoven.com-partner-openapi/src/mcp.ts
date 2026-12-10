import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Json, type PathParams, type QueryParams } from "./client";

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
const pagingShape = {
  rpp: z.number().int().optional().describe("results per page"),
  pg: z.number().int().optional().describe("page number (starting with 1)"),
};

const idSchema = z.object({ id: z.number().int() }).strict();
const collectionSchema = z
  .object({
    id: z.number().int().describe("the collection identifier"),
    rpp: pagingShape.rpp,
    pg: pagingShape.pg,
    test: z.boolean().optional(),
    sessionForLogging: z.string().optional(),
  })
  .strict();
const collectionsSchema = z.object({ test: z.string().optional() }).strict();
const emptySchema = z.object({}).strict();
const guidSchema = z.object({ guid: z.string().min(1) }).strict();
const guidBodySchema = z.object({ guid: z.string().min(1), body: jsonSchema }).strict();
const bodySchema = z.object({ body: jsonSchema }).strict();
const recipeIdSchema = z.object({ recipeId: z.number().int() }).strict();
const recipeIdBodySchema = z.object({ recipeId: z.number().int(), body: jsonSchema }).strict();
const noteSchema = z
  .object({
    recipeId: z.number().int(),
    noteId: z.number().int(),
    body: jsonSchema.optional(),
  })
  .strict();
const pagingSchema = z.object({ ...pagingShape }).strict();
const prefetchSchema = z.object({ prefetch: z.boolean().optional() }).strict();
const idPrefetchSchema = z.object({ id: z.number().int(), prefetch: z.boolean().optional() }).strict();
const userNameSchema = z.object({ userName: z.string().min(1) }).strict();
const stepQuerySchema = z
  .object({ userName: z.string().min(1), recipeId: z.number().int(), stepId: z.number().int() })
  .strict();
const stepNumberQuerySchema = z.object({ userName: z.string().min(1), recipeId: z.number().int() }).strict();
const replyIdSchema = z.object({ replyId: z.string().min(1) }).strict();
const replySchema = z.object({ replyId: z.string().min(1), body: jsonSchema }).strict();
const reviewIdSchema = z.object({ reviewId: z.string().min(1) }).strict();
const reviewBodySchema = z.object({ reviewId: z.string().min(1), body: jsonSchema }).strict();
const reviewRepliesSchema = z.object({ reviewId: z.string().min(1), ...pagingShape }).strict();
const reviewReplyBodySchema = z.object({ reviewId: z.string().min(1), body: jsonSchema }).strict();
const scanSchema = z
  .object({
    test: z.boolean().optional(),
    devicetype: z.string().optional(),
    lat: z.number().optional(),
    lng: z.number().optional(),
  })
  .strict();
const recipeIdPrefetchSchema = z.object({ recipeId: z.number().int(), prefetch: z.boolean().optional() }).strict();
const feedbackSchema = z.object({ recipeId: z.number().int(), body: jsonSchema }).strict();
const recipeImageSchema = z
  .object({
    recipeId: z.string().min(1),
    caption: z.string().optional(),
    lat: z.number().optional(),
    lng: z.number().optional(),
  })
  .strict();
const recipeNotesSchema = z.object({ recipeId: z.number().int(), ...pagingShape }).strict();
const recipeReviewSchema = z.object({ recipeId: z.number().int() }).strict();
const recipeReviewBodySchema = z.object({ recipeId: z.number().int(), body: jsonSchema }).strict();
const legacyReviewSchema = z.object({ recipeId: z.number().int(), reviewId: z.number().int() }).strict();
const legacyReviewBodySchema = z
  .object({ recipeId: z.number().int(), reviewId: z.number().int(), body: jsonSchema })
  .strict();
const searchSchema = z.record(z.string(), z.unknown()).describe("Any query parameter supported by the search endpoint");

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

function splitQuery(input: Record<string, unknown>): QueryParams {
  const query: QueryParams = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

interface ToolSeed {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  execute: (input: Record<string, unknown>, client: OrchidClient) => Promise<Json>;
}

const SEEDS: readonly ToolSeed[] = [
  {
    name: "collection_get",
    description: "Gets a recipe collection. A recipe collection is a curated set of recipes.",
    method: "GET",
    path: "/collection/{id}",
    operationId: "Collection_GetCollection",
    inputSchema: collectionSchema,
    execute: (input, client) =>
      client.collectionGet(input.id as number, splitQuery(input)),
  },
  {
    name: "collection_get_meta",
    description: "Gets a recipe collection metadata.",
    method: "GET",
    path: "/collection/{id}/meta",
    operationId: "Collection_GetCollectionMeta",
    inputSchema: idSchema,
    execute: (input, client) => client.collectionGetMeta(input.id as number),
  },
  {
    name: "collections_list",
    description: "Get the list of current, seasonal recipe collections.",
    method: "GET",
    path: "/collections",
    operationId: "Collection_Collections",
    inputSchema: collectionsSchema,
    execute: (input, client) => client.collections(splitQuery(input)),
  },
  {
    name: "grocerylist_delete",
    description: "Delete all the items on a grocery list.",
    method: "DELETE",
    path: "/grocerylist",
    operationId: "GroceryList_Delete",
    inputSchema: emptySchema,
    execute: (_input, client) => client.groceryListDelete(),
  },
  {
    name: "grocerylist_get",
    description: "Get the user's grocery list. User is determined by Basic Authentication.",
    method: "GET",
    path: "/grocerylist",
    operationId: "GroceryList_Get",
    inputSchema: emptySchema,
    execute: (_input, client) => client.groceryListGet(),
  },
  {
    name: "grocerylist_clear_checked_lines",
    description: "Clears the checked lines.",
    method: "POST",
    path: "/grocerylist/clearcheckedlines",
    operationId: "GroceryList_GroceryListRemoveMarkedItems",
    inputSchema: emptySchema,
    execute: (_input, client) => client.groceryListClearCheckedLines(),
  },
  {
    name: "grocerylist_department",
    description: "Departmentalize a list of strings for ad-hoc grocery list item addition.",
    method: "POST",
    path: "/grocerylist/department",
    operationId: "GroceryList_Department",
    inputSchema: bodySchema,
    execute: (input, client) => client.groceryListDepartment(input.body as Json),
  },
  {
    name: "grocerylist_add_item",
    description: "Add a single line item to the grocery list.",
    method: "POST",
    path: "/grocerylist/item",
    operationId: "post_/grocerylist/item",
    inputSchema: bodySchema,
    execute: (input, client) => client.groceryListAddItem(input.body as Json),
  },
  {
    name: "grocerylist_delete_item",
    description: "DELETE will delete this item assuming you own it.",
    method: "DELETE",
    path: "/grocerylist/item/{guid}",
    operationId: "GroceryList_DeleteItemByGuid",
    inputSchema: guidSchema,
    execute: (input, client) => client.groceryListDeleteItem(input.guid as string),
  },
  {
    name: "grocerylist_update_item",
    description: "Update a grocery item by GUID.",
    method: "PUT",
    path: "/grocerylist/item/{guid}",
    operationId: "GroceryList_GroceryListItemGuid",
    inputSchema: guidBodySchema,
    execute: (input, client) => client.groceryListUpdateItem(input.guid as string, input.body as Json),
  },
  {
    name: "grocerylist_add_line",
    description: "Add a single line item to the grocery list.",
    method: "POST",
    path: "/grocerylist/line",
    operationId: "GroceryList_Post",
    inputSchema: bodySchema,
    execute: (input, client) => client.groceryListAddLine(input.body as Json),
  },
  {
    name: "grocerylist_add_recipe",
    description: "Add a Recipe to the grocery list using recipeId, scale and markAsPending.",
    method: "POST",
    path: "/grocerylist/recipe",
    operationId: "GroceryList_AddRecipe",
    inputSchema: bodySchema,
    execute: (input, client) => client.groceryListAddRecipe(input.body as Json),
  },
  {
    name: "grocerylist_sync",
    description: "Synchronize the grocery list via POST to /grocerylist/sync.",
    method: "POST",
    path: "/grocerylist/sync",
    operationId: "GroceryList_PostGroceryListSync",
    inputSchema: bodySchema,
    execute: (input, client) => client.groceryListSync(input.body as Json),
  },
  {
    name: "images_upload_avatar",
    description: "Upload a user avatar image via multipart form-data.",
    method: "POST",
    path: "/image/avatar",
    operationId: "Images_UploadUserAvatar",
    inputSchema: emptySchema,
    execute: (_input, client) => client.imagesUploadAvatar(),
  },
  {
    name: "me_index",
    description: "Returns the current authenticated user.",
    method: "GET",
    path: "/me",
    operationId: "Me_Index",
    inputSchema: emptySchema,
    execute: (_input, client) => client.meIndex(),
  },
  {
    name: "me_put",
    description: "Updates the current authenticated user.",
    method: "PUT",
    path: "/me",
    operationId: "Me_PutMe",
    inputSchema: bodySchema,
    execute: (input, client) => client.mePut(input.body as Json),
  },
  {
    name: "me_put_personal",
    description: "Updates personal information of the current user.",
    method: "PUT",
    path: "/me/personal",
    operationId: "Me_PutMePersonal",
    inputSchema: bodySchema,
    execute: (input, client) => client.mePutPersonal(input.body as Json),
  },
  {
    name: "me_put_preferences",
    description: "Updates preferences of the current user.",
    method: "PUT",
    path: "/me/preferences",
    operationId: "Me_PutMePreferences",
    inputSchema: bodySchema,
    execute: (input, client) => client.mePutPreferences(input.body as Json),
  },
  {
    name: "me_get_options",
    description: "Gets the preference options.",
    method: "GET",
    path: "/me/preferences/options",
    operationId: "Me_GetOptions",
    inputSchema: emptySchema,
    execute: (_input, client) => client.meGetOptions(),
  },
  {
    name: "me_put_profile",
    description: "Updates the profile of the current user.",
    method: "PUT",
    path: "/me/profile",
    operationId: "put_/me/profile",
    inputSchema: bodySchema,
    execute: (input, client) => client.mePutProfile(input.body as Json),
  },
  {
    name: "me_skinny",
    description: "Returns the current user without heavy collections.",
    method: "GET",
    path: "/me/skinny",
    operationId: "Me_Skinny",
    inputSchema: emptySchema,
    execute: (_input, client) => client.meSkinny(),
  },
  {
    name: "recipe_post",
    description: "Add a new recipe.",
    method: "POST",
    path: "/recipe",
    operationId: "Recipe_Post",
    inputSchema: bodySchema,
    execute: (input, client) => client.recipePost(input.body as Json),
  },
  {
    name: "recipe_put",
    description: "Update a recipe.",
    method: "PUT",
    path: "/recipe",
    operationId: "Recipe_Put",
    inputSchema: bodySchema,
    execute: (input, client) => client.recipePut(input.body as Json),
  },
  {
    name: "recipe_autocomplete",
    description: "Given a query, return recipe titles starting with query (min 3 chars).",
    method: "GET",
    path: "/recipe/autocomplete",
    operationId: "Recipe_AutoComplete",
    inputSchema: z.object({ query: z.string().min(3), limit: z.number().int().optional() }).strict(),
    execute: (input, client) =>
      client.recipeAutocomplete({ query: input.query as string, limit: input.limit as number | undefined }),
  },
  {
    name: "recipe_autocomplete_all",
    description: "Autocomplete across all recipes.",
    method: "GET",
    path: "/recipe/autocomplete/all",
    operationId: "Recipe_AutoCompleteAllRecipes",
    inputSchema: z.object({ query: z.string().min(1), limit: z.number().int() }).strict(),
    execute: (input, client) =>
      client.recipeAutocompleteAll({ query: input.query as string, limit: input.limit as number }),
  },
  {
    name: "recipe_autocomplete_mine",
    description: "Autocomplete across my recipes.",
    method: "GET",
    path: "/recipe/autocomplete/mine",
    operationId: "Recipe_AutoCompleteMyRecipes",
    inputSchema: z.object({ query: z.string().min(1), limit: z.number().int() }).strict(),
    execute: (input, client) =>
      client.recipeAutocompleteMine({ query: input.query as string, limit: input.limit as number }),
  },
  {
    name: "recipe_categories",
    description: "Get a list of recipe categories; ID can be used as include_cat in search.",
    method: "GET",
    path: "/recipe/categories",
    operationId: "Recipe_Categories",
    inputSchema: emptySchema,
    execute: (_input, client) => client.recipeCategories(),
  },
  {
    name: "recipe_get_active",
    description: "Returns last active recipe for the user.",
    method: "GET",
    path: "/recipe/get/active/recipe",
    operationId: "Recipe_GetActiveRecipe",
    inputSchema: userNameSchema,
    execute: (input, client) => client.recipeGetActive(input.userName as string),
  },
  {
    name: "recipe_get_saved_step",
    description: "Gets recipe single step as text.",
    method: "POST",
    path: "/recipe/get/saved/step",
    operationId: "Recipe_GetStep",
    inputSchema: stepQuerySchema,
    execute: (input, client) =>
      client.recipeGetStep({
        userName: input.userName as string,
        recipeId: input.recipeId as number,
        stepId: input.stepId as number,
      }),
  },
  {
    name: "recipe_get_step_number",
    description: "Returns stored step number and number of steps in recipe.",
    method: "POST",
    path: "/recipe/get/step/number",
    operationId: "Recipe_GetStepNumber",
    inputSchema: stepNumberQuerySchema,
    execute: (input, client) =>
      client.recipeGetStepNumber({ userName: input.userName as string, recipeId: input.recipeId as number }),
  },
  {
    name: "images_get_pending",
    description: "Gets the pending photos by user.",
    method: "GET",
    path: "/recipe/photos/pending",
    operationId: "Images_GetPendingByUser",
    inputSchema: emptySchema,
    execute: (_input, client) => client.imagesGetPending(),
  },
  {
    name: "recipe_post_step",
    description: "Stores recipe step number and returns saved step data.",
    method: "POST",
    path: "/recipe/post/step",
    operationId: "Recipe_GetSteps",
    inputSchema: stepQuerySchema,
    execute: (input, client) =>
      client.recipePostStep({
        userName: input.userName as string,
        recipeId: input.recipeId as number,
        stepId: input.stepId as number,
      }),
  },
  {
    name: "review_delete_reply",
    description: "Delete a reply to a review that you posted.",
    method: "DELETE",
    path: "/recipe/review/replies/{replyId}",
    operationId: "Review_DeleteReply",
    inputSchema: replyIdSchema,
    execute: (input, client) => client.reviewDeleteReply(input.replyId as string),
  },
  {
    name: "review_put_reply",
    description: "Update a reply to a review that you posted.",
    method: "PUT",
    path: "/recipe/review/replies/{replyId}",
    operationId: "Review_PutReply",
    inputSchema: replySchema,
    execute: (input, client) => client.reviewPutReply(input.replyId as string, input.body as Json),
  },
  {
    name: "review_get_by_string_id",
    description: "Get a given review by string-style ID with FeaturedReply and ReplyCount.",
    method: "GET",
    path: "/recipe/review/{reviewId}",
    operationId: "get_/recipe/review/{reviewId}",
    inputSchema: reviewIdSchema,
    execute: (input, client) => client.reviewGetByStringId(input.reviewId as string),
  },
  {
    name: "review_put",
    description: "Update a given top-level review.",
    method: "PUT",
    path: "/recipe/review/{reviewId}",
    operationId: "Review_Put",
    inputSchema: reviewBodySchema,
    execute: (input, client) => client.reviewPut(input.reviewId as string, input.body as Json),
  },
  {
    name: "review_get_replies",
    description: "Get a paged list of replies for a given review.",
    method: "GET",
    path: "/recipe/review/{reviewId}/replies",
    operationId: "Review_GetReplies",
    inputSchema: reviewRepliesSchema,
    execute: (input, client) =>
      client.reviewGetReplies(input.reviewId as string, {
        pg: input.pg as number | undefined,
        rpp: input.rpp as number | undefined,
      }),
  },
  {
    name: "review_post_reply",
    description: "Post a reply to a given review.",
    method: "POST",
    path: "/recipe/review/{reviewId}/replies",
    operationId: "Review_PostReply",
    inputSchema: reviewReplyBodySchema,
    execute: (input, client) => client.reviewPostReply(input.reviewId as string, input.body as Json),
  },
  {
    name: "recipe_scan",
    description: "POST an image as a new RecipeScan request.",
    method: "POST",
    path: "/recipe/scan",
    operationId: "Recipe_Scan",
    inputSchema: scanSchema,
    execute: (input, client) => client.recipeScan(splitQuery(input)),
  },
  {
    name: "recipe_get_with_steps",
    description: "Return full recipe detail with steps.",
    method: "GET",
    path: "/recipe/steps/{id}",
    operationId: "Recipe_GetRecipeWithSteps",
    inputSchema: idPrefetchSchema,
    execute: (input, client) =>
      client.recipeGetWithSteps(input.id as number, { prefetch: input.prefetch as boolean | undefined }),
  },
  {
    name: "recipe_delete",
    description: "Delete a recipe you own.",
    method: "DELETE",
    path: "/recipe/{id}",
    operationId: "Recipe_Delete",
    inputSchema: idSchema,
    execute: (input, client) => client.recipeDelete(input.id as number),
  },
  {
    name: "recipe_get",
    description: "Return full recipe detail.",
    method: "GET",
    path: "/recipe/{id}",
    operationId: "Recipe_Get",
    inputSchema: idPrefetchSchema,
    execute: (input, client) => client.recipeGet(input.id as number, { prefetch: input.prefetch as boolean | undefined }),
  },
  {
    name: "recipe_zap",
    description: "Zaps the recipe.",
    method: "GET",
    path: "/recipe/{id}/zap",
    operationId: "Recipe_ZapRecipe",
    inputSchema: idSchema,
    execute: (input, client) => client.recipeZap(input.id as number),
  },
  {
    name: "recipe_feedback",
    description: "Feedback on a recipe for internal BigOven editors.",
    method: "POST",
    path: "/recipe/{recipeId}/feedback",
    operationId: "Recipe_Feedback",
    inputSchema: feedbackSchema,
    execute: (input, client) => client.recipeFeedback(input.recipeId as number, input.body as Json),
  },
  {
    name: "images_upload_recipe_image",
    description: "Upload a recipe image with optional caption, lat and lng.",
    method: "POST",
    path: "/recipe/{recipeId}/image",
    operationId: "Images_UploadRecipeImage",
    inputSchema: recipeImageSchema,
    execute: (input, client) =>
      client.imagesUploadRecipeImage(input.recipeId as string, {
        caption: input.caption as string | undefined,
        lat: input.lat as number | undefined,
        lng: input.lng as number | undefined,
      }),
  },
  {
    name: "images_get",
    description: "Get all the images for a recipe.",
    method: "GET",
    path: "/recipe/{recipeId}/images",
    operationId: "Images_Get",
    inputSchema: recipeIdSchema,
    execute: (input, client) => client.imagesGet(input.recipeId as number),
  },
  {
    name: "note_post",
    description: "Post a new note into the system.",
    method: "POST",
    path: "/recipe/{recipeId}/note",
    operationId: "Note_Post",
    inputSchema: recipeIdBodySchema,
    execute: (input, client) => client.notePost(input.recipeId as number, input.body as Json),
  },
  {
    name: "note_delete",
    description: "Delete a note.",
    method: "DELETE",
    path: "/recipe/{recipeId}/note/{noteId}",
    operationId: "Note_Delete",
    inputSchema: noteSchema,
    execute: (input, client) => client.noteDelete(input.recipeId as number, input.noteId as number),
  },
  {
    name: "note_get",
    description: "Get a given note for the authenticated owner.",
    method: "GET",
    path: "/recipe/{recipeId}/note/{noteId}",
    operationId: "Note_Get",
    inputSchema: noteSchema,
    execute: (input, client) => client.noteGet(input.recipeId as number, input.noteId as number),
  },
  {
    name: "note_put",
    description: "Update a recipe note.",
    method: "PUT",
    path: "/recipe/{recipeId}/note/{noteId}",
    operationId: "Note_Put",
    inputSchema: noteSchema.required({ body: true }),
    execute: (input, client) => client.notePut(input.recipeId as number, input.noteId as number, input.body as Json),
  },
  {
    name: "note_get_notes",
    description: "Paged notes of a recipe.",
    method: "GET",
    path: "/recipe/{recipeId}/notes",
    operationId: "Note_GetNotes",
    inputSchema: recipeNotesSchema,
    execute: (input, client) =>
      client.noteGetNotes(input.recipeId as number, { pg: input.pg as number | undefined, rpp: input.rpp as number | undefined }),
  },
  {
    name: "images_get_recipe_photos",
    description: "Get all the photos for a recipe.",
    method: "GET",
    path: "/recipe/{recipeId}/photos",
    operationId: "Images_GetRecipePhotos",
    inputSchema: recipeNotesSchema,
    execute: (input, client) =>
      client.imagesGetRecipePhotos(input.recipeId as number, {
        pg: input.pg as number | undefined,
        rpp: input.rpp as number | undefined,
      }),
  },
  {
    name: "recipe_related",
    description: "Get recipes related to the given recipeId.",
    method: "GET",
    path: "/recipe/{recipeId}/related",
    operationId: "Recipe_Related",
    inputSchema: recipeNotesSchema,
    execute: (input, client) =>
      client.recipeRelated(input.recipeId as number, {
        pg: input.pg as number | undefined,
        rpp: input.rpp as number | undefined,
      }),
  },
  {
    name: "review_get_mine",
    description: "Get my review for the recipe, where me is determined by auth headers.",
    method: "GET",
    path: "/recipe/{recipeId}/review",
    operationId: "get_/recipe/{recipeId}/review",
    inputSchema: recipeReviewSchema,
    execute: (input, client) => client.reviewGetMine(input.recipeId as number),
  },
  {
    name: "review_post",
    description: "Add a new review for a recipe; only one review per user/recipe pair.",
    method: "POST",
    path: "/recipe/{recipeId}/review",
    operationId: "Review_Post",
    inputSchema: recipeReviewBodySchema,
    execute: (input, client) => client.reviewPost(input.recipeId as number, input.body as Json),
  },
  {
    name: "review_delete",
    description: "Deletes a review by recipeId and reviewId.",
    method: "DELETE",
    path: "/recipe/{recipeId}/review/{reviewId}",
    operationId: "Review_Delete",
    inputSchema: legacyReviewSchema,
    execute: (input, client) => client.reviewDelete(input.recipeId as number, input.reviewId as number),
  },
  {
    name: "review_get",
    description: "Get a given review by recipeId and reviewId (legacy integer IDs).",
    method: "GET",
    path: "/recipe/{recipeId}/review/{reviewId}",
    operationId: "Review_Get",
    inputSchema: legacyReviewSchema,
    execute: (input, client) => client.reviewGet(input.recipeId as number, input.reviewId as number),
  },
  {
    name: "review_put_legacy",
    description: "Update a recipe review using the legacy integer ID endpoints.",
    method: "PUT",
    path: "/recipe/{recipeId}/review/{reviewId}",
    operationId: "Review_PutLegacy",
    inputSchema: legacyReviewBodySchema,
    execute: (input, client) =>
      client.reviewPutLegacy(input.recipeId as number, input.reviewId as number, input.body as Json),
  },
  {
    name: "review_get_reviews",
    description: "Get paged list of reviews for a recipe with FeaturedReply and ReplyCount.",
    method: "GET",
    path: "/recipe/{recipeId}/reviews",
    operationId: "Review_GetReviews",
    inputSchema: recipeNotesSchema,
    execute: (input, client) =>
      client.reviewGetReviews(input.recipeId as number, {
        pg: input.pg as number | undefined,
        rpp: input.rpp as number | undefined,
      }),
  },
  {
    name: "images_get_scans",
    description: "Gets a list of RecipeScan images for the recipe.",
    method: "GET",
    path: "/recipe/{recipeId}/scans",
    operationId: "Images_GetScanImages",
    inputSchema: recipeIdSchema,
    execute: (input, client) => client.imagesGetScans(input.recipeId as number),
  },
  {
    name: "recipe_search",
    description: "Search for recipes with keyword, category, ingredient, cuisine and paging filters.",
    method: "GET",
    path: "/recipes",
    operationId: "Recipe_RecipeSearch",
    inputSchema: searchSchema,
    execute: (input, client) => client.recipeSearch(splitQuery(input)),
  },
  {
    name: "recipe_get_random",
    description: "Get a random, home-page-quality recipe.",
    method: "GET",
    path: "/recipes/random",
    operationId: "Recipe_GetRandomRecipe",
    inputSchema: emptySchema,
    execute: (_input, client) => client.recipeGetRandom(),
  },
  {
    name: "recipe_raves",
    description: "Get recipe/comment tuples for recipes with 4 or 5 star ratings.",
    method: "GET",
    path: "/recipes/raves",
    operationId: "Recipe_Raves",
    inputSchema: pagingSchema,
    execute: (input, client) => client.recipeRaves(splitQuery(input)),
  },
  {
    name: "recipe_recent_views",
    description: "Get a list of recipes the authenticated user has most recently viewed.",
    method: "GET",
    path: "/recipes/recentviews",
    operationId: "Recipe_RecentViews",
    inputSchema: pagingSchema,
    execute: (input, client) => client.recipeRecentViews(splitQuery(input)),
  },
  {
    name: "recipe_search_random",
    description: "Randomized recipe search across the top 25 results.",
    method: "GET",
    path: "/recipes/top25random",
    operationId: "Recipe_RecipeSearchRandom",
    inputSchema: searchSchema,
    execute: (input, client) => client.recipeSearchRandom(splitQuery(input)),
  },
  {
    name: "recipe_get_v2",
    description: "Same as GET recipe but also includes the recipe videos.",
    method: "GET",
    path: "/recipes/{id}",
    operationId: "Recipe_GetV2",
    inputSchema: idPrefetchSchema,
    execute: (input, client) => client.recipeGetV2(input.id as number, { prefetch: input.prefetch as boolean | undefined }),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SEEDS.map((seed) => ({
    name: seed.name,
    description: seed.description,
    method: seed.method,
    path: seed.path,
    operationId: seed.operationId,
    inputSchema: seed.inputSchema,
    handler: (input: unknown) =>
      run(seed.inputSchema, input, async (parsed) => seed.execute(parsed as Record<string, unknown>, client)),
  }));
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

export type { ClientOptions, Json, PathParams, QueryParams };
