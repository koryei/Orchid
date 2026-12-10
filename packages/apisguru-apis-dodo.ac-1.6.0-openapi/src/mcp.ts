/**
 * Semantic MCP server for the Nookipedia API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { NookipediaClient, type ClientOptions, type Json } from "./client.js";

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

const COLORS = [
  "Aqua",
  "Beige",
  "Black",
  "Blue",
  "Brown",
  "Colorful",
  "Gray",
  "Green",
  "Orange",
  "Pink",
  "Purple",
  "Red",
  "White",
  "Yellow",
] as const;

const apiKeySchema = z
  .string()
  .min(1)
  .describe("Your UUID secret key, granted by the Nookipedia team. Defaults to the client's configured key.");
const acceptVersionSchema = z
  .string()
  .min(1)
  .describe("The version of the API you are calling, written as `1.0.0`. Defaults to the client's configured version.");
const thumbsizeSchema = z
  .number()
  .int()
  .positive()
  .describe("Desired width of returned image URLs; images can only be reduced in size.");
const excludedetailsSchema = z
  .string()
  .describe("When set to `true`, only names are returned instead of full objects.");
const colorSchema = z.enum(COLORS).describe("Item color used for filtering and villager gifting.");
const monthSchema = z
  .string()
  .min(1)
  .describe("Month name (`jan`, `january`), month number (`01`, `1`), or `current` for the current month.");
const materialSchema = z
  .array(z.string().min(1))
  .max(6)
  .describe("Only return recipes using these materials; may be repeated up to six times.");
const gameSchema = z
  .enum(["DNM", "AC", "E_PLUS", "WW", "CF", "NL", "WA", "NH", "FILM", "HHD", "PC"])
  .describe("Game the villager appears in.");

const requestFields = { apiKey: apiKeySchema.optional(), acceptVersion: acceptVersionSchema.optional() };
const thumbFields = { ...requestFields, thumbsize: thumbsizeSchema.optional() };
const detailFields = { ...requestFields, excludedetails: excludedetailsSchema.optional() };
const thumbDetailFields = { ...thumbFields, excludedetails: excludedetailsSchema.optional() };

const artworkPath = z.string().min(1).describe("The name of the artwork to retrieve.");
const bugPath = z.string().min(1).describe("The name of the bug to retrieve.");
const clothingPath = z.string().min(1).describe("The name of the clothing to retrieve.");
const fishPath = z.string().min(1).describe("The name of the fish to retrieve.");
const fossilPath = z.string().min(1).describe("The name of the fossil or fossil group to retrieve.");
const fossilGroupPath = z.string().min(1).describe("The name of the fossil group to retrieve.");
const furniturePath = z.string().min(1).describe("The name of the furniture to retrieve.");
const interiorPath = z.string().min(1).describe("The name of the interior item to retrieve.");
const itemPath = z.string().min(1).describe("The name of the item to retrieve.");
const photoPath = z.string().min(1).describe("The name of the photo or poster to retrieve.");
const recipePath = z.string().min(1).describe("The name of the item to retrieve the recipe for.");
const seaPath = z.string().min(1).describe("The name of the sea creature to retrieve.");
const toolPath = z.string().min(1).describe("The name of the tool to retrieve.");

/** Strict Zod input schema for `GET /nh/art`. */
export const artListInput = z
  .object({
    ...thumbDetailFields,
    hasfake: z
      .string()
      .describe("When `true`, only artwork with a fake is returned; `false` returns artwork without fakes.")
      .optional(),
  })
  .strict();

/** Strict Zod input schema for `GET /nh/art/{artwork}`. */
export const artworkInput = z.object({ artwork: artworkPath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/bugs`. */
export const bugListInput = z.object({ ...thumbDetailFields, month: monthSchema.optional() }).strict();

/** Strict Zod input schema for `GET /nh/bugs/{bug}`. */
export const bugInput = z.object({ bug: bugPath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/clothing`. */
export const clothingListInput = z
  .object({
    ...detailFields,
    category: z
      .enum(["Tops", "Bottoms", "Dress-up", "Headwear", "Accessories", "Socks", "Shoes", "Bags", "Umbrellas"])
      .describe("Category of clothing to return.")
      .optional(),
    color: z.array(colorSchema).describe("Return clothing matching these colors.").optional(),
    style: z
      .array(z.enum(["Active", "Cool", "Cute", "Elegant", "Gorgeous", "Simple"]))
      .describe("Return clothing matching these styles.")
      .optional(),
    labeltheme: z
      .enum([
        "Comfy",
        "Everyday",
        "Fairy tale",
        "Formal",
        "Goth",
        "Outdoorsy",
        "Party",
        "Sporty",
        "Theatrical",
        "Vacation",
        "Work",
      ])
      .describe("Return clothing with the specified Label theme.")
      .optional(),
  })
  .strict();

/** Strict Zod input schema for `GET /nh/clothing/{clothing}`. */
export const clothingInput = z.object({ clothing: clothingPath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/events`. */
export const eventListInput = z
  .object({
    ...requestFields,
    date: z
      .string()
      .describe("Date to retrieve events for, e.g. `YYYY-MM-DD`, `Month Day, Year` or `today`.")
      .optional(),
    year: z.string().describe("Year to retrieve events for (current or next year).").optional(),
    month: z.string().describe("Month to retrieve events for (`Oct`, `October` or `10`).").optional(),
    day: z.number().int().min(1).max(31).describe("Day of the month to retrieve events for.").optional(),
  })
  .strict();

/** Strict Zod input schema for `GET /nh/fish`. */
export const fishListInput = z.object({ ...thumbDetailFields, month: monthSchema.optional() }).strict();

/** Strict Zod input schema for `GET /nh/fish/{fish}`. */
export const fishInput = z.object({ fish: fishPath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/fossils/all` and `GET /nh/fossils/individuals`. */
export const fossilListInput = z.object({ ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/fossils/all/{fossil}` and `GET /nh/fossils/individuals/{fossil}`. */
export const fossilInput = z.object({ fossil: fossilPath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/fossils/groups`. */
export const fossilGroupListInput = z.object({ ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/fossils/groups/{fossil_group}`. */
export const fossilGroupInput = z.object({ fossil_group: fossilGroupPath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/furniture`. */
export const furnitureListInput = z
  .object({
    ...detailFields,
    category: z
      .enum(["Housewares", "Miscellaneous", "Wall-mounted"])
      .describe("Category of furniture to return.")
      .optional(),
    color: z.array(colorSchema).describe("Return furniture matching these colors.").optional(),
  })
  .strict();

/** Strict Zod input schema for `GET /nh/furniture/{furniture}`. */
export const furnitureInput = z.object({ furniture: furniturePath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/interior`. */
export const interiorListInput = z
  .object({
    ...detailFields,
    color: z.array(colorSchema).describe("Return interior items matching these colors.").optional(),
  })
  .strict();

/** Strict Zod input schema for `GET /nh/interior/{item}`. */
export const interiorInput = z
  .object({
    item: interiorPath,
    ...thumbFields,
    color: z.array(colorSchema).describe("Return matching colors.").optional(),
  })
  .strict();

/** Strict Zod input schema for `GET /nh/items`. */
export const itemListInput = z.object({ ...detailFields }).strict();

/** Strict Zod input schema for `GET /nh/items/{item}`. */
export const itemInput = z.object({ item: itemPath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/photos`. */
export const photoListInput = z.object({ ...detailFields }).strict();

/** Strict Zod input schema for `GET /nh/photos/{item}`. */
export const photoInput = z.object({ item: photoPath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/recipes`. */
export const recipeListInput = z.object({ ...thumbDetailFields, material: materialSchema.optional() }).strict();

/** Strict Zod input schema for `GET /nh/recipes/{item}`. */
export const recipeInput = z.object({ item: recipePath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/sea`. */
export const seaListInput = z.object({ ...thumbDetailFields, month: monthSchema.optional() }).strict();

/** Strict Zod input schema for `GET /nh/sea/{sea_creature}`. */
export const seaCreatureInput = z.object({ sea_creature: seaPath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /nh/tools`. */
export const toolListInput = z.object({ ...detailFields }).strict();

/** Strict Zod input schema for `GET /nh/tools/{tool}`. */
export const toolInput = z.object({ tool: toolPath, ...thumbFields }).strict();

/** Strict Zod input schema for `GET /villagers`. */
export const villagerListInput = z
  .object({
    ...thumbDetailFields,
    name: z.string().describe("Villager name; names are not unique across the series.").optional(),
    species: z
      .enum([
        "alligator",
        "anteater",
        "bear",
        "bear cub",
        "bird",
        "bull",
        "cat",
        "cub",
        "chicken",
        "cow",
        "deer",
        "dog",
        "duck",
        "eagle",
        "elephant",
        "frog",
        "goat",
        "gorilla",
        "hamster",
        "hippo",
        "horse",
        "koala",
        "kangaroo",
        "lion",
        "monkey",
        "mouse",
        "octopus",
        "ostrich",
        "penguin",
        "pig",
        "rabbit",
        "rhino",
        "rhinoceros",
        "sheep",
        "squirrel",
        "tiger",
        "wolf",
      ])
      .describe("Retrieve villagers of a certain species.")
      .optional(),
    personality: z
      .enum(["big sister", "cranky", "jock", "lazy", "normal", "peppy", "sisterly", "smug", "snooty"])
      .describe("Retrieve villagers with a certain personality.")
      .optional(),
    game: z.array(gameSchema).describe("Retrieve villagers that appear in all listed games.").optional(),
    birthmonth: z.string().describe("Retrieve villagers born in a specific month.").optional(),
    birthday: z.string().describe("Use with `birthmonth` to get villagers born on a specific day (1-31).").optional(),
    nhdetails: z.string().describe("When `true`, include New Horizons details as `nh_details`.").optional(),
  })
  .strict();

export type ArtListInput = z.infer<typeof artListInput>;
export type ArtworkInput = z.infer<typeof artworkInput>;
export type BugListInput = z.infer<typeof bugListInput>;
export type BugInput = z.infer<typeof bugInput>;
export type ClothingListInput = z.infer<typeof clothingListInput>;
export type ClothingInput = z.infer<typeof clothingInput>;
export type EventListInput = z.infer<typeof eventListInput>;
export type FishListInput = z.infer<typeof fishListInput>;
export type FishInput = z.infer<typeof fishInput>;
export type FossilListInput = z.infer<typeof fossilListInput>;
export type FossilInput = z.infer<typeof fossilInput>;
export type FossilGroupListInput = z.infer<typeof fossilGroupListInput>;
export type FossilGroupInput = z.infer<typeof fossilGroupInput>;
export type FurnitureListInput = z.infer<typeof furnitureListInput>;
export type FurnitureInput = z.infer<typeof furnitureInput>;
export type InteriorListInput = z.infer<typeof interiorListInput>;
export type InteriorInput = z.infer<typeof interiorInput>;
export type ItemListInput = z.infer<typeof itemListInput>;
export type ItemInput = z.infer<typeof itemInput>;
export type PhotoListInput = z.infer<typeof photoListInput>;
export type PhotoInput = z.infer<typeof photoInput>;
export type RecipeListInput = z.infer<typeof recipeListInput>;
export type RecipeInput = z.infer<typeof recipeInput>;
export type SeaListInput = z.infer<typeof seaListInput>;
export type SeaCreatureInput = z.infer<typeof seaCreatureInput>;
export type ToolListInput = z.infer<typeof toolListInput>;
export type ToolInput = z.infer<typeof toolInput>;
export type VillagerListInput = z.infer<typeof villagerListInput>;

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: NookipediaClient): readonly McpTool[] {
  const tool = <TInput>(
    name: string,
    description: string,
    path: string,
    operationId: string,
    inputSchema: z.ZodType<TInput>,
    run: (input: TInput) => Promise<Json | undefined>
  ): McpTool => ({
    name,
    description,
    method: "GET",
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<Json | undefined> => run(inputSchema.parse(input)),
  });

  return [
    tool(
      "nh_art_list",
      "List all New Horizons artwork with details, optionally filtered to pieces that have (or lack) a forgery.",
      "/nh/art",
      "getNhArt",
      artListInput,
      (input: ArtListInput) => client.getArt(input)
    ),
    tool(
      "nh_art_get",
      "Retrieve details for a single New Horizons artwork by name.",
      "/nh/art/{artwork}",
      "getNhArtArtwork",
      artworkInput,
      (input: ArtworkInput) => client.getArtwork(input.artwork, input)
    ),
    tool(
      "nh_bug_list",
      "List all New Horizons bugs, optionally filtered by month, with name-only output support.",
      "/nh/bugs",
      "getNhBugs",
      bugListInput,
      (input: BugListInput) => client.getBugs(input)
    ),
    tool(
      "nh_bug_get",
      "Retrieve details for a single New Horizons bug by name.",
      "/nh/bugs/{bug}",
      "getNhBugsBug",
      bugInput,
      (input: BugInput) => client.getBug(input.bug, input)
    ),
    tool(
      "nh_clothing_list",
      "List New Horizons clothing filtered by category, color, style or Label theme.",
      "/nh/clothing",
      "getNhClothing",
      clothingListInput,
      (input: ClothingListInput) => client.getClothing(input)
    ),
    tool(
      "nh_clothing_get",
      "Retrieve details for a single New Horizons clothing item by name.",
      "/nh/clothing/{clothing}",
      "getNhClothingClothing",
      clothingInput,
      (input: ClothingInput) => client.getClothingItem(input.clothing, input)
    ),
    tool(
      "nh_event_list",
      "List New Horizons events and dates, filterable by date, year, month or day.",
      "/nh/events",
      "getNhEvents",
      eventListInput,
      (input: EventListInput) => client.getEvents(input)
    ),
    tool(
      "nh_fish_list",
      "List all New Horizons fish, optionally filtered by month, with name-only output support.",
      "/nh/fish",
      "getNhFish",
      fishListInput,
      (input: FishListInput) => client.getFish(input)
    ),
    tool(
      "nh_fish_get",
      "Retrieve details for a single New Horizons fish by name.",
      "/nh/fish/{fish}",
      "getNhFishFish",
      fishInput,
      (input: FishInput) => client.getFishItem(input.fish, input)
    ),
    tool(
      "nh_fossils_all_list",
      "List every fossil group together with its individual fossils.",
      "/nh/fossils/all",
      "getNhFossilsAll",
      fossilListInput,
      (input: FossilListInput) => client.getFossilsAll(input)
    ),
    tool(
      "nh_fossils_all_get",
      "Retrieve one fossil group with its individual fossils, matching a fossil or group name.",
      "/nh/fossils/all/{fossil}",
      "getNhFossilsAllFossil",
      fossilInput,
      (input: FossilInput) => client.getFossilsAllItem(input.fossil, input)
    ),
    tool(
      "nh_fossil_group_list",
      "List all New Horizons fossil groups.",
      "/nh/fossils/groups",
      "getNhFossilsGroups",
      fossilGroupListInput,
      (input: FossilGroupListInput) => client.getFossilGroups(input)
    ),
    tool(
      "nh_fossil_group_get",
      "Retrieve a single New Horizons fossil group by name.",
      "/nh/fossils/groups/{fossil_group}",
      "getNhFossilsGroupsFossilGroup",
      fossilGroupInput,
      (input: FossilGroupInput) => client.getFossilGroup(input.fossil_group, input)
    ),
    tool(
      "nh_individual_fossil_list",
      "List all individual New Horizons fossils.",
      "/nh/fossils/individuals",
      "getNhFossilsIndividuals",
      fossilListInput,
      (input: FossilListInput) => client.getIndividualFossils(input)
    ),
    tool(
      "nh_individual_fossil_get",
      "Retrieve a single individual New Horizons fossil by name.",
      "/nh/fossils/individuals/{fossil}",
      "getNhFossilsIndividualsFossil",
      fossilInput,
      (input: FossilInput) => client.getIndividualFossil(input.fossil, input)
    ),
    tool(
      "nh_furniture_list",
      "List New Horizons furniture filtered by category or color.",
      "/nh/furniture",
      "getNhFurniture",
      furnitureListInput,
      (input: FurnitureListInput) => client.getFurniture(input)
    ),
    tool(
      "nh_furniture_get",
      "Retrieve details for a single New Horizons furniture item by name.",
      "/nh/furniture/{furniture}",
      "getNhFurnitureFurniture",
      furnitureInput,
      (input: FurnitureInput) => client.getFurnitureItem(input.furniture, input)
    ),
    tool(
      "nh_interior_list",
      "List New Horizons interior items (flooring, wallpaper, rugs) filtered by color.",
      "/nh/interior",
      "getNhInterior",
      interiorListInput,
      (input: InteriorListInput) => client.getInterior(input)
    ),
    tool(
      "nh_interior_get",
      "Retrieve details for a single New Horizons interior item by name.",
      "/nh/interior/{item}",
      "getNhInteriorItem",
      interiorInput,
      (input: InteriorInput) => client.getInteriorItem(input.item, input)
    ),
    tool(
      "nh_item_list",
      "List miscellaneous New Horizons items such as materials, fruit and fences.",
      "/nh/items",
      "getNhItems",
      itemListInput,
      (input: ItemListInput) => client.getItems(input)
    ),
    tool(
      "nh_item_get",
      "Retrieve details for a single miscellaneous New Horizons item by name.",
      "/nh/items/{item}",
      "getNhItemsItem",
      itemInput,
      (input: ItemInput) => client.getItem(input.item, input)
    ),
    tool(
      "nh_photo_list",
      "List all New Horizons character photos and posters.",
      "/nh/photos",
      "getNhPhotos",
      photoListInput,
      (input: PhotoListInput) => client.getPhotos(input)
    ),
    tool(
      "nh_photo_get",
      "Retrieve a single New Horizons photo or poster by name.",
      "/nh/photos/{item}",
      "getNhPhotosItem",
      photoInput,
      (input: PhotoInput) => client.getPhoto(input.item, input)
    ),
    tool(
      "nh_recipe_list",
      "List New Horizons recipes, optionally filtered by the materials they use.",
      "/nh/recipes",
      "getNhRecipes",
      recipeListInput,
      (input: RecipeListInput) => client.getRecipes(input)
    ),
    tool(
      "nh_recipe_get",
      "Retrieve the New Horizons recipe for a single item by name.",
      "/nh/recipes/{item}",
      "getNhRecipesItem",
      recipeInput,
      (input: RecipeInput) => client.getRecipe(input.item, input)
    ),
    tool(
      "nh_sea_creature_list",
      "List all New Horizons sea creatures, optionally filtered by month.",
      "/nh/sea",
      "getNhSea",
      seaListInput,
      (input: SeaListInput) => client.getSeaCreatures(input)
    ),
    tool(
      "nh_sea_creature_get",
      "Retrieve details for a single New Horizons sea creature by name.",
      "/nh/sea/{sea_creature}",
      "getNhSeaSeaCreature",
      seaCreatureInput,
      (input: SeaCreatureInput) => client.getSeaCreature(input.sea_creature, input)
    ),
    tool(
      "nh_tool_list",
      "List all New Horizons tools and their durability details.",
      "/nh/tools",
      "getNhTools",
      toolListInput,
      (input: ToolListInput) => client.getTools(input)
    ),
    tool(
      "nh_tool_get",
      "Retrieve details for a single New Horizons tool by name.",
      "/nh/tools/{tool}",
      "getNhToolsTool",
      toolInput,
      (input: ToolInput) => client.getTool(input.tool, input)
    ),
    tool(
      "villager_list",
      "Search villagers across the Animal Crossing series by name, species, personality, game or birthday.",
      "/villagers",
      "getVillagers",
      villagerListInput,
      (input: VillagerListInput) => client.getVillagers(input)
    ),
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new NookipediaClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new NookipediaClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) throw new Error(`Unknown MCP tool: ${name}`);
      return entry.handler(args);
    },
  };
}
