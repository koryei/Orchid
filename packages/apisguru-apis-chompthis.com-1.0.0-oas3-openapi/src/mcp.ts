import { z } from "zod";
import {
  ChompClient,
  type BrandedFoodObject,
  type ClientOptions,
  type IngredientObject,
} from "./client.js";

export const BrandedFoodByBarcodeInput = z
  .object({
    apiKey: z.string().min(1).describe("Chomp Food Database API key."),
    code: z.string().min(1).describe("UPC/EAN barcode of the branded food item."),
  })
  .strict();

export const BrandedFoodByNameInput = z
  .object({
    apiKey: z.string().min(1).describe("Chomp Food Database API key."),
    name: z.string().min(1).describe("General food name keyword; need not match the official name."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .describe("Maximum number of records to return. The API default is 10."),
    page: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Page number used to paginate the search result. The API default is 1."),
  })
  .strict();

export const BrandedFoodSearchInput = z
  .object({
    apiKey: z.string().min(1).describe("Chomp Food Database API key."),
    allergen: z.string().min(1).optional().describe("Only include branded foods containing this allergen."),
    brand: z.string().min(1).optional().describe("Only include branded foods owned by this brand."),
    category: z.string().min(1).optional().describe("Only include branded foods from this category."),
    country: z.string().min(1).optional().describe("Only include branded foods sold in this country."),
    diet: z
      .enum(["Vegan", "Vegetarian", "Gluten Free"])
      .optional()
      .describe("Only include branded foods compatible with this diet."),
    ingredient: z.string().min(1).optional().describe("Only include branded foods containing this ingredient."),
    keyword: z.string().min(1).optional().describe("Only include branded foods associated with this keyword."),
    mineral: z.string().min(1).optional().describe("Only include branded foods containing this mineral."),
    nutrient: z.string().min(1).optional().describe("Only include branded foods containing this nutrient."),
    palmOil: z.string().min(1).optional().describe("Only include branded foods with this palm oil ingredient."),
    trace: z.string().min(1).optional().describe("Only include branded foods containing this trace ingredient."),
    vitamin: z.string().min(1).optional().describe("Only include branded foods containing this vitamin."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .describe("Maximum number of records to return. The API default is 10."),
    page: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Page number used to paginate the search result. The API default is 1."),
  })
  .strict();

export const IngredientSearchInput = z
  .object({
    apiKey: z.string().min(1).describe("Chomp Food Database API key."),
    find: z
      .string()
      .min(1)
      .describe("One ingredient or up to 10 comma-separated ingredients, for example raw broccoli,mashed potatoes."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(3)
      .optional()
      .describe("Maximum number of records to return per search term. The API default is 1."),
  })
  .strict();

export type BrandedFoodByBarcodeInput = z.infer<typeof BrandedFoodByBarcodeInput>;
export type BrandedFoodByNameInput = z.infer<typeof BrandedFoodByNameInput>;
export type BrandedFoodSearchInput = z.infer<typeof BrandedFoodSearchInput>;
export type IngredientSearchInput = z.infer<typeof IngredientSearchInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type BarcodeTool = McpTool<BrandedFoodByBarcodeInput, BrandedFoodObject>;
export type NameTool = McpTool<BrandedFoodByNameInput, BrandedFoodObject>;
export type SearchTool = McpTool<BrandedFoodSearchInput, BrandedFoodObject>;
export type IngredientTool = McpTool<IngredientSearchInput, IngredientObject>;
export type AnyMcpTool = BarcodeTool | NameTool | SearchTool | IngredientTool;

export function createBrandedFoodByBarcodeTool(options: ClientOptions = {}): BarcodeTool {
  return {
    name: "get_branded_food_by_barcode",
    description:
      "Look up a branded food item in the Chomp Food Database using its UPC/EAN barcode and return the full branded food object.",
    method: "GET",
    path: "/food/branded/barcode.php",
    operationId: "brandedFoodByBarcode",
    inputSchema: BrandedFoodByBarcodeInput,
    handler: async (input: BrandedFoodByBarcodeInput): Promise<BrandedFoodObject> => {
      const parsed = BrandedFoodByBarcodeInput.parse(input);
      return new ChompClient(options).brandedFoodByBarcode(parsed);
    },
  };
}

export function createBrandedFoodByNameTool(options: ClientOptions = {}): NameTool {
  return {
    name: "get_branded_food_by_name",
    description:
      "Search the Chomp Food Database for branded food items matching a general food name keyword, with optional limit and pagination.",
    method: "GET",
    path: "/food/branded/name.php",
    operationId: "brandedFoodByName",
    inputSchema: BrandedFoodByNameInput,
    handler: async (input: BrandedFoodByNameInput): Promise<BrandedFoodObject> => {
      const parsed = BrandedFoodByNameInput.parse(input);
      return new ChompClient(options).brandedFoodByName(parsed);
    },
  };
}

export function createBrandedFoodSearchTool(options: ClientOptions = {}): SearchTool {
  return {
    name: "search_branded_food",
    description:
      "Search branded food items in the Chomp Food Database by allergen, brand, category, country, diet, ingredient, keyword, mineral, nutrient, palm oil, trace ingredient or vitamin.",
    method: "GET",
    path: "/food/branded/search.php",
    operationId: "searchBrandedFood",
    inputSchema: BrandedFoodSearchInput,
    handler: async (input: BrandedFoodSearchInput): Promise<BrandedFoodObject> => {
      const parsed = BrandedFoodSearchInput.parse(input);
      return new ChompClient(options).searchBrandedFood(parsed);
    },
  };
}

export function createIngredientSearchTool(options: ClientOptions = {}): IngredientTool {
  return {
    name: "search_ingredients",
    description:
      "Fetch raw/generic ingredient data for a single ingredient or a comma-separated set of up to 10 ingredients from the Chomp Food Database.",
    method: "GET",
    path: "/food/ingredient/search.php",
    operationId: "searchIngredients",
    inputSchema: IngredientSearchInput,
    handler: async (input: IngredientSearchInput): Promise<IngredientObject> => {
      const parsed = IngredientSearchInput.parse(input);
      return new ChompClient(options).searchIngredients(parsed);
    },
  };
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createBrandedFoodByBarcodeTool(),
  createBrandedFoodByNameTool(),
  createBrandedFoodSearchTool(),
  createIngredientSearchTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
