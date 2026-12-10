import { describe, expect, test } from "bun:test";
import { ApiError, ChompClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  BrandedFoodByBarcodeInput,
  BrandedFoodSearchInput,
  IngredientSearchInput,
  MCP_TOOLS,
  createBrandedFoodByBarcodeTool,
  createIngredientSearchTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const BRANDED_SAMPLE = {
  items: [
    {
      barcode: "0842234000988",
      brand: "Starburst",
      brand_list: ["Starburst"],
      categories: ["Candy"],
      countries: ["United States"],
      country_details: { english_speaking: 1, non_english_speaking: 0 },
      description: "Chewy fruit candy",
      allergen_list: [],
      allergens: ["Gelatin"],
      diet_labels: {
        gluten_free: { name: "Gluten Free", is_compatible: true, compatibility_level: 3, confidence: 2 },
        vegan: { name: "Vegan", is_compatible: false, compatibility_level: 1, confidence: 2 },
        vegetarian: { name: "Vegetarian", is_compatible: false, compatibility_level: 1, confidence: 2 },
      },
      ingredients: "Sugar, corn syrup, gelatin",
      keywords: ["candy", "fruit"],
      name: "Starburst Original",
      nutrients: [{ name: "Calories", per_100g: 400, measurement_unit: "kcal", rank: 1, data_points: 5 }],
      package: { quantity: 1, size: "2.07 oz" },
      serving: { measurement_unit: "g", size: "40", size_fulltext: "40 g" },
      vitamins: ["Vitamin C"],
      minerals: ["Sodium"],
      palm_oil_ingredients: [],
      traces: ["Milk"],
    },
  ],
};

const INGREDIENT_SAMPLE = {
  items: [
    {
      common_name: "Broccoli",
      name: "Broccoli, raw",
      search_term: "raw broccoli",
      score: "0.5",
      footnote: "None",
      categories: ["Vegetables"],
      protein_conversion_factor: 6.25,
      calorie_conversion_factor: { carbohydrate_value: 4, fat_value: 9, protein_value: 4 },
      nutrients: [{ name: "Fiber", per_100g: 2.6, measurement_unit: "g", rank: 1, data_points: 3 }],
      portions: [{ measurement_unit: "cup", description: "1 cup chopped", gram_weight: 91, data_points: 3 }],
      components: [{ name: "stalk", gram_weight: 20, pct_weight: 50, is_refuse: false, data_points: 2 }],
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all four OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(4);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /food/branded/barcode.php");
    expect(keys).toContain("GET /food/branded/name.php");
    expect(keys).toContain("GET /food/branded/search.php");
    expect(keys).toContain("GET /food/ingredient/search.php");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("search_ingredients")?.path).toBe("/food/ingredient/search.php");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("ChompClient", () => {
  test("brandedFoodByBarcode sends api_key and code", async () => {
    const mock = makeFetch([jsonResponse(BRANDED_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.brandedFoodByBarcode({ apiKey: "secret-key", code: "0842234000988" });

    expect(result.items?.[0]?.brand).toBe("Starburst");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://chompthis.com");
    expect(url.pathname).toBe("/api/v2/food/branded/barcode.php");
    expect(url.searchParams.get("api_key")).toBe("secret-key");
    expect(url.searchParams.get("code")).toBe("0842234000988");
  });

  test("brandedFoodByName forwards limit and page pagination", async () => {
    const mock = makeFetch([jsonResponse(BRANDED_SAMPLE)]);
    const client = new ChompClient({ fetch: mock.fetch, baseUrl: "https://example.test/api/v2" });
    const result = await client.brandedFoodByName({ apiKey: "k", name: "Starburst", limit: 5, page: 2 });

    expect(result.items?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/food/branded/name.php");
    expect(url.searchParams.get("name")).toBe("Starburst");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("page")).toBe("2");
  });

  test("searchBrandedFood maps every filter to its query parameter", async () => {
    const mock = makeFetch([jsonResponse(BRANDED_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.searchBrandedFood({
      apiKey: "k",
      allergen: "Peanuts",
      brand: "Starbucks",
      category: "Plant Based Foods",
      country: "United States",
      diet: "Vegan",
      ingredient: "Salt",
      keyword: "Organic",
      mineral: "Potassium",
      nutrient: "Caffeine",
      palmOil: "E160a Beta Carotene",
      trace: "Tree Nuts",
      vitamin: "Biotin",
      limit: 10,
      page: 1,
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/food/branded/search.php");
    expect(url.searchParams.get("allergen")).toBe("Peanuts");
    expect(url.searchParams.get("brand")).toBe("Starbucks");
    expect(url.searchParams.get("category")).toBe("Plant Based Foods");
    expect(url.searchParams.get("country")).toBe("United States");
    expect(url.searchParams.get("diet")).toBe("Vegan");
    expect(url.searchParams.get("ingredient")).toBe("Salt");
    expect(url.searchParams.get("keyword")).toBe("Organic");
    expect(url.searchParams.get("mineral")).toBe("Potassium");
    expect(url.searchParams.get("nutrient")).toBe("Caffeine");
    expect(url.searchParams.get("palm_oil")).toBe("E160a Beta Carotene");
    expect(url.searchParams.get("trace")).toBe("Tree Nuts");
    expect(url.searchParams.get("vitamin")).toBe("Biotin");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("page")).toBe("1");
  });

  test("searchBrandedFood omits unset filters", async () => {
    const mock = makeFetch([jsonResponse(BRANDED_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.searchBrandedFood({ apiKey: "k" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.has("brand")).toBe(false);
    expect(url.searchParams.has("diet")).toBe(false);
    expect(url.searchParams.get("api_key")).toBe("k");
  });

  test("searchIngredients trims a comma-separated ingredient list", async () => {
    const mock = makeFetch([jsonResponse(INGREDIENT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.searchIngredients({
      apiKey: "k",
      find: " raw broccoli , mashed potatoes , chicken drumstick ",
      limit: 3,
    });

    expect(result.items?.[0]?.common_name).toBe("Broccoli");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/food/ingredient/search.php");
    expect(url.searchParams.get("find")).toBe("raw broccoli,mashed potatoes,chicken drumstick");
    expect(url.searchParams.get("limit")).toBe("3");
  });

  test("retries a 429 response using Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(BRANDED_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.brandedFoodByBarcode({ apiKey: "k", code: "c" });

    expect(result.items?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(BRANDED_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.brandedFoodByName({ apiKey: "k", name: "n" });

    expect(result.items?.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.brandedFoodByBarcode({ apiKey: "k", code: "c" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.searchIngredients({ apiKey: "k", find: "salt" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(BRANDED_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.brandedFoodByBarcode({ apiKey: "", code: "c" })).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an out-of-range limit before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(BRANDED_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.brandedFoodByName({ apiKey: "k", name: "n", limit: 42 })).rejects.toThrow(
      "limit must be an integer between 1 and 10"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("barcode tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(BRANDED_SAMPLE)]);
    const tool = createBrandedFoodByBarcodeTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiKey: "k", code: "0842234000988" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.items?.[0]?.barcode).toBe("0842234000988");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("code")).toBe("0842234000988");
  });

  test("ingredient tool handler returns parsed ingredient data", async () => {
    const mock = makeFetch([jsonResponse(INGREDIENT_SAMPLE)]);
    const tool = createIngredientSearchTool({ fetch: mock.fetch });
    const result = await tool.handler({ apiKey: "k", find: "raw broccoli" });

    expect(result.items?.[0]?.search_term).toBe("raw broccoli");
    expect(result.items?.[0]?.portions?.[0]?.gram_weight).toBe(91);
  });

  test("barcode schema rejects an empty api key", () => {
    expect(BrandedFoodByBarcodeInput.safeParse({ apiKey: "", code: "c" }).success).toBe(false);
  });

  test("search schema rejects unknown properties", () => {
    expect(BrandedFoodSearchInput.safeParse({ apiKey: "k", unexpected: true }).success).toBe(false);
  });

  test("ingredient schema rejects a limit above the API maximum", () => {
    expect(IngredientSearchInput.safeParse({ apiKey: "k", find: "salt", limit: 4 }).success).toBe(false);
    expect(IngredientSearchInput.safeParse({ apiKey: "k", find: "salt", limit: 3 }).success).toBe(true);
  });
});
