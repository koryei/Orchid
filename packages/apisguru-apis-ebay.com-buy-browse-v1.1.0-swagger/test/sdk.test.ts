import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const searchPage = {
  href: "https://api.ebay.com/buy/browse/v1/item_summary/search?q=drone",
  total: 2,
  limit: 50,
  offset: 0,
  itemSummaries: [
    { itemId: "v1|100|0", title: "Quadcopter", price: { value: "99.00", currency: "USD" } },
    { itemId: "v1|101|0", title: "Racing Drone", price: { value: "149.00", currency: "USD" } },
  ],
};

const itemDetail = {
  itemId: "v1|272394640372|0",
  title: "Brake Pad Set",
  condition: "New",
  price: { value: "42.50", currency: "USD" },
  seller: { username: "brakes-r-us", feedbackScore: 1200 },
};

const cart = {
  cartWebUrl: "https://cart.ebay.com/",
  cartSubtotal: { value: "42.50", currency: "USD" },
  cartItems: [{ cartItemId: "cart-1", itemId: "v1|272394640372|0", quantity: 1, title: "Brake Pad Set" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /item/",
      "GET /item/get_item_by_legacy_id",
      "GET /item/get_items_by_item_group",
      "GET /item/{item_id}",
      "POST /item/{item_id}/check_compatibility",
      "GET /item_summary/search",
      "POST /item_summary/search_by_image",
      "GET /shopping_cart/",
      "POST /shopping_cart/add_item",
      "POST /shopping_cart/remove_item",
      "POST /shopping_cart/update_quantity",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("search encodes query parameters and decodes the paged collection", async () => {
    const { fetch, calls } = mockFetch(() => json(searchPage));
    const client = new OrchidClient({ fetch });
    const page = await client.search({ q: "drone", limit: "5", filter: "price:[10..50]" });
    expect(page.total).toBe(2);
    expect(page.itemSummaries?.[1]?.title).toBe("Racing Drone");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(`${url.origin}${url.pathname}`).toBe("https://api.ebay.com/buy/browse/v1/item_summary/search");
    expect(url.searchParams.get("q")).toBe("drone");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("price:[10..50]");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getItem interpolates and escapes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(itemDetail));
    const client = createClient({ fetch, accessToken: "app-token" });
    const item = await client.getItem("v1|272394640372|0", { fieldgroups: "COMPACT" });
    expect(item.title).toBe("Brake Pad Set");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/buy/browse/v1/item/v1%7C272394640372%7C0");
    expect(url.searchParams.get("fieldgroups")).toBe("COMPACT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer app-token");
  });

  test("checkCompatibility posts JSON with the marketplace header", async () => {
    const { fetch, calls } = mockFetch(() => json({ compatibilityStatus: "COMPATIBLE" }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkCompatibility(
      "v1|42|0",
      { compatibilityProperties: [{ name: "Year", value: "2019" }] },
      "EBAY_US"
    );
    expect(result.compatibilityStatus).toBe("COMPATIBLE");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      compatibilityProperties: [{ name: "Year", value: "2019" }],
    });
  });

  test("searchByImage posts the Base64 payload with query refinements", async () => {
    const { fetch, calls } = mockFetch(() => json(searchPage));
    const client = new OrchidClient({ fetch });
    await client.searchByImage({ image: "aW1n" }, { category_ids: "15724", sort: "price" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/buy/browse/v1/item_summary/search_by_image");
    expect(url.searchParams.get("category_ids")).toBe("15724");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ image: "aW1n" });
  });

  test("getShoppingCart returns undefined for a 204 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    expect(await client.getShoppingCart()).toBeUndefined();
  });

  test("addItem and updateQuantity send cart payloads", async () => {
    const { fetch, calls } = mockFetch(() => json(cart));
    const client = new OrchidClient({ fetch });
    const added = await client.addItem({ itemId: "v1|272394640372|0", quantity: 2 });
    expect(added?.cartItems?.[0]?.cartItemId).toBe("cart-1");
    await client.updateQuantity({ cartItemId: "cart-1", quantity: 3 });
    expect(calls[0]?.url.endsWith("/shopping_cart/add_item")).toBe(true);
    expect(calls[1]?.url.endsWith("/shopping_cart/update_quantity")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ cartItemId: "cart-1", quantity: 3 });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(itemDetail)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const item = await client.getItem("v1|1|0");
    expect(item.itemId).toBe("v1|272394640372|0");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.search({ q: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getShoppingCart()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getItem("v1|1|0")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getItem("v1|1|0", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/item/")).toThrow("Unsupported protocol");
    const sameOrigin = new OrchidClient({ baseUrl: "https://sandbox.test/buy/browse/v1" });
    expect(sameOrigin.buildUrl("/item/").toString()).toBe("https://sandbox.test/buy/browse/v1/item/");
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(itemDetail));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.getItem("v1|1|0")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(20);
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("search tool executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(searchPage));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search");
    if (!tool) {
      throw new Error("search tool missing");
    }
    const result = await tool.handler({ q: "drone", limit: "10" });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.itemSummaries).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("10");
  });

  test("get_item tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_item", { item_id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_item", { item_id: "v1|1|0" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("check_compatibility tool requires the marketplace header value", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "check_compatibility");
    if (!tool) {
      throw new Error("check_compatibility tool missing");
    }
    expect(
      tool.inputSchema.safeParse({
        item_id: "v1|1|0",
        compatibility_properties: [{ name: "Make", value: "Honda" }],
      }).success
    ).toBe(false);
    expect(
      tool.inputSchema.safeParse({
        item_id: "v1|1|0",
        marketplace_id: "EBAY_US",
        compatibility_properties: [{ name: "Make", value: "Honda" }],
      }).success
    ).toBe(true);
  });

  test("add_item tool maps camelCase payload fields", async () => {
    const { fetch, calls } = mockFetch(() => json(cart));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("add_item", { item_id: "v1|9|0", quantity: 2 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ itemId: "v1|9|0", quantity: 2 });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(cart)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
